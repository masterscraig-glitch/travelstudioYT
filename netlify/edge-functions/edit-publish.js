function parseModelJson(raw) {
  const cleaned = String(raw || "")
    .replace(/^```json\s*/i, "")
    .replace(/```\s*\$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

async function waitForFileActive(fileUri, apiKey) {
  const filePath = fileUri.includes("/v1beta/")
    ? fileUri.split("/v1beta/")[1]
    : fileUri.replace(/^https?:\/\/[^/]+\//, "");

  for (let i = 0; i < 12; i++) {
    const checkRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/${filePath}?key=${apiKey}`
    );
    if (checkRes.ok) {
      const info = await checkRes.json();
      if (info.state === "ACTIVE") return true;
      if (info.state === "FAILED") {
        throw new Error("Google video processing failed. Try a shorter or MP4 clip.");
      }
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
}

function formatSecondsToMmSs(totalSec) {
  const s = Math.max(0, Math.round(Number(totalSec) || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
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

    const body = await req.json();

    if (body.action === "init-upload") {
      const { fileName, fileSize, mimeType } = body;
      const startRes = await fetch(
        `https://generativelanguage.googleapis.com/upload/v1beta/files?key=${apiKey}`,
        {
          method: "POST",
          headers: {
            "X-Goog-Upload-Protocol": "resumable",
            "X-Goog-Upload-Command": "start",
            "X-Goog-Upload-Header-Content-Length": String(fileSize),
            "X-Goog-Upload-Header-Content-Type": mimeType || "video/mp4",
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            file: { display_name: fileName || "travel-footage.mp4" }
          })
        }
      );

      if (!startRes.ok) {
        const errText = await startRes.text();
        throw new Error(`Could not start video upload session: ${errText}`);
      }

      const uploadUrl = startRes.headers.get("x-goog-upload-url");
      if (!uploadUrl) {
        throw new Error("No upload URL returned by Gemini Files API.");
      }

      return Response.json({ uploadUrl });
    }

    const {
      channelBible,
      packaging = {},
      scriptData = null,
      checkedShots = [],
      clips = [],
      fileUri = null,
      mimeType = null,
      transcript = ""
    } = body;

    // Support both multi-clip array and legacy single-clip parameters
    const normalizedClips =
      Array.isArray(clips) && clips.length > 0
        ? clips
        : fileUri
        ? [{ fileUri, mimeType: mimeType || "video/mp4", fileName: "Clip 1", durationSec: 0, offsetSec: 0 }]
        : [];

    for (const clip of normalizedClips) {
      const isReady = await waitForFileActive(clip.fileUri, apiKey);
      if (!isReady) {
        return Response.json(
          {
            processing: true,
            error: `Clip "${clip.fileName || "video"}" is still transcoding on Google's servers. Wait 10 seconds and click Generate Edit & Publish Kit again (no re-upload needed).`
          },
          { status: 202 }
        );
      }
    }

    const systemInstruction = `
You are a senior YouTube travel video editor and channel growth strategist.

CHANNEL BIBLE:
${channelBible || "Dry British humour, pragmatic, fast-paced, transparent about costs."}

YOUR JOB:
1. MULTI-CLIP STITCHED TIMELINE MARKERS: Analyse all attached video clips (in chronological sequence) or the rough transcript against the locked script and shot list.
   - If multiple clips are attached with cumulative timeline offsets, calculate each marker's "timecode" as a CONTINUOUS MASTER TIMELINE MM:SS timecode (Clip Start Offset + local timestamp inside that clip) and prefix the label with "[Clip 1]", "[Clip 2]", etc.
   - Assign each marker a colour:
     * "GREEN": Hero A-roll take, strong hook line, or money shot to keep.
     * "AMBER": Insert B-roll, animated route map, price counter graphic, or sound-design pattern interrupt.
     * "RED": Dead air, wind noise, stumble, or section to trim tightly.
2. COVERAGE & EDIT AUDIT:
   - List the 3–5 strongest hero moments found across the clips.
   - Flag any planned script beats or field shots that appear missing or need voiceover bridging.
   - Give 3 sharp pacing/music/graphic edit notes.
3. YOUTUBE STUDIO PUBLISH KIT:
   - Clickable 00:00 chapter list formatted for YouTube descriptions (must start with 00:00).
   - High-converting SEO video description (2 short paragraphs + route/cost breakdown, matching the Channel Bible voice, no clichés).
   - Engaging pinned comment question to spark viewer replies.
   - 12–15 comma-separated YouTube search tags.
4. Use British English spelling throughout.
    `.trim();

    const scriptSummary = scriptData?.beats
      ? scriptData.beats.map((b) => `${b.timestamp_target} ${b.section_name}: ${b.spoken_dialogue}`).join("\n")
      : "No formal script generated yet.";

    const shotSummary = scriptData?.field_shot_list
      ? scriptData.field_shot_list
          .map((loc, lIdx) =>
            `${loc.location}: ${(loc.shots || [])
              .map((s, sIdx) => `${checkedShots.includes(`${lIdx}-${sIdx}`) ? "[FILMED]" : "[UNCHECKED]"} ${s}`)
              .join("; ")}`
          )
          .join("\n")
      : "No shot list recorded.";

    const clipManifest =
      normalizedClips.length > 0
        ? `\nATTACHED VIDEO CLIPS IN SEQUENCE (${normalizedClips.length} clip(s)):\n` +
          normalizedClips
            .map(
              (c, i) =>
                `- Clip ${i + 1} ("${c.fileName || `Clip \${i + 1}`}"): Master Timeline Offset = ${formatSecondsToMmSs(c.offsetSec)} (${Math.round(c.offsetSec || 0)}s), Clip Duration = ${formatSecondsToMmSs(c.durationSec)}`
            )
            .join("\n")
        : "";

    const contextPrompt = `
PROJECT PACKAGING:
- Title: ${packaging.title || "Travel Video"}
- Category: ${packaging.category || "Travel"}
- Hook Premise: ${packaging.hook_premise || ""}
- Stakes: ${packaging.stakes || ""}
- Logistics: ${packaging.logistics_check || ""}
${clipManifest}

PLANNED SCRIPT BEATS:
${scriptSummary}

FIELD SHOT LIST STATUS:
${shotSummary}

${transcript ? `ROUGH TRANSCRIPT / FIELD NOTES:\n\${transcript}` : "Analyse the attached video clip(s) directly in chronological order, paying attention to spoken dialogue, visual scenery, pacing, and audio clarity."}
    `.trim();

    const userParts = [];
    normalizedClips.forEach((clip) => {
      userParts.push({
        file_data: {
          mime_type: clip.mimeType || "video/mp4",
          file_uri: clip.fileUri
        }
      });
    });
    userParts.push({ text: contextPrompt });

    const requestBody = JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: userParts }],
      generationConfig: {
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            markers: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  timecode: { type: "STRING" },
                  color: { type: "STRING" },
                  label: { type: "STRING" },
                  note: { type: "STRING" }
                },
                required: ["timecode", "color", "label", "note"]
              }
            },
            hero_moments: {
              type: "ARRAY",
              items: { type: "STRING" }
            },
            missing_coverage: {
              type: "ARRAY",
              items: { type: "STRING" }
            },
            edit_notes: {
              type: "ARRAY",
              items: { type: "STRING" }
            },
            publish_kit: {
              type: "OBJECT",
              properties: {
                chapters: { type: "STRING" },
                description: { type: "STRING" },
                pinned_comment: { type: "STRING" },
                tags: { type: "STRING" }
              },
              required: ["chapters", "description", "pinned_comment", "tags"]
            }
          },
          required: ["markers", "hero_moments", "missing_coverage", "edit_notes", "publish_kit"]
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
        if (!rawText) throw new Error("No edit analysis returned by Gemini.");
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
    console.error("Edit-Publish Edge Function Error:", error);
    return Response.json(
      { error: error.message || "Failed to analyse footage" },
      { status: 500 }
    );
  }
};

export const config = {
  path: "/api/edit-publish"
};
