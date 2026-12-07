import { GoogleGenAI } from "@google/genai";

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const { scene, textOverlay, emotion, referenceImages = [] } = await req.json();
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const promptText = `
Create a high-CTR 16:9 YouTube travel thumbnail in a vibrant, photorealistic, high-contrast documentary style.

${referenceImages.length > 0 ? `SUBJECT: Use the exact facial likeness of the person in the attached reference images. Expression: \${emotion || "focused disbelief"}. Position them in the foreground (left or right third), slightly angled towards the camera.` : `SUBJECT: A travel presenter in the foreground (left or right third) with an expression of \${emotion || "focused disbelief"}.`}

SCENE: ${scene}

COMPOSITION & LIGHTING:
- Clear depth of field: sharp foreground subject, slightly softened high-detail background.
- Strong colour contrast (warm golden-hour highlights against cool shadows).
- Leave clean negative space in the upper opposite third for bold text.
- ${textOverlay ? `Text overlay: "\${textOverlay}" in thick, clean, sans-serif white/yellow typography with a subtle drop shadow.` : "Do not include any text overlay."}
- Avoid cluttered backgrounds, tiny details, or generic stock-photo smiles.
    `.trim();

    const parts = [
      ...referenceImages.slice(0, 3).map((img) => ({
        inlineData: {
          mimeType: img.mimeType,
          data: img.data
        }
      })),
      { text: promptText }
    ];

    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-image",
      contents: [{ role: "user", parts }],
      config: {
        responseModalities: ["IMAGE"],
        imageConfig: {
          aspectRatio: "16:9"
        }
      }
    });

    const imagePart = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!imagePart) {
      throw new Error("No image returned by the model.");
    }

    return Response.json({
      image: `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`
    });
  } catch (error) {
    console.error("Thumbnail API Error:", error);
    return Response.json(
      { error: error.message || "Failed to generate thumbnail" },
      { status: 500 }
    );
  }
};

export const config = {
  path: "/api/thumbnail"
};