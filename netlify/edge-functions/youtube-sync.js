import {
  requireUser, httpError, errorResponse, withStreaming
} from "../lib/gemini.js";

const YT_BASE = "https://www.googleapis.com/youtube/v3";

function getYouTubeKey() {
  const key = Netlify.env.get("YOUTUBE_API_KEY");
  if (!key) {
    throw httpError(
      400,
      "YOUTUBE_API_KEY is missing in Netlify environment variables. Add your YouTube Data API v3 key in Netlify Site Settings → Environment Variables."
    );
  }
  return key;
}

function extractVideoId(input) {
  const raw = String(input || "").trim();
  if (!raw) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;

  try {
    const u = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const seg = u.pathname.split("/").filter(Boolean)[0];
      if (seg && /^[a-zA-Z0-9_-]{11}$/.test(seg)) return seg;
    }
    if (host.endsWith("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split("/").filter(Boolean);
      // Handles /shorts/ID, /embed/ID, /live/ID, and studio.youtube.com/video/ID/edit
      for (const prefix of ["shorts", "embed", "live", "video", "v"]) {
        const idx = parts.indexOf(prefix);
        if (idx !== -1 && parts[idx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[idx + 1])) {
          return parts[idx + 1];
        }
      }
    }
  } catch {}

  const fallback = raw.match(/(?:v=|\/shorts\/|youtu\.be\/|\/video\/)([a-zA-Z0-9_-]{11})/);
  return fallback ? fallback[1] : null;
}

function parseIsoDuration(iso) {
  const m = String(iso || "").match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return "";
  const h = parseInt(m[1] || "0", 10);
  const mins = parseInt(m[2] || "0", 10);
  const secs = parseInt(m[3] || "0", 10);
  if (h > 0) return `${h}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function pickBestThumb(thumbs = {}) {
  return (
    thumbs.maxres?.url ||
    thumbs.standard?.url ||
    thumbs.high?.url ||
    thumbs.medium?.url ||
    thumbs.default?.url ||
    ""
  );
}

async function ytFetch(path, params) {
  const url = new URL(`${YT_BASE}/${path}`);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  });
  const res = await fetch(url.toString());
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `YouTube API error (${res.status})`;
    throw httpError(res.status, msg);
  }
  return data;
}

async function syncVideo({ videoUrl, videoId: rawId }) {
  const apiKey = getYouTubeKey();
  const videoId = extractVideoId(rawId || videoUrl);
  if (!videoId) {
    throw httpError(400, "Could not find a valid 11-character YouTube video ID in that link.");
  }

  const data = await ytFetch("videos", {
    part: "snippet,statistics,contentDetails",
    id: videoId,
    key: apiKey
  });

  const item = data.items?.[0];
  if (!item) {
    throw httpError(404, "Video not found on YouTube. Make sure it is Public or Unlisted (Private videos are hidden from API keys).");
  }

  const snip = item.snippet || {};
  const stats = item.statistics || {};
  const content = item.contentDetails || {};

  return {
    video: {
      id: item.id,
      url: `https://www.youtube.com/watch?v=${item.id}`,
      title: snip.title || "",
      channelTitle: snip.channelTitle || "",
      channelId: snip.channelId || "",
      publishedAt: snip.publishedAt || "",
      thumbnailUrl: pickBestThumb(snip.thumbnails),
      duration: parseIsoDuration(content.duration),
      views: Number(stats.viewCount || 0),
      likes: Number(stats.likeCount || 0),
      comments: Number(stats.commentCount || 0),
      syncedAt: new Date().toISOString()
    }
  };
}

async function listChannelVideos({ handle = "MastersOnTheMove" }) {
  const apiKey = getYouTubeKey();
  const cleanHandle = String(handle || "MastersOnTheMove").trim().replace(/^@/, "");

  const chData = await ytFetch("channels", {
    part: "snippet,statistics,contentDetails",
    forHandle: cleanHandle,
    key: apiKey
  });

  const ch = chData.items?.[0];
  if (!ch) {
    throw httpError(404, `Channel @${cleanHandle} was not found via the YouTube API.`);
  }

  const uploadsId = ch.contentDetails?.relatedPlaylists?.uploads;
  let videos = [];

  if (uploadsId) {
    const plData = await ytFetch("playlistItems", {
      part: "snippet,contentDetails",
      playlistId: uploadsId,
      maxResults: 15,
      key: apiKey
    });

    const items = plData.items || [];
    const ids = items.map((it) => it.contentDetails?.videoId).filter(Boolean);

    const statsMap = {};
    if (ids.length > 0) {
      const vData = await ytFetch("videos", {
        part: "statistics,contentDetails",
        id: ids.join(","),
        key: apiKey
      });
      (vData.items || []).forEach((v) => {
        statsMap[v.id] = {
          views: Number(v.statistics?.viewCount || 0),
          likes: Number(v.statistics?.likeCount || 0),
          comments: Number(v.statistics?.commentCount || 0),
          duration: parseIsoDuration(v.contentDetails?.duration)
        };
      });
    }

    videos = items
      .map((it) => {
        const vid = it.contentDetails?.videoId;
        if (!vid) return null;
        const snip = it.snippet || {};
        const st = statsMap[vid] || {};
        return {
          id: vid,
          url: `https://www.youtube.com/watch?v=${vid}`,
          title: snip.title || "Untitled",
          publishedAt: it.contentDetails?.videoPublishedAt || snip.publishedAt || "",
          thumbnailUrl: pickBestThumb(snip.thumbnails),
          duration: st.duration || "",
          views: st.views ?? 0,
          likes: st.likes ?? 0,
          comments: st.comments ?? 0
        };
      })
      .filter(Boolean);
  }

  return {
    channel: {
      id: ch.id,
      title: ch.snippet?.title || cleanHandle,
      handle: `@${cleanHandle}`,
      subscribers: Number(ch.statistics?.subscriberCount || 0),
      totalViews: Number(ch.statistics?.viewCount || 0),
      videoCount: Number(ch.statistics?.videoCount || 0)
    },
    videos
  };
}

export default withStreaming(async (req) => {
  try {
    await requireUser(req);
    const body = await req.json();
    if (body.action === "sync-video") return Response.json(await syncVideo(body));
    if (body.action === "channel-videos") return Response.json(await listChannelVideos(body));
    return Response.json({ error: "Invalid youtube-sync action." }, { status: 400 });
  } catch (err) {
    return errorResponse(err, "YouTube sync error:");
  }
});

export const config = { path: "/api/youtube-sync" };
