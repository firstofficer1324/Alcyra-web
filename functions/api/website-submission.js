const PROJECT_ID = "stratocrux-aviation-community";
const DB_ROOT = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const encoder = new TextEncoder();
let tokenCache = { token: "", expires: 0 };

function json(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } }); }
function b64url(bytes) { let binary = ""; for (const byte of bytes) binary += String.fromCharCode(byte); return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_"); }
function decodeBase64(value) { const clean = value.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, ""); const binary = atob(clean); return Uint8Array.from(binary, char => char.charCodeAt(0)); }
async function getToken(env) {
  if (tokenCache.token && tokenCache.expires > Date.now() + 60000) return tokenCache.token;
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) throw new Error("Submission storage is not configured.");
  const account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  if (!account.client_email || !account.private_key || account.project_id !== PROJECT_ID) throw new Error("The submission service account is incomplete or belongs to a different project.");
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64url(encoder.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })))}.${b64url(encoder.encode(JSON.stringify({ iss: account.client_email, scope: "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/cloud-platform", aud: TOKEN_URL, iat: now, exp: now + 3600 })))}`;
  const key = await crypto.subtle.importKey("pkcs8", decodeBase64(account.private_key.replace(/\\n/g, "\n")), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign({ name: "RSASSA-PKCS1-v1_5" }, key, encoder.encode(unsigned));
  const assertion = `${unsigned}.${b64url(new Uint8Array(signature))}`;
  const response = await fetch(TOKEN_URL, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  const data = await response.json(); if (!response.ok || !data.access_token) throw new Error("Could not connect to the submission store.");
  tokenCache = { token: data.access_token, expires: Date.now() + Number(data.expires_in || 3600) * 1000 };
  return data.access_token;
}
function field(value) { return { stringValue: String(value || "") }; }
function emailLooksValid(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); }

async function allowSubmission(request) {
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip || !globalThis.caches?.default) return true;
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(ip));
  const hash = b64url(new Uint8Array(digest));
  const key = new Request(`https://stratocrux-rate-limit.invalid/${hash}`);
  const cache = caches.default;
  const previous = await cache.match(key);
  const count = previous ? Number(await previous.text()) : 0;
  if (count >= 5) return false;
  await cache.put(key, new Response(String(count + 1)), { expirationTtl: 600 });
  return true;
}

function originAllowed(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  const allowed = String(env.ALLOWED_ORIGINS || "https://stratocrux.pages.dev,http://localhost:8788,http://127.0.0.1:8788").split(",").map(x => x.trim());
  return allowed.includes(origin);
}
export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (!originAllowed(request, env)) return json({ error: "Origin not allowed." }, 403);
  try {
    const declaredLength = Number(request.headers.get("Content-Length") || 0);
    if (declaredLength > 16000) return json({ error: "The form is too large. Please shorten your message and try again." }, 413);
    if (!(await allowSubmission(request))) return json({ error: "Too many submissions from this connection. Please wait before trying again." }, 429);
    const rawBody = await request.text();
    if (rawBody.length > 16000) return json({ error: "The form is too large. Please shorten your message and try again." }, 413);
    const body = JSON.parse(rawBody);
    if (String(body.website || body._honey || "").trim()) return json({ ok: true, ignored: true });
    const name = String(body.name || "").trim().slice(0, 120);
    const email = String(body.email || "").trim().slice(0, 254);
    const category = String(body.category || "").trim().slice(0, 120);
    const targetUrl = String(body.target_url || "").trim().slice(0, 1000);
    const message = String(body.message || "").trim().slice(0, 8000);
    if (!emailLooksValid(email) || !category || message.length < 10 || body.confirmation !== true) return json({ error: "Please complete the required fields and confirmation." }, 400);
    if (targetUrl && !/^https:\/\//i.test(targetUrl)) return json({ error: "Please use an https link or leave the link field blank." }, 400);
    const accessToken = await getToken(env);
    const id = crypto.randomUUID();
    const fields = {
      name: field(name), replyEmail: field(email), category: field(category), targetUrl: field(targetUrl), details: field(message),
      status: field("new"), internalNotes: field(""), source: field("website-form"), createdAt: { timestampValue: new Date().toISOString() }
    };
    const response = await fetch(`${DB_ROOT}/websiteSubmissions?documentId=${encodeURIComponent(id)}`, {
      method: "POST", headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" }, body: JSON.stringify({ fields })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result?.error?.message || "Could not store the submission.");
    return json({ ok: true, submissionId: id });
  } catch (error) {
    return json({ error: error.message || "The form could not be submitted." }, 500);
  }
}
