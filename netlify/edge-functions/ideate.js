import { requireUser, callGeminiJson, buildRequest, errorResponse, withStreaming } from "../lib/gemini.js";

export default withStreaming(async (req) => {
  try {
    await requireUser(req);
    const { channelBible, category, destination, creativeDirection } = await req.json();
    const direction = creativeDirection || "Grounded real-world logistics and strong storytelling";

    const systemInstruction = `
You are a YouTube packaging strategist specialising in high-retention travel videos across all sub-genres (challenges, luxury reviews, destination guides, food crawls, rail/aviation journeys, and family travel).

CHANNEL BIBLE:
${channelBible || "Channel: Masters on the Move (@MastersOnTheMove). Craig Masters — dry British humour, pragmatic, fast-paced, transparent about costs."}

RULES:
1. Use Google Search to verify real-world flight routes, train operators, ticket prices, or seasonal opening details.
2. Tailor the tone, pacing, and premise to the requested Format and Creative Direction—do NOT force every idea into a frantic budget challenge if the user asked for a relaxed review, guide, or scenic journey.
3. Titles must be under 60 characters with a strong curiosity gap, clear value promise, or compelling contrast.
4. Keep every field concise (1–2 crisp sentences max).
5. Thumbnail concepts: max 3 visual elements and 0–3 words of text.
6. Use British English spelling.
7. OUTPUT: reply with ONLY a JSON object (no markdown, no commentary) in exactly this shape:
{"ideas":[{"title":"","thumbnail_visual":"","thumbnail_text":"","hook_premise":"","stakes":"","logistics_check":""}]}
    `.trim();

    const userPrompt = `Generate 3 distinct YouTube travel video concepts for:
- Format / Category: ${category}
- Destination / Route: ${destination || "Anywhere compelling"}
- Creative Direction, Angle & Constraints: ${direction}`;

    // Search grounding plus a strict JSON schema isn't supported on every model,
    // so the JSON shape is enforced in the prompt instead.
    const parsed = await callGeminiJson(
      buildRequest(
        systemInstruction,
        userPrompt,
        { maxOutputTokens: 2048, thinkingConfig: { thinkingLevel: "low" } },
        { tools: [{ google_search: {} }] }
      )
    );

    const ideas = (Array.isArray(parsed.ideas) ? parsed.ideas : [])
      .slice(0, 3)
      .map((idea) => ({ ...idea, category, creative_direction: direction }));
    if (!ideas.length) throw new Error("No ideas came back. Try again.");
    return Response.json({ ideas });
  } catch (err) {
    return errorResponse(err, "Ideation error:");
  }
});

export const config = { path: "/api/ideate" };
