import { GoogleGenAI, Type } from "@google/genai";

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const { channelBible, packaging, targetLength } = await req.json();
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const systemInstruction = `
You are a master YouTube travel scriptwriter focused on Average View Duration (AVD).

CHANNEL BIBLE:
${channelBible || "Dry British humour, pragmatic, fast-paced, transparent about costs."}

RETENTION RULES:
1. STRUCTURE: Break the video into 7–8 high-impact narrative beats (0:00 Hook, Stakes & Rules, Act 1 Departure, Midpoint Twist, Act 2 Setback, Climax, Final Cost & Payoff).
2. THE 0–30 SECOND HOOK: Never open with "Hey guys", "Welcome back", or "In today's video". Start in media res, pay off the thumbnail immediately, and establish the stakes within 15 seconds.
3. CONCISE & FILMABLE: Write 2–4 punchy, natural spoken sentences or A-roll talking points per beat (no long history lectures). Keep visual cues and pattern interrupts crisp (1 sentence each).
4. SHOT LIST: Group 3–4 essential shots per location across 3–4 key locations.
5. Use British English spelling.
    `.trim();

    const userPrompt = `Write a retention beat sheet and field shot list for:
- Title: ${packaging.title}
- Thumbnail Visual: ${packaging.thumbnail_visual}
- Thumbnail Text: ${packaging.thumbnail_text || "None"}
- Hook Premise: ${packaging.hook_premise}
- Stakes: ${packaging.stakes}
- Logistics Context: ${packaging.logistics_check}
- Target Length: ${targetLength || "12–15 minutes"}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: userPrompt,
      config: {
        systemInstruction,
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            beats: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  timestamp_target: { type: Type.STRING },
                  section_name: { type: Type.STRING },
                  spoken_dialogue: { type: Type.STRING },
                  visual_cue: { type: Type.STRING },
                  pattern_interrupt: { type: Type.STRING }
                },
                required: [
                  "timestamp_target",
                  "section_name",
                  "spoken_dialogue",
                  "visual_cue",
                  "pattern_interrupt"
                ]
              }
            },
            field_shot_list: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  location: { type: Type.STRING },
                  shots: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  }
                },
                required: ["location", "shots"]
              }
            }
          },
          required: ["beats", "field_shot_list"]
        }
      }
    });

    if (response.candidates?.[0]?.finishReason === "MAX_TOKENS") {
      throw new Error("Script output was truncated. Please try generating again.");
    }

    return Response.json(JSON.parse(response.text));
  } catch (error) {
    console.error("Script API Error:", error);
    return Response.json(
      { error: error.message || "Failed to generate script" },
      { status: 500 }
    );
  }
};

export const config = {
  path: "/api/script"
};
