import {
  requireUser, callGeminiJson, buildRequest, jsonConfig, errorResponse, methodNotAllowed, STR, obj
} from "../lib/gemini.js";

const STYLE_PRESETS = [
  "Blockbuster Travel Documentary",
  "High-Stakes Transit Challenge",
  "Ultra-Luxury Editorial",
  "Gritty Budget Survival"
];

export default async (req) => {
  if (req.method !== "POST") return methodNotAllowed();
  try {
    await requireUser(req);
    const { action, channelBible, packaging = {}, variantA = {}, variantB = {} } = await req.json();
    const bible = channelBible || "Dry British humour, pragmatic, fast-paced, transparent about costs.";

    if (action === "generate-challenger") {
      const systemInstruction = `
You are a YouTube CTR & packaging strategist running a YouTube "Test & Compare" experiment.

CHANNEL BIBLE:
${bible}

RULES:
1. Inspect Variant A, then engineer a GENUINELY DIFFERENT psychological hook for Variant B (e.g. if A is about price/logistics, pivot B to a curiosity gap, extreme contrast, personal stakes, or a bold verdict).
2. Don't repeat the same words between the title and the overlay text—make them complement each other.
3. Variant B title MUST be under 60 characters.
4. Thumbnail scene: max 3 visual elements and 0–3 words of overlay text.
5. stylePreset must be one of: ${STYLE_PRESETS.join(", ")}.
6. Use British English spelling.
      `.trim();

      const userPrompt = `Create a contrasting Variant B challenger for this video:
- Core Concept: ${packaging.hook_premise || packaging.title || "Travel adventure"}
- Variant A Title: ${variantA.title || "Untitled"}
- Variant A Thumbnail Scene: ${variantA.scene || "Not specified"}
- Variant A Overlay Text: ${variantA.textOverlay || "None"}
- Variant A Expression: ${variantA.emotion || "wide-eyed disbelief"}`;

      const schema = obj({
        angle_strategy: STR, title: STR, scene: STR, textOverlay: STR, emotion: STR,
        stylePreset: { type: "STRING", enum: STYLE_PRESETS }
      });
      return Response.json(await callGeminiJson(buildRequest(systemInstruction, userPrompt, jsonConfig(schema, 2048))));
    }

    if (action === "critique") {
      const systemInstruction = `
You are a veteran YouTube packaging consultant evaluating two competing Title + Thumbnail combinations before upload.

CHANNEL BIBLE:
${bible}

EVALUATION CRITERIA:
1. Curiosity gap & emotional pull on a scrolling Home feed.
2. Title + thumbnail synergy: two halves of one story, no duplicated words.
3. Mobile legibility of the 0–3 word overlay and host expression.
4. One crisp, honest, actionable sentence per point. predicted_winner must be "A" or "B". British English.
      `.trim();

      const userPrompt = `Compare these two packaging variants:

VARIANT A:
- Title: "${variantA.title || ""}"
- Thumbnail Scene: ${variantA.scene || ""}
- Overlay Text: "${variantA.textOverlay || "NONE"}"
- Host Expression: ${variantA.emotion || ""}

VARIANT B:
- Title: "${variantB.title || ""}"
- Thumbnail Scene: ${variantB.scene || ""}
- Overlay Text: "${variantB.textOverlay || "NONE"}"
- Host Expression: ${variantB.emotion || ""}`;

      const schema = obj({
        predicted_winner: { type: "STRING", enum: ["A", "B"] },
        confidence: STR, verdict_headline: STR,
        variant_a_strength: STR, variant_a_risk: STR,
        variant_b_strength: STR, variant_b_risk: STR,
        synergy_tip: STR
      });
      return Response.json(await callGeminiJson(buildRequest(systemInstruction, userPrompt, jsonConfig(schema, 2048))));
    }

    return Response.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    return errorResponse(err, "A/B test error:");
  }
};

export const config = { path: "/api/ab-test" };
