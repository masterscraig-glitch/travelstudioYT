// netlify/edge-functions/route-map.js
import {
  requireUser, callGeminiJson, buildRequest, jsonConfig, errorResponse, withStreaming,
  httpError, STR, arr, obj
} from "../lib/gemini.js";

const NUM = { type: "NUMBER" };
const MODES = ["flight", "rail", "road", "ferry", "walk"];

function decodePolyline(encoded) {
  if (!encoded || typeof encoded !== "string") return [];
  const coords = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let b;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    coords.push([lat / 1e5, lng / 1e5]);
  }
  return coords;
}

function downsamplePath(coords, maxPts = 220) {
  if (coords.length <= maxPts) return coords;
  const out = [];
  const step = (coords.length - 1) / (maxPts - 1);
  for (let i = 0; i < maxPts; i++) {
    out.push(coords[Math.round(i * step)]);
  }
  return out;
}

async function fetchGoogleRoadPath(a, b) {
  const apiKey =
    (typeof Netlify !== "undefined" && Netlify.env?.get("GOOGLE_MAPS_API_KEY")) ||
    (typeof process !== "undefined" && process.env?.GOOGLE_MAPS_API_KEY) ||
    "";
  if (!apiKey) return null;

  const url = new URL("https://maps.googleapis.com/maps/api/directions/json");
  url.searchParams.set("origin", `${a.lat},${a.lon}`);
  url.searchParams.set("destination", `${b.lat},${b.lon}`);
  url.searchParams.set("mode", "driving");
  url.searchParams.set("key", apiKey);

  const res = await fetch(url.toString());
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  const points = data?.routes?.[0]?.overview_polyline?.points;
  if (!points) return null;

  const decoded = decodePolyline(points).map(([lat, lon]) => ({ lat, lon }));
  if (decoded.length < 2) return null;
  return downsamplePath(decoded, 220);
}

export default withStreaming(async (req) => {
  try {
    await requireUser(req);
    const body = await req.json();
    const { action, places = [], entries = [], notes = [], legs = [], stops: rawStops = [] } = body;

    if (action === "road-paths") {
      const safeLegs = Array.isArray(legs) ? legs.slice(0, 20) : [];
      const paths = await Promise.all(
        safeLegs.map(async (leg) => {
          const a = leg?.a;
          const b = leg?.b;
          if (!a || !b || !Number.isFinite(a.lat) || !Number.isFinite(a.lon) || !Number.isFinite(b.lat) || !Number.isFinite(b.lon)) {
            return null;
          }
          try {
            return await fetchGoogleRoadPath(a, b);
          } catch {
            return null;
          }
        })
      );
      return Response.json({ paths });
    }

    if (action === "resolve-countries") {
      const list = Array.isArray(rawStops) ? rawStops.slice(0, 25) : [];
      if (!list.length) return Response.json({ countries: [] });
      const sys = `Return the 2-letter ISO 3166-1 alpha-2 country code (uppercase, e.g. "GB", "BG", "DE", "US", "JP", "FR", "IT", "ES", "TR", "GR") for each place/coordinate in exact order.`;
      const prompt = list
        .map((s, i) => `${i + 1}. ${s.name || "Stop"} (${Number(s.lat).toFixed(4)}, ${Number(s.lon).toFixed(4)})`)
        .join("\n");
      const schema = obj({ countries: arr(STR) });
      const res = await callGeminiJson(buildRequest(sys, prompt, jsonConfig(schema, 1024)));
      const countries = (res.countries || []).map((c) => {
        const clean = String(c || "").trim().toUpperCase();
        return /^[A-Z]{2}$/.test(clean) ? clean : "";
      });
      return Response.json({ countries });
    }

    const systemInstruction = `
You are a precise geographic data assistant preparing stops for an animated travel route map.

RULES:
1. Coordinates in WGS84 decimal degrees with 4 decimal places. lat between -90 and 90, lon between -180 and 180.
2. A 3-letter IATA code or an airport name means that airport. A city name means the city centre. A station, port or landmark means that exact place.
3. "name" is a short map label (e.g. "London Gatwick", "Sofia", "Plovdiv"), max 22 characters.
4. "country" is the 2-letter ISO 3166-1 alpha-2 country code in uppercase (e.g. "GB", "BG", "DE", "US", "JP").
5. "mode" is how the traveller leaves this stop for the NEXT stop: flight, rail, road, ferry or walk. For the final stop repeat the previous leg's mode.
6. If a place is ambiguous, pick the most likely one for a traveller given the context. Never invent places.
    `.trim();

    let userPrompt;
    if (action === "geocode") {
      const list = places.map(String).map((p) => p.trim()).filter(Boolean).slice(0, 20);
      if (!list.length) throw httpError(400, "Enter a place first.");
      userPrompt = `Locate each of these places, in this exact order, one stop per place:\n${list
        .map((p, i) => `${i + 1}. ${p}`)
        .join("\n")}`;
    } else if (action === "from-ledger") {
      const lines = entries.map(
        (e) => `- [${e.time || ""}] ${e.category || ""}: ${e.label || ""}${e.route ? ` (route: ${e.route})` : ""}`
      );
      const noteLines = notes.map((n) => `- [${n.time || ""}] ${n.place || ""} ${n.text || ""}`);
      if (!lines.length && !noteLines.length) {
        throw httpError(400, "Log some route stops or notes in the Field Ledger first.");
      }
      userPrompt = `Build the traveller's route in chronological order from this trip log. Use route tags (e.g. "LGW → SOF") and transport categories to choose stops and modes. Merge consecutive duplicates. Ignore expenses that aren't a change of place (meals, tickets) unless they name a new location. Max 12 stops.

EXPENSE & ROUTE LOG:
${lines.join("\n") || "None"}

FIELD NOTES:
${noteLines.join("\n") || "None"}`;
    } else {
      return Response.json({ error: "Invalid action" }, { status: 400 });
    }

    const schema = obj({
      stops: arr(obj({ name: STR, country: STR, lat: NUM, lon: NUM, mode: { type: "STRING", enum: MODES } }))
    });
    const result = await callGeminiJson(buildRequest(systemInstruction, userPrompt, jsonConfig(schema, 4096)));

    const stops = (result.stops || [])
      .filter(
        (s) => Number.isFinite(s.lat) && Number.isFinite(s.lon) && Math.abs(s.lat) <= 90 && Math.abs(s.lon) <= 180
      )
      .map((s) => {
        const cc = String(s.country || "").trim().toUpperCase();
        return {
          name: String(s.name || "Stop").slice(0, 30),
          country: /^[A-Z]{2}$/.test(cc) ? cc : "",
          lat: Number(s.lat),
          lon: Number(s.lon),
          mode: MODES.includes(s.mode) ? s.mode : "flight"
        };
      });
    if (!stops.length) throw httpError(502, "Couldn't locate those places. Try a more specific name.");
    return Response.json({ stops });
  } catch (err) {
    return errorResponse(err, "Route map error:");
  }
});

export const config = { path: "/api/route-map" };
