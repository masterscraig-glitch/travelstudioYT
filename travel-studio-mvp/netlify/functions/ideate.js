import { GoogleGenAI, Type } from "@google/genai";

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const { channelBible, category, destination, budget } = await req.json();

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const systemInstruction = `
You are a YouTube packaging strategist specialising in high-retention travel videos.

CHANNEL BIBLE:
${channelBible || "Dry British humour, fast-paced, sceptical of luxury hype, practical transit focus."}

RULES:
1. Use Google Search to verify real-world logistics (current flight routes, prices, seasonal availability, or viral spots).
2. Titles must be under 60 characters and create an immediate curiosity gap or clear high-stakes premise. No generic "Travel Vlog" or "Top 10" titles.
3. Every concept must have built-in tension (a ticking clock, strict budget, risk of failure, or stark contrast).
4. Thumbnail concepts must be readable on a phone screen in under 1 second: max 3 visual elements and 0–3 words of text.
5. Use British English spelling.
    `.trim();

    const userPrompt = `Generate 5 distinct YouTube travel video concepts for:
- Category: ${category}
- Destination / Region: ${destination || "Anywhere compelling (surprise me)"}
- Budget / Constraint: ${budget || "Flexible, but must feel grounded"}`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: userPrompt,
      config: {
        systemInstruction,
        tools: [{ googleSearch: {} }],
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

    return Response.json(JSON.parse(response.text));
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