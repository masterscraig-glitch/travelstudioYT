export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const apiKey = Netlify.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is missing in Netlify environment variables.");
    }

    const { channelBible, packaging, targetLength } = await req.json();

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

    const requestBody = JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: {
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            beats: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  timestamp_target: { type: "STRING" },
                  section_name: { type: "STRING" },
                  spoken_dialogue: { type: "STRING" },
                  visual_cue: { type: "STRING" },
                  pattern_interrupt: { type: "STRING" }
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
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  location: { type: "STRING" },
                  shots: {
                    type: "ARRAY",
                    items: { type: "STRING" }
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

    const models = ["gemini-4-hydrogen", "gemini-4-neon", "gemini-3.8-flash"];
    let lastError = "All models are currently busy. Please try again in a moment.";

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
        if (!rawText) {
          throw new Error("No script returned by Gemini.");
        }
        return Response.json(JSON.parse(rawText));
      }

      lastError = geminiData.error?.message || `Gemini API error (${geminiRes.status})`;

      // Automatically fall back to the next model on temporary 503 overload or 429 rate limit
      if (geminiRes.status === 503 || geminiRes.status === 429) {
        console.warn(`${model} unavailable (${geminiRes.status}), trying next model...`);
        continue;
      }

      throw new Error(lastError);
    }

    throw new Error(lastError);
  } catch (error) {
    console.error("Script Edge Function Error:", error);
    return Response.json(
      { error: error.message || "Failed to generate script" },
      { status: 500 }
    );
  }
};

export const config = {
  path: "/api/script"
};
