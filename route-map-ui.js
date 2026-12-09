// route-map-ui.js — Travel Studio Animated Route Map (adds a card to the Edit & Publish tab)
(() => {
  const W = 1920;
  const H = 1080;
  const INTRO = 0.06;
  const OUTRO = 0.12;
  const LIBS = [
    "https://cdn.jsdelivr.net/npm/d3@7/dist/d3.min.js",
    "https://cdn.jsdelivr.net/npm/topojson-client@3/dist/topojson-client.min.js"
  ];
  const ATLAS_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json";
  const FLAG_CDN = "https://flagcdn.com/w80";
  const MODES = { flight: "✈️ Flight", rail: "🚆 Rail", road: "🚗 Road", ferry: "⛴️ Ferry", walk: "🚶 Walk" };
  const MODE_WORD = { flight: "FLIGHT", rail: "RAIL", road: "ROAD TRIP", ferry: "FERRY", walk: "ON FOOT" };
  const DASH = { flight: [], rail: [22, 12], road: [], ferry: [4, 12], walk: [2, 10] };
  const FONT = "'Plus Jakarta Sans', system-ui, sans-serif";

  const THEMES = {
    atlas: {
      label: "🌈 Colourful Atlas",
      supportsDayNight: false,
      ocean: "#1D9BF0", land: "#FDE047", border: "#0F172A", vignette: "rgba(15,23,42,0.22)",
      route: "#FF2E63", accent: "#10B981", nightShade: "rgba(9,13,30,0.48)",
      stopFill: "#FFFFFF", labelBg: "#0F172A", labelText: "#FEF08A",
      cardBg: "#0F172A", cardText: "#FFFFFF", cardSub: "#4ADE80", cardMuted: "#E2E8F0",
      landPalette: ["#FACC15", "#FB923C", "#4ADE80", "#38BDF8", "#C084FC", "#F472B6"]
    },
    arcade: {
      label: "🕹️ Arcade Transit",
      supportsDayNight: false,
      ocean: "#2563EB", land: "#22C55E", border: "#052E16", vignette: "rgba(15,23,42,0.28)",
      route: "#FACC15", accent: "#FB7185", nightShade: "rgba(10,12,35,0.52)",
      stopFill: "#FEF08A", labelBg: "#1E1B4B", labelText: "#FDE047",
      cardBg: "#1E1B4B", cardText: "#FFFFFF", cardSub: "#FACC15", cardMuted: "#C7D2FE",
      landPalette: ["#22C55E", "#16A34A", "#84CC16", "#10B981", "#EAB308"]
    },
    sunset: {
      label: "🌅 Sunset Golden Hour",
      supportsDayNight: true,
      ocean: "#1E3A5F", land: "#F59E0B", border: "#7C2D12", vignette: "rgba(67,20,7,0.32)",
      route: "#FB7185", accent: "#FDE047", nightShade: "rgba(15,10,36,0.56)",
      stopFill: "#FFF7ED", labelBg: "#431407", labelText: "#FDE68A",
      cardBg: "#431407", cardText: "#FFF7ED", cardSub: "#FBBF24", cardMuted: "#FED7AA",
      landPalette: ["#F59E0B", "#EA580C", "#FBBF24", "#D97706", "#E11D48"]
    },
    mint: {
      label: "🌿 Mint & Coral Editorial",
      supportsDayNight: true,
      ocean: "#99F6E4", land: "#FEF3C7", border: "#115E59", vignette: "rgba(17,94,89,0.22)",
      route: "#E11D48", accent: "#0D9488", nightShade: "rgba(15,23,42,0.48)",
      stopFill: "#FFFFFF", labelBg: "#134E4A", labelText: "#CCFBF1",
      cardBg: "#134E4A", cardText: "#FFFFFF", cardSub: "#5EEAD4", cardMuted: "#CCFBF1",
      landPalette: ["#FEF3C7", "#FDE68A", "#FECDD3", "#E0F2FE", "#DCFCE7"]
    },
    blueprint: {
      label: "📐 Explorer Blueprint",
      supportsDayNight: true,
      ocean: "#0C2D57", land: "#134074", border: "rgba(125,211,252,0.55)", vignette: "rgba(4,16,36,0.42)",
      route: "#38BDF8", accent: "#FACC15", nightShade: "rgba(3,10,24,0.58)",
      stopFill: "#0C2D57", labelBg: "#061A36", labelText: "#7DD3FC",
      cardBg: "#061A36", cardText: "#FFFFFF", cardSub: "#38BDF8", cardMuted: "#BAE6FD"
    },
    parchment: {
      label: "🗺️ Vintage Parchment",
      supportsDayNight: true,
      ocean: "#C9DFEA", land: "#F4E7CE", border: "rgba(120,83,42,0.42)", vignette: "rgba(92,58,24,0.24)",
      route: "#B91C1C", accent: "#0F766E", nightShade: "rgba(36,22,10,0.52)",
      stopFill: "#FFFBEB", labelBg: "#3F2612", labelText: "#FEF3C7",
      cardBg: "#3F2612", cardText: "#FEF3C7", cardSub: "#FBBF24", cardMuted: "#E7D5B5"
    },
    neon: {
      label: "⚡ Neon Night",
      supportsDayNight: false,
      ocean: "#060414", land: "#140D2E", border: "rgba(34,211,238,0.45)", vignette: "rgba(255,0,128,0.22)",
      route: "#00F5D4", accent: "#FF2A85", nightShade: "rgba(4,2,14,0.55)",
      stopFill: "#09051D", labelBg: "rgba(13,8,38,0.94)", labelText: "#67E8F9",
      cardBg: "rgba(13,8,38,0.94)", cardText: "#FFFFFF", cardSub: "#FF2A85", cardMuted: "#A5F3FC"
    },
    dark: {
      label: "🌙 Classic Night",
      supportsDayNight: true,
      ocean: "#0B1120", land: "#1C2536", border: "rgba(148,163,184,0.28)", vignette: "rgba(0,0,0,0.45)",
      route: "#F43F5E", accent: "#38BDF8", nightShade: "rgba(2,6,18,0.58)",
      stopFill: "#0B1120", labelBg: "rgba(15,23,42,0.88)", labelText: "#F8FAFC",
      cardBg: "rgba(15,23,42,0.92)", cardText: "#FFFFFF", cardSub: "#FCD34D", cardMuted: "#CBD5E1"
    },
    light: {
      label: "☀️ Classic Daylight",
      supportsDayNight: true,
      ocean: "#D6E6F2", land: "#F7F3EA", border: "rgba(87,83,78,0.28)", vignette: "rgba(28,25,23,0.18)",
      route: "#DC2626", accent: "#0284C7", nightShade: "rgba(15,23,42,0.46)",
      stopFill: "#FFFFFF", labelBg: "rgba(28,25,23,0.88)", labelText: "#FFFFFF",
      cardBg: "rgba(28,25,23,0.92)", cardText: "#FFFFFF", cardSub: "#FCD34D", cardMuted: "#D6D3D1"
    }
  };

  let canvas = null;
  let scene = null;
  let progress = 1;
  let playing = false;
  let rafId = null;
  let finish = null;
  let busy = false;
  let buildToken = 0;
  let placeholderMsg = "Add at least two stops to draw your route.";
  let mapPromise = null;
  let land = null;
  let countries = null;
  let borders = null;
  const flagCache = {};

  const $ = (id) => document.getElementById(id);
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const esc = (s) => (typeof escapeHtml === "function" ? escapeHtml(s) : String(s ?? ""));

  // ---------- Country Flag Helpers ----------
  function normCode(cc) {
    const clean = String(cc || "").trim().toUpperCase();
    return /^[A-Z]{2}$/.test(clean) ? clean : "";
  }

  function codeToEmoji(cc) {
    const c = normCode(cc);
    if (!c) return "";
    return String.fromCodePoint(...[...c].map((ch) => 127397 + ch.charCodeAt(0)));
  }

  function getFlagImage(cc) {
    const code = normCode(cc);
    if (!code) return null;
    if (flagCache[code]) return flagCache[code].loaded ? flagCache[code].img : null;

    const img = new Image();
    img.crossOrigin = "anonymous";
    const entry = { img, loaded: false };
    flagCache[code] = entry;
    img.onload = () => {
      entry.loaded = true;
      render();
    };
    img.onerror = () => {
      entry.loaded = false;
    };
    img.src = `${FLAG_CDN}/${code.toLowerCase()}.png`;
    return null;
  }

  async function hydrateStopCountries(stops) {
    const r = rm();
    const missingIdx = [];
    stops.forEach((s, i) => {
      if (!normCode(s.country)) missingIdx.push(i);
    });
    if (!missingIdx.length || !navigator.onLine || typeof postJson !== "function") return false;

    try {
      const res = await postJson("/api/route-map", {
        action: "resolve-countries",
        stops: missingIdx.map((i) => ({ name: stops[i].name, lat: stops[i].lat, lon: stops[i].lon }))
      });
      let updated = false;
      (res.countries || []).forEach((cc, k) => {
        const clean = normCode(cc);
        const origStop = r.stops[missingIdx[k]];
        if (clean && origStop) {
          origStop.country = clean;
          updated = true;
        }
      });
      if (updated) {
        try {
          localStorage.setItem("active_ledger", JSON.stringify(ledgerState));
        } catch {}
        if (typeof persistPackagingExtras === "function") {
          persistPackagingExtras((pkg) => {
            pkg.ledger = ledgerState;
          });
        }
        renderStopsList();
      }
      return updated;
    } catch {
      return false;
    }
  }

  // ---------- Data (stored inside the project's ledger) ----------
  function rm() {
    if (typeof ledgerState === "undefined") {
      return {
        stops: [], theme: "atlas", duration: 8, title: "",
        showFlags: true, showFlightTimes: false, showDayNight: true, viewMode: "auto"
      };
    }
    if (!ledgerState.routeMap || typeof ledgerState.routeMap !== "object") {
      ledgerState.routeMap = {
        stops: [], theme: "atlas", duration: 8, title: "",
        showFlags: true, showFlightTimes: false, showDayNight: true, viewMode: "auto"
      };
    }
    const r = ledgerState.routeMap;
    if (!Array.isArray(r.stops)) r.stops = [];
    if (!r.roadCache || typeof r.roadCache !== "object") r.roadCache = {};
    if (typeof r.showFlags !== "boolean") r.showFlags = true;
    if (typeof r.showFlightTimes !== "boolean") r.showFlightTimes = false;
    if (typeof r.showDayNight !== "boolean") r.showDayNight = true;
    if (!["auto", "flat", "globe"].includes(r.viewMode)) r.viewMode = "auto";
    return r;
  }

  function save(skipRebuild = false) {
    try {
      localStorage.setItem("active_ledger", JSON.stringify(ledgerState));
    } catch {}
    if (typeof persistPackagingExtras === "function") {
      persistPackagingExtras((pkg) => {
        pkg.ledger = ledgerState;
      });
    }
    renderStopsList();
    if (!skipRebuild) rebuild();
  }

  // ---------- Map data ----------
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error("Couldn't load the map library."));
      document.head.appendChild(s);
    });
  }

  function ensureMapData() {
    if (!mapPromise) {
      mapPromise = (async () => {
        if (!window.d3) await loadScript(LIBS[0]);
        if (!window.topojson) await loadScript(LIBS[1]);
        const res = await fetch(ATLAS_URL);
        if (!res.ok) throw new Error("Couldn't load the world map outline.");
        const topo = await res.json();
        land = topojson.feature(topo, topo.objects.land);
        countries = topojson.feature(topo, topo.objects.countries);
        borders = topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b);
      })().catch((err) => {
        mapPromise = null;
        throw err;
      });
    }
    return mapPromise;
  }

  // ---------- Geometry, Google Road Routing & Solar Day/Night ----------
  function polyLen(pts) {
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return len;
  }

  function pathKm(coords) {
    if (!Array.isArray(coords) || coords.length < 2) return 0;
    let total = 0;
    for (let i = 1; i < coords.length; i++) {
      total += d3.geoDistance([coords[i - 1].lon, coords[i - 1].lat], [coords[i].lon, coords[i].lat]) * 6371;
    }
    return total;
  }

  function partial(pts, f) {
    const n = pts.length - 1;
    const idx = f * n;
    const i = Math.floor(idx);
    const out = pts.slice(0, i + 1);
    if (i < n) {
      const t = idx - i;
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
    }
    return out;
  }

  function roadKey(a, b) {
    return `${Number(a.lat).toFixed(4)},${Number(a.lon).toFixed(4)}->${Number(b.lat).toFixed(4)},${Number(b.lon).toFixed(4)}`;
  }

  async function hydrateRoadLegs(stops) {
    const r = rm();
    const missing = [];
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      const mode = MODES[a.mode] ? a.mode : "flight";
      if (mode !== "road") continue;
      const key = roadKey(a, b);
      if (!Array.isArray(r.roadCache[key]) || r.roadCache[key].length < 2) {
        missing.push({ idx: i, key, a, b });
      }
    }
    if (!missing.length || !navigator.onLine || typeof postJson !== "function") return false;

    try {
      const res = await postJson("/api/route-map", {
        action: "road-paths",
        legs: missing.map((m) => ({ a: m.a, b: m.b }))
      });
      let updated = false;
      (res.paths || []).forEach((coords, i) => {
        if (Array.isArray(coords) && coords.length >= 2) {
          r.roadCache[missing[i].key] = coords;
          updated = true;
        }
      });
      if (updated) {
        try {
          localStorage.setItem("active_ledger", JSON.stringify(ledgerState));
        } catch {}
        if (typeof persistPackagingExtras === "function") {
          persistPackagingExtras((pkg) => {
            pkg.ledger = ledgerState;
          });
        }
      }
      return updated;
    } catch {
      return false;
    }
  }

  function legGeoCoords(a, b, mode, roadCoords = null) {
    const N = 120;
    if (mode === "flight") {
      const interp = d3.geoInterpolate([a.lon, a.lat], [b.lon, b.lat]);
      return d3.range(N + 1).map((i) => interp(i / N));
    }
    if (mode === "road" && Array.isArray(roadCoords) && roadCoords.length >= 2) {
      return roadCoords.map((c) => [c.lon, c.lat]);
    }
    if (mode === "road") {
      return d3.range(N + 1).map((i) => {
        const t = i / N;
        const lon = a.lon + (b.lon - a.lon) * t;
        const lat = a.lat + (b.lat - a.lat) * t + Math.sin(t * Math.PI * 3) * 0.25 * Math.sin(t * Math.PI);
        return [lon, Math.max(-80, Math.min(80, lat))];
      });
    }
    return d3.range(N + 1).map((i) => {
      const t = i / N;
      return [a.lon + (b.lon - a.lon) * t, a.lat + (b.lat - a.lat) * t];
    });
  }

  function projectCoords(coords, mode, proj, isGlobe) {
    const pts = coords.map((c) => proj(c));
    if (!isGlobe && mode === "flight" && pts.length > 2) {
      const [x0, y0] = pts[0];
      const [x1, y1] = pts[pts.length - 1];
      const len = Math.hypot(x1 - x0, y1 - y0) || 1;
      let nx = -(y1 - y0) / len;
      let ny = (x1 - x0) / len;
      if (ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      const lift = Math.min(len * 0.17, 155);
      return pts.map(([x, y], i) => {
        const k = Math.sin((Math.PI * i) / (pts.length - 1)) * lift;
        return [x + nx * k, y + ny * k];
      });
    }
    return pts;
  }

  function isVisibleOnGlobe(lonLat, proj) {
    const center = proj.invert([W / 2, H / 2]);
    if (!center || !Number.isFinite(center[0]) || !Number.isFinite(center[1])) return true;
    return d3.geoDistance(lonLat, center) < Math.PI / 2 - 0.04;
  }

  function createProjection(stops, extraCoords, isGlobe) {
    const lons = [...stops.map((s) => s.lon), ...extraCoords.map((c) => c[0])];
    const lats = [...stops.map((s) => s.lat), ...extraCoords.map((c) => c[1])];
    const minLon = Math.min(...lons);
    const maxLon = Math.max(...lons);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const cLon = (minLon + maxLon) / 2;
    const cLat = Math.max(-55, Math.min(55, (minLat + maxLat) / 2));

    if (isGlobe) {
      const scale = Math.min(W, H) * 0.41;
      return d3.geoOrthographic()
        .scale(scale)
        .translate([W / 2, H / 2 + 40])
        .rotate([-cLon, -cLat, 0])
        .clipAngle(90);
    }

    const spanLon = Math.min(340, Math.max(maxLon - minLon, 5) * 1.18);
    const spanLat = Math.min(150, Math.max(maxLat - minLat, 3) * 1.18);
    const box = {
      type: "MultiPoint",
      coordinates: [
        [cLon - spanLon / 2, Math.max(-80, cLat - spanLat / 2)],
        [cLon + spanLon / 2, Math.min(80, cLat + spanLat / 2)]
      ]
    };
    return d3.geoMercator().rotate([-cLon, 0]).fitExtent([[200, 300], [W - 200, H - 140]], box);
  }

  function drawBase(proj, T, isGlobe) {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d");

    ctx.fillStyle = T.ocean;
    ctx.fillRect(0, 0, W, H);

    const path = d3.geoPath(proj, ctx);

    if (isGlobe) {
      ctx.save();
      ctx.beginPath();
      path({ type: "Sphere" });
      ctx.shadowColor = T.accent || T.route;
      ctx.shadowBlur = 38;
      ctx.fillStyle = T.ocean;
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      path({ type: "Sphere" });
      ctx.clip();
      ctx.fillStyle = T.ocean;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.save();
    ctx.strokeStyle = T.themeName === "neon" || T.themeName === "blueprint" ? "rgba(125,211,252,0.14)" : "rgba(255,255,255,0.10)";
    ctx.lineWidth = 1.2;
    for (let lon = -180; lon <= 180; lon += 30) {
      const p1 = proj([lon, -75]);
      const p2 = proj([lon, 75]);
      if (p1 && p2) {
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();
      }
    }
    ctx.restore();

    if (Array.isArray(T.landPalette) && T.landPalette.length && countries?.features?.length) {
      countries.features.forEach((feat, idx) => {
        ctx.beginPath();
        path(feat);
        ctx.fillStyle = T.landPalette[idx % T.landPalette.length];
        ctx.fill();
      });
    } else {
      ctx.beginPath();
      path(land);
      ctx.fillStyle = T.land;
      ctx.fill();
    }

    ctx.beginPath();
    path(borders);
    ctx.strokeStyle = T.border;
    ctx.lineWidth = T.themeName === "atlas" || T.themeName === "arcade" ? 2.2 : 1.4;
    ctx.stroke();

    if (isGlobe) {
      const cx = W / 2;
      const cy = H / 2 + 40;
      const rad = Math.min(W, H) * 0.41;
      const shade = ctx.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, rad * 0.1, cx, cy, rad);
      shade.addColorStop(0, "rgba(255,255,255,0.14)");
      shade.addColorStop(0.7, "rgba(0,0,0,0.05)");
      shade.addColorStop(1, "rgba(0,0,0,0.52)");
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      path({ type: "Sphere" });
      ctx.strokeStyle = T.border;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, T.vignette);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    return c;
  }

  function computeSubSolarPoint(simDate) {
    const d = simDate instanceof Date && !isNaN(simDate) ? simDate : new Date();
    const startOfYear = new Date(Date.UTC(d.getUTCFullYear(), 0, 0));
    const dayOfYear = (d - startOfYear) / 86400000;
    const decl = 23.44 * Math.sin(((2 * Math.PI) / 365.25) * (dayOfYear - 81));
    const utcHours = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
    let subSolarLon = (12 - utcHours) * 15;
    while (subSolarLon > 180) subSolarLon -= 360;
    while (subSolarLon < -180) subSolarLon += 360;
    return { lon: subSolarLon, lat: decl };
  }

  function drawDayNightTerminator(ctx, proj, T, simDate, isGlobe) {
    const sun = computeSubSolarPoint(simDate);
    let antiLon = sun.lon + 180;
    if (antiLon > 180) antiLon -= 360;
    const antiLat = -sun.lat;

    const nightGeo = d3.geoCircle().center([antiLon, antiLat]).radius(90)();
    const path = d3.geoPath(proj, ctx);

    ctx.save();
    if (isGlobe) {
      ctx.beginPath();
      path({ type: "Sphere" });
      ctx.clip();
    }
    ctx.beginPath();
    path(nightGeo);
    ctx.fillStyle = T.nightShade || "rgba(9,13,30,0.52)";
    ctx.fill();
    ctx.restore();
  }

  function formatFlightScheduleBadge(leg) {
    if (!leg) return "";
    const dep = leg.departAt ? new Date(leg.departAt) : null;
    const arrTime = leg.arriveAt ? new Date(leg.arriveAt) : null;
    const fmt = (dt) =>
      dt && !isNaN(dt)
        ? dt.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
        : "";
    const dStr = fmt(dep);
    const aStr = fmt(arrTime);
    if (dStr && aStr) return `DEP ${dStr} → ARR ${aStr} (LOCAL)`;
    if (dStr) return `DEP ${dStr} (LOCAL)`;
    if (aStr) return `ARR ${aStr} (LOCAL)`;
    return "";
  }

  function buildScene() {
    const r = rm();
    const raw = r.stops.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lon));
    if (raw.length < 2) return null;

    const stops = [];
    raw.forEach((s, i) => {
      let lon = s.lon;
      if (i > 0) {
        const prev = stops[i - 1].lon;
        while (lon - prev > 180) lon -= 360;
        while (lon - prev < -180) lon += 360;
      }
      stops.push({ ...s, lon, lat: Math.max(-80, Math.min(80, s.lat)) });
    });

    const extraCoords = [];
    for (let i = 0; i < stops.length - 1; i++) {
      if (stops[i].mode === "road") {
        const cached = r.roadCache[roadKey(stops[i], stops[i + 1])];
        if (Array.isArray(cached)) cached.forEach((c) => extraCoords.push([c.lon, c.lat]));
      }
    }

    const totalLonSpan = Math.max(...stops.map((s) => s.lon)) - Math.min(...stops.map((s) => s.lon));
    const isGlobe =
      r.viewMode === "globe"
        ? true
        : r.viewMode === "flat"
        ? false
        : totalLonSpan >= 215 || stops.length >= 5;

    const proj = createProjection(stops, extraCoords, isGlobe);

    const legs = [];
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      const mode = MODES[a.mode] ? a.mode : "flight";
      const roadCoords = mode === "road" ? r.roadCache[roadKey(a, b)] || null : null;
      const geoCoords = legGeoCoords(a, b, mode, roadCoords);
      const pts = projectCoords(geoCoords, mode, proj, isGlobe);
      const km = mode === "road" && roadCoords ? pathKm(roadCoords) : d3.geoDistance([a.lon, a.lat], [b.lon, b.lat]) * 6371;
      const xs = pts.map((pt) => pt[0]);
      const ys = pts.map((pt) => pt[1]);
      const spanX = Math.max(...xs) - Math.min(...xs);
      const spanY = Math.max(...ys) - Math.min(...ys);
      legs.push({
        a, b, mode, geoCoords, pts,
        len: polyLen(pts),
        spanX,
        spanY,
        km,
        departAt: a.departAt || "",
        arriveAt: a.arriveAt || b.arriveAt || ""
      });
    }
    const weights = legs.map((l) => Math.max(Math.sqrt(l.len), 10));
    const sum = weights.reduce((x, y) => x + y, 0);
    let acc = 0;
    legs.forEach((l, i) => {
      l.start = acc / sum;
      acc += weights[i];
      l.end = acc / sum;
    });

    const themeKey = THEMES[r.theme] ? r.theme : "atlas";
    const T = { ...THEMES[themeKey], themeName: themeKey };
    const dayNightActive = Boolean(r.showDayNight && T.supportsDayNight);

    return {
      stops,
      geoPts: stops.map((s) => [s.lon, s.lat]),
      pts: stops.map((s) => proj([s.lon, s.lat])),
      legs,
      proj,
      isGlobe,
      dayNightActive,
      showFlags: Boolean(r.showFlags),
      showFlightTimes: Boolean(r.showFlightTimes),
      theme: themeKey,
      title: r.title || "",
      base: drawBase(proj, T, isGlobe)
    };
  }

  // ---------- Drawing & Mode-Specific Fun Animations ----------
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function strokeLeg(ctx, pts, mode, color, alpha, width, glow, dashScale = 1) {
    if (!pts || pts.length < 2) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const baseDash = DASH[mode] || [];
    ctx.setLineDash(baseDash.map((d) => Math.max(2, d * dashScale)));
    if (glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 18 * dashScale;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
    ctx.stroke();

    if (mode === "road" && alpha > 0.5) {
      ctx.setLineDash([12 * dashScale, 14 * dashScale]);
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = Math.max(1.2, width * 0.32);
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlane(ctx, x, y, angle, tPhase) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.sin(tPhase * 8) * 0.04);
    ctx.scale(1.85, 1.85);

    for (let i = 1; i <= 3; i++) {
      ctx.save();
      ctx.globalAlpha = 0.45 / i;
      ctx.beginPath();
      ctx.arc(-18 - i * 9, Math.sin(tPhase * 10 + i) * 2.5, 3 + i * 1.6, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(4, 3);
    ctx.lineTo(-4, 14);
    ctx.lineTo(-8, 14);
    ctx.lineTo(-3, 3);
    ctx.lineTo(-12, 3);
    ctx.lineTo(-16, 8);
    ctx.lineTo(-19, 8);
    ctx.lineTo(-16, 0);
    ctx.lineTo(-19, -8);
    ctx.lineTo(-16, -8);
    ctx.lineTo(-12, -3);
    ctx.lineTo(-3, -3);
    ctx.lineTo(-8, -14);
    ctx.lineTo(-4, -14);
    ctx.lineTo(4, -3);
    ctx.closePath();
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 1.4;
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawCar(ctx, x, y, angle, tPhase, routeColor) {
    const hop = Math.abs(Math.sin(tPhase * 16)) * 4;
    ctx.save();
    ctx.translate(x, y - hop);
    ctx.rotate(angle);

    const grad = ctx.createLinearGradient(16, 0, 56, 0);
    grad.addColorStop(0, "rgba(254, 240, 138, 0.55)");
    grad.addColorStop(1, "rgba(254, 240, 138, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(16, -8);
    ctx.lineTo(56, -20);
    ctx.lineTo(56, 20);
    ctx.lineTo(16, 8);
    ctx.closePath();
    ctx.fill();

    rrect(ctx, -18, -11, 36, 22, 7);
    ctx.fillStyle = routeColor || "#F43F5E";
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2.5;
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.stroke();

    rrect(ctx, -8, -7, 16, 14, 4);
    ctx.fillStyle = "#E0F2FE";
    ctx.fill();

    ctx.restore();
  }

  function drawTrain(ctx, x, y, angle, tPhase, accentColor) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    ctx.beginPath();
    ctx.arc(-22, Math.cos(tPhase * 14) * 3, 5 + Math.sin(tPhase * 12) * 2, 0, Math.PI * 2);
    ctx.fillStyle = accentColor || "#38BDF8";
    ctx.globalAlpha = 0.65;
    ctx.fill();
    ctx.globalAlpha = 1;

    rrect(ctx, -20, -10, 40, 20, 6);
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 2.5;
    ctx.fill();
    ctx.stroke();

    rrect(ctx, 4, -7, 12, 14, 3);
    ctx.fillStyle = "#0F172A";
    ctx.fill();

    ctx.restore();
  }

  function drawFerry(ctx, x, y, angle, tPhase) {
    ctx.save();
    ctx.translate(x, y);

    for (let r = 1; r <= 2; r++) {
      ctx.beginPath();
      ctx.ellipse(0, 4, 16 + r * 9 + ((tPhase * 18) % 8), 7 + r * 4, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-14, 12);
    ctx.lineTo(-18, 0);
    ctx.lineTo(-14, -12);
    ctx.closePath();
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#0284C7";
    ctx.lineWidth = 2.5;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-2, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#0284C7";
    ctx.fill();
    ctx.restore();
  }

  function drawWalk(ctx, x, y, tPhase, routeColor) {
    const bounce = Math.abs(Math.sin(tPhase * 14)) * 6;
    ctx.save();
    ctx.translate(x, y - bounce);

    ctx.beginPath();
    ctx.arc(0, -14, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 2.5;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 4, 10, 0, Math.PI * 2);
    ctx.fillStyle = routeColor || "#F43F5E";
    ctx.fill();
    ctx.restore();
  }

  function drawVehicle(ctx, head, T, p, uiScale = 1) {
    if (!head?.pts || head.pts.length < 1) return;
    const n = head.pts.length;
    const [x, y] = head.pts[n - 1];
    const [px, py] = head.pts[Math.max(0, n - 4)];
    const angle = Math.atan2(y - py, x - px) || 0;
    const tPhase = p * 12;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(uiScale, uiScale);

    if (head.mode === "flight") {
      drawPlane(ctx, 0, 0, angle, tPhase);
    } else if (head.mode === "road") {
      drawCar(ctx, 0, 0, angle, tPhase, T.route);
    } else if (head.mode === "rail") {
      drawTrain(ctx, 0, 0, angle, tPhase, T.accent);
    } else if (head.mode === "ferry") {
      drawFerry(ctx, 0, 0, angle, tPhase);
    } else {
      drawWalk(ctx, 0, 0, tPhase, T.route);
    }
    ctx.restore();
  }

  function drawStop(ctx, pt, stopObj, T, alpha, major, arrivedBurst, showFlags, uiScale = 1) {
    if (!pt || alpha <= 0) return;
    const [x, y] = pt;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(uiScale, uiScale);

    if (arrivedBurst > 0 && arrivedBurst < 1) {
      ctx.beginPath();
      ctx.arc(0, 0, (major ? 14 : 11) + arrivedBurst * 26, 0, Math.PI * 2);
      ctx.strokeStyle = T.accent || T.route;
      ctx.lineWidth = Math.max(1, 5 * (1 - arrivedBurst));
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, major ? 13 : 10, 0, Math.PI * 2);
    ctx.fillStyle = T.stopFill;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = T.route;
    ctx.stroke();

    const code = showFlags ? normCode(stopObj.country) : "";
    const flagImg = code ? getFlagImage(code) : null;
    const hasFlagSlot = Boolean(code);
    const flagW = 34;
    const flagH = 23;
    const flagGap = 10;

    const label = String(stopObj.name || "").toUpperCase();
    ctx.font = `800 26px ${FONT}`;
    const textW = ctx.measureText(label).width;
    const bw = textW + 28 + (hasFlagSlot ? flagW + flagGap : 0);
    const bh = 46;
    const bx = -bw / 2;
    const by = y < 320 ? 22 : -bh - 22;

    rrect(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = T.labelBg;
    ctx.fill();

    let textStartX = bx + 14;
    if (hasFlagSlot) {
      const fx = bx + 12;
      const fy = by + (bh - flagH) / 2;
      ctx.save();
      rrect(ctx, fx, fy, flagW, flagH, 4);
      ctx.clip();
      if (flagImg) {
        ctx.drawImage(flagImg, fx, fy, flagW, flagH);
      } else {
        ctx.fillStyle = "rgba(255,255,255,0.16)";
        ctx.fillRect(fx, fy, flagW, flagH);
        ctx.fillStyle = T.labelText;
        ctx.font = `800 13px ${FONT}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(code, fx + flagW / 2, fy + flagH / 2 + 1);
      }
      ctx.restore();

      ctx.save();
      rrect(ctx, fx, fy, flagW, flagH, 4);
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      textStartX = fx + flagW + flagGap;
    }

    ctx.fillStyle = T.labelText;
    ctx.font = `800 26px ${FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, textStartX, by + bh / 2 + 1);
    ctx.restore();
  }

  function drawCard(ctx, sc, T, kmDone, active, p, scheduleLine) {
    const alpha = clamp01(p / INTRO);
    if (alpha <= 0) return;
    const first = sc.stops[0].name;
    const last = sc.stops[sc.stops.length - 1].name;
    const title = (sc.title || `${first} → ${last}`).toUpperCase();
    const sub =
      active >= 0
        ? `${MODES[sc.legs[active].mode] || MODE_WORD[sc.legs[active].mode]}  •  ${sc.legs[active].a.name} → ${sc.legs[active].b.name}`.toUpperCase()
        : `${sc.legs.length} ${sc.legs.length === 1 ? "LEG" : "LEGS"}  •  ${sc.stops.length} STOPS`;
    const km = Math.round(kmDone);
    const mi = Math.round(kmDone * 0.621371);
    const dist = `${km.toLocaleString("en-GB")} KM  •  ${mi.toLocaleString("en-GB")} MI`;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 54px ${FONT}`;
    const tw = ctx.measureText(title).width;
    ctx.font = `700 24px ${FONT}`;
    const sw = Math.max(ctx.measureText(sub).width, ctx.measureText(dist).width, scheduleLine ? ctx.measureText(scheduleLine).width : 0);
    const x = 80;
    const y = 70;
    const w = Math.min(W - 160, Math.max(tw, sw) + 96);
    const h = scheduleLine ? 216 : 186;
    rrect(ctx, x, y, w, h, 26);
    ctx.fillStyle = T.cardBg;
    ctx.fill();
    rrect(ctx, x + 26, y + 30, 10, h - 60, 5);
    ctx.fillStyle = T.route;
    ctx.fill();
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = T.cardText;
    ctx.font = `800 54px ${FONT}`;
    ctx.fillText(title, x + 56, y + 80, w - 96);
    ctx.fillStyle = T.cardSub;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(sub, x + 56, y + 122, w - 96);
    ctx.fillStyle = T.cardMuted;
    ctx.fillText(dist, x + 56, y + 158, w - 96);
    if (scheduleLine) {
      ctx.fillStyle = T.accent || "#38BDF8";
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText(scheduleLine, x + 56, y + 192, w - 96);
    }
    ctx.restore();
  }

  function targetZoomForLeg(leg, isGlobe) {
    if (isGlobe || !leg) return 1;
    // Flights pull all the way back to show the full sky arc
    if (leg.mode === "flight") {
      if (leg.km > 800) return 1.0;
      if (leg.km > 350) return 1.35;
      return 1.85;
    }

    // Ground/sea legs (road, rail, ferry, walk): punch in aggressively based on both km and screen span
    const fitZoom = Math.min((W * 0.56) / Math.max(leg.spanX, 45), (H * 0.48) / Math.max(leg.spanY, 35));
    let kmTarget = 1.15;
    if (leg.km < 60) kmTarget = 4.6;
    else if (leg.km < 160) kmTarget = 3.7;
    else if (leg.km < 350) kmTarget = 2.9;
    else if (leg.km < 700) kmTarget = 2.2;
    else if (leg.km < 1200) kmTarget = 1.65;

    return Math.max(1.1, Math.min(4.8, Math.max(kmTarget, Math.min(fitZoom, 4.4))));
  }

  function computeCameraState(sc, rp, p, head) {
    if (sc.isGlobe) return { z: 1, focusX: W / 2, focusY: H / 2 };

    const legZooms = sc.legs.map((l) => targetZoomForLeg(l, false));
    let z = 1;
    let focusX = W / 2;
    let focusY = H / 2;

    // Find which leg we are on or smoothly blending between
    let activeIdx = sc.legs.findIndex((l) => rp >= l.start && rp < l.end);
    if (activeIdx === -1) activeIdx = rp <= 0 ? 0 : sc.legs.length - 1;

    const leg = sc.legs[activeIdx];
    const local = clamp01((rp - leg.start) / Math.max(1e-6, leg.end - leg.start));
    let desiredZ = legZooms[activeIdx];

    // Smooth zoom transitions at leg boundaries so switching from Road -> Flight zooms out dramatically
    const blendWin = 0.16;
    if (local < blendWin && activeIdx > 0) {
      const t = ease(local / blendWin);
      desiredZ = lerp(legZooms[activeIdx - 1], desiredZ, t);
    } else if (local > 1 - blendWin && activeIdx < sc.legs.length - 1) {
      const t = ease((local - (1 - blendWin)) / blendWin);
      desiredZ = lerp(desiredZ, legZooms[activeIdx + 1], t);
    }

    // Intro zoom-in from full overview (p: 0 -> INTRO), and gentle pull-back on final outro so whole trip is visible
    const introFactor = ease(clamp01(p / (INTRO + 0.05)));
    const outroStart = 1 - OUTRO;
    const outroFactor = p > outroStart ? 1 - 0.65 * ease(clamp01((p - outroStart) / OUTRO)) : 1;
    z = 1 + (desiredZ - 1) * introFactor * outroFactor;

    if (head && head.pts.length) {
      [focusX, focusY] = head.pts[head.pts.length - 1];
    } else if (rp <= 0) {
      [focusX, focusY] = sc.pts[0];
    } else {
      [focusX, focusY] = sc.pts[sc.pts.length - 1];
    }

    return { z, focusX, focusY };
  }

  function drawFrame(ctx, sc, p) {
    const T = { ...THEMES[sc.theme], themeName: sc.theme };
    ctx.save();
    ctx.clearRect(0, 0, W, H);

    const rp = clamp01((p - INTRO) / (1 - INTRO - OUTRO));
    let head = null;
    let kmDone = 0;
    let active = -1;

    const legStates = sc.legs.map((leg, i) => {
      const local = clamp01((rp - leg.start) / Math.max(1e-6, leg.end - leg.start));
      const f = ease(local);
      const drawn = partial(leg.pts, f);
      kmDone += leg.km * f;
      if (local > 0 && local < 1) {
        head = { pts: drawn, mode: leg.mode };
        active = i;
      }
      return { leg, local, drawn };
    });

    const activeLeg = active >= 0 ? sc.legs[active] : sc.legs[sc.legs.length - 1];
    let simDate = new Date("2026-12-09T12:00:00Z");
    if (activeLeg?.departAt) {
      const depMs = new Date(activeLeg.departAt).getTime();
      const arrMs = activeLeg.arriveAt ? new Date(activeLeg.arriveAt).getTime() : depMs + 3 * 3600000;
      const loc = active >= 0 ? clamp01((rp - activeLeg.start) / Math.max(1e-6, activeLeg.end - activeLeg.start)) : 1;
      if (!isNaN(depMs) && !isNaN(arrMs)) simDate = new Date(lerp(depMs, arrMs, loc));
    } else {
      simDate = new Date(Date.UTC(2026, 11, 9, Math.floor((rp * 18) % 24), Math.floor(((rp * 18 * 60) % 60))));
    }

    const { z, focusX, focusY } = computeCameraState(sc, rp, p, head);
    // Keep stroke & markers crisp at extreme zooms instead of becoming giant blobs
    const uiScale = 1 / Math.pow(z, 0.72);
    const strokeScale = 1 / Math.pow(z, 0.62);

    ctx.save();
    if (!sc.isGlobe && z > 1.001) {
      // Keep the active vehicle centered with slight downward bias so the top-left HUD card never covers it
      const targetScreenX = W * 0.52;
      const targetScreenY = H * 0.56;
      const tx = targetScreenX - focusX * z;
      const ty = targetScreenY - focusY * z;
      ctx.translate(tx, ty);
      ctx.scale(z, z);
    }

    ctx.drawImage(sc.base, 0, 0);

    if (sc.dayNightActive) {
      drawDayNightTerminator(ctx, sc.proj, T, simDate, sc.isGlobe);
    }

    legStates.forEach(({ leg, local, drawn }) => {
      strokeLeg(ctx, leg.pts, leg.mode, T.route, 0.25, 5 * strokeScale, false, strokeScale);
      if (local <= 0) return;
      strokeLeg(ctx, drawn, leg.mode, T.route, 1, 8.5 * strokeScale, true, strokeScale);
    });

    sc.stops.forEach((s, i) => {
      if (sc.isGlobe && !isVisibleOnGlobe(sc.geoPts[i], sc.proj)) return;
      const arriveAt = i === 0 ? 0 : sc.legs[i - 1].end;
      const alpha = i === 0 ? clamp01(p / INTRO) : clamp01((rp - (arriveAt - 0.03)) / 0.03);
      const burst = i === 0 ? 0 : clamp01((rp - arriveAt) / 0.06);
      drawStop(ctx, sc.pts[i], s, T, alpha, i === 0 || i === sc.stops.length - 1, burst, sc.showFlags, uiScale);
    });

    if (head && head.pts.length) {
      const lastGeo = activeLeg?.geoCoords?.[Math.min(activeLeg.geoCoords.length - 1, head.pts.length - 1)];
      if (!sc.isGlobe || !lastGeo || isVisibleOnGlobe(lastGeo, sc.proj)) {
        drawVehicle(ctx, head, T, p, uiScale);
      }
    }
    ctx.restore();

    const scheduleLine =
      sc.showFlightTimes && activeLeg && activeLeg.mode === "flight"
        ? formatFlightScheduleBadge(activeLeg)
        : "";
    drawCard(ctx, sc, T, kmDone, active, p, scheduleLine);
    ctx.restore();
  }

  function render() {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (scene) {
      drawFrame(ctx, scene, progress);
      return;
    }
    ctx.save();
    ctx.fillStyle = "#0B1120";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#94A3B8";
    ctx.font = `700 40px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(placeholderMsg, W / 2, H / 2);
    ctx.restore();
  }

  async function rebuild() {
    const token = ++buildToken;
    const stops = rm().stops.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lon));
    if (stops.length < 2) {
      scene = null;
      placeholderMsg = "Add at least two stops to draw your route.";
      render();
      return;
    }
    try {
      await ensureMapData();
    } catch (err) {
      if (token !== buildToken) return;
      scene = null;
      placeholderMsg = navigator.onLine
        ? err.message
        : "The map downloads the first time you're online—then it works offline.";
      render();
      return;
    }
    if (token !== buildToken) return;

    scene = buildScene();
    if (!playing) progress = 1;
    syncScrub();
    render();

    const tasks = [hydrateRoadLegs(stops)];
    if (rm().showFlags) tasks.push(hydrateStopCountries(stops));
    const [fetchedRoads, fetchedCountries] = await Promise.all(tasks);
    if (token !== buildToken) return;
    if (fetchedRoads || fetchedCountries) {
      scene = buildScene();
      render();
    }
  }

  // ---------- Playback & export ----------
  function syncScrub() {
    const s = $("rm-scrub");
    if (s) s.value = String(Math.round(progress * 1000));
  }

  function setPlayLabel() {
    const b = $("rm-play");
    if (b) b.textContent = playing ? "■ Stop" : "▶ Play";
  }

  function stopPlayback() {
    playing = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    const f = finish;
    finish = null;
    setPlayLabel();
    if (f) f();
  }

  function runTimeline(leadMs, tailMs) {
    stopPlayback();
    return new Promise((resolve) => {
      const dur = (Number(rm().duration) || 8) * 1000;
      const total = leadMs + dur + tailMs;
      const t0 = performance.now();
      playing = true;
      finish = resolve;
      setPlayLabel();
      const step = (now) => {
        if (!playing) return;
        const el = now - t0;
        progress = clamp01((el - leadMs) / dur);
        render();
        syncScrub();
        if (el < total) rafId = requestAnimationFrame(step);
        else stopPlayback();
      };
      rafId = requestAnimationFrame(step);
    });
  }

  function slug() {
    const r = rm();
    const base = r.title || r.stops.map((s) => s.name).join("-") || "route";
    return base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "route";
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function exportPng() {
    if (!scene) return;
    canvas.toBlob((b) => b && download(b, `route-map-${slug()}.png`), "image/png");
  }

  async function exportVideo() {
    if (!scene || busy) return;
    const types = ["video/mp4;codecs=avc1.640028", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
    const mime = window.MediaRecorder && types.find((t) => MediaRecorder.isTypeSupported(t));
    if (!mime || !canvas.captureStream) {
      alert("This browser can't record video. Use Chrome, Edge or Safari, or export a PNG instead.");
      return;
    }
    const secs = (Number(rm().duration) || 8) + 2;
    setBusy(true, `Recording a ${secs}-second clip—keep this tab open and visible...`);
    try {
      const stream = canvas.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 16000000 });
      const chunks = [];
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size) chunks.push(e.data);
      };
      const stopped = new Promise((res) => (rec.onstop = res));
      progress = 0;
      render();
      rec.start(250);
      await runTimeline(400, 1200);
      rec.stop();
      await stopped;
      stream.getTracks().forEach((t) => t.stop());
      const ext = mime.startsWith("video/mp4") ? "mp4" : "webm";
      download(new Blob(chunks, { type: mime.split(";")[0] }), `route-map-${slug()}.${ext}`);
      setStatus(
        ext === "mp4"
          ? "Saved as MP4—drop it straight onto your timeline."
          : "Saved as WebM. If your editor won't import it, convert it to MP4 with HandBrake (free)."
      );
    } catch (err) {
      setStatus(`Recording failed: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  // ---------- UI ----------
  function setStatus(msg) {
    const el = $("rm-status");
    if (el) el.textContent = msg || "";
  }

  function setBusy(on, msg) {
    busy = on;
    ["rm-add-btn", "rm-ledger-btn", "rm-play", "rm-png", "rm-video", "rm-scrub"].forEach((id) => {
      const el = $(id);
      if (el) el.disabled = on;
    });
    if (msg) setStatus(msg);
  }

  function renderStopsList() {
    const el = $("rm-stops");
    if (!el) return;
    const r = rm();
    if (!r.stops.length) {
      el.innerHTML = `<p class="text-xs text-stone-400 py-3 text-center">No stops yet. Add places above or pull them from your Field Ledger.</p>`;
      return;
    }
    el.innerHTML = r.stops
      .map((s, i) => {
        const flagBadge =
          r.showFlags && normCode(s.country)
            ? `<span class="mr-1" title="${esc(normCode(s.country))}">${codeToEmoji(s.country)}</span>`
            : "";
        const modeControl =
          i < r.stops.length - 1
            ? `<select data-rm-mode="${i}" class="bg-white border border-stone-300 rounded-lg px-2 py-1 text-xs font-semibold text-stone-800">${Object.entries(
                MODES
              )
                .map(([k, v]) => `<option value="${k}" ${s.mode === k ? "selected" : ""}>${v}</option>`)
                .join("")}</select>`
            : `<span class="text-[11px] font-bold text-emerald-700 px-2">Finish</span>`;

        const flightTimeRow =
          r.showFlightTimes && s.mode === "flight"
            ? `
          <div class="w-full pt-2 mt-1 border-t border-stone-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            <label class="flex flex-col gap-0.5 text-stone-500 font-semibold">
              <span>Local Depart</span>
              <input type="datetime-local" data-rm-dep="${i}" value="${esc(s.departAt || "")}" class="bg-white border border-stone-300 rounded-lg px-2 py-1 text-[11px] text-stone-900" />
            </label>
            <label class="flex flex-col gap-0.5 text-stone-500 font-semibold">
              <span>Local Arrive</span>
              <input type="datetime-local" data-rm-arr="${i}" value="${esc(s.arriveAt || "")}" class="bg-white border border-stone-300 rounded-lg px-2 py-1 text-[11px] text-stone-900" />
            </label>
          </div>`
            : "";

        return `
      <div class="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 flex flex-wrap items-center gap-2">
        <span class="w-6 h-6 rounded-lg bg-stone-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0">${i + 1}</span>
        <div class="min-w-0 flex-1">
          <div class="text-sm font-bold text-stone-900 truncate">${flagBadge}${esc(s.name)}</div>
          <div class="text-[10px] font-mono text-stone-400">${Number(s.lat).toFixed(3)}, ${Number(s.lon).toFixed(3)}${normCode(s.country) ? ` • ${esc(normCode(s.country))}` : ""}</div>
        </div>
        ${modeControl}
        <button type="button" data-rm-up="${i}" title="Move up" class="text-stone-400 hover:text-stone-900 px-1 cursor-pointer">↑</button>
        <button type="button" data-rm-del="${i}" title="Remove" class="text-stone-400 hover:text-red-600 px-1 cursor-pointer">✕</button>
        ${flightTimeRow}
      </div>`;
      })
      .join("");
  }

  function syncControls() {
    const r = rm();
    const themeKey = THEMES[r.theme] ? r.theme : "atlas";
    const supportsDn = Boolean(THEMES[themeKey]?.supportsDayNight);
    if ($("rm-title")) $("rm-title").value = r.title || "";
    if ($("rm-theme")) $("rm-theme").value = themeKey;
    if ($("rm-view-mode")) $("rm-view-mode").value = r.viewMode || "auto";
    if ($("rm-duration")) $("rm-duration").value = String(r.duration || 8);
    if ($("rm-flags")) $("rm-flags").checked = Boolean(r.showFlags);
    if ($("rm-flight-times")) $("rm-flight-times").checked = Boolean(r.showFlightTimes);
    if ($("rm-day-night")) {
      $("rm-day-night").checked = Boolean(r.showDayNight && supportsDn);
      $("rm-day-night").disabled = !supportsDn;
    }
    if ($("rm-day-night-hint")) {
      $("rm-day-night-hint").textContent = supportsDn
        ? "Moves solar shadow across timezones"
        : "Not used on flat/neon themes (try Sunset, Mint, Blueprint, Parchment, Dark or Light)";
    }
  }

  function refresh() {
    syncControls();
    renderStopsList();
    rebuild();
  }

  async function addStops(text) {
    const raw = String(text || "").trim();
    if (!raw || busy) return;
    const r = rm();
    const m = raw.match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*(.*)$/);
    if (m) {
      const lat = Number(m[1]);
      const lon = Number(m[2]);
      if (Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        setStatus("Those coordinates are out of range.");
        return;
      }
      r.stops.push({
        name: m[3].trim() || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
        country: "", departAt: "", arriveAt: "", lat, lon, mode: "flight"
      });
      $("rm-add-input").value = "";
      save();
      return;
    }
    const places = raw.split(/\s*(?:→|->|>|;|\n)\s*/).map((s) => s.trim()).filter(Boolean);
    if (!navigator.onLine) {
      setStatus("Finding a new place needs signal. Offline, type coordinates instead, e.g. 42.6977, 23.3219 Sofia");
      return;
    }
    setBusy(true, `Locating ${places.length} place(s)...`);
    try {
      const data = await postJson("/api/route-map", { action: "geocode", places });
      rm().stops.push(...data.stops.map((s) => ({ ...s, departAt: "", arriveAt: "" })));
      $("rm-add-input").value = "";
      save();
      setStatus(`Added ${data.stops.length} stop(s). Check each leg's transport type.`);
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function pullFromLedger() {
    if (busy) return;
    const entries = ledgerState.entries || [];
    const notes = ledgerState.notes || [];
    if (!entries.length && !notes.length) {
      setStatus("Log some route stops in the Field Ledger (tab 4) first.");
      return;
    }
    if (rm().stops.length && !confirm("Replace your current stops with the route from your ledger?")) return;
    setBusy(true, "Reading your ledger and plotting the route...");
    try {
      const data = await postJson("/api/route-map", {
        action: "from-ledger",
        entries: entries.map(({ category, label, route, time }) => ({ category, label, route, time })),
        notes: notes.map(({ place, text, time }) => ({ place, text, time }))
      });
      rm().stops = data.stops.map((s) => ({ ...s, departAt: "", arriveAt: "" }));
      save();
      setStatus(`Plotted ${data.stops.length} stops from your ledger.`);
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }

  const CARD_HTML = `
<div id="route-map-card" class="atelier-card p-5 sm:p-6 rounded-2xl space-y-5 border-2 border-sky-500/20">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div>
      <div class="flex items-center gap-2">
        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-sky-50 text-sky-700 border border-sky-200">1920×1080 Clip</span>
        <h3 class="text-base font-extrabold text-stone-900">Animated Route Map</h3>
      </div>
      <p class="text-xs text-stone-500 mt-1">Deep zoom for short legs &amp; wide zoom for flights, 3D globe mode for circumnavigations, Google car routing, flags, flight times &amp; day/night shadow.</p>
    </div>
    <button type="button" id="rm-ledger-btn" class="bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-xs transition cursor-pointer shrink-0">✨ Pull Route from Ledger</button>
  </div>

  <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
    <div class="lg:col-span-5 space-y-4">
      <form id="rm-add-form" class="flex gap-2">
        <input id="rm-add-input" type="text" placeholder="e.g. LGW → SOF → Plovdiv" class="flex-1 min-w-0 bg-stone-50 border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm text-stone-900 placeholder-stone-400 focus:bg-white focus:outline-none focus:border-sky-600" />
        <button type="submit" id="rm-add-btn" class="bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer shrink-0">+ Add</button>
      </form>
      <p class="text-[11px] text-stone-400 -mt-2">Airport codes, cities or stations. Offline, type coordinates: <span class="font-mono">42.6977, 23.3219 Sofia</span></p>

      <div id="rm-stops" class="space-y-2"></div>

      <div class="grid grid-cols-2 gap-2.5 pt-3 border-t border-stone-100">
        <div class="col-span-2">
          <label class="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">Map Title (optional)</label>
          <input id="rm-title" type="text" placeholder="Defaults to first → last stop" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:bg-white focus:outline-none focus:border-sky-600" />
        </div>
        <div>
          <label class="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">Map Style</label>
          <select id="rm-theme" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold text-stone-900">
            <option value="atlas">🌈 Colourful Atlas</option>
            <option value="arcade">🕹️ Arcade Transit</option>
            <option value="sunset">🌅 Sunset Golden Hour</option>
            <option value="mint">🌿 Mint &amp; Coral Editorial</option>
            <option value="blueprint">📐 Explorer Blueprint</option>
            <option value="parchment">🗺️ Vintage Parchment</option>
            <option value="neon">⚡ Neon Night</option>
            <option value="dark">🌙 Classic Night</option>
            <option value="light">☀️ Classic Daylight</option>
          </select>
        </div>
        <div>
          <label class="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">Projection</label>
          <select id="rm-view-mode" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold text-stone-900">
            <option value="auto">✨ Auto (Globe on Long/RTW)</option>
            <option value="flat">🗺️ Flat World Map</option>
            <option value="globe">🌍 3D Globe Sphere</option>
          </select>
        </div>
        <div>
          <label class="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">Clip Length</label>
          <select id="rm-duration" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold text-stone-900">
            <option value="6">6 seconds</option>
            <option value="8">8 seconds</option>
            <option value="12">12 seconds</option>
            <option value="16">16 seconds</option>
          </select>
        </div>
        <div class="flex items-end pb-1">
          <label class="inline-flex items-center gap-2 cursor-pointer select-none">
            <input id="rm-flags" type="checkbox" checked class="w-4 h-4 rounded border-stone-300 text-sky-600 focus:ring-sky-500 cursor-pointer" />
            <span class="text-xs font-bold text-stone-700">🏳️ Country flags</span>
          </label>
        </div>
        <div class="col-span-2 space-y-1.5 pt-1">
          <label class="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <input id="rm-flight-times" type="checkbox" class="w-4 h-4 rounded border-stone-300 text-sky-600 focus:ring-sky-500 cursor-pointer" />
            <span class="text-xs font-bold text-stone-700">🕒 Show local flight departure &amp; arrival times/dates</span>
          </label>
          <div>
            <label class="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input id="rm-day-night" type="checkbox" checked class="w-4 h-4 rounded border-stone-300 text-sky-600 focus:ring-sky-500 cursor-pointer" />
              <span class="text-xs font-bold text-stone-700">🌓 Impose day &amp; night across timezones</span>
            </label>
            <p id="rm-day-night-hint" class="text-[10px] text-stone-400 pl-6 mt-0.5"></p>
          </div>
        </div>
      </div>
    </div>

    <div class="lg:col-span-7 space-y-3">
      <div class="rounded-2xl overflow-hidden border border-stone-300 bg-stone-900">
        <canvas id="rm-canvas" width="1920" height="1080" class="w-full h-auto block"></canvas>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" id="rm-play" class="bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer">▶ Play</button>
        <input id="rm-scrub" type="range" min="0" max="1000" value="1000" class="flex-1 min-w-[120px] accent-sky-600 cursor-pointer" />
        <button type="button" id="rm-png" class="bg-stone-100 hover:bg-stone-200 disabled:opacity-50 text-stone-800 text-xs font-bold px-3.5 py-2.5 rounded-xl border border-stone-300 transition cursor-pointer">↓ PNG (this frame)</button>
        <button type="button" id="rm-video" class="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-xs transition cursor-pointer">🎬 Export Video Clip</button>
      </div>
      <p id="rm-status" class="text-xs font-medium text-stone-500 min-h-[1rem]"></p>
    </div>
  </div>
</div>`;

  function init() {
    const view = $("view-edit");
    if (!view || $("route-map-card")) return;
    const holder = document.createElement("div");
    holder.innerHTML = CARD_HTML.trim();
    const card = holder.firstElementChild;
    if (view.firstElementChild) view.firstElementChild.after(card);
    else view.appendChild(card);

    canvas = $("rm-canvas");

    $("rm-add-form").addEventListener("submit", (e) => {
      e.preventDefault();
      addStops($("rm-add-input").value);
    });
    $("rm-ledger-btn").addEventListener("click", pullFromLedger);

    $("rm-stops").addEventListener("change", (e) => {
      const r = rm();
      if (e.target.dataset.rmMode !== undefined) {
        const stop = r.stops[Number(e.target.dataset.rmMode)];
        if (stop) {
          stop.mode = e.target.value;
          save();
        }
      } else if (e.target.dataset.rmDep !== undefined) {
        const stop = r.stops[Number(e.target.dataset.rmDep)];
        if (stop) {
          stop.departAt = e.target.value;
          save();
        }
      } else if (e.target.dataset.rmArr !== undefined) {
        const stop = r.stops[Number(e.target.dataset.rmArr)];
        if (stop) {
          stop.arriveAt = e.target.value;
          save();
        }
      }
    });
    $("rm-stops").addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn || busy) return;
      const r = rm();
      if (btn.dataset.rmUp !== undefined) {
        const i = Number(btn.dataset.rmUp);
        if (i > 0) [r.stops[i - 1], r.stops[i]] = [r.stops[i], r.stops[i - 1]];
        save();
      } else if (btn.dataset.rmDel !== undefined) {
        r.stops.splice(Number(btn.dataset.rmDel), 1);
        save();
      }
    });

    $("rm-title").addEventListener("change", (e) => {
      rm().title = e.target.value.trim();
      save();
    });
    $("rm-theme").addEventListener("change", (e) => {
      rm().theme = e.target.value;
      syncControls();
      save();
    });
    $("rm-view-mode").addEventListener("change", (e) => {
      rm().viewMode = e.target.value;
      save();
    });
    $("rm-duration").addEventListener("change", (e) => {
      rm().duration = Number(e.target.value) || 8;
      save();
    });
    $("rm-flags").addEventListener("change", (e) => {
      rm().showFlags = Boolean(e.target.checked);
      save();
    });
    $("rm-flight-times").addEventListener("change", (e) => {
      rm().showFlightTimes = Boolean(e.target.checked);
      save();
    });
    $("rm-day-night").addEventListener("change", (e) => {
      rm().showDayNight = Boolean(e.target.checked);
      save();
    });

    $("rm-play").addEventListener("click", () => {
      if (playing) stopPlayback();
      else if (scene) runTimeline(0, 0);
    });
    $("rm-scrub").addEventListener("input", (e) => {
      stopPlayback();
      progress = Number(e.target.value) / 1000;
      render();
    });
    $("rm-png").addEventListener("click", exportPng);
    $("rm-video").addEventListener("click", exportVideo);

    const original = window.renderLedgerUI;
    if (typeof original === "function") {
      window.renderLedgerUI = function (...args) {
        const out = original.apply(this, args);
        refresh();
        return out;
      };
    }

    refresh();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
