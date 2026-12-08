import {
  requireUser, getGeminiKey, httpError, errorResponse, withStreaming, GEMINI_BASE, IMAGE_MODEL
} from "../lib/gemini.js";

export default withStreaming(async (req) => {
  try {
    await requireUser(req);
    const {
      scene,
      textOverlay,
      emotion,
      stylePreset = "Blockbuster Travel Documentary",
      referenceImages = []
    } = await req.json();
    if (!scene) throw httpError(400, "Describe a thumbnail scene first.");

    const refs = referenceImages.slice(0, 3);
    const promptText = `
Create an ultra-high-CTR, cinema-grade 16:9 YouTube travel thumbnail in the visual style of: ${stylePreset}.

${
  refs.length > 0
    ? `SUBJECT LIKENESS & WARDROBE: Use the exact facial likeness, bone structure, eyes, hair, and age of the man in the attached reference photo(s). Expression: ${emotion || "intense disbelief"}. Position him prominently in the foreground (left or right third), angled slightly toward the camera with dynamic body language. IMPORTANT: Dress him in realistic, weather-appropriate travel attire that fits the scene—never office shirts or lanyards.`
    : `SUBJECT: A charismatic British male travel presenter in the foreground (left or right third) with an expression of ${emotion || "intense disbelief"}.`
}

SCENE & STORYTELLING: ${scene}

CINEMATOGRAPHY & LIGHTING:
- 24mm anamorphic cinema lens, shallow depth of field: tack-sharp presenter, rich atmospheric background.
- Dramatic three-point lighting: warm key light on the face, crisp cool rim light, deep cinematic contrast.
- Rich theatrical colour grade (teal shadows, amber highlights, natural skin tones).

TYPOGRAPHY & GRAPHIC DESIGN:
- ${
      textOverlay
        ? `Render the text "${String(textOverlay).toUpperCase()}" as massive, heavy condensed sans-serif display typography with a bold dark outer stroke, soft drop shadow, and high-contrast white and gold/crimson colour separation. Place it in the negative space of the upper opposite third so it reads instantly on a phone screen.`
        : "Do not include any text, words, or numbers anywhere in the image."
    }
- Clean, uncluttered composition with a maximum of 3 focal elements.
    `.trim();

    const parts = [
      ...refs.map((img) => ({ inline_data: { mime_type: img.mimeType, data: img.data } })),
      { text: promptText }
    ];
    const requestBody = JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "16:9" } }
    });

    let res;
    let data = {};
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        res = await fetch(`${GEMINI_BASE}/v1beta/models/${IMAGE_MODEL}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": getGeminiKey() },
          body: requestBody,
          signal: AbortSignal.timeout(55000)
        });
      } catch (err) {
        if (err.name === "TimeoutError" || err.name === "AbortError") {
          throw httpError(504, "Image generation took too long. Try again.");
        }
        throw err;
      }
      data = await res.json().catch(() => ({}));
      if (res.ok || ![429, 500, 503].includes(res.status) || attempt === 2) break;
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (!res.ok) throw httpError(res.status, data.error?.message || `Thumbnail API error (${res.status})`);

    const imagePart = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
    const inline = imagePart?.inlineData || imagePart?.inline_data;
    if (!inline) {
      throw httpError(502, "No image came back. The model may have declined this scene, so try rewording it.");
    }

    return Response.json({ image: `data:${inline.mimeType || inline.mime_type};base64,${inline.data}` });
  } catch (err) {
    return errorResponse(err, "Thumbnail error:");
  }
});

export const config = { path: "/api/thumbnail" };
