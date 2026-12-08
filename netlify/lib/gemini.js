// Shared helpers for every Netlify function.
export const TEXT_MODELS = ["gemini-4-hydrogen", "gemini-4-neon", "gemini-3.8-flash"];
export const IMAGE_MODEL = "gemini-3.1-flash-image";
export const GEMINI_BASE = "https://generativelanguage.googleapis.com";

// Netlify Edge Functions must start responding within about 40 seconds.
const TIME_BUDGET_MS = 36000;

export const STR = { type: "STRING" };
export const arr = (items) => ({ type: "ARRAY", items });
export const obj = (properties) => ({ type: "OBJECT", properties, required: Object.keys(properties) });

export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function methodNotAllowed() {
  return new Response("Method Not Allowed", { status: 405 });
}

export function errorResponse(err, label) {
  console.error(label, err);
  return Response.json({ error: err.message || "Something went wrong." }, { status: err.status || 500 });
}

export function getGeminiKey() {
  const key = Netlify.env.get("GEMINI_API_KEY");
  if (!key) throw httpError(500, "GEMINI_API_KEY is missing in Netlify environment variables.");
  return key;
}

// Rejects any request that doesn't carry a valid Supabase sign-in.
export async function requireUser(req) {
  const supabaseUrl = Netlify.env.get("SUPABASE_URL");
  const anonKey = Netlify.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) {
    throw httpError(500, "SUPABASE_URL or SUPABASE_ANON_KEY is missing in Netlify environment variables.");
  }
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) throw httpError(401, "Not signed in.");
  const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` }
  });
  if (!res.ok) throw httpError(401, "Your sign-in has expired. Sign out and sign in again.");
  return res.json();
}

export function parseModelJson(raw) {
  const text = String(raw || "").trim();
  try {
    return JSON.parse(text);
  } catch {}
  const start = text.search(/[\[{]/);
  const end = Math.max(text.lastIndexOf("}"), text.lastIndexOf("]"));
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(text.slice(start, end + 1));
    } catch {}
  }
  throw httpError(502, "The model didn't return valid JSON. Try again.");
}

export function buildRequest(systemInstruction, userPrompt, generationConfig, extra = {}) {
  return {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    ...(generationConfig ? { generationConfig } : {}),
    ...extra
  };
}

export function jsonConfig(schema, maxOutputTokens = 8192) {
  return { maxOutputTokens, responseMimeType: "application/json", responseSchema: schema };
}

function responseText(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts.filter((p) => typeof p.text === "string" && !p.thought).map((p) => p.text).join("");
}

export async function callGeminiJson(body, models = TEXT_MODELS) {
  const apiKey = getGeminiKey();
  const deadline = Date.now() + TIME_BUDGET_MS;
  let lastError = "All models are temporarily busy. Please try again.";

  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining < 5000) break; // not enough time left to try another model

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remaining);
    let res;
    let data;
    try {
      res = await fetch(`${GEMINI_BASE}/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(body),
        signal: controller.signal
      });
      data = await res.json().catch(() => ({}));
    } catch (err) {
      if (err.name === "AbortError") {
        throw httpError(504, "Gemini took too long to answer. Try again, or make the request a little simpler.");
      }
      lastError = err.message || lastError;
      continue;
    } finally {
      clearTimeout(timer);
    }

    if (res.ok) {
      if (data.candidates?.[0]?.finishReason === "MAX_TOKENS") {
        throw httpError(502, "The response was cut off. Try again, or choose a shorter runtime.");
      }
      const text = responseText(data);
      if (!text) throw httpError(502, "Gemini returned an empty response. Try again.");
      return parseModelJson(text);
    }

    lastError = data.error?.message || `Gemini API error (${res.status})`;
    // 404 = that model name isn't available on your key; 429/500/503 = busy. Try the next one.
    if ([404, 429, 500, 503].includes(res.status)) {
      console.warn(`${model} failed (${res.status}), trying next model...`);
      continue;
    }
    throw httpError(res.status, lastError);
  }
  throw httpError(503, lastError);
}

export function formatLedger(ledger) {
  if (!ledger || !Array.isArray(ledger.entries) || ledger.entries.length === 0) {
    return "No live expenses logged yet.";
  }
  const cur = ledger.currency || "£";
  const total = ledger.entries.reduce((s, e) => s + (Number(e.cost) || 0), 0);
  const lines = ledger.entries.map(
    (e) =>
      `- [${e.time || "--:--"}] ${e.category}: ${e.label} (${cur}${Number(e.cost || 0).toFixed(2)})${e.route ? ` @ ${e.route}` : ""}`
  );
  return `Budget Cap: ${cur}${ledger.budgetCap || 0} | Actual Total Logged: ${cur}${total.toFixed(2)}\n${lines.join("\n")}`;
}
