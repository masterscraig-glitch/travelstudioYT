import {
  requireUser, callGeminiJson, buildRequest, jsonConfig, httpError, errorResponse, withStreaming, STR, arr, obj
} from "../lib/gemini.js";

export default withStreaming(async (req) => {
  try {
    await requireUser(req);
    const { channelBible, projects = [] } = await req.json();

    if (!Array.isArray(projects) || projects.length === 0) {
      throw httpError(400, "Log 48h metrics on at least one project first before running a retrospective.");
    }

    const systemInstruction = `
You are a senior YouTube channel growth strategist auditing real post-publish performance data (CTR %, Average Percentage Viewed, 48h views, and A/B/C test winners) for a travel creator.

CURRENT CHANNEL BIBLE:
${channelBible || "Channel: Masters on the Move (@MastersOnTheMove). Craig Masters — dry British humour, pragmatic, fast-paced, transparent about costs."}

YOUR JOB:
1. Analyse the creator's logged video titles, formats, hooks, A/B/C winners, and 48-hour CTR/retention metrics.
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
- A/B/C Test Winner: ${m.ab_winner || "N/A"}
- 48h Impressions CTR: ${m.ctr ? `${m.ctr}%` : "Not logged"}
- Average View Duration (Retention): ${m.avd ? `${m.avd}%` : "Not logged"}
- 48h Views: ${m.views || "Not logged"}
- Creator Notes: ${m.notes || "None"}
        `.trim();
      })
      .join("\n\n");

    const userPrompt = `Audit these published travel videos and propose Channel Bible upgrades:\n\n${projectSummaries}`;

    const schema = obj({
      headline_finding: STR,
      ctr_winners: arr(STR),
      retention_lessons: arr(STR),
      next_video_bet: STR,
      updated_channel_bible: STR
    });

    return Response.json(await callGeminiJson(buildRequest(systemInstruction, userPrompt, jsonConfig(schema, 4096))));
  } catch (err) {
    return errorResponse(err, "Retrospective error:");
  }
});

export const config = { path: "/api/retrospective" };
