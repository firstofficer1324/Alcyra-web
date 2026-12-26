const PROJECT_ID = "stratocrux-aviation-community";
const DB_ROOT = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const AUTH_ROOT = `https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}`;
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SECURETOKEN_JWKS = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const encoder = new TextEncoder();
let jwksCache = { expires: 0, keys: [] };
let serviceTokenCache = { token: "", expires: 0 };

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
}
function b64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function decodeB64url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}
function decodeJsonPart(value) { return JSON.parse(new TextDecoder().decode(decodeB64url(value))); }
async function sha256(value) { return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)))); }

function adminAllowedOrigins(env) {
  return String(env.ADMIN_ALLOWED_ORIGINS || "app://localhost")
    .split(",").map(value => value.trim()).filter(Boolean);
}
function allowedOrigin(request, env) {
  const origin = request.headers.get("Origin");
  // Non-browser requests do not use CORS. Authentication and the UID allowlist
  // remain mandatory regardless of Origin.
  if (!origin) return true;
  return adminAllowedOrigins(env).includes(origin);
}
function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = adminAllowedOrigins(env);
  const responseOrigin = allowed.includes(origin) ? origin : (allowed[0] || "app://localhost");
  return {
    "access-control-allow-origin": responseOrigin,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "Authorization, Content-Type",
    "access-control-max-age": "600",
    "vary": "Origin"
  };
}

async function verifyFirebaseIdToken(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Error("Sign-in expired. Please sign in again.");
  const header = decodeJsonPart(parts[0]);
  const claims = decodeJsonPart(parts[1]);
  const now = Math.floor(Date.now() / 1000);
  if (header.alg !== "RS256" || !header.kid || claims.aud !== PROJECT_ID || claims.iss !== `https://securetoken.google.com/${PROJECT_ID}` || !claims.sub || claims.sub.length > 128 || !Number.isFinite(Number(claims.exp)) || !Number.isFinite(Number(claims.iat)) || !Number.isFinite(Number(claims.auth_time)) || Number(claims.exp) <= now || Number(claims.iat) > now + 60 || Number(claims.auth_time) > now + 60) {
    throw new Error("Your sign-in token is invalid or expired. Please sign in again.");
  }
  if (jwksCache.expires < Date.now()) {
    const response = await fetch(SECURETOKEN_JWKS, { cf: { cacheTtl: 3600, cacheEverything: true } });
    if (!response.ok) throw new Error("Could not verify the sign-in token. Please retry.");
    const body = await response.json();
    jwksCache = { keys: body.keys || [], expires: Date.now() + 50 * 60 * 1000 };
  }
  const jwk = jwksCache.keys.find(key => key.kid === header.kid);
  if (!jwk) { jwksCache.expires = 0; throw new Error("The sign-in key has rotated. Please retry."); }
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const verified = await crypto.subtle.verify({ name: "RSASSA-PKCS1-v1_5" }, key, decodeB64url(parts[2]), encoder.encode(`${parts[0]}.${parts[1]}`));
  if (!verified) throw new Error("Your sign-in token could not be verified.");
  return claims;
}

