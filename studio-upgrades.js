// Travel Studio v2 Upgrades:
// 1. 3-Way A/B/C Test & Compare (YouTube native 3-thumbnail support)
// 2. Version History (Snapshots for Thumbnails & Scripts in Supabase packaging.history)
// 3. Built-in Audio Studio (Gemini TTS Voiceover, ElevenLabs Voice Isolator & Travel SFX)
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    typeof escapeHtml === "function"
      ? escapeHtml(s)
      : String(s ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");

  const getPkg = () => {
    try {
      return JSON.parse(localStorage.getItem("locked_packaging") || "{}");
    } catch {
      return {};
    }
  };

  const setPkg = (pkg) => {
    localStorage.setItem("locked_packaging", JSON.stringify(pkg));
    if (typeof queueActiveProjectSnapshot === "function") queueActiveProjectSnapshot();
  };

  const isCloudProject = () =>
    typeof activeProjectId !== "undefined" &&
    activeProjectId &&
    !String(activeProjectId).startsWith("local-");

  // =========================================================================
  // 1. 3-WAY A/B/C TEST & COMPARE UPGRADE (TAB 2)
  // =========================================================================
  function initAbcUpgrade() {
    const abPanel = $("thumb-ab-panel");
    const cardB = $("ab-card-B");
    if (!abPanel || !cardB || $("ab-card-C")) return;

    if (typeof abImageUrls !== "undefined" && abImageUrls && !("C" in abImageUrls)) {
      abImageUrls.C = null;
    }

    // Upgrade toolbar buttons
    const pitchBBtn = $("ab-pitch-b-btn");
    if (pitchBBtn) {
      pitchBBtn.textContent = "⚡ Pitch Variant B";
      pitchBBtn.setAttribute("onclick", "generateAbChallenger('B')");
      const pitchCBtn = document.createElement("button");
      pitchCBtn.type = "button";
      pitchCBtn.id = "ab-pitch-c-btn";
      pitchCBtn.className =
        "bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-xs transition cursor-pointer";
      pitchCBtn.textContent = "⚡ Pitch Variant C";
      pitchCBtn.setAttribute("onclick", "generateAbChallenger('C')");
      pitchBBtn.insertAdjacentElement("afterend", pitchCBtn);
    }

    const renderBothBtn = $("ab-render-both-btn");
    if (renderBothBtn) {
      renderBothBtn.textContent = "🎬 Render All (A / B / C)";
    }

    // Upgrade Verdict Box to 3 columns
    const verdictBox = $("ab-verdict-box");
    if (verdictBox) {
      const grid = verdictBox.querySelector(".grid");
      if (grid) {
        grid.classList.remove("md:grid-cols-2");
        grid.classList.add("md:grid-cols-3");
        const cWrap = document.createElement("div");
        cWrap.id = "ab-verdict-c-wrap";
        cWrap.className = "hidden bg-white p-4 rounded-xl border border-stone-200 space-y-1.5";
        cWrap.innerHTML = `
          <span class="font-extrabold text-teal-800 uppercase tracking-wider text-[11px]">Variant C Breakdown</span>
          <p id="ab-c-pro" class="text-emerald-800"></p>
          <p id="ab-c-con" class="text-rose-700"></p>
        `;
        grid.appendChild(cWrap);
      }
    }

    // Upgrade cards container to 3 columns on wide screens & append Variant C
    const cardsGrid = cardB.parentElement;
    if (cardsGrid) {
      cardsGrid.classList.remove("xl:grid-cols-2");
      cardsGrid.classList.add("xl:grid-cols-3");

      const cardC = document.createElement("article");
      cardC.id = "ab-card-C";
      cardC.className = "atelier-card rounded-2xl p-5 sm:p-6 space-y-5 border-2 border-stone-200 transition";
      cardC.innerHTML = `
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-xs font-extrabold tracking-wide">VARIANT C</span>
            <span id="ab-strategy-C" class="text-xs font-semibold text-teal-700 truncate max-w-[180px]">Wildcard Hook</span>
          </div>
          <span id="ab-count-C" class="text-xs font-mono font-bold text-emerald-700">0/60</span>
        </div>

        <div class="ab-yt-wrap mx-auto transition-all duration-300">
          <div class="relative aspect-video w-full rounded-xl overflow-hidden bg-stone-100 border border-stone-200 flex items-center justify-center shadow-xs">
            <div id="ab-status-C" class="text-xs text-stone-500 text-center px-6">
              Click <strong class="text-teal-700">⚡ Pitch Variant C</strong> above for a 3rd YouTube Test &amp; Compare angle.
            </div>
            <img id="ab-preview-C" class="hidden w-full h-full object-cover" alt="Variant C Thumbnail" />
            <span class="absolute bottom-2 right-2 bg-black/85 text-white text-[11px] font-bold px-1.5 py-0.5 rounded">14:28</span>
          </div>
          <div class="flex items-start gap-2.5 mt-3 px-0.5">
            <img src="./avatar.png" onerror="this.style.display='none'" class="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0 mt-0.5" alt="Masters on the Move" />
            <div class="min-w-0">
              <h4 id="ab-feed-title-C" class="text-sm font-bold text-stone-900 leading-snug line-clamp-2">Variant C Title Preview</h4>
              <p class="text-[11px] text-stone-500 mt-0.5">Masters on the Move • 142K views • 2 hours ago</p>
            </div>
          </div>
        </div>

        <div class="space-y-3.5 pt-3 border-t border-stone-100">
          <div>
            <label class="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">Video Title C</label>
            <input id="ab-title-C" type="text" oninput="syncAbLivePreview('C')" placeholder="Enter Variant C wildcard title..." class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3.5 py-2 text-sm font-bold text-stone-900 focus:bg-white focus:outline-none focus:border-teal-600" />
          </div>

          <div>
            <label class="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">Thumbnail Scene C</label>
            <textarea id="ab-scene-C" rows="2" placeholder="Describe Variant C contrasting scene..." class="w-full bg-stone-50 border border-stone-300 rounded-xl p-3 text-xs sm:text-sm text-stone-900 focus:bg-white focus:outline-none focus:border-teal-600"></textarea>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label class="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">Overlay Text</label>
              <input id="ab-text-C" type="text" placeholder="e.g. WORTH IT?" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs font-extrabold uppercase text-stone-900 focus:bg-white focus:outline-none focus:border-teal-600" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">Expression</label>
              <input id="ab-emotion-C" type="text" value="sceptical raised eyebrow" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 focus:bg-white focus:outline-none focus:border-teal-600" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">Visual Grade</label>
              <select id="ab-style-C" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-medium text-stone-900 focus:bg-white focus:outline-none focus:border-teal-600">
                <option value="Ultra-Luxury Editorial">Luxury Editorial</option>
                <option value="Blockbuster Travel Documentary">Blockbuster Doc</option>
                <option value="High-Stakes Transit Challenge">Transit Challenge</option>
                <option value="Gritty Budget Survival">Budget Survival</option>
              </select>
            </div>
          </div>
        </div>

        <div class="pt-2 flex flex-wrap items-center gap-2">
          <button type="button" id="ab-render-btn-C" onclick="renderAbVariant('C')" class="bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer">
            Render C
          </button>
          <a id="ab-dl-C" download="variant-c.png" target="_blank" class="hidden bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold px-3 py-2.5 rounded-xl border border-stone-300 transition">
            ↓ PNG
          </a>
          <button type="button" id="ab-crown-C" onclick="crownAbWinner('C')" class="ml-auto bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-xs transition cursor-pointer">
            🏆 Crown Winner &amp; Lock
          </button>
        </div>
      `;
      cardsGrid.appendChild(cardC);
    }

    // Override generateAbChallenger to support both B and C
    window.generateAbChallenger = async function (targetSlot = "B") {
      const slot = String(targetSlot).toUpperCase() === "C" ? "C" : "B";
      const btn = $(slot === "C" ? "ab-pitch-c-btn" : "ab-pitch-b-btn");
      const titleA = $("ab-title-A").value.trim();
      const sceneA = $("ab-scene-A").value.trim();

      if (!titleA && !sceneA) {
        alert("Enter a Title or Scene in Variant A first so the AI can pitch a contrasting challenger.");
        return;
      }

      btn.disabled = true;
      btn.textContent = `⚡ Pitching ${slot}...`;

      try {
        const packaging = getPkg();
        const data = await postJson("/api/ab-test", {
          action: "generate-challenger",
          targetSlot: slot,
          channelBible: localStorage.getItem("channel_bible") || DEFAULT_BIBLE,
          packaging,
          variantA: {
            title: titleA,
            scene: sceneA,
            textOverlay: $("ab-text-A").value,
            emotion: $("ab-emotion-A").value
          },
          variantB: {
            title: $("ab-title-B").value,
            scene: $("ab-scene-B").value,
            textOverlay: $("ab-text-B").value,
            emotion: $("ab-emotion-B").value
          }
        });

        $(`ab-title-${slot}`).value = data.title || "";
        $(`ab-scene-${slot}`).value = data.scene || "";
        $(`ab-text-${slot}`).value = data.textOverlay || "";
        if (data.emotion) $(`ab-emotion-${slot}`).value = data.emotion;
        if (data.angle_strategy) $(`ab-strategy-${slot}`).textContent = data.angle_strategy;
        if (data.stylePreset) {
          const sel = $(`ab-style-${slot}`);
          const match = [...sel.options].find((o) => o.value.toLowerCase() === String(data.stylePreset).toLowerCase());
          if (match) sel.value = match.value;
        }
        syncAbLivePreview(slot);
      } catch (err) {
        alert(`Could not pitch Variant ${slot}: ${err.message}`);
      } finally {
        btn.disabled = false;
        btn.textContent = `⚡ Pitch Variant ${slot}`;
      }
    };

    // Override renderBothAbVariants to render A, B, and (if populated) C
    window.renderBothAbVariants = async function () {
      const slots = ["A", "B", "C"].filter((s) => $(`ab-scene-${s}`)?.value.trim());
      if (slots.length < 2) {
        alert("Fill in Thumbnail Scenes for at least Variant A and Variant B first.");
        return;
      }

      const btn = $("ab-render-both-btn");
      btn.disabled = true;
      btn.textContent = `🎬 Rendering ${slots.join(" / ")}...`;

      try {
        const sharedRefs = await collectReferenceImages();
        await Promise.all(slots.map((s) => renderAbVariant(s, sharedRefs)));
      } finally {
        btn.disabled = false;
        btn.textContent = "🎬 Render All (A / B / C)";
      }
    };

    // Override runAbCritique for 2-way or 3-way A/B/C evaluation
    window.runAbCritique = async function () {
      const titleA = $("ab-title-A").value.trim();
      const titleB = $("ab-title-B").value.trim();
      const titleC = $("ab-title-C")?.value.trim() || "";
      if (!titleA || !titleB) {
        alert("Fill in at least Variant A and Variant B titles/scenes first to run a CTR critique.");
        return;
      }

      const btn = $("ab-critique-btn");
      btn.disabled = true;
      btn.textContent = titleC ? "🧠 Analysing A / B / C..." : "🧠 Analysing Hooks...";

      try {
        const payload = {
          action: "critique",
          channelBible: localStorage.getItem("channel_bible") || DEFAULT_BIBLE,
          variantA: {
            title: titleA,
            scene: $("ab-scene-A").value,
            textOverlay: $("ab-text-A").value,
            emotion: $("ab-emotion-A").value
          },
          variantB: {
            title: titleB,
            scene: $("ab-scene-B").value,
            textOverlay: $("ab-text-B").value,
            emotion: $("ab-emotion-B").value
          }
        };
        if (titleC) {
          payload.variantC = {
            title: titleC,
            scene: $("ab-scene-C").value,
            textOverlay: $("ab-text-C").value,
            emotion: $("ab-emotion-C").value
          };
        }

        const data = await postJson("/api/ab-test", payload);
        const rawW = String(data.predicted_winner || "A").toUpperCase();
        const winner = rawW.includes("C") && titleC ? "C" : rawW.includes("B") ? "B" : "A";

        $("ab-winner-pill").textContent = `Predicted Winner: Variant ${winner}`;
        $("ab-confidence-text").textContent = data.confidence ? `Confidence: ${data.confidence}` : "";
        $("ab-verdict-headline").textContent = data.verdict_headline || "";
        $("ab-a-pro").textContent = `✓ Edge: ${data.variant_a_strength || ""}`;
        $("ab-a-con").textContent = `⚠ Risk: ${data.variant_a_risk || ""}`;
        $("ab-b-pro").textContent = `✓ Edge: ${data.variant_b_strength || ""}`;
        $("ab-b-con").textContent = `⚠ Risk: ${data.variant_b_risk || ""}`;

        const cWrap = $("ab-verdict-c-wrap");
        if (cWrap) {
          if (titleC && (data.variant_c_strength || data.variant_c_risk)) {
            $("ab-c-pro").textContent = `✓ Edge: ${data.variant_c_strength || ""}`;
            $("ab-c-con").textContent = `⚠ Risk: ${data.variant_c_risk || ""}`;
            cWrap.classList.remove("hidden");
          } else {
            cWrap.classList.add("hidden");
          }
        }

        $("ab-synergy-tip").textContent = `💡 Title + Thumbnail Synergy Tip: ${data.synergy_tip || ""}`;
        ["A", "B", "C"].forEach((s) => {
          const card = $(`ab-card-${s}`);
          if (card) card.classList.toggle("border-emerald-500", winner === s);
        });
        $("ab-verdict-box").classList.remove("hidden");
      } catch (err) {
        alert(`CTR Verdict failed: ${err.message}`);
      } finally {
        btn.disabled = false;
        btn.textContent = "🧠 AI CTR Verdict";
      }
    };

    // Override crownAbWinner to support A/B/C + thumbnail history + safe local- ID guard
    window.crownAbWinner = async function (slot) {
      const btn = $(`ab-crown-${slot}`);
      const winTitle = $(`ab-title-${slot}`).value.trim();
      const winScene = $(`ab-scene-${slot}`).value.trim();
      const winText = $(`ab-text-${slot}`).value.trim();

      if (!winTitle) {
        alert(`Enter a Video Title for Variant ${slot} before crowning it as the winner.`);
        return;
      }

      btn.disabled = true;
      btn.textContent = "Saving Winner...";

      try {
        for (const s of ["A", "B", "C"]) {
          if (abImageUrls[s] && abImageUrls[s].startsWith("data:")) {
            const uploaded = await uploadDataUrlToStorage(abImageUrls[s]);
            abImageUrls[s] = uploaded;
            showAbThumbnailPreview(s, uploaded);
          }
        }

        const finalWinUrl = abImageUrls[slot] || null;
        const packaging = getPkg();
        packaging.title = winTitle;
        if (winScene) packaging.thumbnail_visual = winScene;
        packaging.thumbnail_text = winText;
        packaging.ab_test = {
          winner: slot,
          variantB: {
            title: $("ab-title-B").value,
            scene: $("ab-scene-B").value,
            textOverlay: $("ab-text-B").value,
            emotion: $("ab-emotion-B").value,
            strategy: $("ab-strategy-B").textContent,
            imageUrl: abImageUrls.B || null
          },
          variantC: {
            title: $("ab-title-C")?.value || "",
            scene: $("ab-scene-C")?.value || "",
            textOverlay: $("ab-text-C")?.value || "",
            emotion: $("ab-emotion-C")?.value || "",
            strategy: $("ab-strategy-C")?.textContent || "Wildcard Hook",
            imageUrl: abImageUrls.C || null
          }
        };

        if (finalWinUrl) {
          recordThumbSnapshot(packaging, finalWinUrl, `${winTitle} (Variant ${slot})`);
        }
        localStorage.setItem("locked_packaging", JSON.stringify(packaging));

        if (finalWinUrl) {
          localStorage.setItem("active_thumb_url", finalWinUrl);
          showThumbnailPreview(finalWinUrl);
        }

        if (sb && currentUser && navigator.onLine) {
          if (isCloudProject()) {
            const { error } = await sb
              .from("projects")
              .update({
                title: winTitle,
                packaging,
                thumbnail_url: finalWinUrl || localStorage.getItem("active_thumb_url") || null,
                status: finalWinUrl ? "thumbnail_ready" : "packaging",
                updated_at: new Date().toISOString()
              })
              .eq("id", activeProjectId);
            if (error) throw error;
          } else if (!activeProjectId) {
            const { data: newProj, error } = await sb
              .from("projects")
              .insert({
                user_id: currentUser.id,
                title: winTitle,
                category: packaging.category || "Travel Video",
                packaging,
                thumbnail_url: finalWinUrl || null,
                status: finalWinUrl ? "thumbnail_ready" : "packaging"
              })
              .select("id")
              .single();
            if (error) throw error;
            if (newProj) {
              activeProjectId = newProj.id;
              localStorage.setItem("active_project_id", newProj.id);
            }
          } else {
            queueActiveProjectSnapshot();
          }
          await loadProjects();
        } else {
          queueActiveProjectSnapshot();
        }

        renderLockedBanner();
        renderThumbHistoryUI();
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (err) {
        alert(`Could not save winning variant: ${err.message}`);
      } finally {
        btn.disabled = false;
        btn.textContent = "🏆 Crown Winner & Lock";
      }
    };
  }

  // =========================================================================
  // 2. VERSION HISTORY (THUMBNAILS & SCRIPTS IN packaging.history)
  // =========================================================================
  function ensureHistory(pkg) {
    if (!pkg.history || typeof pkg.history !== "object") pkg.history = {};
    if (!Array.isArray(pkg.history.thumbnails)) pkg.history.thumbnails = [];
    if (!Array.isArray(pkg.history.scripts)) pkg.history.scripts = [];
    return pkg.history;
  }

  function recordThumbSnapshot(pkg, url, label = "") {
    if (!url || String(url).startsWith("data:")) return false;
    const h = ensureHistory(pkg);
    if (h.thumbnails[0]?.url === url) return false;
    h.thumbnails = [
      { url, label: label || pkg.title || "Thumbnail", savedAt: new Date().toISOString() },
      ...h.thumbnails.filter((t) => t.url !== url)
    ].slice(0, 12);
    return true;
  }

  function recordScriptSnapshot(pkg, scriptObj) {
    if (!scriptObj || !Array.isArray(scriptObj.beats) || scriptObj.beats.length === 0) return false;
    const h = ensureHistory(pkg);
    const sig = JSON.stringify(scriptObj.beats.map((b) => b.section_name));
    if (h.scripts[0]?.sig === sig && h.scripts[0]?.beatsCount === scriptObj.beats.length) return false;
    h.scripts = [
      {
        id: Date.now().toString(36),
        savedAt: new Date().toISOString(),
        beatsCount: scriptObj.beats.length,
        sig,
        firstHook: (scriptObj.beats[0]?.spoken_dialogue || "").slice(0, 75),
        data: scriptObj
      },
      ...h.scripts
    ].slice(0, 8);
    return true;
  }

  function renderThumbHistoryUI() {
    const strip = $("thumb-history-strip");
    const countEl = $("thumb-history-count");
    if (!strip) return;
    const pkg = getPkg();
    const list = ensureHistory(pkg).thumbnails;
    if (countEl) countEl.textContent = `${list.length} saved`;
    if (list.length === 0) {
      strip.innerHTML = `<p class="text-xs text-stone-400">Rendered thumbnails are automatically archived here so you can roll back anytime.</p>`;
      return;
    }
    const currentUrl = localStorage.getItem("active_thumb_url");
    strip.innerHTML = list
      .map((item, idx) => {
        const active = item.url === currentUrl;
        const when = new Date(item.savedAt).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
        return `
          <button type="button" onclick="window.__restoreThumbHistory(${idx})"
            class="group text-left rounded-xl overflow-hidden border-2 ${active ? "border-emerald-500" : "border-stone-200 hover:border-stone-400"} bg-stone-50 transition cursor-pointer shrink-0 w-36">
            <div class="aspect-video bg-stone-200 overflow-hidden relative">
              <img src="${esc(item.url)}" class="w-full h-full object-cover group-hover:scale-105 transition" alt="History" />
              ${active ? `<span class="absolute top-1 left-1 text-[9px] font-extrabold bg-emerald-600 text-white px-1.5 py-0.5 rounded">ACTIVE</span>` : ""}
            </div>
            <div class="p-1.5">
              <p class="text-[10px] font-bold text-stone-700 truncate">${esc(when)}</p>
            </div>
          </button>
        `;
      })
      .join("");
  }

  window.__restoreThumbHistory = async function (idx) {
    const pkg = getPkg();
    const item = ensureHistory(pkg).thumbnails[idx];
    if (!item) return;
    localStorage.setItem("active_thumb_url", item.url);
    showThumbnailPreview(item.url);
    abImageUrls.A = item.url;
    showAbThumbnailPreview("A", item.url);
    renderLockedBanner();
    renderThumbHistoryUI();
    if (sb && currentUser && isCloudProject() && navigator.onLine) {
      await sb.from("projects").update({ thumbnail_url: item.url, updated_at: new Date().toISOString() }).eq("id", activeProjectId);
      await loadProjects();
    }
  };

  function renderScriptHistoryUI() {
    const listEl = $("script-history-list");
    const wrap = $("script-history-bar");
    if (!listEl || !wrap) return;
    const pkg = getPkg();
    const list = ensureHistory(pkg).scripts;
    wrap.classList.toggle("hidden", list.length === 0);
    listEl.innerHTML = list
      .map((draft, idx) => {
        const when = new Date(draft.savedAt).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
        return `
          <button type="button" onclick="window.__restoreScriptHistory(${idx})"
            class="text-left bg-stone-50 hover:bg-amber-50 border border-stone-200 hover:border-amber-300 px-3 py-2 rounded-xl transition cursor-pointer">
            <div class="text-[11px] font-extrabold text-stone-800">Draft #${list.length - idx} • ${esc(when)} (${draft.beatsCount} beats)</div>
            <div class="text-[11px] text-stone-500 truncate max-w-[240px]">${esc(draft.firstHook || "Saved script snapshot")}</div>
          </button>
        `;
      })
      .join("");
  }

  window.__restoreScriptHistory = async function (idx) {
    const pkg = getPkg();
    const h = ensureHistory(pkg);
    const target = h.scripts[idx];
    if (!target?.data) return;
    if (typeof lastScriptData !== "undefined" && lastScriptData) {
      recordScriptSnapshot(pkg, lastScriptData);
      setPkg(pkg);
    }
    renderScriptOutput(target.data);
    renderScriptHistoryUI();
    refreshTtsBeatsDropdown();
    if (sb && currentUser && isCloudProject() && navigator.onLine) {
      await sb.from("projects").update({ script_data: target.data, updated_at: new Date().toISOString() }).eq("id", activeProjectId);
    }
  };

  function initHistoryUI() {
    // Inject Thumbnail History strip into Tab 2 Single Studio right column
    const singlePanel = $("thumb-single-panel");
    if (singlePanel && !$("thumb-history-strip")) {
      const rightCard = singlePanel.querySelector(".lg\\:col-span-7");
      if (rightCard) {
        const box = document.createElement("div");
        box.className = "mt-5 pt-4 border-t border-stone-100 space-y-2.5";
        box.innerHTML = `
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-stone-500">🕒 Thumbnail History</span>
            <span id="thumb-history-count" class="text-[11px] font-semibold text-stone-400">0 saved</span>
          </div>
          <div id="thumb-history-strip" class="flex gap-2.5 overflow-x-auto pb-1"></div>
        `;
        rightCard.appendChild(box);
      }
    }

    // Inject Script Draft History bar into Tab 3
    const scriptOut = $("script-output");
    if (scriptOut && !$("script-history-bar")) {
      const bar = document.createElement("div");
      bar.id = "script-history-bar";
      bar.className = "hidden atelier-card rounded-2xl p-4 mb-6 space-y-2.5";
      bar.innerHTML = `
        <div class="flex items-center justify-between">
          <span class="text-xs font-extrabold uppercase tracking-wider text-stone-600">🕒 Previous Script Drafts (Click to Restore)</span>
          <span class="text-[11px] text-stone-400">Auto-saved before every regeneration</span>
        </div>
        <div id="script-history-list" class="flex flex-wrap gap-2"></div>
      `;
      scriptOut.insertAdjacentElement("beforebegin", bar);
    }

    // Wrap generateScript to snapshot current draft before regenerating
    if (typeof window.generateScript === "function") {
      const origGenScript = window.generateScript;
      window.generateScript = async function (...args) {
        if (typeof lastScriptData !== "undefined" && lastScriptData) {
          const pkg = getPkg();
          if (recordScriptSnapshot(pkg, lastScriptData)) setPkg(pkg);
          renderScriptHistoryUI();
        }
        const res = await origGenScript.apply(this, args);
        renderScriptHistoryUI();
        refreshTtsBeatsDropdown();
        return res;
      };
    }

    // Wrap renderScriptOutput to keep TTS beat dropdown in sync
    if (typeof window.renderScriptOutput === "function") {
      const origRenderScript = window.renderScriptOutput;
      window.renderScriptOutput = function (...args) {
        const res = origRenderScript.apply(this, args);
        refreshTtsBeatsDropdown();
        renderScriptHistoryUI();
        return res;
      };
    }

    // Wrap renderLockedBanner to also hydrate Variant C + Thumbnail History
    if (typeof window.renderLockedBanner === "function") {
      const origBanner = window.renderLockedBanner;
      window.renderLockedBanner = function (...args) {
        const res = origBanner.apply(this, args);
        const pkg = getPkg();
        const thumbUrl = localStorage.getItem("active_thumb_url");
        if (thumbUrl && recordThumbSnapshot(pkg, thumbUrl)) {
          setPkg(pkg);
        }
        if (pkg.ab_test?.variantC && $("ab-title-C")) {
          const vc = pkg.ab_test.variantC;
          $("ab-title-C").value = vc.title || "";
          $("ab-scene-C").value = vc.scene || "";
          $("ab-text-C").value = vc.textOverlay || "";
          if (vc.emotion) $("ab-emotion-C").value = vc.emotion;
          if (vc.strategy) $("ab-strategy-C").textContent = vc.strategy;
          syncAbLivePreview("C");
          if (vc.imageUrl) {
            abImageUrls.C = vc.imageUrl;
            showAbThumbnailPreview("C", vc.imageUrl);
          }
        }
        renderThumbHistoryUI();
        renderScriptHistoryUI();
        return res;
      };
    }

    // Wrap openProject to hydrate Variant C image URL & histories
    if (typeof window.openProject === "function") {
      const origOpen = window.openProject;
      window.openProject = function (id) {
        const res = origOpen.call(this, id);
        const pkg = getPkg();
        if (typeof abImageUrls !== "undefined") {
          abImageUrls.C = pkg.ab_test?.variantC?.imageUrl || null;
        }
        if ($("ab-preview-C")) {
          if (pkg.ab_test?.variantC?.imageUrl) {
            showAbThumbnailPreview("C", pkg.ab_test.variantC.imageUrl);
          } else {
            $("ab-preview-C").classList.add("hidden");
            $("ab-dl-C").classList.add("hidden");
            $("ab-status-C").classList.remove("hidden");
          }
        }
        renderThumbHistoryUI();
        renderScriptHistoryUI();
        refreshTtsBeatsDropdown();
        return res;
      };
    }
  }

  // =========================================================================
  // 3. BUILT-IN AUDIO STUDIO (TAB 5: GEMINI TTS + VOICE ISOLATOR + SFX)
  // =========================================================================
  function refreshTtsBeatsDropdown() {
    const sel = $("tts-beat-select");
    if (!sel) return;
    const beats = (typeof lastScriptData !== "undefined" && lastScriptData?.beats) || [];
    sel.innerHTML =
      `<option value="">— Pull dialogue from Script Beat —</option>` +
      beats
        .map((b, i) => `<option value="${i}">${esc(b.timestamp_target || "")} ${esc(b.section_name || `Beat ${i + 1}`)}</option>`)
        .join("");
  }

  function initAudioStudio() {
    const viewEdit = $("view-edit");
    if (!viewEdit || $("audio-studio-card")) return;

    const card = document.createElement("div");
    card.id = "audio-studio-card";
    card.className = "atelier-card p-6 rounded-2xl space-y-5 border-2 border-emerald-500/20";
    card.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
              Gemini TTS • ElevenLabs
            </span>
            <h3 class="text-base font-extrabold text-stone-900">Audio Studio: Voiceover, Voice Isolator &amp; SFX</h3>
          </div>
          <p class="text-xs text-stone-500 mt-1">Generate narration takes straight from your script, strip airport/train noise from field clips, or synthesize travel SFX.</p>
        </div>

        <div class="inline-flex items-center gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200 self-start sm:self-auto">
          <button type="button" id="aud-tab-tts" onclick="window.__setAudioTab('tts')" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-stone-900 shadow-xs cursor-pointer">🎙️ Voiceover</button>
          <button type="button" id="aud-tab-iso" onclick="window.__setAudioTab('iso')" class="px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-900 cursor-pointer">🔇 Voice Isolator</button>
          <button type="button" id="aud-tab-sfx" onclick="window.__setAudioTab('sfx')" class="px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-900 cursor-pointer">🔊 Travel SFX</button>
        </div>
      </div>

      <!-- PANEL 1: GEMINI TTS VOICEOVER -->
      <div id="aud-panel-tts" class="space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div class="md:col-span-5">
            <label class="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1">Pull from Active Script</label>
            <select id="tts-beat-select" onchange="window.__loadTtsBeat()" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold text-stone-900"></select>
          </div>
          <div class="md:col-span-3">
            <label class="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1">Voice</label>
            <select id="tts-voice" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold text-stone-900">
              <option value="Charon">Charon (Informative / Doc)</option>
              <option value="Fenrir">Fenrir (Bold / Energetic)</option>
              <option value="Puck">Puck (Upbeat / Witty)</option>
              <option value="Algenib">Algenib (Gravelly / Dry)</option>
              <option value="Orus">Orus (Warm / Grounded)</option>
              <option value="Achird">Achird (Friendly)</option>
              <option value="Kore">Kore (Crisp Female)</option>
              <option value="Aoede">Aoede (Breezy Female)</option>
            </select>
          </div>
          <div class="md:col-span-4">
            <label class="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1">Delivery Style</label>
            <input id="tts-style" type="text" value="dry British humour, pragmatic documentary narration" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900" />
          </div>
        </div>

        <div class="flex flex-wrap gap-1.5">
          <button type="button" onclick="document.getElementById('tts-style').value='dry British sarcastic aside, deadpan'" class="text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold px-2.5 py-1 rounded-full cursor-pointer">😏 Sarcastic Aside</button>
          <button type="button" onclick="document.getElementById('tts-style').value='calm, cinematic travel documentary narrator'" class="text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold px-2.5 py-1 rounded-full cursor-pointer">🎬 Travel Doc</button>
          <button type="button" onclick="document.getElementById('tts-style').value='fast-paced, slightly breathless transit sprint'" class="text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold px-2.5 py-1 rounded-full cursor-pointer">⏱️ Transit Sprint</button>
          <button type="button" onclick="document.getElementById('tts-style').value='sceptical, revealing a surprising receipt price'" class="text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold px-2.5 py-1 rounded-full cursor-pointer">🧾 Receipt Reveal</button>
        </div>

        <textarea id="tts-text" rows="3" placeholder="Paste a voiceover line, AI sidekick quip, or pick a beat from your script above..." class="w-full bg-stone-50 border border-stone-300 rounded-xl p-3 text-sm text-stone-900 focus:bg-white focus:outline-none focus:border-emerald-600"></textarea>

        <div class="flex flex-wrap items-center justify-between gap-3">
          <span id="tts-status" class="text-xs font-medium text-stone-500">Uses your existing Gemini API key — exports 24kHz WAV ready for Resolve/CapCut.</span>
          <button type="button" id="tts-gen-btn" onclick="window.__runTts()" class="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-xs cursor-pointer">
            🎙️ Generate Voiceover (WAV)
          </button>
        </div>

        <div id="tts-result" class="hidden bg-stone-50 border border-stone-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
          <audio id="tts-player" controls class="w-full sm:flex-1 h-10"></audio>
          <a id="tts-download" download="travel-studio-voiceover.wav" class="bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold px-3.5 py-2 rounded-lg text-center shrink-0">↓ Download WAV</a>
        </div>
      </div>

      <!-- PANEL 2: VOICE ISOLATOR -->
      <div id="aud-panel-iso" class="hidden space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center gap-3">
          <input id="iso-file" type="file" accept="audio/*,.mp3,.wav,.m4a,.webm" class="flex-1 text-xs text-stone-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border file:border-stone-300 file:text-xs file:font-bold file:bg-stone-100 file:text-stone-900 hover:file:bg-stone-200 cursor-pointer" />
          <button type="button" id="iso-btn" onclick="window.__runVoiceIsolator()" class="bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer shrink-0">
            🔇 Strip Background Noise
          </button>
        </div>
        <p id="iso-status" class="text-xs text-stone-500">Strips jet engines, train rattle, wind, and crowd chatter from field clips. Requires <code class="font-mono bg-stone-100 px-1 rounded">ELEVENLABS_API_KEY</code> in Netlify.</p>

        <div id="iso-result" class="hidden grid grid-cols-1 md:grid-cols-2 gap-4 bg-stone-50 border border-stone-200 rounded-xl p-4">
          <div class="space-y-1.5">
            <span class="text-[11px] font-bold uppercase tracking-wider text-stone-500">Original Field Clip</span>
            <audio id="iso-orig-player" controls class="w-full h-10"></audio>
          </div>
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-bold uppercase tracking-wider text-emerald-700">✓ Isolated Studio Voice</span>
              <a id="iso-download" download="isolated-voice.mp3" class="text-xs font-bold text-emerald-700 hover:underline">↓ Download MP3</a>
            </div>
            <audio id="iso-clean-player" controls class="w-full h-10"></audio>
          </div>
        </div>
      </div>

      <!-- PANEL 3: TRAVEL SFX -->
      <div id="aud-panel-sfx" class="hidden space-y-4">
        <div class="flex flex-wrap gap-1.5">
          <button type="button" onclick="document.getElementById('sfx-prompt').value='Airport terminal PA boarding gate chime, clean modern ding-dong'" class="text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold px-2.5 py-1 rounded-full cursor-pointer">✈️ Boarding Chime</button>
          <button type="button" onclick="document.getElementById('sfx-prompt').value='High-speed European train whooshing past a station platform, cinematic'" class="text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold px-2.5 py-1 rounded-full cursor-pointer">🚆 Train Whoosh</button>
          <button type="button" onclick="document.getElementById('sfx-prompt').value='Crisp vintage mechanical camera shutter click and pop'" class="text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold px-2.5 py-1 rounded-full cursor-pointer">📸 Camera Shutter</button>
          <button type="button" onclick="document.getElementById('sfx-prompt').value='Subtle modern card tap payment beep and receipt pop'" class="text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold px-2.5 py-1 rounded-full cursor-pointer">💳 Tap Payment Ping</button>
          <button type="button" onclick="document.getElementById('sfx-prompt').value='Tense fast mechanical stopwatch ticking building urgency'" class="text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold px-2.5 py-1 rounded-full cursor-pointer">⏱️ Countdown Tick</button>
        </div>

        <div class="flex flex-col sm:flex-row gap-2.5">
          <input id="sfx-prompt" type="text" placeholder="Describe the travel sound effect..." class="flex-1 bg-stone-50 border border-stone-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-stone-900" />
          <select id="sfx-duration" class="sm:w-28 bg-stone-50 border border-stone-300 rounded-xl px-3 py-2.5 text-xs font-bold text-stone-900">
            <option value="2">2 sec</option>
            <option value="4" selected>4 sec</option>
            <option value="8">8 sec</option>
          </select>
          <button type="button" id="sfx-btn" onclick="window.__runSfx()" class="bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer shrink-0">
            🔊 Generate SFX
          </button>
        </div>
        <p id="sfx-status" class="text-xs text-stone-500">Requires <code class="font-mono bg-stone-100 px-1 rounded">ELEVENLABS_API_KEY</code> in Netlify environment variables.</p>

        <div id="sfx-result" class="hidden bg-stone-50 border border-stone-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
          <audio id="sfx-player" controls class="w-full sm:flex-1 h-10"></audio>
          <a id="sfx-download" download="travel-sfx.mp3" class="bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold px-3.5 py-2 rounded-lg text-center shrink-0">↓ Download MP3</a>
        </div>
      </div>
    `;

    // Insert right after the Tab 5 title block
    const firstChild = viewEdit.firstElementChild;
    if (firstChild) firstChild.insertAdjacentElement("afterend", card);
    else viewEdit.prepend(card);

    refreshTtsBeatsDropdown();
  }

  window.__setAudioTab = function (tab) {
    ["tts", "iso", "sfx"].forEach((t) => {
      $(`aud-panel-${t}`).classList.toggle("hidden", t !== tab);
      $(`aud-tab-${t}`).className =
        t === tab
          ? "px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-stone-900 shadow-xs cursor-pointer"
          : "px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-900 cursor-pointer";
    });
  };

  window.__loadTtsBeat = function () {
    const idx = $("tts-beat-select").value;
    if (idx === "") return;
    const beat = (typeof lastScriptData !== "undefined" && lastScriptData?.beats?.[Number(idx)]) || null;
    if (beat) $("tts-text").value = beat.spoken_dialogue || "";
  };

  window.__runTts = async function () {
    const text = $("tts-text").value.trim();
    if (!text) return alert("Enter narration text or pick a beat from your script first.");
    const btn = $("tts-gen-btn");
    const status = $("tts-status");
    btn.disabled = true;
    btn.textContent = "🎙️ Synthesising...";
    status.textContent = "Generating studio WAV voiceover via Gemini TTS...";
    try {
      const data = await postJson("/api/audio-studio", {
        action: "tts",
        text,
        voiceName: $("tts-voice").value,
        stylePrompt: $("tts-style").value
      });
      $("tts-player").src = data.audio;
      $("tts-download").href = data.audio;
      $("tts-result").classList.remove("hidden");
      status.textContent = `✓ Generated with ${data.voice} (${data.model})`;
    } catch (err) {
      status.textContent = `Error: ${err.message}`;
    } finally {
      btn.disabled = false;
      btn.textContent = "🎙️ Generate Voiceover (WAV)";
    }
  };

  window.__runVoiceIsolator = async function () {
    const file = $("iso-file").files?.[0];
    if (!file) return alert("Select a noisy audio clip first.");
    if (!navigator.onLine) return alert("Voice Isolation requires an internet connection.");
    const btn = $("iso-btn");
    const status = $("iso-status");
    btn.disabled = true;
    btn.textContent = "🔇 Isolating Voice...";
    status.textContent = `Uploading ${file.name} and stripping background noise...`;
    try {
      const { data: sessionData } = await sb.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) throw new Error("Sign-in expired. Please sign out and sign in again.");

      const form = new FormData();
      form.append("audio", file, file.name);
      const res = await fetch("/api/audio-studio", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Voice Isolation failed (HTTP ${res.status})`);
      }

      const cleanBlob = await res.blob();
      const cleanUrl = URL.createObjectURL(cleanBlob);
      const origUrl = URL.createObjectURL(file);

      $("iso-orig-player").src = origUrl;
      $("iso-clean-player").src = cleanUrl;
      $("iso-download").href = cleanUrl;
      $("iso-download").download = `isolated-${file.name.replace(/\.[^.]+$/, "")}.mp3`;
      $("iso-result").classList.remove("hidden");
      status.textContent = "✓ Background noise stripped — compare Original vs Isolated below.";
    } catch (err) {
      status.textContent = `Error: ${err.message}`;
    } finally {
      btn.disabled = false;
      btn.textContent = "🔇 Strip Background Noise";
    }
  };

  window.__runSfx = async function () {
    const prompt = $("sfx-prompt").value.trim();
    if (!prompt) return alert("Describe the sound effect you want to generate.");
    const btn = $("sfx-btn");
    const status = $("sfx-status");
    btn.disabled = true;
    btn.textContent = "🔊 Generating...";
    status.textContent = "Synthesising custom travel SFX...";
    try {
      const data = await postJson("/api/audio-studio", {
        action: "sfx",
        prompt,
        durationSeconds: Number($("sfx-duration").value) || 4
      });
      $("sfx-player").src = data.audio;
      $("sfx-download").href = data.audio;
      $("sfx-result").classList.remove("hidden");
      status.textContent = "✓ Custom SFX ready to audition and download.";
    } catch (err) {
      status.textContent = `Error: ${err.message}`;
    } finally {
      btn.disabled = false;
      btn.textContent = "🔊 Generate SFX";
    }
  };


  // =========================================================================
  // 4. YOUTUBE DATA API V3 LINKER, 48H METRICS & CHANNEL RETROSPECTIVE
  // =========================================================================
  let activeYtModalProjectId = null;
  let lastSyncedVideoPayload = null;
  let cachedChannelVideos = [];
  let lastRetrospectiveBible = "";

  function fmtCompactNum(n) {
    const num = Number(n) || 0;
    if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
    if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
    return num.toLocaleString("en-GB");
  }

  function initYouTubeAndRetrospective() {
    // 4a. Inject YouTube Link & 48h Metrics Modal into document.body
    if (!$("yt-metrics-modal")) {
      const modal = document.createElement("div");
      modal.id = "yt-metrics-modal";
      modal.className = "hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto";
      modal.innerHTML = `
        <div class="bg-white border border-stone-200 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden my-8">
          <div class="px-6 py-4 bg-[#0F1E3D] text-white flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5 min-w-0">
              <img src="./avatar.png" alt="Masters on the Move" class="w-7 h-7 rounded-lg object-cover border border-white/20 shrink-0" />
              <div class="min-w-0">
                <h3 class="text-sm font-bold truncate">Link Live YouTube Video &amp; 48h Metrics</h3>
                <p id="ytm-proj-title" class="text-[11px] text-amber-300 truncate"></p>
              </div>
            </div>
            <button type="button" onclick="window.__closeYtModal()" class="text-slate-300 hover:text-white text-sm font-bold px-2 py-1 cursor-pointer">✕</button>
          </div>

          <div class="p-6 space-y-5">
            <!-- Step A: Fetch from @MastersOnTheMove or Paste URL -->
            <div class="space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <label class="text-xs font-bold uppercase tracking-wider text-stone-500">1. Link Live YouTube URL or Video ID</label>
                <button type="button" id="ytm-fetch-ch-btn" onclick="window.__loadChannelUploads()" class="text-xs font-semibold text-[#0F1E3D] hover:underline cursor-pointer">
                  📡 Pick from @MastersOnTheMove uploads
                </button>
              </div>

              <div id="ytm-channel-picker-wrap" class="hidden bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                <div class="flex items-center justify-between text-[11px] text-slate-600">
                  <span id="ytm-channel-summary" class="font-semibold">Recent uploads</span>
                  <button type="button" onclick="document.getElementById('ytm-channel-picker-wrap').classList.add('hidden')" class="text-slate-400 hover:text-slate-700 cursor-pointer">Hide</button>
                </div>
                <select id="ytm-channel-select" onchange="window.__selectChannelUpload()" class="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-medium text-stone-900"></select>
              </div>

              <div class="flex flex-col sm:flex-row gap-2">
                <input id="ytm-url-input" type="text" placeholder="https://www.youtube.com/watch?v=... or youtu.be/..." class="flex-1 bg-stone-50 border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm text-stone-900 focus:bg-white focus:outline-none focus:border-[#0F1E3D]" />
                <button type="button" id="ytm-sync-btn" onclick="window.__syncYtVideoNow()" class="bg-[#0F1E3D] hover:bg-[#162B56] disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer shrink-0">
                  ↻ Sync Live Stats
                </button>
              </div>
              <p id="ytm-sync-status" class="text-xs text-stone-500"></p>
            </div>

            <!-- Live Video Preview Strip -->
            <div id="ytm-live-card" class="hidden bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <img id="ytm-live-thumb" src="" alt="Live Thumbnail" class="w-full sm:w-36 aspect-video rounded-xl object-cover border border-slate-300 shrink-0 bg-slate-200" />
              <div class="min-w-0 flex-1 space-y-1.5">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">● Live on YouTube</span>
                  <span id="ytm-live-date" class="text-[11px] text-stone-500"></span>
                  <a id="ytm-live-link" href="#" target="_blank" rel="noopener" class="text-[11px] font-bold text-[#0F1E3D] hover:underline ml-auto">Open on YouTube ↗</a>
                </div>
                <h4 id="ytm-live-title" class="text-sm font-bold text-stone-900 line-clamp-2"></h4>
                <div class="flex flex-wrap items-center gap-4 pt-1 text-xs font-bold text-stone-700">
                  <span id="ytm-live-views">👁 0 views</span>
                  <span id="ytm-live-likes">👍 0 likes</span>
                  <span id="ytm-live-comments">💬 0 comments</span>
                </div>
              </div>
            </div>

            <!-- Step B: Private YouTube Studio 48h Metrics -->
            <div class="pt-4 border-t border-stone-100 space-y-3">
              <div>
                <span class="text-xs font-bold uppercase tracking-wider text-stone-500 block">2. YouTube Studio 48-Hour Performance (Feeds Channel Retrospective)</span>
                <p class="text-[11px] text-stone-400 mt-0.5">Copy Impressions CTR % and Average Percentage Viewed from YouTube Studio → Analytics → Reach &amp; Engagement.</p>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-stone-600 uppercase mb-1">48h Impressions CTR (%)</label>
                  <input id="ytm-ctr" type="number" step="0.1" min="0" max="100" placeholder="e.g. 7.4" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm font-bold text-stone-900" />
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-stone-600 uppercase mb-1">Avg % Viewed (AVD %)</label>
                  <input id="ytm-avd" type="number" step="0.1" min="0" max="200" placeholder="e.g. 46.5" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm font-bold text-stone-900" />
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-stone-600 uppercase mb-1">Test &amp; Compare Winner</label>
                  <select id="ytm-ab-winner" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm font-semibold text-stone-900">
                    <option value="">Not tested / N/A</option>
                    <option value="Variant A">Variant A</option>
                    <option value="Variant B">Variant B</option>
                    <option value="Variant C">Variant C</option>
                  </select>
                </div>
              </div>

              <div>
                <label class="block text-[11px] font-bold text-stone-600 uppercase mb-1">Post-Publish Takeaways (Optional)</label>
                <input id="ytm-notes" type="text" placeholder="e.g. Strong spike from Browse features; thumbnail B outperformed A by +1.8% CTR" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-stone-900" />
              </div>
            </div>

            <div class="pt-3 border-t border-stone-100 flex items-center justify-end gap-2.5">
              <button type="button" onclick="window.__closeYtModal()" class="bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer">Cancel</button>
              <button type="button" id="ytm-save-btn" onclick="window.__saveYtMetrics()" class="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold px-5 py-2.5 rounded-xl shadow-xs cursor-pointer">
                ✓ Save Link &amp; Metrics
              </button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    // 4b. Wrap renderProjectsList to display live YouTube stats & Link/Metrics button on every card
    if (typeof window.renderProjectsList === "function") {
      const origRenderProjects = window.renderProjectsList;
      window.renderProjectsList = function (list) {
        origRenderProjects.call(this, list);
        updateRetrospectiveCount();

        const grid = $("projects-grid");
        if (!grid || !Array.isArray(list)) return;

        const articles = grid.querySelectorAll("article");
        list.forEach((p, idx) => {
          const card = articles[idx];
          if (!card) return;
          const pkg = p.packaging || {};
          const yt = pkg.youtube || null;
          const m = pkg.metrics || {};

          // Top image overlay badge if linked to live YouTube
          const imgWrap = card.querySelector(".aspect-video");
          if (imgWrap && yt?.id) {
            const liveBadge = document.createElement("a");
            liveBadge.href = yt.url || `https://www.youtube.com/watch?v=${yt.id}`;
            liveBadge.target = "_blank";
            liveBadge.rel = "noopener";
            liveBadge.className =
              "absolute top-3 right-3 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-red-600 text-white shadow-xs hover:bg-red-700 transition";
            liveBadge.textContent = "▶ LIVE";
            imgWrap.appendChild(liveBadge);
          }

          // Live stats & 48h CTR/AVD strip under project title/date
          const bodyDiv = card.querySelector(".p-5");
          if (bodyDiv && (yt?.id || m.ctr || m.avd)) {
            const strip = document.createElement("div");
            strip.className = "mt-3 pt-2.5 border-t border-stone-100 flex flex-wrap items-center gap-1.5 text-[11px]";
            const pills = [];
            if (yt?.id) {
              pills.push(
                `<span class="font-bold text-slate-800 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">👁 ${fmtCompactNum(yt.views)}</span>`
              );
              pills.push(
                `<span class="font-semibold text-slate-700 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md">👍 ${fmtCompactNum(yt.likes)}</span>`
              );
            }
            if (m.ctr) {
              pills.push(
                `<span class="font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">CTR ${esc(m.ctr)}%</span>`
              );
            }
            if (m.avd) {
              pills.push(
                `<span class="font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">AVD ${esc(m.avd)}%</span>`
              );
            }
            strip.innerHTML = pills.join("");
            bodyDiv.appendChild(strip);
          }

          // Add "YouTube & Metrics" button in card footer
          const footer = card.querySelector(".px-5.pb-5");
          if (footer) {
            const ytBtn = document.createElement("button");
            ytBtn.type = "button";
            ytBtn.className = yt?.id
              ? "bg-[#0F1E3D] hover:bg-[#162B56] text-white text-xs font-bold py-2.5 px-3 rounded-xl transition cursor-pointer shrink-0"
              : "bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold py-2.5 px-3 rounded-xl transition cursor-pointer shrink-0";
            ytBtn.textContent = yt?.id ? "📊 Stats" : "🔗 Link YT";
            ytBtn.title = "Link live YouTube URL & log 48h CTR/AVD metrics";
            ytBtn.onclick = () => window.__openYtModal(p.id);

            const delBtn = footer.querySelector("button:last-child");
            if (delBtn) footer.insertBefore(ytBtn, delBtn);
            else footer.appendChild(ytBtn);
          }
        });
      };
    }

    // 4c. Inject Post-Publish Retrospective Audit Card into Tab 7 (Channel Bible)
    const viewBible = $("view-bible");
    if (viewBible && !$("retrospective-card")) {
      const retroCard = document.createElement("div");
      retroCard.id = "retrospective-card";
      retroCard.className = "atelier-card p-6 rounded-2xl space-y-5 border-2 border-[#0F1E3D]/15";
      retroCard.innerHTML = `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-slate-100 text-[#0F1E3D] border border-slate-200">
                Closed-Loop Growth Audit
              </span>
              <h3 class="text-base font-extrabold text-stone-900">Post-Publish Channel Retrospective</h3>
            </div>
            <p class="text-xs text-stone-500 mt-1">Audits your linked YouTube videos, 48h CTR %, retention, and A/B/C winners to upgrade your Channel Bible with data-backed rules.</p>
          </div>
          <div class="flex items-center gap-2.5 shrink-0">
            <span id="retro-eligible-count" class="text-xs font-semibold text-stone-500">0 videos linked</span>
            <button type="button" id="retro-run-btn" onclick="window.__runChannelRetrospective()" class="bg-[#0F1E3D] hover:bg-[#162B56] disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-xs transition cursor-pointer">
              🧠 Run Retrospective
            </button>
          </div>
        </div>

        <div id="retro-status" class="hidden text-xs font-medium text-stone-500 py-3 text-center"></div>

        <div id="retro-output" class="hidden space-y-4 pt-2 border-t border-stone-100">
          <div class="p-4 rounded-xl bg-amber-50/80 border border-amber-200">
            <span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-900">Headline Finding</span>
            <p id="retro-headline" class="text-sm font-bold text-stone-900 mt-1"></p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div class="bg-stone-50 p-4 rounded-xl border border-stone-200">
              <span class="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">🏆 What Drove CTR</span>
              <ul id="retro-ctr-list" class="mt-2 space-y-1.5 text-stone-700 list-disc pl-4"></ul>
            </div>
            <div class="bg-stone-50 p-4 rounded-xl border border-stone-200">
              <span class="text-[11px] font-extrabold uppercase tracking-wider text-indigo-800">📈 Retention Lessons</span>
              <ul id="retro-ret-list" class="mt-2 space-y-1.5 text-stone-700 list-disc pl-4"></ul>
            </div>
          </div>

          <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800">
            <strong>🎯 Next Video Bet:</strong> <span id="retro-next-bet"></span>
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold uppercase tracking-wider text-stone-500">Proposed Data-Backed Channel Bible</span>
              <button type="button" onclick="window.__applyRetrospectiveBible()" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg transition cursor-pointer">
                ✓ Apply Upgraded Bible &amp; Save
              </button>
            </div>
            <pre id="retro-bible-preview" class="whitespace-pre-wrap font-sans text-xs text-stone-800 bg-stone-50 border border-stone-200 rounded-xl p-4 leading-relaxed"></pre>
          </div>
        </div>
      `;
      viewBible.appendChild(retroCard);
      updateRetrospectiveCount();
    }
  }

  function updateRetrospectiveCount() {
    const el = $("retro-eligible-count");
    if (!el || typeof projectsCache === "undefined") return;
    const eligible = Object.values(projectsCache).filter((p) => {
      const pkg = p.packaging || {};
      return pkg.youtube?.id || pkg.metrics?.ctr || pkg.metrics?.avd || pkg.metrics?.views;
    });
    el.textContent = `${eligible.length} video(s) with stats`;
  }

  function renderLiveVideoCard(v) {
    if (!v || !v.id) {
      $("ytm-live-card").classList.add("hidden");
      return;
    }
    $("ytm-live-thumb").src = v.thumbnailUrl || "./banner.jpg";
    $("ytm-live-title").textContent = v.title || "Linked YouTube Video";
    $("ytm-live-date").textContent = v.publishedAt
      ? `Published ${new Date(v.publishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
      : "";
    $("ytm-live-link").href = v.url || `https://www.youtube.com/watch?v=${v.id}`;
    $("ytm-live-views").textContent = `👁 ${Number(v.views || 0).toLocaleString("en-GB")} views`;
    $("ytm-live-likes").textContent = `👍 ${Number(v.likes || 0).toLocaleString("en-GB")} likes`;
    $("ytm-live-comments").textContent = `💬 ${Number(v.comments || 0).toLocaleString("en-GB")} comments`;
    $("ytm-live-card").classList.remove("hidden");
  }

  window.__openYtModal = function (projectId) {
    const p = typeof projectsCache !== "undefined" ? projectsCache[projectId] : null;
    if (!p) return;

    activeYtModalProjectId = projectId;
    const pkg = p.packaging || {};
    const yt = pkg.youtube || null;
    const m = pkg.metrics || {};
    lastSyncedVideoPayload = yt;

    $("ytm-proj-title").textContent = p.title || "Untitled Project";
    $("ytm-url-input").value = yt?.url || "";
    $("ytm-sync-status").textContent = yt?.syncedAt
      ? `Last synced ${new Date(yt.syncedAt).toLocaleString("en-GB")}`
      : "Paste a live YouTube link or pick from @MastersOnTheMove uploads.";
    $("ytm-ctr").value = m.ctr ?? "";
    $("ytm-avd").value = m.avd ?? "";

    const defaultWinner =
      m.ab_winner || (pkg.ab_test?.winner ? `Variant ${pkg.ab_test.winner}` : "");
    $("ytm-ab-winner").value = defaultWinner;
    $("ytm-notes").value = m.notes || "";

    renderLiveVideoCard(yt);
    $("yt-metrics-modal").classList.remove("hidden");
  };

  window.__closeYtModal = function () {
    $("yt-metrics-modal").classList.add("hidden");
    activeYtModalProjectId = null;
  };

  window.__loadChannelUploads = async function () {
    const btn = $("ytm-fetch-ch-btn");
    const status = $("ytm-sync-status");
    btn.disabled = true;
    btn.textContent = "📡 Loading uploads...";
    status.textContent = "Fetching recent uploads from @MastersOnTheMove...";

    try {
      const data = await postJson("/api/youtube-sync", {
        action: "channel-videos",
        handle: "MastersOnTheMove"
      });
      cachedChannelVideos = data.videos || [];
      const ch = data.channel || {};
      $("ytm-channel-summary").textContent = `${ch.title || "@MastersOnTheMove"} • ${fmtCompactNum(ch.subscribers)} subs • ${cachedChannelVideos.length} recent uploads`;

      const sel = $("ytm-channel-select");
      sel.innerHTML =
        `<option value="">— Select a live video from @MastersOnTheMove —</option>` +
        cachedChannelVideos
          .map(
            (v, i) =>
              `<option value="${i}">${esc(v.title)} (${fmtCompactNum(v.views)} views)</option>`
          )
          .join("");

      $("ytm-channel-picker-wrap").classList.remove("hidden");
      status.textContent =
        cachedChannelVideos.length > 0
          ? "Pick your upload from the dropdown above."
          : "No public uploads found on @MastersOnTheMove yet — paste an Unlisted video URL below.";
    } catch (err) {
      status.textContent = `Error: ${err.message}`;
    } finally {
      btn.disabled = false;
      btn.textContent = "📡 Pick from @MastersOnTheMove uploads";
    }
  };

  window.__selectChannelUpload = function () {
    const idx = $("ytm-channel-select").value;
    if (idx === "") return;
    const v = cachedChannelVideos[Number(idx)];
    if (!v) return;
    $("ytm-url-input").value = v.url;
    lastSyncedVideoPayload = { ...v, syncedAt: new Date().toISOString() };
    renderLiveVideoCard(lastSyncedVideoPayload);
    $("ytm-sync-status").textContent = "✓ Selected from @MastersOnTheMove uploads — click Save Link & Metrics below.";
  };

  window.__syncYtVideoNow = async function () {
    const urlVal = $("ytm-url-input").value.trim();
    if (!urlVal) {
      alert("Paste a live YouTube video URL or 11-character ID first.");
      return;
    }
    const btn = $("ytm-sync-btn");
    const status = $("ytm-sync-status");
    btn.disabled = true;
    btn.textContent = "Syncing...";
    status.textContent = "Pulling live stats from YouTube Data API v3...";

    try {
      const data = await postJson("/api/youtube-sync", {
        action: "sync-video",
        videoUrl: urlVal
      });
      lastSyncedVideoPayload = data.video;
      $("ytm-url-input").value = data.video.url;
      renderLiveVideoCard(data.video);
      status.textContent = `✓ Synced "${data.video.title}" (${Number(data.video.views).toLocaleString("en-GB")} views)`;
    } catch (err) {
      status.textContent = `Error: ${err.message}`;
    } finally {
      btn.disabled = false;
      btn.textContent = "↻ Sync Live Stats";
    }
  };

  window.__saveYtMetrics = async function () {
    if (!activeYtModalProjectId || typeof projectsCache === "undefined") return;
    const p = projectsCache[activeYtModalProjectId];
    if (!p) return;

    const btn = $("ytm-save-btn");
    btn.disabled = true;
    btn.textContent = "Saving...";

    try {
      const urlVal = $("ytm-url-input").value.trim();
      if (urlVal && (!lastSyncedVideoPayload || lastSyncedVideoPayload.url !== urlVal)) {
        try {
          const synced = await postJson("/api/youtube-sync", {
            action: "sync-video",
            videoUrl: urlVal
          });
          lastSyncedVideoPayload = synced.video;
        } catch {
          // Allow saving manual URL + metrics even if video is still Private
          lastSyncedVideoPayload = {
            ...(lastSyncedVideoPayload || {}),
            url: urlVal,
            syncedAt: new Date().toISOString()
          };
        }
      }

      const pkg = { ...(p.packaging || {}) };
      if (lastSyncedVideoPayload) pkg.youtube = lastSyncedVideoPayload;

      const ctrVal = $("ytm-ctr").value.trim();
      const avdVal = $("ytm-avd").value.trim();
      pkg.metrics = {
        ctr: ctrVal !== "" ? Number(ctrVal) : null,
        avd: avdVal !== "" ? Number(avdVal) : null,
        views: lastSyncedVideoPayload?.views ?? pkg.metrics?.views ?? null,
        ab_winner: $("ytm-ab-winner").value || "",
        notes: $("ytm-notes").value.trim(),
        updatedAt: new Date().toISOString()
      };

      const nextStatus = lastSyncedVideoPayload?.id ? "published" : p.status;

      if (typeof activeProjectId !== "undefined" && activeProjectId === p.id) {
        localStorage.setItem("locked_packaging", JSON.stringify(pkg));
      }

      if (sb && currentUser && !String(p.id).startsWith("local-") && navigator.onLine) {
        const { error } = await sb
          .from("projects")
          .update({
            packaging: pkg,
            status: nextStatus,
            updated_at: new Date().toISOString()
          })
          .eq("id", p.id);
        if (error) throw error;
        await loadProjects();
      } else {
        p.packaging = pkg;
        p.status = nextStatus;
        renderProjectsList(Object.values(projectsCache));
      }

      window.__closeYtModal();
    } catch (err) {
      alert(`Could not save YouTube metrics: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = "✓ Save Link & Metrics";
    }
  };

  window.__runChannelRetrospective = async function () {
    if (typeof projectsCache === "undefined") return;
    const eligible = Object.values(projectsCache)
      .filter((p) => {
        const pkg = p.packaging || {};
        return pkg.youtube?.id || pkg.metrics?.ctr || pkg.metrics?.avd || pkg.metrics?.views;
      })
      .map((p) => {
        const pkg = p.packaging || {};
        const m = pkg.metrics || {};
        return {
          title: pkg.youtube?.title || p.title,
          category: p.category || pkg.category || "Travel",
          thumbnail_text: pkg.thumbnail_text || "",
          hook_premise: pkg.hook_premise || "",
          metrics: {
            ab_winner: m.ab_winner || (pkg.ab_test?.winner ? `Variant ${pkg.ab_test.winner}` : "N/A"),
            ctr: m.ctr,
            avd: m.avd,
            views: pkg.youtube?.views ?? m.views,
            notes: m.notes || ""
          }
        };
      });

    if (eligible.length === 0) {
      alert("Link at least one live YouTube video (or log 48h CTR/AVD metrics) in Projects first.");
      return;
    }

    const btn = $("retro-run-btn");
    const status = $("retro-status");
    btn.disabled = true;
    btn.textContent = "🧠 Auditing Channel...";
    status.classList.remove("hidden");
    status.textContent = `Analysing ${eligible.length} published video(s) and drafting Channel Bible upgrades...`;

    try {
      const data = await postJson("/api/retrospective", {
        channelBible: localStorage.getItem("channel_bible") || DEFAULT_BIBLE,
        projects: eligible
      });

      $("retro-headline").textContent = data.headline_finding || "";
      $("retro-ctr-list").innerHTML = (data.ctr_winners || [])
        .map((item) => `<li>${esc(item)}</li>`)
        .join("");
      $("retro-ret-list").innerHTML = (data.retention_lessons || [])
        .map((item) => `<li>${esc(item)}</li>`)
        .join("");
      $("retro-next-bet").textContent = data.next_video_bet || "";
      lastRetrospectiveBible = data.updated_channel_bible || "";
      $("retro-bible-preview").textContent = lastRetrospectiveBible;

      status.classList.add("hidden");
      $("retro-output").classList.remove("hidden");
    } catch (err) {
      status.textContent = `Error: ${err.message}`;
    } finally {
      btn.disabled = false;
      btn.textContent = "🧠 Run Retrospective";
    }
  };

  window.__applyRetrospectiveBible = function () {
    if (!lastRetrospectiveBible) return;
    const input = $("bible-input");
    if (input) input.value = lastRetrospectiveBible;
    if (typeof saveBible === "function") saveBible();
  };

  // Boot all upgrades once DOM is ready
  function boot() {
    initYouTubeAndRetrospective();
    initAbcUpgrade();
    initHistoryUI();
    initAudioStudio();
    renderThumbHistoryUI();
    renderScriptHistoryUI();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
