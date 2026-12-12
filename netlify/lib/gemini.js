```js
// Shared helpers for every Netlify function.
export const TEXT_MODELS = ["gemini-4-hydrogen", "gemini-3.8-flash", "gemini-4-neon", "gemini-3.5-flash-lite"];
export const IMAGE_MODEL = "gemini-3.1-flash-image";
export const GEMINI_BASE = "https://generativelanguage.googleapis.com";

// Total time we'll wait on Gemini for one request (streaming keeps Netlify's connection alive meanwhile).
const TIME_BUDGET_MS = 55000;
const PER_MODEL_TIMEOUT_MS = 25000;
// Models that returned 404 ("not found") are skipped for the rest of this server instance's life.
const unavailableModels = new Set();

export const STR = { type: "STRING" };
export const arr = (items) => ({ type: "ARRAY", items });
export const obj = (properties) => ({ type: "OBJECT", properties, required: Object.keys(properties) });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

// Wraps a function so it replies instantly and streams keep-alive spaces until the real JSON is ready.
// This stops Netlify cutting slow Gemini calls off at ~40 seconds.
export function withStreaming(handler) {
  return async (req) => {
    if (req.method !== "POST") return methodNotAllowed();
    const bodyText = await req.text();
    const replay = new Request(req.url, { method: "POST", headers: req.headers, body: bodyText });
    const enc = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        controller.enqueue(enc.encode(" "));
        const ping = setInterval(() => {
          try {
            controller.enqueue(enc.encode(" "));
          } catch {}
        }, 5000);
        let out;
        try {
          const res = await handler(replay);
          out = await res.text();
          if (!out.trim()) out = JSON.stringify({ error: `Empty response (HTTP ${res.status}).` });
        } catch (err) {
          console.error("Unhandled function error:", err);
          out = JSON.stringify({ error: err.message || "Something went wrong." });
        } finally {
          clearInterval(ping);
        }
        controller.enqueue(enc.encode(out));
        controller.close();
      }
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  };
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

export function jsonConfig(schema, maxOutputTokens = 16384) {
  return {
    maxOutputTokens,
    responseMimeType: "application/json",
    responseSchema: schema,
    thinkingConfig: { thinkingLevel: "low" }
  };
}

function responseText(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts.filter((p) => typeof p.text === "string" && !p.thought).map((p) => p.text).join("");
}

export async function callGeminiJson(body, models = TEXT_MODELS) {
  const apiKey = getGeminiKey();
  const deadline = Date.now() + TIME_BUDGET_MS;
  let lastError = "Gemini is busy right now. Please try again in a moment.";
  let triedAny = false;

  // Two passes: if every model is busy on the first pass, wait briefly and try again.
  for (let round = 0; round < 2; round++) {
    if (round > 0) {
      if (deadline - Date.now() < 12000) break;
      await sleep(1500);
    }
    for (const model of models) {
      if (unavailableModels.has(model)) continue;
      const remaining = deadline - Date.now();
      if (remaining < 6000) break;
      triedAny = true;

      const modelTimeout = Math.min(remaining, PER_MODEL_TIMEOUT_MS);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), modelTimeout);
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
          lastError = `${model} timed out after ${Math.round(modelTimeout / 1000)}s.`;
          console.warn(`${model} timed out, failing over to next model...`);
          continue;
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
        if (!text) {
          lastError = "Gemini returned an empty response.";
          continue;
        }
        return parseModelJson(text);
      }

      lastError = data.error?.message || `Gemini API error (${res.status})`;
      if (res.status === 404) {
        unavailableModels.add(model);
        console.warn(`${model} not found (404) - skipping it from now on.`);
        continue;
      }
      if ([429, 500, 503].includes(res.status)) {
        console.warn(`${model} busy (${res.status}), trying next model...`);
        continue;
      }
      throw httpError(res.status, lastError);
    }
  }

  if (!triedAny) {
    throw httpError(500, "None of the Gemini models in TEXT_MODELS are available on your API key.");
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

```