async function getGoogleAccessToken(env) {
  if (serviceTokenCache.token && serviceTokenCache.expires > Date.now() + 60000) return serviceTokenCache.token;
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) throw new Error("Admin backend is not configured. Add the Firebase service-account secret in Cloudflare.");
  const account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  if (!account.client_email || !account.private_key || account.project_id !== PROJECT_ID) throw new Error("The Firebase service-account secret is incomplete or belongs to a different project.");
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64url(encoder.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })))}.${b64url(encoder.encode(JSON.stringify({
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/identitytoolkit",
    aud: TOKEN_URL, iat: now, exp: now + 3600
  })))}`;
  const pem = account.private_key.replace(/\\n/g, "\n").replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const privateKeyBytes = Uint8Array.from(atob(pem), char => char.charCodeAt(0));
  const privateKey = await crypto.subtle.importKey("pkcs8", privateKeyBytes, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign({ name: "RSASSA-PKCS1-v1_5" }, privateKey, encoder.encode(unsigned));
  const assertion = `${unsigned}.${b64url(new Uint8Array(signature))}`;
  const response = await fetch(TOKEN_URL, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error("Could not obtain a Google service token. Check the Cloudflare service-account secret and IAM roles.");
  serviceTokenCache = { token: data.access_token, expires: Date.now() + Number(data.expires_in || 3600) * 1000 };
  return data.access_token;
}

function fromValue(value) {
  if (!value || typeof value !== "object") return null;
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return Number(value.doubleValue);
  if ("booleanValue" in value) return value.booleanValue;
  if ("timestampValue" in value) return value.timestampValue;
  if ("nullValue" in value) return null;
  if ("arrayValue" in value) return (value.arrayValue.values || []).map(fromValue);
  if ("mapValue" in value) return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([key, child]) => [key, fromValue(child)]));
  return null;
}
function decodeDocument(document) {
  if (!document) return null;
  const id = document.name.split("/").pop();
  return { id, ...Object.fromEntries(Object.entries(document.fields || {}).map(([key, value]) => [key, fromValue(value)])), _createdTime: document.createTime || null, _updatedTime: document.updateTime || null };
}
function toValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toValue) } };
  if (typeof value === "object" && value.timestampValue) return { timestampValue: value.timestampValue };
  return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([key, child]) => [key, toValue(child)])) } };
}
function encodeFields(fields) { return { fields: Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, toValue(value)])) }; }

async function googleFetch(url, token, options = {}) {
  const response = await fetch(url, { ...options, headers: { authorization: `Bearer ${token}`, ...(options.headers || {}) } });
  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch (_) { data = { raw: text }; }
  if (!response.ok) {
    const message = data?.error?.message || "A backend data operation failed.";
    throw new Error(message.slice(0, 300));
  }
  return data;
}
async function listDocuments(collectionPath, token, pageSize = 200, pageToken = "") {
  const url = new URL(`${DB_ROOT}/${collectionPath}`);
  url.searchParams.set("pageSize", String(pageSize));
  url.searchParams.set("orderBy", "createdAt desc");
  if (pageToken) url.searchParams.set("pageToken", pageToken);
  const data = await googleFetch(url.toString(), token);
  return { documents: (data.documents || []).map(decodeDocument), nextPageToken: data.nextPageToken || "" };
}
async function getDocument(path, token) {
  try { return decodeDocument(await googleFetch(`${DB_ROOT}/${path}`, token)); }
  catch (error) { if (/NOT_FOUND|not found/i.test(error.message)) return null; throw error; }
}
async function patchDocument(path, fields, token, deleteFields = []) {
  const url = new URL(`${DB_ROOT}/${path}`);
  for (const key of Object.keys(fields)) url.searchParams.append("updateMask.fieldPaths", key);
  for (const key of deleteFields) url.searchParams.append("updateMask.fieldPaths", key);
  return googleFetch(url.toString(), token, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(encodeFields(fields)) });
}
async function createDocument(collectionPath, id, fields, token) {
  const url = new URL(`${DB_ROOT}/${collectionPath}`); url.searchParams.set("documentId", id);
  return googleFetch(url.toString(), token, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(encodeFields(fields)) });
}
async function deleteDocument(path, token) {
  try { await googleFetch(`${DB_ROOT}/${path}`, token, { method: "DELETE" }); } catch (error) { if (!/NOT_FOUND|not found/i.test(error.message)) throw error; }
}
async function recursiveDelete(path, token) {
  let pageToken = "";
  do {
    const url = new URL(`${DB_ROOT}/${path}:listCollectionIds`);
    const requestBody = { pageSize: 100 };
    if (pageToken) requestBody.pageToken = pageToken;
    const data = await googleFetch(url.toString(), token, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(requestBody) });
    for (const collectionId of data.collectionIds || []) {
      let childToken = "";
      do {
        const listUrl = new URL(`${DB_ROOT}/${path}/${collectionId}`); listUrl.searchParams.set("pageSize", "1000"); if (childToken) listUrl.searchParams.set("pageToken", childToken);
        const docs = await googleFetch(listUrl.toString(), token);
        for (const doc of docs.documents || []) {
          const childPath = doc.name.split(`/documents/`)[1];
          await recursiveDelete(childPath, token);
        }
        childToken = docs.nextPageToken || "";
      } while (childToken);
    }
    pageToken = data.nextPageToken || "";
  } while (pageToken);
  await deleteDocument(path, token);
}
async function authQuery(token, offset = 0, limit = 100) {
  return googleFetch(`${AUTH_ROOT}/accounts:query`, token, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ returnUserInfo: true, limit: String(Math.min(500, Math.max(1, limit))), offset: String(Math.max(0, offset)), sortBy: "CREATED_AT", order: "ORDER_DESC" }) });
}
async function authUpdate(token, uid, fields) {
  return googleFetch(`${AUTH_ROOT}/accounts:update`, token, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ localId: uid, ...fields }) });
}
async function authDelete(token, uid) {
  return googleFetch(`${AUTH_ROOT}/accounts:delete`, token, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ localId: uid }) });
}
async function audit(token, adminUid, action, targetId, details = "") {
  await createDocument("adminAuditLogs", crypto.randomUUID(), { adminUid, action, targetId: targetId || "", details: String(details).slice(0, 300), createdAt: { timestampValue: new Date().toISOString() } }, token);
}

async function handleAdminAction(action, body, token, claims) {
  if (action === "whoami") return { uid: claims.sub, email: claims.email || "", emailVerified: claims.email_verified === true };
  if (action === "overview.get") {
    const [members, conversations, reports, submissions] = await Promise.all([
      authQuery(token, 0, 500), listDocuments("questions", token, 100), listDocuments("reports", token, 100), listDocuments("websiteSubmissions", token, 100)
    ]);
    return { memberCount: Number(members?.recordsCount || 0) >= 500 ? "500+" : Number(members?.recordsCount || 0), conversationCount: conversations.documents.length, reportCount: reports.documents.filter(item => !["resolved", "dismissed"].includes(item.status)).length, submissionCount: submissions.documents.filter(item => !["resolved", "dismissed"].includes(item.status)).length, countsAreRecentPage: true };
  }
  if (action === "members.list") {
    const offset = Math.max(0, Number(body.offset || 0));
    const data = await authQuery(token, offset, 100);
    const profilesPage = await listDocuments("profiles", token, 500);
    const profiles = new Map(profilesPage.documents.map(item => [item.id, item]));
    return { members: (data.userInfo || []).map(user => ({ uid: user.localId, email: user.email || "", displayName: user.displayName || "", emailVerified: Boolean(user.emailVerified), disabled: Boolean(user.disabled), createdAt: user.createdAt || "", lastLoginAt: user.lastLoginAt || "", profile: profiles.get(user.localId) || null })), nextOffset: (data.userInfo || []).length === 100 ? offset + 100 : null };
  }
  if (action === "members.update") {
    const uid = String(body.uid || "");
    const displayName = String(body.displayName || "").trim(); const role = String(body.role || "other"); const bio = String(body.bio || "").trim();
    if (!uid || displayName.length < 2 || displayName.length > 60 || bio.length > 280 || !["student", "pilot", "instructor", "engineer", "enthusiast", "other"].includes(role)) throw new Error("Check the member name, role and biography lengths.");
    const profilePath = `profiles/${encodeURIComponent(uid)}`;
    const existingProfile = await getDocument(profilePath, token);
    if (existingProfile) {
      await patchDocument(profilePath, { displayName, role, bio, updatedAt: { timestampValue: new Date().toISOString() } }, token);
    } else {
      const now = new Date().toISOString();
      await createDocument("profiles", uid, { displayName, role, bio, createdAt: { timestampValue: now }, updatedAt: { timestampValue: now } }, token);
    }
    await authUpdate(token, uid, { displayName });
    await audit(token, claims.sub, "member.update", uid, "Updated member profile fields");
    return { ok: true };
  }
  if (action === "members.status") {
    const uid = String(body.uid || ""); const disabled = Boolean(body.disabled);
    if (!uid || uid === claims.sub) throw new Error("You cannot suspend or reactivate the currently signed-in administrator.");
    await authUpdate(token, uid, { disableUser: disabled, validSince: String(Math.floor(Date.now() / 1000)) });
    const consent = await getDocument(`accountConsents/${encodeURIComponent(uid)}`, token);
    if (consent) {
      if (disabled) await patchDocument(`accountConsents/${encodeURIComponent(uid)}`, { adminDisabled: true }, token);
      else await patchDocument(`accountConsents/${encodeURIComponent(uid)}`, {}, token, ["adminDisabled"]);
    }
    await audit(token, claims.sub, disabled ? "member.suspend" : "member.reactivate", uid);
    return { ok: true, disabled };
  }
  if (action === "members.remove") {
    const uid = String(body.uid || "");
    if (!uid || uid === claims.sub || body.confirm !== "REMOVE") throw new Error("For safety, confirm removal and do not remove the active administrator.");
    await authDelete(token, uid);
    await deleteDocument(`profiles/${encodeURIComponent(uid)}`, token);
    await deleteDocument(`accountConsents/${encodeURIComponent(uid)}`, token);
    await audit(token, claims.sub, "member.remove", uid, "Authentication account and profile removed; public contributions remain in place");
    return { ok: true, contributionsRetained: true };
  }
  if (action === "conversations.list") {
    const [questions, profilesPage] = await Promise.all([listDocuments("questions", token, 150), listDocuments("profiles", token, 500)]);
    const profiles = new Map(profilesPage.documents.map(item => [item.id, item]));
    return { conversations: questions.documents.map(item => ({ ...item, author: profiles.get(item.authorId)?.displayName || "Community member" })) };
  }
  if (action === "conversations.update") {
    const id = String(body.id || ""); const title = String(body.title || "").trim(); const text = String(body.body || "").trim(); const category = String(body.category || "Other"); const status = String(body.status || "open");
    const categories = ["Principles of Flight", "Meteorology", "Air Navigation", "Aircraft Systems", "Flight Operations", "Aviation Regulations", "Aircraft Engineering", "Training & Learning", "Other"];
    if (!id || title.length < 12 || title.length > 140 || text.length < 30 || text.length > 5000 || !categories.includes(category) || !["open", "resolved"].includes(status)) throw new Error("Check the conversation title, body, category and status.");
    await patchDocument(`questions/${encodeURIComponent(id)}`, { title, body: text, category, status, updatedAt: { timestampValue: new Date().toISOString() } }, token);
    await audit(token, claims.sub, "conversation.update", id);
    return { ok: true };
  }
  if (action === "conversations.delete") {
    const id = String(body.id || "");
    if (!id || body.confirm !== "DELETE") throw new Error("Confirm deletion before removing this conversation.");
    await recursiveDelete(`questions/${encodeURIComponent(id)}`, token);
    await audit(token, claims.sub, "conversation.delete", id, "Conversation and its replies/votes deleted");
    return { ok: true };
  }
  if (action === "reports.list") {
    const result = await listDocuments("reports", token, 200);
    return { items: result.documents };
  }
  if (action === "reports.update") {
    const id = String(body.id || ""); const status = String(body.status || "new"); const notes = String(body.internalNotes || "").slice(0, 2000);
    if (!id || !["new", "reviewing", "resolved", "dismissed"].includes(status)) throw new Error("Invalid report status.");
    await patchDocument(`reports/${encodeURIComponent(id)}`, { status, internalNotes: notes, handledBy: claims.sub, handledAt: { timestampValue: new Date().toISOString() } }, token);
    await audit(token, claims.sub, "report.update", id, status);
    return { ok: true };
  }
  if (action === "submissions.list") {
    const result = await listDocuments("websiteSubmissions", token, 200);
    return { items: result.documents };
  }
  if (action === "submissions.update") {
    const id = String(body.id || ""); const status = String(body.status || "new"); const notes = String(body.internalNotes || "").slice(0, 2000);
    if (!id || !["new", "reviewing", "resolved", "dismissed"].includes(status)) throw new Error("Invalid submission status.");
    await patchDocument(`websiteSubmissions/${encodeURIComponent(id)}`, { status, internalNotes: notes, handledBy: claims.sub, handledAt: { timestampValue: new Date().toISOString() } }, token);
    await audit(token, claims.sub, "submission.update", id, status);
    return { ok: true };
  }
  if (action === "submissions.delete") {
    const id = String(body.id || ""); if (!id || body.confirm !== "DELETE") throw new Error("Confirm deletion before removing this submission.");
    await deleteDocument(`websiteSubmissions/${encodeURIComponent(id)}`, token);
    await audit(token, claims.sub, "submission.delete", id);
    return { ok: true };
  }
  if (action === "audit.list") {
    const result = await listDocuments("adminAuditLogs", token, 100);
    return { items: result.documents };
  }
  throw new Error("Unknown admin action.");
}

export async function onRequest(context) {
  const { request, env } = context;
  const headers = corsHeaders(request, env);
  if (!allowedOrigin(request, env)) return json({ error: "Origin not allowed." }, 403);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, headers);
  try {
    const authorization = request.headers.get("Authorization") || "";
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match) return json({ error: "Sign in to continue." }, 401, headers);
    const claims = await verifyFirebaseIdToken(match[1]);
    if (claims.email_verified !== true) return json({ error: "Verify your email before using the admin console." }, 403, headers);
    const allowed = String(env.ADMIN_UIDS || "").split(",").map(value => value.trim()).filter(Boolean);
    if (!allowed.includes(claims.sub)) return json({ error: "ADMIN_NOT_ALLOWED", uid: claims.sub, message: "This account is not on the administrator allowlist." }, 403, headers);
    const body = await request.json();
    const dangerous = ["members.remove", "members.status", "conversations.delete", "submissions.delete"];
    if (dangerous.includes(body.action)) {
      const authTime = Number(claims.auth_time || 0);
      if (Math.floor(Date.now() / 1000) - authTime > 15 * 60) return json({ error: "Please sign out and sign in again before this destructive action." }, 401, headers);
    }
    const token = await getGoogleAccessToken(env);
    const result = await handleAdminAction(String(body.action || ""), body, token, claims);
    return json({ ok: true, result }, 200, headers);
  } catch (error) {
    return json({ error: error.message || "The admin request failed." }, 400, headers);
  }
}
