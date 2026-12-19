/* Sign in with eToro (OAuth 2.0 + OpenID Connect, authorization code with PKCE S256, confidential client).
   Off unless ETORO_CLIENT_ID and ETORO_CLIENT_SECRET are set. Each visitor signs in with their own eToro
   account and sees only their own copy positions; users are identified by the ID token's sub.
   Tokens are kept in an encrypted, HttpOnly cookie (AES-256-GCM, key derived from the client secret),
   never in the browser's JavaScript. The access token is sent to eToro as a Bearer token only, never
   together with x-api-key / x-user-key. Scopes are read-only. Docs: api-portal.etoro.com, SSO with OAuth 2.0. */
const crypto = require("crypto");

const ISSUER = "https://www.etoro.com";
// eToro Builders offers no "openid" scope, so only the read-only API scope is asked for. If an ID token
// comes back anyway it is checked; otherwise the user's id (sub) comes from the access token or UserInfo.
const SCOPES = "etoro-public:real:read etoro-public:demo:read";
const REDIRECT_PATH = "/api/auth/callback";
const SESSION = "cd_s", TX = "cd_tx", MAX_CHUNKS = 4, CHUNK = 3800;

function ssoEnabled() { return !!process.env.ETORO_CLIENT_ID && !!process.env.ETORO_CLIENT_SECRET; }

let disco = null;
async function discovery() {
  if (disco && Date.now() - disco.at < 3600e3) return disco.doc;
  const r = await fetch(ISSUER + "/.well-known/openid-configuration", { headers: { accept: "application/json" } });
  if (!r.ok) throw new Error("Discovery answered " + r.status);
  const doc = await r.json();
  if (doc.issuer && doc.issuer.replace(/\/$/, "") !== ISSUER) throw new Error("Unexpected issuer");
  disco = { at: Date.now(), doc };
  return doc;
}

const b64u = (buf) => Buffer.from(buf).toString("base64url");
const rand = (n) => b64u(crypto.randomBytes(n));
function key() { return crypto.createHash("sha256").update("copier-dashboard-session|" + process.env.ETORO_CLIENT_SECRET).digest(); }
function seal(obj) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final()]);
  return b64u(Buffer.concat([iv, c.getAuthTag(), body]));
}
function unseal(s) {
  try {
    const raw = Buffer.from(s, "base64url"), d = crypto.createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8"));
  } catch (e) { return null; }
}

function cookies(req) {
  const out = {};
  String(req.headers.cookie || "").split(/;\s*/).forEach((p) => { const i = p.indexOf("="); if (i > 0) out[p.slice(0, i)] = p.slice(i + 1); });
  return out;
}
const attrs = (maxAge) => "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + maxAge;
function addCookie(res, c) { const prev = res.getHeader("Set-Cookie") || []; res.setHeader("Set-Cookie", [].concat(prev, c)); }

/* Session cookie, split into chunks if the tokens are long. */
function writeSession(res, sess) {
  const v = seal(sess), parts = [];
  for (let i = 0; i < v.length; i += CHUNK) parts.push(v.slice(i, i + CHUNK));
  if (parts.length > MAX_CHUNKS) throw new Error("Session too large");
  for (let i = 0; i < MAX_CHUNKS; i++) addCookie(res, SESSION + i + "=" + (parts[i] || "") + attrs(parts[i] ? 30 * 864e2 : 0));
}
function clearSession(res) { for (let i = 0; i < MAX_CHUNKS; i++) addCookie(res, SESSION + i + "=" + attrs(0)); }
function readSession(req) {
  const c = cookies(req); let v = "";
  for (let i = 0; i < MAX_CHUNKS && c[SESSION + i]; i++) v += c[SESSION + i];
  const s = v ? unseal(v) : null;
  return s && s.sub && s.rt ? s : null;
}

// The registered addresses: the new name first, the old one kept working while the move to it finishes.
// Sign-in runs on the address the visitor is on if it is one of these (so the redirect sent to eToro matches
// a registered redirect exactly), and anywhere else starts again on the first one.
const SITES = ["https://copydashboard.vercel.app", "https://copier-dashboard-mu.vercel.app"];
const SITE = SITES[0];

