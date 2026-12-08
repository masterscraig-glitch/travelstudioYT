import {
  requireUser, callGeminiJson, buildRequest, jsonConfig, errorResponse, withStreaming, STR, obj
} from "../lib/gemini.js";

const STYLE_PRESETS = [
  "Blockbuster Travel Documentary",
  "High-Stakes Transit Challenge",
  "Ultra-Luxury Editorial",
  "Gritty Budget Survival"
];

export default withStreaming(async (req) => {
  try {
    await requireUser(req);
    const {
      action,
      channelBible,
      packaging = {},
      targetSlot = "B",
      variantA = {},
      variantB = {},
      variantC = null
    } = await req.json();
    const bible = channelBible || "Channel: Masters on the Move (@MastersOnTheMove). Craig Masters — dry British humour, pragmatic, fast-paced, transparent about costs.";

    if (action === "generate-challenger") {
      const slot = String(targetSlot).toUpperCase() === "C" ? "C" : "B";
      const systemInstruction = `
You are a YouTube CTR & packaging strategist running a 3-way YouTube "Test & Compare" experiment (Variants A, B, and C).

CHANNEL BIBLE:
${bible}

RULES:
1. Inspect the existing variant(s), then engineer a GENUINELY DIFFERENT psychological hook for Variant ${slot} (e.g. if existing variants focus on price/logistics or curiosity gap, pivot Variant ${slot} to a bold verdict, extreme contrast, personal risk, or unexpected twist).
2. Don't repeat the same words between the title and the overlay text—make them complement each other.
3. Variant ${slot} title MUST be under 60 characters.
4. Thumbnail scene: max 3 visual elements and 0–3 words of overlay text.
5. stylePreset must be one of: ${STYLE_PRESETS.join(", ")}.
6. Use British English spelling.
      `.trim();

      const existingB = slot === "C" && (variantB?.title || variantB?.scene)
        ? `\n- Variant B Title: ${variantB.title || "Untitled"}\n- Variant B Thumbnail Scene: ${variantB.scene || "Not specified"}\n- Variant B Overlay Text: ${variantB.textOverlay || "None"}`
        : "";

      const userPrompt = `Create a contrasting Variant ${slot} challenger for this video (must be distinct from existing variant(s)):
- Core Concept: ${packaging.hook_premise || packaging.title || "Travel adventure"}
- Variant A Title: ${variantA.title || "Untitled"}
- Variant A Thumbnail Scene: ${variantA.scene || "Not specified"}
- Variant A Overlay Text: ${variantA.textOverlay || "None"}
- Variant A Expression: ${variantA.emotion || "wide-eyed disbelief"}${existingB}`;

      const schema = obj({
        angle_strategy: STR, title: STR, scene: STR, textOverlay: STR, emotion: STR,
        stylePreset: { type: "STRING", enum: STYLE_PRESETS }
      });
      return Response.json(await callGeminiJson(buildRequest(systemInstruction, userPrompt, jsonConfig(schema, 2048))));
    }

    if (action === "critique") {
      const hasC = Boolean(variantC && (String(variantC.title || "").trim() || String(variantC.scene || "").trim()));
      const winnerEnum = hasC ? ["A", "B", "C"] : ["A", "B"];

      const systemInstruction = `
You are a veteran YouTube packaging consultant evaluating ${hasC ? "three" : "two"} competing Title + Thumbnail combinations before upload for YouTube's native Test & Compare.

CHANNEL BIBLE:
${bible}

EVALUATION CRITERIA:
1. Curiosity gap & emotional pull on a scrolling Home feed.
2. Title + thumbnail synergy: two halves of one story, no duplicated words.
3. Mobile legibility of the 0–3 word overlay and host expression.
4. One crisp, honest, actionable sentence per point. predicted_winner must be ${winnerEnum.map((w) => `"${w}"`).join(" or ")}. British English.
      `.trim();

      const blockC = hasC
        ? `\n\nVARIANT C:\n- Title: "${variantC.title || ""}"\n- Thumbnail Scene: ${variantC.scene || ""}\n- Overlay Text: "${variantC.textOverlay || "NONE"}"\n- Host Expression: ${variantC.emotion || ""}`
        : "";

      const userPrompt = `Compare these packaging variants:

VARIANT A:
- Title: "${variantA.title || ""}"
- Thumbnail Scene: ${variantA.scene || ""}
- Overlay Text: "${variantA.textOverlay || "NONE"}"
- Host Expression: ${variantA.emotion || ""}

VARIANT B:
- Title: "${variantB.title || ""}"
- Thumbnail Scene: ${variantB.scene || ""}
- Overlay Text: "${variantB.textOverlay || "NONE"}"
- Host Expression: ${variantB.emotion || ""}${blockC}`;

      const schemaFields = {
        predicted_winner: { type: "STRING", enum: winnerEnum },
        confidence: STR,
        verdict_headline: STR,
        variant_a_strength: STR,
        variant_a_risk: STR,
        variant_b_strength: STR,
        variant_b_risk: STR,
        ...(hasC ? { variant_c_strength: STR, variant_c_risk: STR } : {}),
        synergy_tip: STR
      };

      const schema = obj(schemaFields);
      return Response.json(await callGeminiJson(buildRequest(systemInstruction, userPrompt, jsonConfig(schema, 2560))));
    }

    return Response.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    return errorResponse(err, "A/B/C test error:");
  }
});

export const config = { path: "/api/ab-test" };
