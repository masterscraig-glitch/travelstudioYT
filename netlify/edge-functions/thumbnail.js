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
        ? `STRICT IDENTITY LOCK (NON-NEGOTIABLE):
The attached reference photo(s) show the exact real person who MUST appear as the presenter in this thumbnail.
- Keep his EXACT face from Reference Image 1: identical facial bone structure, eye shape and colour, eyebrows, nose, mouth, jawline, skin texture, natural age, hairline, and short hair.
- Match his exact facial hair from Reference Image 1 (do NOT add a beard or heavy stubble if he is clean-shaven).
- Do NOT beautify, de-age, slim, or replace him with a generic stock model. He must be 100% recognisable as the exact same man.
- Completely DISCARD the office background, light-blue collared shirt, and lanyard from Reference Image 1. Dress him in casual, weather-appropriate travel clothing (e.g. jacket, hoodie, or t-shirt) that fits the scene.
- Frame him large and tack-sharp (head and shoulders filling 45–55% of the frame height) in the ${side} third, facing the camera or angled slightly in a 3/4 view.
- Facial expression: ${expression} (natural, believable human expression—do not distort his facial features).`
        : `SUBJECT: A charismatic British male travel presenter in his early 50s, face large and sharp in the ${side} third, with an expression of ${expression}.`;

    const textBlock = cleanPlate
      ? `CLEAN PLATE: Render NO text, letters, numbers, logos, signage, price tags, review badges, ratings, stars, icons or UI elements anywhere in the image—even if the scene description mentions them. Keep the upper ${opposite} area visually simple (sky or softly blurred background) so text can be added later.`
      : textOverlay
      ? `Render the text "${String(textOverlay).toUpperCase()}" as massive, heavy condensed sans-serif display typography with a bold dark outer stroke, soft drop shadow, and high-contrast white and gold colour separation. Place it in the upper ${opposite} third, spelled exactly as given, readable on a phone screen.`
      : "Do not include any text, words, or numbers anywhere in the image.";

    const promptText = `
${subjectBlock}

TASK: Generate a realistic, high-CTR 16:9 YouTube travel thumbnail photograph placing the exact presenter from the reference photo(s) into the scene below.

VISUAL STYLE: ${stylePreset} — shot as an authentic, crisp 35mm DSLR travel photograph (not CGI, not airbrushed).

SCENE & STORYTELLING: ${scene}

COMPOSITION & LIGHTING:
- Presenter in the ${side} third; maximum 3 clear focal elements total, clean and uncluttered.
- Shallow depth of field: tack-sharp focus on the presenter's face, rich atmospheric background.
- Natural directional lighting with a clean key light on his face and subtle rim light to separate him from the background; keep skin tones 100% natural and realistic.

TEXT & GRAPHICS:
${textBlock}
    `.trim();

    const parts = [
      ...refs.map((img) => ({ inlineData: { mimeType: img.mimeType, data: img.data } })),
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
