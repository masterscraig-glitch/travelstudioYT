import { GoogleGenAI, Type } from "@google/genai";

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const { channelBible, category, destination, creativeDirection, budget } = await req.json();
    const direction = creativeDirection || budget || "Grounded real-world logistics and strong storytelling";
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const systemInstruction = `
You are a YouTube packaging strategist specialising in high-retention travel videos across all sub-genres (challenges, luxury reviews, destination guides, food crawls, rail/aviation journeys, and family travel).

CHANNEL BIBLE:
${channelBible || "Dry British humour, pragmatic, fast-paced, transparent about costs."}

RULES:
1. Tailor the tone, pacing, and premise directly to the requested Format and Creative Direction—do NOT force every idea into a frantic budget challenge if the user asked for a relaxed review, guide, or scenic journey.
2. Titles must be under 60 characters with a strong curiosity gap, clear value promise, or compelling contrast.
3. Keep every field concise (1–2 crisp sentences max) so output stays fast and punchy.
4. Base routes, airports, hotels, and prices on realistic real-world travel logistics.
5. Thumbnail concepts: max 3 visual elements and 0–3 words of text.
6. Use British English spelling.
    `.trim();

    const userPrompt = `Generate 3 distinct YouTube travel video concepts for:
- Format / Category: ${category}
- Destination / Route: ${destination || "Anywhere compelling"}
- Creative Direction, Angle & Constraints: ${direction}`;

    const models = ["gemini-4-hydrogen", "gemini-4-neon", "gemini-3.8-flash"];
    let lastError = "All models are temporarily busy. Please try again.";

    for (const model of models) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: userPrompt,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                ideas: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      thumbnail_visual: { type: Type.STRING },
                      thumbnail_text: { type: Type.STRING },
                      hook_premise: { type: Type.STRING },
                      stakes: { type: Type.STRING },
                      logistics_check: { type: Type.STRING }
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

        const parsed = JSON.parse(response.text);
        parsed.ideas = (parsed.ideas || []).map((idea) => ({
          ...idea,
          category,
          creative_direction: direction
        }));

        return Response.json(parsed);
      } catch (err) {
        lastError = err.message || "Model request failed";
        if (lastError.includes("503") || lastError.includes("429") || lastError.toLowerCase().includes("demand")) {
          console.warn(`${model} busy, failing over...`);
          continue;
        }
        throw err;
      }
    }

    throw new Error(lastError);
  } catch (error) {
    console.error("Ideation API Error:", error);
    return Response.json(
      { error: error.message || "Failed to generate ideas" },
      { status: 500 }
    );
  }
};

export const config = {
  path: "/api/ideate"
};
