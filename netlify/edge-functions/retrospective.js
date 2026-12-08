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

    const { channelBible, projects = [] } = await req.json();

    if (!Array.isArray(projects) || projects.length === 0) {
      throw new Error("Log 48h metrics on at least one project first before running a retrospective.");
    }

    const systemInstruction = `
You are a senior YouTube channel growth strategist auditing real post-publish performance data (CTR %, Average Percentage Viewed, 48h views, and A/B test winners) for a travel creator.

CURRENT CHANNEL BIBLE:
${channelBible || "Dry British humour, pragmatic, fast-paced, transparent about costs."}

YOUR JOB:
1. Analyse the creator's logged video titles, formats, hooks, A/B winners, and 48-hour CTR/retention metrics.
2. Identify concrete patterns: which packaging angles drove the highest CTR, what caused retention wins or drop-offs, and which formats should be doubled down on.
3. Produce a refined, upgraded version of the Channel Bible that preserves the creator's core voice while adding data-backed packaging and pacing rules learned from their real uploads.
4. Keep every point sharp, specific, and grounded in the numbers provided. Use British English spelling.
    `.trim();

    const projectSummaries = projects
      .map((p, idx) => {
        const m = p.metrics || {};
        return `
VIDEO #${idx + 1}: "${p.title}"
- Format / Category: ${p.category || "Travel"}
- Thumbnail Overlay Text: "${p.thumbnail_text || "NONE"}"
- Hook Premise: ${p.hook_premise || "N/A"}
- A/B Test Winner: ${m.ab_winner || "N/A"}
- 48h Impressions CTR: ${m.ctr ? `${m.ctr}\%` : "Not logged"} - Average View Duration (Retention): ${m.avd ? `${m.avd}%` : "Not logged"}
- 48h Views: ${m.views || "Not logged"}
- Creator Notes: ${m.notes || "None"}
        `.trim();
      })
      .join("\n\n");

    const userPrompt = `Audit these published travel videos and propose Channel Bible upgrades:\n\n${projectSummaries}`;

    const requestBody = JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: {
        maxOutputTokens: 4096,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            headline_finding: { type: "STRING" },
            ctr_winners: {
              type: "ARRAY",
              items: { type: "STRING" }
            },
            retention_lessons: {
              type: "ARRAY",
              items: { type: "STRING" }
            },
            next_video_bet: { type: "STRING" },
            updated_channel_bible: { type: "STRING" }
          },
          required: [
            "headline_finding",
            "ctr_winners",
            "retention_lessons",
            "next_video_bet",
            "updated_channel_bible"
          ]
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
        if (!rawText) throw new Error("No retrospective returned by Gemini.");
        return Response.json(parseModelJson(rawText));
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
    console.error("Retrospective Edge Function Error:", error);
    return Response.json(
      { error: error.message || "Failed to run channel retrospective" },
      { status: 500 }
    );
  }
};

export const config = {
  path: "/api/retrospective"
};