async function tokenRequest(form) {
  const d = await discovery();
  const basic = Buffer.from(encodeURIComponent(process.env.ETORO_CLIENT_ID) + ":" + encodeURIComponent(process.env.ETORO_CLIENT_SECRET)).toString("base64");
  const r = await fetch(d.token_endpoint, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", authorization: "Basic " + basic, accept: "application/json" }, body: new URLSearchParams(form) });
  if (!r.ok) throw new Error("Token endpoint answered " + r.status);
  return r.json();
}

/* /api/auth/login: start the sign-in. */
async function startLogin(req, res) {
  const here = "https://" + String(req.headers["x-forwarded-host"] || req.headers.host || "");
  if (SITES.indexOf(here) < 0) { res.statusCode = 302; res.setHeader("Location", SITE + "/api/auth/login"); return res.end(); }
  const d = await discovery(), verifier = rand(48), state = rand(24), nonce = rand(24), redirect = here + REDIRECT_PATH;
  addCookie(res, TX + "=" + seal({ verifier, state, nonce, redirect, at: Date.now() }) + attrs(600));
  const u = new URL(d.authorization_endpoint);
  u.search = new URLSearchParams({ response_type: "code", client_id: process.env.ETORO_CLIENT_ID, redirect_uri: redirect, scope: SCOPES, state, nonce,
    code_challenge: b64u(crypto.createHash("sha256").update(verifier).digest()), code_challenge_method: "S256" }).toString();
  res.statusCode = 302; res.setHeader("Location", u.toString()); res.end();
}

function claims(jwt) {
  const p = String(jwt || "").split(".");
  if (p.length !== 3) return null;
  try { return JSON.parse(Buffer.from(p[1], "base64url").toString("utf8")); } catch (e) { return null; }
}

/* Who signed in: the ID token's sub (checked) if there is one, else the access token's sub, else UserInfo.
   The id only labels the session: data is always read with that user's own access token. */
async function userId(t, tx) {
  if (t.id_token) {
    const id = claims(t.id_token), aud = id ? [].concat(id.aud) : [];
    if (!id || String(id.iss).replace(/\/$/, "") !== ISSUER || aud.indexOf(process.env.ETORO_CLIENT_ID) < 0 || (id.nonce && id.nonce !== tx.nonce) || !id.sub || id.exp * 1000 < Date.now()) throw new Error("ID token check failed");
    return String(id.sub);
  }
  const at = claims(t.access_token);
  if (at && at.sub) return String(at.sub);
  try {
    const d = await discovery(), r = await fetch(d.userinfo_endpoint || ISSUER + "/api/sso/v1/userinfo", { headers: { authorization: "Bearer " + t.access_token, accept: "application/json" } });
    if (r.ok) { const u = await r.json(); if (u && u.sub) return String(u.sub); }
  } catch (e) { /* fall through */ }
  return "etoro-user";
}

/* /api/auth/callback: check state, swap the code for tokens, check the ID token, start the session.
   The ID token comes straight from the token endpoint over TLS with client authentication, so its claims
   are checked (issuer, audience, expiry, nonce) as OpenID Connect allows for the code flow. */
async function finishLogin(req, res) {
  const c = cookies(req), tx = c[TX] ? unseal(c[TX]) : null;
  addCookie(res, TX + "=" + attrs(0));
  const q = new URL(req.url, "https://x").searchParams;
  if (!tx || Date.now() - tx.at > 600e3 || !q.get("state") || q.get("state") !== tx.state) throw new Error("Sign-in expired or state mismatch");
  if (q.get("error")) throw new Error("eToro said: " + q.get("error"));
  const t = await tokenRequest({ grant_type: "authorization_code", code: q.get("code") || "", redirect_uri: tx.redirect, code_verifier: tx.verifier });
  if (!t.access_token || !t.refresh_token) throw new Error("Token response incomplete");
  console.log("eToro sign-in ok; scopes granted:", typeof t.scope === "string" ? t.scope : "(not listed)");
  writeSession(res, { sub: await userId(t, tx), at: t.access_token, rt: t.refresh_token, exp: Date.now() + (t.expires_in || 3600) * 1000 });
  res.statusCode = 302; res.setHeader("Location", "/"); res.end();
}

/* The signed-in user's access token, refreshed when it is about to expire. Null when not signed in. */
async function accessToken(req, res) {
  const s = readSession(req);
  if (!s) return null;
  if (s.at && s.exp - Date.now() > 60e3) return s.at;
  try {
    const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: s.rt });
    writeSession(res, { sub: s.sub, at: t.access_token, rt: t.refresh_token || s.rt, exp: Date.now() + (t.expires_in || 3600) * 1000 });
    return t.access_token;
  } catch (e) { clearSession(res); return null; }
}

/* /api/auth/logout: revoke the refresh token and end the session. */
async function logout(req, res) {
  const s = readSession(req);
  clearSession(res);
  if (s) {
    try {
      const d = await discovery(), url = d.revocation_endpoint || ISSUER + "/api/sso/v1/token/revoke";
      const basic = Buffer.from(encodeURIComponent(process.env.ETORO_CLIENT_ID) + ":" + encodeURIComponent(process.env.ETORO_CLIENT_SECRET)).toString("base64");
      await fetch(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", authorization: "Basic " + basic }, body: new URLSearchParams({ token: s.rt, token_type_hint: "refresh_token" }) });
    } catch (e) { /* the session is ended either way */ }
  }
  res.statusCode = 302; res.setHeader("Location", "/"); res.end();
}

module.exports = { ssoEnabled, startLogin, finishLogin, accessToken, readSession, logout };
