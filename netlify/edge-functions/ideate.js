function parseModelJson(raw) {
  const cleaned = String(raw || "")
    .replace(/^```json\s*/i, "")
    .replace(/```\s*\$/i, "")
    .trim();
  return JSON.parse(cleaned);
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

    const { channelBible, category, destination, creativeDirection, budget } = await req.json();
    const direction = creativeDirection || budget || "Grounded real-world logistics and strong storytelling";

    const systemInstruction = `
You are a YouTube packaging strategist specialising in high-retention travel videos across all sub-genres (challenges, luxury reviews, destination guides, food crawls, rail/aviation journeys, and family travel).

CHANNEL BIBLE:
${channelBible || "Dry British humour, pragmatic, fast-paced, transparent about costs."}

RULES:
1. Use Google Search to verify real-world flight routes, train operators, ticket prices, or seasonal opening details.
2. Tailor the tone, pacing, and premise directly to the requested Format and Creative Direction—do NOT force every idea into a frantic budget challenge if the user asked for a relaxed review, guide, or scenic journey.
3. Titles must be under 60 characters with a strong curiosity gap, clear value promise, or compelling contrast.
4. Keep every field concise (1–2 crisp sentences max) so output stays fast and punchy.
5. Thumbnail concepts: max 3 visual elements and 0–3 words of text.
6. Use British English spelling.
    `.trim();

    const userPrompt = `Generate 3 distinct YouTube travel video concepts for:
- Format / Category: ${category}
- Destination / Route: ${destination || "Anywhere compelling"}
- Creative Direction, Angle & Constraints: ${direction}`;

    const requestBody = JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      tools: [{ google_search: {} }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            ideas: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  title: { type: "STRING" },
                  thumbnail_visual: { type: "STRING" },
                  thumbnail_text: { type: "STRING" },
                  hook_premise: { type: "STRING" },
                  stakes: { type: "STRING" },
                  logistics_check: { type: "STRING" }
                },
                required: [
                  "title",
                  "thumbnail_visual",
                  "thumbnail_text",
                  "hook_premise",
                  "stakes",
                  "logistics_check"
                ]
              }
            }
          },
          required: ["ideas"]
        }
      }
    });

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
        if (!rawText) throw new Error("No ideas returned by Gemini.");
        const parsed = parseModelJson(rawText);
        parsed.ideas = (parsed.ideas || []).map((idea) => ({
          ...idea,
          category,
          creative_direction: direction
        }));
        return Response.json(parsed);
      }

      lastError = geminiData.error?.message || `Gemini API error (${geminiRes.status})`;
      if (geminiRes.status === 503 || geminiRes.status === 429) {
        console.warn(`${model} unavailable (${geminiRes.status}), failing over...`);
        continue;
      }
      throw new Error(lastError);
    }

    throw new Error(lastError);
  } catch (error) {
    console.error("Ideation Edge Function Error:", error);
    return Response.json(
      { error: error.message || "Failed to generate ideas" },
      { status: 500 }
    );
  }
};

export const config = {
  path: "/api/ideate"
};