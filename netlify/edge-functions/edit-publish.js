import {
  requireUser, callGeminiJson, jsonConfig, getGeminiKey, httpError, errorResponse, withStreaming,
  GEMINI_BASE, STR, arr, obj
} from "../lib/gemini.js";

export default withStreaming(async (req) => {
  try {
    await requireUser(req);
    const body = await req.json();
    if (body.action === "init-upload") return Response.json(await initUpload(req, body));
    if (body.action === "file-status") return Response.json(await fileStatus(body));
    if (body.action === "analyze") return Response.json(await analyze(body));
    return Response.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    return errorResponse(err, "Edit & Publish error:");
  }
});

// Opens a resumable upload so the browser can send the video straight to Gemini.
// The key goes in a header, so it never appears in the upload URL handed to the browser.
async function initUpload(req, { fileName, fileSize, mimeType }) {
  if (!fileSize) throw httpError(400, "Missing file size.");
  const headers = {
    "x-goog-api-key": getGeminiKey(),
    "X-Goog-Upload-Protocol": "resumable",
    "X-Goog-Upload-Command": "start",
    "X-Goog-Upload-Header-Content-Length": String(fileSize),
    "X-Goog-Upload-Header-Content-Type": mimeType || "video/mp4",
    "Content-Type": "application/json"
  };
  const origin = req.headers.get("origin");
  if (origin) headers.Origin = origin;

  const res = await fetch(`${GEMINI_BASE}/upload/v1beta/files`, {
    method: "POST",
    headers,
    body: JSON.stringify({ file: { display_name: String(fileName || "clip").slice(0, 100) } })
  });
  const uploadUrl = res.headers.get("x-goog-upload-url");
  if (!res.ok || !uploadUrl) {
    const detail = await res.text().catch(() => "");
    throw httpError(502, `Couldn't open an upload session (HTTP ${res.status}). ${detail.slice(0, 200)}`);
  }
  return { uploadUrl };
}

// Gemini needs a moment to process video; the browser polls this until state is ACTIVE.
async function fileStatus({ name }) {
  if (!/^files\/[\w-]+$/.test(name || "")) throw httpError(400, "Bad file reference.");
  const res = await fetch(`${GEMINI_BASE}/v1beta/${name}`, { headers: { "x-goog-api-key": getGeminiKey() } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw httpError(res.status, data.error?.message || "Couldn't check the upload.");
  return { state: data.state, uri: data.uri, mimeType: data.mimeType, error: data.error?.message || null };
}

async function analyze({
  channelBible, packaging = {}, scriptData = null, checkedShots = [],
  fileUri = null, mimeType = null, transcript = ""
}) {
  if (fileUri && !String(fileUri).startsWith(`${GEMINI_BASE}/`)) throw httpError(400, "Bad file reference.");
  if (!fileUri && !String(transcript).trim()) {
    throw httpError(400, "Upload a clip or paste a transcript or field notes first.");
  }

  const beats = scriptData?.beats?.length
    ? scriptData.beats
        .map((b) => `- ${b.timestamp_target} ${b.section_name}: ${b.spoken_dialogue} (Visual: ${b.visual_cue})`)
        .join("\n")
    : "No script generated.";

  const shotLines = [];
  (scriptData?.field_shot_list || []).forEach((loc, li) =>
    (loc.shots || []).forEach((s, si) =>
      shotLines.push(`- [${checkedShots.includes(`${li}-${si}`) ? "x" : " "}] ${loc.location}: ${s}`)
    )
  );

  const systemInstruction = `
You are a YouTube travel editor and publishing assistant.

CHANNEL BIBLE:
${channelBible || "Channel: Masters on the Move (@MastersOnTheMove). Craig Masters — dry British humour, pragmatic, fast-paced, transparent about costs."}

RULES:
1. If a video clip is attached, log it with timecodes in MM:SS from the start of the clip. If there is no clip, build markers from the transcript and notes, estimating timecodes from the script's beat timings.
2. Marker colours: GREEN = hero take, AMBER = B-roll or graphic cue, RED = trim or retake. Give 8–15 markers.
3. Compare against the shot list: unticked shots and story gaps go in missing_coverage.
4. Publish kit:
   - chapters: one per line as "MM:SS Title", first line 00:00, at least 3 chapters, each at least 10 seconds apart.
   - description: 150–250 words; the first two lines are a hook; include real costs from the ledger only.
   - pinned_comment: short, ends with a question to drive replies.
   - tags: comma-separated, under 500 characters in total.
5. Never invent prices or facts not in the inputs. Never use "Hey guys", "Welcome back", "Hidden gem" or "In today's video". British English.
  `.trim();

  const userPrompt = `Episode: ${packaging.title || "Travel video"}
Format: ${packaging.category || "Travel"}
Hook premise: ${packaging.hook_premise || ""}

SCRIPT BEATS:
${beats}

FIELD SHOT LIST ([x] = filmed):
${shotLines.join("\n") || "No shot list."}

TRANSCRIPT, LEDGER & FIELD NOTES:
${transcript || "None provided."}`;

  const parts = fileUri
    ? [{ file_data: { mime_type: mimeType || "video/mp4", file_uri: fileUri } }, { text: userPrompt }]
    : [{ text: userPrompt }];

  const schema = obj({
    markers: arr(obj({
      timecode: STR,
      color: { type: "STRING", enum: ["GREEN", "AMBER", "RED"] },
      label: STR,
      note: STR
    })),
    hero_moments: arr(STR),
    missing_coverage: arr(STR),
    edit_notes: arr(STR),
    publish_kit: obj({ chapters: STR, description: STR, pinned_comment: STR, tags: STR })
  });

  return callGeminiJson({
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: "user", parts }],
    generationConfig: jsonConfig(schema)
  });
}

export const config = { path: "/api/edit-publish" };
