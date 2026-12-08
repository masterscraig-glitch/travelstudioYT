export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const apiKey = Netlify.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is missing in Netlify environment variables.");
    }

    const {
      scene,
      textOverlay,
      emotion,
      stylePreset = "Blockbuster Travel Documentary",
      referenceImages = []
    } = await req.json();

    const promptText = `
Create an ultra-high-CTR, cinema-grade 16:9 YouTube travel thumbnail in the visual style of: ${stylePreset}.

${
  referenceImages.length > 0
    ? `SUBJECT LIKENESS & WARDROBE: Use the exact facial likeness, bone structure, eyes, hair, and age of the man in the attached reference photo(s). Expression: ${emotion || "intense disbelief"}. Position him prominently in the foreground (left or right third), angled slightly toward the camera with dynamic body language. IMPORTANT: Seamlessly dress him in realistic, weather-appropriate travel attire (e.g., rugged travel jacket, casual crew-neck, or outdoor gear) that fits the scene rather than office clothing or lanyards.`
    : `SUBJECT: A charismatic British male travel presenter in the foreground (left or right third) with an expression of ${emotion || "intense disbelief"}.`
}

SCENE & STORYTELLING: ${scene}

CINEMATOGRAPHY & LIGHTING:
- Shot on a 24mm anamorphic cinema lens with shallow depth of field: tack-sharp foreground presenter, rich atmospheric background.
- Dramatic three-point lighting: warm golden-hour or directional key light on the face, crisp cool rim-light separating the presenter from the background, and deep cinematic contrast.
- Rich theatrical colour grading (deep teal shadows, warm amber highlights, natural skin tones).

TYPOGRAPHY & GRAPHIC DESIGN:
- ${
      textOverlay
        ? `Render the text "${textOverlay.toUpperCase()}" as massive, flagship YouTube creator display typography (inspired by cinema posters and high-budget travel documentaries). Use heavy condensed sans-serif lettering with subtle brushed metallic/3D bevel texture, a bold dark outer stroke, soft ambient drop shadow, and high-contrast white and electric-gold/crimson colour separation. Place it cleanly in the negative space of the upper opposite third, optionally tucked slightly behind the presenter's shoulder for 3D depth, ensuring 100% instant readability on a mobile screen.`
        : "Do not include any text, words, or numbers anywhere in the image."
    }
- Keep the composition clean, dramatic, and uncluttered with maximum 3 focal elements.
    `.trim();

    const parts = [
      ...referenceImages.slice(0, 3).map((img) => ({
        inline_data: {
          mime_type: img.mimeType,
          data: img.data
        }
      })),
      { text: promptText }
    ];

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: {
            responseModalities: ["IMAGE"],
            imageConfig: {
              aspectRatio: "16:9"
            }
          }
        })
      }
    );

    const geminiData = await geminiRes.json();
    if (!geminiRes.ok) {
      throw new Error(geminiData.error?.message || `Thumbnail API error (${geminiRes.status})`);
    }

    const imagePart = geminiData.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!imagePart) {
      throw new Error("No image returned by the model.");
    }

    return Response.json({
      image: `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`
    });
  } catch (error) {
    console.error("Thumbnail Edge Function Error:", error);
    return Response.json(
      { error: error.message || "Failed to generate thumbnail" },
      { status: 500 }
    );
  }
};

export const config = {
  path: "/api/thumbnail"
};
