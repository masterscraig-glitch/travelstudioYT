function parseModelJson(raw) {
  const cleaned = String(raw || "")
    .replace(/^```json\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

async function callGeminiWithFailover(apiKey, requestBody) {
  const models = ["gemini-4-hydrogen", "gemini-4-neon", "gemini-3.8-flash"];
  let lastError = "All models are temporarily busy. Please try again.";

  for (const model of models) {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: requestBody
      }
    );

    const geminiData = await geminiRes.json();

    if (geminiRes.ok) {
      const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error("No response returned by Gemini.");
      return parseModelJson(rawText);
    }

    lastError = geminiData.error?.message || `Gemini API error (${geminiRes.status})`;
    if (geminiRes.status === 503 || geminiRes.status === 429) {
      console.warn(`${model} unavailable (${geminiRes.status}), failing over...`);
      continue;
    }
    throw new Error(lastError);
  }

  throw new Error(lastError);
}

function formatLedgerContext(ledger) {
  if (!ledger || !Array.isArray(ledger.entries) || ledger.entries.length === 0) {
    return "No live expenses logged yet.";
  }
  const currency = ledger.currency || "£";
  const total = ledger.entries.reduce((sum, item) => sum + (Number(item.cost) || 0), 0);
  const lines = ledger.entries.map(
    (e) => `- [${e.time || "--:--"}] ${e.category}: ${e.label} (${currency}${Number(e.cost || 0).toFixed(2)})${e.route ? ` @ ${e.route}` : ""}`
  );
  return `Budget Cap: ${currency}${ledger.budgetCap || 0} | Actual Total Logged: ${currency}${total.toFixed(2)}\n${lines.join("\n")}`;
}

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const apiKey = Netlify.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is missing in Netlify environment variables.");
    }

    const { action, channelBible, packaging = {}, scriptData = null, ledgerData = null } = await req.json();

    const scriptSummary = scriptData?.beats
      ? scriptData.beats.map((b) => `${b.timestamp_target} ${b.section_name}: ${b.spoken_dialogue} (Visual: ${b.visual_cue})`).join("\n")
      : "No full script generated yet—base on the locked packaging.";

    const ledgerSummary = formatLedgerContext(ledgerData);

    // ACTION 1: YouTube Shorts & Vertical Teaser Engine
    if (action === "generate-shorts") {
      const systemInstruction = `
You are a YouTube Shorts retention strategist for travel creators.

CHANNEL BIBLE:
${channelBible || "Dry British humour, pragmatic, fast-paced, transparent about costs."}

RULES:
1. Extract 3 standalone 45–60 second vertical video concepts (9:16) from the main episode so the creator can film or cut them with zero extra logistics.
2. Give each Short a distinct hook angle (e.g., Price Shock / Receipts Breakdown, High-Stress Transit Gamble, Expectation vs Reality Verdict).
3. FIRST 3 SECONDS: Write an immediate visual + spoken scroll-stopper—never start with "Hey guys" or "In this Short".
4. SEAMLESS LOOP: Craft the final line so it flows grammatically and rhythmically straight back into the opening sentence when YouTube loops the Short.
5. Keep spoken scripts tight (95–130 words each) and use British English spelling.
      `.trim();

      const userPrompt = `Create 3 YouTube Shorts scripts derived from this episode:
- Episode Title: ${packaging.title || "Travel Adventure"}
- Hook Premise: ${packaging.hook_premise || ""}
- Stakes: ${packaging.stakes || ""}
- Real Trip Ledger:
${ledgerSummary}
- Main Episode Beats:
${scriptSummary}`;

      const requestBody = JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          maxOutputTokens: 8192,
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              shorts: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    angle_badge: { type: "STRING" },
                    short_title: { type: "STRING" },
                    hook_0_3s: { type: "STRING" },
                    spoken_script: { type: "STRING" },
                    on_screen_text: {
                      type: "ARRAY",
                      items: { type: "STRING" }
                    },
                    loop_bridge: { type: "STRING" }
                  },
                  required: [
                    "angle_badge",
                    "short_title",
                    "hook_0_3s",
                    "spoken_script",
                    "on_screen_text",
                    "loop_bridge"
                  ]
                }
              }
            },
            required: ["shorts"]
          }
        }
      });

      const result = await callGeminiWithFailover(apiKey, requestBody);
      return Response.json(result);
    }

    // ACTION 2: AI B-Roll (Veo/Flow/LTX) & Suno Audio Asset Briefs
    if (action === "generate-assets") {
      const systemInstruction = `
You are an AI post-production supervisor creating copy-paste generative prompts for a YouTube travel creator using Google Veo / Flow / LTX Studio for B-roll and Suno AI for custom soundtrack stems and stings.

CHANNEL BIBLE:
${channelBible || "Dry British humour, pragmatic, fast-paced, transparent about costs."}

RULES:
1. AI B-ROLL PROMPTS (5–6 prompts): Write rich, cinematic 16:9 text-to-video prompts covering establishing aerials, transit cutaways, and animated 3D map/route visualisations that bridge gaps in real location footage. Specify lens, camera movement, lighting, and atmosphere—avoid any copyrighted brand logos or text inside video prompts.
2. SUNO AI AUDIO PROMPTS (4–5 prompts): Provide ready-to-paste Suno style/prompt strings with genre, tempo (BPM), instrumentation, mood, and target duration (e.g., 30s energetic travel opener, 60s tense ticking-clock sprint bed, 10s dry comedic brass/pizzicato sting, 45s warm reflective outro).
3. MOTION GRAPHIC CALLOUTS (3–4 items): List exact lower-third text cards, split-screen comparisons, or receipt pop-ups to build in the editor.
4. Use British English spelling for descriptions, keeping generative prompts crisp and production-ready.
      `.trim();

      const userPrompt = `Generate AI B-Roll, Suno AI audio, and motion-graphic asset briefs for:
- Episode Title: ${packaging.title || "Travel Adventure"}
- Format / Category: ${packaging.category || "Travel"}
- Real Trip Ledger:
${ledgerSummary}
- Script Beats & Visual Cues:
${scriptSummary}`;

      const requestBody = JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          maxOutputTokens: 8192,
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              video_prompts: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    shot_purpose: { type: "STRING" },
                    timestamp_hint: { type: "STRING" },
                    prompt: { type: "STRING" }
                  },
                  required: ["shot_purpose", "timestamp_hint", "prompt"]
                }
              },
              audio_cues: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    cue_name: { type: "STRING" },
                    duration_bpm: { type: "STRING" },
                    suno_prompt: { type: "STRING" }
                  },
                  required: ["cue_name", "duration_bpm", "suno_prompt"]
                }
              },
              motion_graphics: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    timestamp_hint: { type: "STRING" },
                    graphic_type: { type: "STRING" },
                    on_screen_copy: { type: "STRING" }
                  },
                  required: ["timestamp_hint", "graphic_type", "on_screen_copy"]
                }
              }
            },
            required: ["video_prompts", "audio_cues", "motion_graphics"]
          }
        }
      });

      const result = await callGeminiWithFailover(apiKey, requestBody);
      return Response.json(result);
    }

    return Response.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Shorts & Assets Edge Function Error:", error);
    return Response.json(
      { error: error.message || "Failed to generate shorts & assets" },
      { status: 500 }
    );
  }
};

export const config = {
  path: "/api/shorts-assets"
};