import {
  requireUser, callGeminiJson, buildRequest, jsonConfig, errorResponse, withStreaming,
  formatLedger, STR, arr, obj
} from "../lib/gemini.js";

export default withStreaming(async (req) => {
  try {
    await requireUser(req);
    const { action, channelBible, packaging = {}, scriptData = null, ledgerData = null } = await req.json();
    const bible = channelBible || "Channel: Masters on the Move (@MastersOnTheMove). Craig Masters — dry British humour, pragmatic, fast-paced, transparent about costs.";
    const scriptSummary = scriptData?.beats
      ? scriptData.beats
          .map((b) => `${b.timestamp_target} ${b.section_name}: ${b.spoken_dialogue} (Visual: ${b.visual_cue})`)
          .join("\n")
      : "No full script generated yet—base it on the locked packaging.";
    const ledgerSummary = formatLedger(ledgerData);

    if (action === "generate-shorts") {
      const systemInstruction = `
You are a YouTube Shorts retention strategist for travel creators.

CHANNEL BIBLE:
${bible}

RULES:
1. Extract 3 standalone 45–60 second vertical (9:16) concepts from the main episode that need zero extra logistics.
2. Give each a distinct hook angle (e.g. Price Shock / Receipts, High-Stress Transit Gamble, Expectation vs Reality Verdict).
3. FIRST 3 SECONDS: an immediate visual + spoken scroll-stopper—never "Hey guys" or "In this Short".
4. SEAMLESS LOOP: the final line must flow straight back into the opening line when YouTube loops it.
5. Spoken scripts 95–130 words each. Use only real costs from the ledger. British English.
      `.trim();

      const userPrompt = `Create 3 YouTube Shorts scripts from this episode:
- Episode Title: ${packaging.title || "Travel Adventure"}
- Hook Premise: ${packaging.hook_premise || ""}
- Stakes: ${packaging.stakes || ""}
- Real Trip Ledger:
${ledgerSummary}
- Main Episode Beats:
${scriptSummary}`;

      const schema = obj({
        shorts: arr(obj({
          angle_badge: STR, short_title: STR, hook_0_3s: STR, spoken_script: STR,
          on_screen_text: arr(STR), loop_bridge: STR
        }))
      });
      return Response.json(await callGeminiJson(buildRequest(systemInstruction, userPrompt, jsonConfig(schema))));
    }

    if (action === "generate-assets") {
      const systemInstruction = `
You are an AI post-production supervisor writing copy-paste prompts for a YouTube travel creator who uses Google Veo / Flow / LTX Studio for B-roll and Suno AI for soundtrack beds and stings.

CHANNEL BIBLE:
${bible}

RULES:
1. AI B-ROLL (5–6 prompts): rich cinematic 16:9 text-to-video prompts—establishing aerials, transit cutaways, animated 3D map/route visualisations that bridge gaps in real footage. Specify lens, camera movement, lighting, atmosphere. No brand logos or text in video prompts.
2. SUNO AUDIO (4–5 prompts): ready-to-paste style strings with genre, BPM, instrumentation, mood and target duration (e.g. 30s opener, 60s ticking-clock bed, 10s comedic sting, 45s reflective outro).
3. MOTION GRAPHICS (3–4 items): exact lower-third copy, split-screen comparisons, or receipt pop-ups—use real ledger figures only.
4. British English for descriptions.
      `.trim();

      const userPrompt = `Generate AI B-roll, Suno audio and motion-graphic briefs for:
- Episode Title: ${packaging.title || "Travel Adventure"}
- Format / Category: ${packaging.category || "Travel"}
- Real Trip Ledger:
${ledgerSummary}
- Script Beats & Visual Cues:
${scriptSummary}`;

      const schema = obj({
        video_prompts: arr(obj({ shot_purpose: STR, timestamp_hint: STR, prompt: STR })),
        audio_cues: arr(obj({ cue_name: STR, duration_bpm: STR, suno_prompt: STR })),
        motion_graphics: arr(obj({ timestamp_hint: STR, graphic_type: STR, on_screen_copy: STR }))
      });
      return Response.json(await callGeminiJson(buildRequest(systemInstruction, userPrompt, jsonConfig(schema))));
    }

    return Response.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    return errorResponse(err, "Shorts & assets error:");
  }
});

export const config = { path: "/api/shorts-assets" };
