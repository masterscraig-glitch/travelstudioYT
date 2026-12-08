function parseModelJson(raw) {
  const cleaned = String(raw || "")
    .replace(/^```json\s*/i, "")
    .replace(/```\s*\$/i, "")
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

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const apiKey = Netlify.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is missing in Netlify environment variables.");
    }

    const { action, channelBible, packaging = {}, variantA = {}, variantB = {} } = await req.json();

    // ACTION 1: Generate a high-contrast Challenger (Variant B)
    if (action === "generate-challenger") {
      const systemInstruction = `
You are a YouTube CTR & packaging strategist running a YouTube "Test & Compare" A/B experiment.

CHANNEL BIBLE:
${channelBible || "Dry British humour, pragmatic, fast-paced, transparent about costs."}

RULES:
1. Inspect Variant A's title and thumbnail concept, then engineer a GENUINELY DIFFERENT psychological hook for Variant B (e.g., if Variant A focuses on price/logistics, pivot Variant B to curiosity gap, extreme contrast, personal stakes, or a bold verdict).
2. Avoid repeating the exact same words between the Title and the Thumbnail Overlay Text—make them complement each other.
3. Variant B title MUST be under 60 characters.
4. Thumbnail scene must have max 3 visual elements and 0–3 words of overlay text.
5. Use British English spelling.
      `.trim();

      const userPrompt = `Create a contrasting Variant B challenger for this video:
- Core Concept / Context: ${packaging.hook_premise || packaging.title || "Travel adventure"}
- Variant A Title: ${variantA.title || "Untitled"}
- Variant A Thumbnail Scene: ${variantA.scene || "Not specified"}
- Variant A Overlay Text: ${variantA.textOverlay || "None"}
- Variant A Expression: ${variantA.emotion || "wide-eyed disbelief"}`;

      const requestBody = JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              angle_strategy: { type: "STRING" },
              title: { type: "STRING" },
              scene: { type: "STRING" },
              textOverlay: { type: "STRING" },
              emotion: { type: "STRING" },
              stylePreset: { type: "STRING" }
            },
            required: ["angle_strategy", "title", "scene", "textOverlay", "emotion", "stylePreset"]
          }
        }
      });

      const result = await callGeminiWithFailover(apiKey, requestBody);
      return Response.json(result);
    }

    // ACTION 2: Head-to-Head CTR Packaging Critique
    if (action === "critique") {
      const systemInstruction = `
You are a veteran YouTube packaging consultant evaluating two competing Title + Thumbnail combinations before upload.

CHANNEL BIBLE:
${channelBible || "Dry British humour, pragmatic, fast-paced, transparent about costs."}

EVALUATION CRITERIA:
1. Curiosity Gap & Emotional Pull: Which hook forces a viewer scrolling their Home feed to click?
2. Title + Thumbnail Synergy: Do the title and thumbnail tell two halves of the story without duplicating words?
3. Mobile Feed Legibility: Will the 0–3 word overlay and host expression read clearly on a phone screen?
4. Keep every bullet crisp, honest, and actionable (1 sentence max per point). Use British English.
      `.trim();

      const userPrompt = `Compare these two YouTube packaging variants head-to-head:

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

      const requestBody = JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              predicted_winner: { type: "STRING" },
              confidence: { type: "STRING" },
              verdict_headline: { type: "STRING" },
              variant_a_strength: { type: "STRING" },
              variant_a_risk: { type: "STRING" },
              variant_b_strength: { type: "STRING" },
              variant_b_risk: { type: "STRING" },
              synergy_tip: { type: "STRING" }
            },
            required: [
              "predicted_winner",
              "confidence",
              "verdict_headline",
              "variant_a_strength",
              "variant_a_risk",
              "variant_b_strength",
              "variant_b_risk",
              "synergy_tip"
            ]
          }
        }
      });

      const result = await callGeminiWithFailover(apiKey, requestBody);
      return Response.json(result);
    }

    return Response.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("A/B Test Edge Function Error:", error);
    return Response.json(
      { error: error.message || "Failed to run A/B analysis" },
      { status: 500 }
    );
  }
};

export const config = {
  path: "/api/ab-test"
};