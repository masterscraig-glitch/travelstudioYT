import {
  requireUser, callGeminiJson, buildRequest, jsonConfig, errorResponse, withStreaming,
  formatLedger, STR, arr, obj
} from "../lib/gemini.js";

export default withStreaming(async (req) => {
  try {
    await requireUser(req);
    const { channelBible, packaging = {}, targetLength, creativeDirection, ledgerData } = await req.json();
    const activeDirection =
      creativeDirection || packaging.creative_direction || "Engaging, authentic travel storytelling with strong pacing";
    const hasLedger = Array.isArray(ledgerData?.entries) && ledgerData.entries.length > 0;

    const systemInstruction = `
You are a master YouTube travel scriptwriter focused on Average View Duration (AVD).

CHANNEL BIBLE:
${channelBible || "Channel: Masters on the Move (@MastersOnTheMove). Craig Masters — dry British humour, pragmatic, fast-paced, transparent about costs."}

RETENTION & DIRECTION RULES:
1. CREATIVE DIRECTION: Honour the requested Format and Creative Direction throughout—adapt pacing, tone, and storytelling to match.
2. REAL NUMBERS: If a Verified Field Ledger is provided, weave those exact costs, routes, and times into the spoken beats and final payoff. Never invent costs.
3. STRUCTURE: 7–8 narrative beats (0:00 Hook, Setup & Promise, Act 1 Arrival/Departure, Midpoint Discovery/Twist, Act 2 Escalation/Deep Dive, Climax/Highlight, Final Verdict & Payoff).
4. THE 0–30 SECOND HOOK: Never open with "Hey guys", "Welcome back", or "In today's video". Start in media res, pay off the thumbnail immediately, and say why the viewer should stay within 15 seconds.
5. CONCISE & FILMABLE: 2–4 punchy spoken sentences per beat. Visual cues and pattern interrupts: 1 sentence each.
6. SHOT LIST: 3–4 essential shots per location across 3–4 key locations.
7. Use British English spelling.
    `.trim();

    const userPrompt = `Write a retention beat sheet and field shot list for:
- Title: ${packaging.title}
- Format / Category: ${packaging.category || "Travel Video"}
- Creative Direction & Angle: ${activeDirection}
- Thumbnail Visual: ${packaging.thumbnail_visual}
- Thumbnail Text: ${packaging.thumbnail_text || "None"}
- Hook Premise: ${packaging.hook_premise}
- Stakes / Core Tension: ${packaging.stakes}
- Logistics Context: ${packaging.logistics_check}
- Target Length: ${targetLength || "12–15 minutes"}${hasLedger ? `\n- Verified Field Ledger:\n${formatLedger(ledgerData)}` : ""}`;

    const schema = obj({
      beats: arr(obj({
        timestamp_target: STR, section_name: STR, spoken_dialogue: STR, visual_cue: STR, pattern_interrupt: STR
      })),
      field_shot_list: arr(obj({ location: STR, shots: arr(STR) }))
    });

    const result = await callGeminiJson(buildRequest(systemInstruction, userPrompt, jsonConfig(schema, 4096)));
    return Response.json(result);
  } catch (err) {
    return errorResponse(err, "Script error:");
  }
});

export const config = { path: "/api/script" };
