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
      referenceImages = [],
      cleanPlate = false,
      subjectSide = "left"
    } = await req.json();
    if (!scene) throw httpError(400, "Describe a thumbnail scene first.");

    const refs = referenceImages.slice(0, 3);
    const side = subjectSide === "right" ? "right" : "left";
    const opposite = side === "left" ? "right" : "left";
    const expression = emotion || "wide-eyed disbelief";

    const subjectBlock =
      refs.length > 0
        ? `PRESENTER IDENTITY (HIGHEST PRIORITY): The ${refs.length} attached photo(s) all show the same real person, the channel's presenter. He must be instantly recognisable as that exact person: same face shape, eyes, eyebrows, nose, mouth, ears, skin tone, apparent age, hairline, hair length and hair colour. Match his facial hair exactly as it appears in the photos—if he is clean-shaven there, he must be clean-shaven here. Do not beautify, slim, de-age, add a beard, or replace him with a generic model. Show his face large and sharp (head and shoulders filling roughly 40–50% of the frame height), well lit, in a front or three-quarter view similar to the photos. Expression: ${expression}. Dress him in weather-appropriate travel clothing that suits the scene—never office shirts or lanyards.`
        : `SUBJECT: A charismatic British male travel presenter, face large and sharp, with an expression of ${expression}.`;

    const textBlock = cleanPlate
      ? `CLEAN PLATE: Render NO text, letters, numbers, logos, signage, price tags, review badges, ratings, stars, icons or UI elements anywhere in the image—even if the scene description mentions them. Those graphics are added separately afterwards. Keep the upper ${opposite} area of the frame visually simple (sky, soft background or out-of-focus detail) so large text can be placed there.`
        : textOverlay
        ? `Render the text "${String(textOverlay).toUpperCase()}" as massive, heavy condensed sans-serif display typography with a bold dark outer stroke, soft drop shadow, and high-contrast white and gold colour separation. Place it in the upper ${opposite} third, spelled exactly as given, readable on a phone screen.`
        : "Do not include any text, words, or numbers anywhere in the image.";

    const promptText = `
Create an ultra-high-CTR, cinema-grade 16:9 YouTube travel thumbnail in the visual style of: ${stylePreset}.

${subjectBlock}

COMPOSITION: Place the presenter in the ${side} third of the frame, angled slightly toward the camera. Maximum 3 focal elements, clean and uncluttered.

SCENE & STORYTELLING: ${scene}

CINEMATOGRAPHY & LIGHTING:
- 24mm cinema lens, shallow depth of field: tack-sharp presenter, rich atmospheric background.
- Dramatic three-point lighting: warm key light on the face, crisp cool rim light, deep contrast.
- Rich colour grade (teal shadows, amber highlights) while keeping natural, accurate skin tones.

TEXT & GRAPHICS:
${textBlock}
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
