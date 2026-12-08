// Travel Studio — Animated Route Map (adds a card to the Edit & Publish tab)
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
  const MODES = { flight: "✈️ Flight", rail: "🚆 Rail", road: "🚗 Road", ferry: "⛴️ Ferry", walk: "🚶 Walk" };
  const MODE_WORD = { flight: "FLIGHT", rail: "RAIL", road: "ROAD", ferry: "FERRY", walk: "ON FOOT" };
  const DASH = { flight: [], rail: [22, 12], road: [10, 10], ferry: [2, 12], walk: [2, 9] };
  const FONT = "'Plus Jakarta Sans', system-ui, sans-serif";
  const THEMES = {
    dark: {
      ocean: "#0B1120", land: "#1C2536", border: "rgba(148,163,184,0.28)", vignette: "rgba(0,0,0,0.45)",
      route: "#F43F5E", stopFill: "#0B1120", labelBg: "rgba(15,23,42,0.88)", labelText: "#F8FAFC",
      cardBg: "rgba(15,23,42,0.9)", cardText: "#FFFFFF", cardSub: "#FCD34D", cardMuted: "#CBD5E1"
    },
    light: {
      ocean: "#D6E6F2", land: "#F7F3EA", border: "rgba(87,83,78,0.28)", vignette: "rgba(28,25,23,0.18)",
      route: "#DC2626", stopFill: "#FFFFFF", labelBg: "rgba(28,25,23,0.88)", labelText: "#FFFFFF",
      cardBg: "rgba(28,25,23,0.9)", cardText: "#FFFFFF", cardSub: "#FCD34D", cardMuted: "#D6D3D1"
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
  let borders = null;

  const $ = (id) => document.getElementById(id);
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const esc = (s) => (typeof escapeHtml === "function" ? escapeHtml(s) : String(s ?? ""));

  // ---------- Data (stored inside the project's ledger) ----------
  function rm() {
    if (typeof ledgerState === "undefined") return { stops: [], theme: "dark", duration: 8, title: "" };
    if (!ledgerState.routeMap || typeof ledgerState.routeMap !== "object") {
      ledgerState.routeMap = { stops: [], theme: "dark", duration: 8, title: "" };
    }
    const r = ledgerState.routeMap;
    if (!Array.isArray(r.stops)) r.stops = [];
    return r;
  }

  function save() {
    try {
      localStorage.setItem("active_ledger", JSON.stringify(ledgerState));
    } catch {}
    if (typeof persistPackagingExtras === "function") {
      persistPackagingExtras((pkg) => {
        pkg.ledger = ledgerState;
      });
    }
    renderStopsList();
    rebuild();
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
        borders = topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b);
      })().catch((err) => {
        mapPromise = null;
        throw err;
      });
    }
    return mapPromise;
  }

  // ---------- Geometry ----------
  function polyLen(pts) {
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return len;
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

  function legPoints(a, b, mode, proj) {
    const N = 120;
    if (mode === "flight") {
      const interp = d3.geoInterpolate([a.lon, a.lat], [b.lon, b.lat]);
      let pts = d3.range(N + 1).map((i) => proj(interp(i / N)));
      const [x0, y0] = pts[0];
      const [x1, y1] = pts[N];
      const len = Math.hypot(x1 - x0, y1 - y0) || 1;
      let nx = -(y1 - y0) / len;
      let ny = (x1 - x0) / len;
      if (ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      const lift = Math.min(len * 0.16, 150);
      pts = pts.map(([x, y], i) => {
        const k = Math.sin((Math.PI * i) / N) * lift;
        return [x + nx * k, y + ny * k];
      });
      return pts;
    }
    return d3.range(N + 1).map((i) => {
      const t = i / N;
      return proj([a.lon + (b.lon - a.lon) * t, a.lat + (b.lat - a.lat) * t]);
    });
  }

  function drawBase(proj, T) {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d");
    ctx.fillStyle = T.ocean;
    ctx.fillRect(0, 0, W, H);
    const path = d3.geoPath(proj, ctx);
    ctx.beginPath();
    path(land);
    ctx.fillStyle = T.land;
    ctx.fill();
    ctx.beginPath();
    path(borders);
    ctx.strokeStyle = T.border;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, T.vignette);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    return c;
  }

  function buildScene() {
    const r = rm();
    const raw = r.stops.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lon));
    if (raw.length < 2) return null;

    // Unwrap longitudes so routes across the date line stay continuous.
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

    const lons = stops.map((s) => s.lon);
    const lats = stops.map((s) => s.lat);
    const minLon = Math.min(...lons);
    const maxLon = Math.max(...lons);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const cLon = (minLon + maxLon) / 2;
    const cLat = (minLat + maxLat) / 2;
    const spanLon = Math.min(340, Math.max(maxLon - minLon, 5) * 1.15);
    const spanLat = Math.min(150, Math.max(maxLat - minLat, 3) * 1.15);
    const box = {
      type: "MultiPoint",
      coordinates: [
        [cLon - spanLon / 2, Math.max(-80, cLat - spanLat / 2)],
        [cLon + spanLon / 2, Math.min(80, cLat + spanLat / 2)]
      ]
    };
    const proj = d3.geoMercator().rotate([-cLon, 0]).fitExtent([[200, 300], [W - 200, H - 140]], box);

    const legs = [];
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      const mode = MODES[a.mode] ? a.mode : "flight";
      const pts = legPoints(a, b, mode, proj);
      legs.push({ a, b, mode, pts, len: polyLen(pts), km: d3.geoDistance([a.lon, a.lat], [b.lon, b.lat]) * 6371 });
    }
    const weights = legs.map((l) => Math.max(Math.sqrt(l.len), 10));
    const sum = weights.reduce((x, y) => x + y, 0);
    let acc = 0;
    legs.forEach((l, i) => {
      l.start = acc / sum;
      acc += weights[i];
      l.end = acc / sum;
    });

    const theme = THEMES[r.theme] ? r.theme : "dark";
    return {
      stops,
      pts: stops.map((s) => proj([s.lon, s.lat])),
      legs,
      theme,
      title: r.title || "",
      base: drawBase(proj, THEMES[theme])
    };
  }

  // ---------- Drawing ----------
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function strokeLeg(ctx, pts, mode, color, alpha, width, glow) {
    if (pts.length < 2) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash(DASH[mode] || []);
    if (glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlane(ctx, x, y, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(1.7, 1.7);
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
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.restore();
  }

  function drawVehicle(ctx, head, T) {
    const n = head.pts.length;
    const [x, y] = head.pts[n - 1];
    const [px, py] = head.pts[Math.max(0, n - 3)];
    if (head.mode === "flight") {
      drawPlane(ctx, x, y, Math.atan2(y - py, x - px));
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = T.route;
    ctx.fill();
    ctx.restore();
  }

  function drawStop(ctx, pt, name, T, alpha, major) {
    if (alpha <= 0) return;
    const [x, y] = pt;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, y, major ? 12 : 9, 0, Math.PI * 2);
    ctx.fillStyle = T.stopFill;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = T.route;
    ctx.stroke();

    const label = String(name || "").toUpperCase();
    ctx.font = `800 26px ${FONT}`;
    const bw = ctx.measureText(label).width + 28;
    const bh = 44;
    const bx = Math.min(Math.max(x - bw / 2, 40), W - bw - 40);
    let by = y - bh - 22;
    if (by < 280) by = y + 22;
    rrect(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = T.labelBg;
    ctx.fill();
    ctx.fillStyle = T.labelText;
    ctx.textBaseline = "middle";
    ctx.fillText(label, bx + 14, by + bh / 2 + 1);
    ctx.restore();
  }

  function drawCard(ctx, sc, T, kmDone, active, p) {
    const alpha = clamp01(p / INTRO);
    if (alpha <= 0) return;
    const first = sc.stops[0].name;
    const last = sc.stops[sc.stops.length - 1].name;
    const title = (sc.title || `${first} → ${last}`).toUpperCase();
    const sub =
      active >= 0
        ? `${MODE_WORD[sc.legs[active].mode]}  •  ${sc.legs[active].a.name} → ${sc.legs[active].b.name}`.toUpperCase()
        : `${sc.legs.length} ${sc.legs.length === 1 ? "LEG" : "LEGS"}  •  ${sc.stops.length} STOPS`;
    const km = Math.round(kmDone);
    const mi = Math.round(kmDone * 0.621371);
    const dist = `${km.toLocaleString("en-GB")} KM  •  ${mi.toLocaleString("en-GB")} MI`;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 54px ${FONT}`;
    const tw = ctx.measureText(title).width;
    ctx.font = `700 24px ${FONT}`;
    const sw = Math.max(ctx.measureText(sub).width, ctx.measureText(dist).width);
    const x = 80;
    const y = 70;
    const w = Math.min(W - 160, Math.max(tw, sw) + 96);
    const h = 186;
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
    ctx.restore();
  }

  function drawFrame(ctx, sc, p) {
    const T = THEMES[sc.theme];
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    const z = 1 + 0.06 * ease(p);
    ctx.translate(W / 2, H / 2);
    ctx.scale(z, z);
    ctx.translate(-W / 2, -H / 2);
    ctx.drawImage(sc.base, 0, 0);

    const rp = clamp01((p - INTRO) / (1 - INTRO - OUTRO));
    let head = null;
    let kmDone = 0;
    let active = -1;
    sc.legs.forEach((leg, i) => {
      strokeLeg(ctx, leg.pts, leg.mode, T.route, 0.25, 5, false);
      const local = clamp01((rp - leg.start) / Math.max(1e-6, leg.end - leg.start));
      if (local <= 0) return;
      const f = ease(local);
      const drawn = partial(leg.pts, f);
      strokeLeg(ctx, drawn, leg.mode, T.route, 1, 8, true);
      kmDone += leg.km * f;
      if (local < 1) {
        head = { pts: drawn, mode: leg.mode };
        active = i;
      }
    });

    sc.stops.forEach((s, i) => {
      const alpha = i === 0 ? clamp01(p / INTRO) : clamp01((rp - (sc.legs[i - 1].end - 0.03)) / 0.03);
      drawStop(ctx, sc.pts[i], s.name, T, alpha, i === 0 || i === sc.stops.length - 1);
    });
    if (head) drawVehicle(ctx, head, T);
    ctx.restore();
    drawCard(ctx, sc, T, kmDone, active, p);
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
    if (rm().stops.length < 2) {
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
        const modeControl =
          i < r.stops.length - 1
            ? `<select data-rm-mode="${i}" class="bg-white border border-stone-300 rounded-lg px-2 py-1 text-xs font-semibold text-stone-800">${Object.entries(
                MODES
              )
                .map(([k, v]) => `<option value="${k}" ${s.mode === k ? "selected" : ""}>${v}</option>`)
                .join("")}</select>`
            : `<span class="text-[11px] font-bold text-emerald-700 px-2">Finish</span>`;
        return `
      <div class="flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2">
        <span class="w-6 h-6 rounded-lg bg-stone-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0">${i + 1}</span>
        <div class="min-w-0 flex-1">
          <div class="text-sm font-bold text-stone-900 truncate">${esc(s.name)}</div>
          <div class="text-[10px] font-mono text-stone-400">${Number(s.lat).toFixed(3)}, ${Number(s.lon).toFixed(3)}</div>
        </div>
        ${modeControl}
        <button type="button" data-rm-up="${i}" title="Move up" class="text-stone-400 hover:text-stone-900 px-1 cursor-pointer">↑</button>
        <button type="button" data-rm-del="${i}" title="Remove" class="text-stone-400 hover:text-red-600 px-1 cursor-pointer">✕</button>
      </div>`;
      })
      .join("");
  }

  function syncControls() {
    const r = rm();
    if ($("rm-title")) $("rm-title").value = r.title || "";
    if ($("rm-theme")) $("rm-theme").value = THEMES[r.theme] ? r.theme : "dark";
    if ($("rm-duration")) $("rm-duration").value = String(r.duration || 8);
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
      r.stops.push({ name: m[3].trim() || `${lat.toFixed(2)}, ${lon.toFixed(2)}`, lat, lon, mode: "flight" });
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
      rm().stops.push(...data.stops);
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
      rm().stops = data.stops;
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
      <p class="text-xs text-stone-500 mt-1">Flight arcs and rail, road or ferry legs on a real map with a live distance counter—export a video clip or PNG for your timeline.</p>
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
          <label class="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">Style</label>
          <select id="rm-theme" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold text-stone-900">
            <option value="dark">🌙 Night</option>
            <option value="light">☀️ Daylight</option>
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
      const i = e.target.dataset.rmMode;
      if (i === undefined) return;
      const stop = rm().stops[Number(i)];
      if (stop) {
        stop.mode = e.target.value;
        save();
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
      save();
    });
    $("rm-duration").addEventListener("change", (e) => {
      rm().duration = Number(e.target.value) || 8;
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

    // Redraw whenever the app reloads the ledger (opening a project, logging a stop, etc.)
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
