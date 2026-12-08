import {
  requireUser, callGeminiJson, buildRequest, jsonConfig, errorResponse, methodNotAllowed,
  httpError, STR, arr, obj
} from "../lib/gemini.js";

const NUM = { type: "NUMBER" };
const MODES = ["flight", "rail", "road", "ferry", "walk"];

export default async (req) => {
  if (req.method !== "POST") return methodNotAllowed();
  try {
    await requireUser(req);
    const { action, places = [], entries = [], notes = [] } = await req.json();

    const systemInstruction = `
You are a precise geographic data assistant preparing stops for an animated travel route map.

RULES:
1. Coordinates in WGS84 decimal degrees with 4 decimal places. lat between -90 and 90, lon between -180 and 180.
2. A 3-letter IATA code or an airport name means that airport. A city name means the city centre. A station, port or landmark means that exact place.
3. "name" is a short map label (e.g. "London Gatwick", "Sofia", "Plovdiv"), max 22 characters.
4. "mode" is how the traveller leaves this stop for the NEXT stop: flight, rail, road, ferry or walk. For the final stop repeat the previous leg's mode.
5. If a place is ambiguous, pick the most likely one for a traveller given the context. Never invent places.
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
      stops: arr(obj({ name: STR, lat: NUM, lon: NUM, mode: { type: "STRING", enum: MODES } }))
    });
    const result = await callGeminiJson(buildRequest(systemInstruction, userPrompt, jsonConfig(schema, 4096)));

    const stops = (result.stops || [])
      .filter(
        (s) => Number.isFinite(s.lat) && Number.isFinite(s.lon) && Math.abs(s.lat) <= 90 && Math.abs(s.lon) <= 180
      )
      .map((s) => ({
        name: String(s.name || "Stop").slice(0, 30),
        lat: Number(s.lat),
        lon: Number(s.lon),
        mode: MODES.includes(s.mode) ? s.mode : "flight"
      }));
    if (!stops.length) throw httpError(502, "Couldn't locate those places. Try a more specific name.");
    return Response.json({ stops });
  } catch (err) {
    return errorResponse(err, "Route map error:");
  }
};

export const config = { path: "/api/route-map" };
