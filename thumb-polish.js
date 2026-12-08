// Travel Studio — exact thumbnail text, accurate rating badges and stronger host likeness
(() => {
  const OUT_W = 1280;
  const OUT_H = 720;
  const HOST_PHOTOS = ["./Craig.jpg", "./Craig-2.jpg", "./Craig-3.jpg"];
  const FONT_URL = "https://fonts.googleapis.com/css2?family=Anton&display=swap";
  const HERO_FONT = "Anton, Impact, 'Arial Narrow', sans-serif";
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------- Settings ----------
  function loadSettings() {
    let s = {};
    try {
      s = JSON.parse(localStorage.getItem("thumb_polish") || "{}");
    } catch {}
    return { exact: s.exact !== false, side: s.side === "left" ? "left" : "right" };
  }

  function saveSettings() {
    try {
      localStorage.setItem(
        "thumb_polish",
        JSON.stringify({ exact: $("tp-exact").checked, side: $("tp-side").value })
      );
    } catch {}
  }

  function currentSettings() {
    return {
      exact: $("tp-exact") ? $("tp-exact").checked : true,
      side: $("tp-side") && $("tp-side").value === "left" ? "left" : "right",
      rating: $("tp-rating") ? $("tp-rating").value : "",
      ratingLabel: (($("tp-label") && $("tp-label").value) || "STARS").trim().toUpperCase().slice(0, 10)
    };
  }

  // ---------- Fonts ----------
  let fontReady = null;
  function ensureFont() {
    if (!fontReady) {
      fontReady = (async () => {
        let link = document.querySelector("link[data-tp-font]");
        if (!link) {
          link = document.createElement("link");
          link.rel = "stylesheet";
          link.href = FONT_URL;
          link.dataset.tpFont = "1";
          await new Promise((res) => {
            link.onload = res;
            link.onerror = res;
            document.head.appendChild(link);
            setTimeout(res, 4000);
          });
        }
        try {
          await Promise.race([document.fonts.load(`400 120px Anton`), sleep(4000)]);
        } catch {}
      })();
    }
    return fontReady;
  }

  // ---------- Host photos ----------
  async function toBase64(blob) {
    if (typeof blobToResizedBase64 === "function") return blobToResizedBase64(blob, 1536);
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve({ mimeType: blob.type || "image/jpeg", data: String(r.result).split(",")[1] });
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  }

  async function loadHostPhotos() {
    const out = [];
    for (const src of HOST_PHOTOS) {
      try {
        const res = await fetch(src, { cache: "no-cache" });
        if (!res.ok) continue;
        if (!(res.headers.get("content-type") || "").startsWith("image/")) continue;
        out.push(await toBase64(await res.blob()));
      } catch {}
    }
    return out;
  }

  async function checkHostPhotos() {
    let found = 0;
    for (const src of HOST_PHOTOS) {
      try {
        const r = await fetch(src, { method: "HEAD", cache: "no-cache" });
        if (r.ok && (r.headers.get("content-type") || "").startsWith("image/")) found++;
      } catch {}
    }
    const sub = $("host-subtext");
    if (sub && found > 0) {
      sub.textContent =
        found >= 2
          ? `Using ${found} host photos for likeness`
          : "1 host photo—add Craig-2.jpg & Craig-3.jpg for a stronger likeness";
    }
  }

  // Replaces the app's reference-photo collector: all host photos first, then any extra uploads.
  window.collectReferenceImages = async function () {
    const hosts = await loadHostPhotos();
    const input = $("thumb-refs");
    const uploads = await Promise.all(Array.from(input ? input.files : []).slice(0, 3).map(toBase64));
    return [...hosts, ...uploads].slice(0, 3);
  };

  // ---------- Drawing ----------
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Couldn't read the generated image."));
      img.src = src;
    });
  }

  function drawHeroText(ctx, text, side) {
    const words = text.split(/\s+/).filter(Boolean);
    if (!words.length) return 0;
    const maxW = OUT_W * 0.5;
    const maxH = OUT_H * 0.46;

    // Try 1 line and every 2-line split; keep whichever allows the biggest type.
    const candidates = [[words.join(" ")]];
    for (let i = 1; i < words.length; i++) {
      candidates.push([words.slice(0, i).join(" "), words.slice(i).join(" ")]);
    }
    let best = null;
    for (const lines of candidates) {
      const probe = 200;
      ctx.font = `400 ${probe}px ${HERO_FONT}`;
      const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
      const size = Math.min(probe * (maxW / widest), maxH / (lines.length * 1.02), 210);
      if (!best || size > best.size) best = { lines, size };
    }

    const { lines, size } = best;
    const lineH = size * 1.02;
    const pad = 44;
    const top = 34;
    const x = side === "right" ? OUT_W - pad : pad;

    ctx.save();
    ctx.font = `400 ${size}px ${HERO_FONT}`;
    ctx.textAlign = side === "right" ? "right" : "left";
    ctx.textBaseline = "top";
    ctx.lineJoin = "round";
    lines.forEach((line, i) => {
      const y = top + i * lineH;
      ctx.shadowColor = "rgba(0,0,0,0.55)";
      ctx.shadowBlur = size * 0.12;
      ctx.shadowOffsetY = size * 0.04;
      ctx.lineWidth = size * 0.14;
      ctx.strokeStyle = "#0A0A0A";
      ctx.strokeText(line, x, y);
      ctx.shadowColor = "transparent";
      ctx.fillStyle = lines.length > 1 && i === lines.length - 1 ? "#FFD60A" : "#FFFFFF";
      ctx.fillText(line, x, y);
    });
    ctx.restore();
    return top + lines.length * lineH;
  }

  function starPath(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.45;
      ctx.lineTo(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad);
    }
    ctx.closePath();
  }

  function drawStar(ctx, x, y, r, fill) {
    starPath(ctx, x, y, r);
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fill();
    if (fill > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - r, y - r, 2 * r * fill, 2 * r);
      ctx.clip();
      starPath(ctx, x, y, r);
      ctx.fillStyle = "#FFD60A";
      ctx.fill();
      ctx.restore();
    }
  }

  function parseRating(value) {
    if (value === "" || value === null || value === undefined) return null;
    const n = Number(value);
    if (!Number.isFinite(n)) return null;
    return Math.round(Math.min(5, Math.max(0, n)) * 2) / 2;
  }

  function drawRatingBadge(ctx, rating, label, side, textBottom) {
    const R = 92;
    const cx = side === "right" ? OUT_W - 44 - R : 44 + R;
    let cy = Math.max(textBottom + R + 16, R + 30);
    cy = Math.min(cy, OUT_H - 90 - R); // keep clear of YouTube's timestamp corner

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = "#E8B931";
    ctx.fill();
    ctx.shadowColor = "transparent";

    const g = ctx.createRadialGradient(cx, cy - 20, 10, cx, cy, R - 8);
    g.addColorStop(0, "#C8102E");
    g.addColorStop(1, "#7A0A1C");
    ctx.beginPath();
    ctx.arc(cx, cy, R - 8, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();

    const number = rating % 1 === 0 ? String(rating) : rating.toFixed(1);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `400 74px ${HERO_FONT}`;
    ctx.fillText(number, cx, cy - 24);
    ctx.fillStyle = "#FFD60A";
    ctx.font = `800 20px 'Plus Jakarta Sans', sans-serif`;
    ctx.fillText(label, cx, cy + 22);

    const r = 11;
    const gap = 26;
    const startX = cx - gap * 2;
    for (let i = 0; i < 5; i++) {
      drawStar(ctx, startX + i * gap, cy + 54, r, Math.min(1, Math.max(0, rating - i)));
    }
    ctx.restore();
  }

  async function compose(src, heroText, s) {
    await ensureFont();
    const img = await loadImage(src);
    const c = document.createElement("canvas");
    c.width = OUT_W;
    c.height = OUT_H;
    const ctx = c.getContext("2d");
    const scale = Math.max(OUT_W / img.naturalWidth, OUT_H / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (OUT_W - dw) / 2, (OUT_H - dh) / 2, dw, dh);

    const textBottom = heroText ? drawHeroText(ctx, heroText.toUpperCase(), s.side) : 0;
    const rating = parseRating(s.rating);
    if (rating !== null) drawRatingBadge(ctx, rating, s.ratingLabel || "STARS", s.side, textBottom);
    return c.toDataURL("image/png");
  }

  // ---------- Hook into the app's thumbnail requests ----------
  const originalPostJson = window.postJson;
  if (typeof originalPostJson === "function") {
    window.postJson = async function (url, payload, ...rest) {
      if (url !== "/api/thumbnail" || !payload || payload.__polished) {
        return originalPostJson(url, payload, ...rest);
      }
      const s = currentSettings();
      if (!s.exact) {
        return originalPostJson(url, { ...payload, __polished: true }, ...rest);
      }
      const heroText = String(payload.textOverlay || "").trim();
      const data = await originalPostJson(
        url,
        {
          ...payload,
          textOverlay: "",
          cleanPlate: true,
          subjectSide: s.side === "right" ? "left" : "right",
          __polished: true
        },
        ...rest
      );
      if (!data || !data.image) return data;
      return { ...data, image: await compose(data.image, heroText, s) };
    };
  }

  // ---------- UI ----------
  const HTML = `
<div id="thumb-polish" class="p-3.5 rounded-xl bg-stone-50 border border-stone-200/90 space-y-3">
  <div class="flex items-center justify-between gap-2">
    <span class="text-xs font-bold text-stone-500 uppercase tracking-wider">Text &amp; Badge Accuracy</span>
    <label class="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
      <input id="tp-exact" type="checkbox" class="w-4 h-4 accent-red-600" /> App-drawn (exact)
    </label>
  </div>
  <div class="grid grid-cols-3 gap-2">
    <div>
      <label class="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">Text Side</label>
      <select id="tp-side" class="w-full bg-white border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-semibold text-stone-900">
        <option value="right">Right</option>
        <option value="left">Left</option>
      </select>
    </div>
    <div>
      <label class="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">Rating Badge</label>
      <input id="tp-rating" type="number" min="0" max="5" step="0.5" placeholder="e.g. 1.5" class="w-full bg-white border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-bold text-stone-900" />
    </div>
    <div>
      <label class="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">Badge Label</label>
      <input id="tp-label" type="text" value="STARS" maxlength="10" class="w-full bg-white border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-bold uppercase text-stone-900" />
    </div>
  </div>
  <p class="text-[11px] text-stone-400 leading-relaxed">Exact mode: the AI paints the scene only, then the app adds your hero text and a rating badge with the correct number of stars. Applies to A/B renders too. Leave Rating Badge empty for no badge.</p>
</div>`;

  function init() {
    const btn = $("thumb-btn");
    if (!btn || $("thumb-polish")) return;
    const holder = document.createElement("div");
    holder.innerHTML = HTML.trim();
    btn.before(holder.firstElementChild);

    const s = loadSettings();
    $("tp-exact").checked = s.exact;
    $("tp-side").value = s.side;
    $("tp-exact").addEventListener("change", saveSettings);
    $("tp-side").addEventListener("change", saveSettings);

    ensureFont();
    checkHostPhotos();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
