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
1. THE 0–30 SECOND HOOK: Never open with "Hey guys", "Welcome back", or "In today's video". Start in media res. Immediately pay off the thumbnail's visual promise and establish the stakes within 15 seconds.
2. PACING: Introduce a mini-conflict, unexpected twist, or visual pattern interrupt (map animation, cost counter, on-screen graphic) every 45–60 seconds.
3. SHOW, DON'T BROCHURE: Cut Wikipedia-style history dumps. Anchor facts to personal reactions, sensory details, or dry humour.
4. TWO-COLUMN OUTPUT: For every beat, pair the spoken dialogue (or tight A-roll talking points) with exact B-roll, audio, and graphic cues.
5. SHOT LIST: Extract every required establishing shot, transit cutaway, and transition into a practical checklist grouped by location.
6. Use British English spelling and natural spoken cadence.
    `.trim();

    const userPrompt = `Write a complete production script and field shot list for this locked concept:
- Title: ${packaging.title}
- Thumbnail Visual: ${packaging.thumbnail_visual}
- Thumbnail Text: ${packaging.thumbnail_text || "None"}
- Hook Premise: ${packaging.hook_premise}
- Stakes: ${packaging.stakes}
- Logistics Context: ${packaging.logistics_check}
- Target Video Length: ${targetLength || "12–15 minutes"}`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: userPrompt,
      config: {
        systemInstruction,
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