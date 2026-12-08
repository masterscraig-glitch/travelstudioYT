import {
  requireUser, getGeminiKey, httpError, errorResponse, GEMINI_BASE
} from "../lib/gemini.js";

const TTS_MODELS = [
  "gemini-3.8-flash-tts",
  "gemini-3.8-flash-lite-tts",
  "gemini-2.5-flash-preview-tts"
];

const PREBUILT_VOICES = new Set([
  "Charon", "Fenrir", "Puck", "Kore", "Aoede", "Orus", "Algenib", "Achird",
  "Callirrhoe", "Despina", "Enceladus", "Leda", "Zephyr"
]);

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

// Wraps raw 16-bit mono PCM bytes in a standard 44-byte RIFF/WAVE header.
function pcmToWav(pcmBytes, sampleRate = 24000, channels = 1, bitsPerSample = 16) {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = new ArrayBuffer(44);
  const v = new DataView(header);
  const writeStr = (off, s) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  v.setUint32(4, 36 + pcmBytes.length, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, channels, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, byteRate, true);
  v.setUint16(32, blockAlign, true);
  v.setUint16(34, bitsPerSample, true);
  writeStr(36, "data");
  v.setUint32(40, pcmBytes.length, true);

  const wav = new Uint8Array(44 + pcmBytes.length);
  wav.set(new Uint8Array(header), 0);
  wav.set(pcmBytes, 44);
  return wav;
}

async function handleTts({ text, voiceName = "Charon", stylePrompt = "" }) {
  const cleanText = String(text || "").trim();
  if (!cleanText) throw httpError(400, "Enter some narration text to generate a voiceover.");
  if (cleanText.length > 4000) throw httpError(400, "Keep voiceover chunks under 4,000 characters.");

  const voice = PREBUILT_VOICES.has(voiceName) ? voiceName : "Charon";
  const style = String(stylePrompt || "").trim();
  const apiKey = getGeminiKey();
  let lastError = "TTS models are currently busy. Please try again shortly.";

  for (const model of TTS_MODELS) {
    const isV38 = model.startsWith("gemini-3.8");
    const part = isV38
      ? { text: cleanText, ...(style ? { speechMetadata: { style } } : {}) }
      : { text: style ? `${style}: ${cleanText}` : cleanText };

    const body = {
      contents: [{ role: "user", parts: [part] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice }
          }
        }
      }
    };

    const res = await fetch(`${GEMINI_BASE}/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body)
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p) => p.inlineData?.data);
      if (!audioPart) {
        lastError = "Model returned no audio data.";
        continue;
      }

      const rawMime = String(audioPart.inlineData.mimeType || "audio/wav");
      let finalB64 = audioPart.inlineData.data;
      let finalMime = rawMime;

      if (rawMime.toLowerCase().includes("l16") || rawMime.toLowerCase().includes("pcm")) {
        const rateMatch = rawMime.match(/rate=(\d+)/i);
        const rate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
        const wavBytes = pcmToWav(base64ToBytes(finalB64), rate);
        finalB64 = bytesToBase64(wavBytes);
        finalMime = "audio/wav";
      } else if (rawMime.toLowerCase().includes("wav")) {
        finalMime = "audio/wav";
      }

      return Response.json({
        audio: `data:${finalMime};base64,${finalB64}`,
        mimeType: finalMime,
        model,
        voice
      });
    }

    lastError = data?.error?.message || `Gemini TTS error (${res.status})`;
    if ([404, 429, 500, 503].includes(res.status)) continue;
    throw httpError(res.status, lastError);
  }

  throw httpError(503, lastError);
}

async function handleIsolate(req) {
  const elevenKey = Netlify.env.get("ELEVENLABS_API_KEY");
  if (!elevenKey) {
    throw httpError(
      400,
      "ELEVENLABS_API_KEY is not set in Netlify environment variables. Add your ElevenLabs key to enable one-click Voice Isolation."
    );
  }

  const form = await req.formData();
  const file = form.get("audio");
  if (!file || typeof file === "string") {
    throw httpError(400, "Attach an audio clip (MP3, WAV, M4A, or WebM) to isolate.");
  }

  const outbound = new FormData();
  outbound.append("audio", file, file.name || "field-clip.mp3");

  const res = await fetch("https://api.elevenlabs.io/v1/audio-isolation", {
    method: "POST",
    headers: { "xi-api-key": elevenKey },
    body: outbound
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw httpError(res.status, `ElevenLabs Voice Isolator failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const audioBuf = await res.arrayBuffer();
  return new Response(audioBuf, {
    status: 200,
    headers: {
      "Content-Type": res.headers.get("content-type") || "audio/mpeg",
      "Cache-Control": "no-store"
    }
  });
}

async function handleSfx({ prompt, durationSeconds = 4 }) {
  const elevenKey = Netlify.env.get("ELEVENLABS_API_KEY");
  if (!elevenKey) {
    throw httpError(
      400,
      "ELEVENLABS_API_KEY is not set in Netlify environment variables. Add your ElevenLabs key to generate custom sound effects."
    );
  }

  const cleanPrompt = String(prompt || "").trim();
  if (!cleanPrompt) throw httpError(400, "Describe the sound effect you want to generate.");

  const duration = Math.min(22, Math.max(0.5, Number(durationSeconds) || 4));
  const res = await fetch("https://api.elevenlabs.io/v1/sound-generation", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "xi-api-key": elevenKey
    },
    body: JSON.stringify({
      text: cleanPrompt,
      duration_seconds: duration,
      prompt_influence: 0.45
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw httpError(res.status, `ElevenLabs SFX failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const bytes = new Uint8Array(await res.arrayBuffer());
  return Response.json({
    audio: `data:audio/mpeg;base64,${bytesToBase64(bytes)}`,
    mimeType: "audio/mpeg"
  });
}

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }
  try {
    await requireUser(req);
    const contentType = (req.headers.get("content-type") || "").toLowerCase();

    if (contentType.includes("multipart/form-data")) {
      return await handleIsolate(req);
    }

    const body = await req.json();
    if (body.action === "tts") return await handleTts(body);
    if (body.action === "sfx") return await handleSfx(body);
    return Response.json({ error: "Invalid audio-studio action." }, { status: 400 });
  } catch (err) {
    return errorResponse(err, "Audio Studio error:");
  }
};

export const config = { path: "/api/audio-studio" };
