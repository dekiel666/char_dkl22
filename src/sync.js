/* global S, newState, migrateState, releaseCharacterFromCampaignConstraints, SPECIES, render, derive, isSafePortraitDataUrl, fmtMoney, purseTotal, inventoryItems */

const NATIVE_OAUTH_HANDOFF = (() => {
  try {
    if (typeof window === "undefined" || !window.location || window.AndroidBridge) return "";
    const href = String(window.location.href || "");
    const hasOAuth = href.includes("id_token=") || href.includes("oauth_error=")
      || (href.includes("code=") && href.includes("state="))
      || (href.includes("error=") && href.includes("state="));
    if (!hasOAuth) return "";
    const isAndroidBrowser = /\bAndroid\b/i.test(String(navigator?.userAgent || ""));
    const explicitNative = String(window.location.search || "").includes("native_oauth=1");
    let hasFreshWebPending = false;
    try {
      const raw = window.localStorage?.getItem("dkl-oauth-pending-v1") || window.sessionStorage?.getItem("dkl-oauth-pending-v1");
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.sessionId && (!p.ts || (Date.now() - p.ts) < 10 * 60 * 1000)) hasFreshWebPending = true;
      }
    } catch { /* ignore */ }
    if (!explicitNative && (!isAndroidBrowser || hasFreshWebPending)) return "";
    const appUri = `dklchar://oauth?cb=${encodeURIComponent(href)}`;
    if (typeof window.location.replace === "function") window.location.replace(appUri);
    else window.location.href = appUri;
    return appUri;
  } catch { return ""; }
})();

const FIREBASE_PROJECT_ID = "char-dkl22-vault";
const FIREBASE_API_KEY = "AIzaSyC6DjnkjYW1ZXlhs8v3zFgbT9_cOz2Wz_Y";
const GOOGLE_WEB_CLIENT_ID = "259916370635-9vo4pue9pijunl7pcl5cgtdpuke5e1lk.apps.googleusercontent.com";

const AUTH_KEY = "dkl-auth-v1";
const OAUTH_PENDING_KEY = "dkl-oauth-pending-v1";
const ROSTER_KEY = "dkl-roster-v1";
const TAB_ACTIVE_CHAR_KEY = "dkl-tab-char-v1";
const ROSTER_CHANNEL_NAME = "dkl-char-sync";
const JOINED_CMPS_KEY = "dkl-joined-cmps-v1";
const PENDING_JOINS_KEY = "dkl-pending-joins-v1";
const CONFLICT_STASH_KEY = "dkl-sync-conflicts-v1";
const NOTIFS_KEY = "dkl-notifs-v1";
const ANON_FB_KEY = "dkl-anon-fb-v1";
const MAX_CHARS_PER_ACCOUNT = 10;
const APP_VERSION = "2.2.0";
const ARCHIVE_RESTORE_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
const ROLE_KEY = "dkl-role-v1";
const GM_CAMPAIGNS_KEY = "dkl-gm-campaigns-v2";
const GM_ACTIVE_CMP_KEY = "dkl-gm-active-cmp-v2";
const UNIVERSAL_DEV_HASH = "sha256:7992a07613aae75af80c0759b77feeeda40de1adbc25ce2566a728ce589abc66";
const DEV_SESSION_KEY = "dkl-dev-session-v1";
const SHARE_PUBLIC_BASE_URL = "https://dekiel666.github.io/char_dkl22/";

const FIRESTORE_ROOT = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;
const IDTOOLKIT_ROOT = "https://identitytoolkit.googleapis.com/v1";
const SECURETOKEN_URL = `https://securetoken.googleapis.com/v1/token?key=${FIREBASE_API_KEY}`;

let gmHubState = { status: "idle", lastSync: null, error: "", verified: false, activeInvalidated: false };
const gmSecretPushTimers = Object.create(null);

let syncState = {
  status: "idle", // idle | syncing | synced | offline | error
  message: "",
  lastSync: null,
  drawerOpen: false,
  inviteInput: "",
  joinNote: "",
  joinCharId: "",
};
const syncPushTimers = Object.create(null);
let syncInFlightPromise = null;
let initialSyncCompletedUid = null;
let nativeGooglePending = null;
let tabActiveCharId = null;
let lastKnownActiveUpdatedAt = 0;

const memLocal = Object.create(null);
const memSession = Object.create(null);

function safeLocalGet(key) {
  try {
    const v = localStorage.getItem(key);
    if (v !== null) return v;
  } catch { /* storage blocked (e.g. Firefox file://) */ }
  return Object.prototype.hasOwnProperty.call(memLocal, key) ? memLocal[key] : null;
}
function safeLocalSet(key, val) {
  const s = String(val);
  memLocal[key] = s;
  try { localStorage.setItem(key, s); } catch { /* fallback to memLocal */ }
}
function safeLocalRemove(key) {
  delete memLocal[key];
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}
function safeSessionGet(key) {
  try {
    const v = sessionStorage.getItem(key);
    if (v !== null) return v;
  } catch { /* storage blocked */ }
  return Object.prototype.hasOwnProperty.call(memSession, key) ? memSession[key] : null;
}
function safeSessionSet(key, val) {
  const s = String(val);
  memSession[key] = s;
  try { sessionStorage.setItem(key, s); } catch { /* fallback to memSession */ }
}
function safeSessionRemove(key) {
  delete memSession[key];
  try { sessionStorage.removeItem(key); } catch { /* ignore */ }
}

/* Compact pure-JS SHA-256 fallback (for Dev lock) */
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
function sha256Bytes(msg) {
  const len = msg.length;
  const bitLen = len * 8;
  const padLen = ((len + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(padLen);
  buf.set(msg);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  dv.setUint32(padLen - 4, bitLen >>> 0, false);
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);
  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  [h0, h1, h2, h3, h4, h5, h6, h7].forEach((v, i) => odv.setUint32(i * 4, v, false));
  return out;
}
async function sha256Salted(text) {
  const bytes = new TextEncoder().encode(String(text || ""));
  if (typeof crypto !== "undefined" && crypto.subtle) {
    try {
      const buf = await crypto.subtle.digest("SHA-256", bytes);
      return `sha256:${Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("")}`;
    } catch { /* fall back to pure-JS SHA-256 */ }
  }
  return `sha256:${Array.from(sha256Bytes(bytes), (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

function randomId(prefix, len = 12) {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(len);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < len; i++) bytes[i] = Math.floor(Math.random() * 256);
  let out = prefix;
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

function generateInviteCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(8);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 256);
  let raw = "";
  for (let i = 0; i < 8; i++) raw += alphabet[bytes[i] % alphabet.length];
  return `WFRP-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

/* ---------- Firebase Authentication (REST Identity Toolkit) ---------- */
function friendlyAuthError(code) {
  const clean = String(code || "").split(":")[0].trim();
  const map = {
    EMAIL_EXISTS: "An account with this email already exists. Try signing in instead.",
    EMAIL_NOT_FOUND: "No account found for that email.",
    INVALID_PASSWORD: "Incorrect password.",
    INVALID_LOGIN_CREDENTIALS: "Incorrect email or password.",
    WEAK_PASSWORD: "Password must be at least 6 characters.",
    INVALID_EMAIL: "Please enter a valid email address.",
    USER_DISABLED: "This account has been disabled.",
    TOO_MANY_ATTEMPTS_TRY_LATER: "Too many failed attempts. Please wait a minute and try again.",
    TOKEN_EXPIRED: "Your session expired. Please sign in again.",
    INVALID_ID_TOKEN: "Session token invalid. Please sign in again.",
    OPERATION_NOT_ALLOWED: "This sign-in method is not enabled in Firebase Console.",
  };
  return map[clean] || clean || "Authentication failed.";
}

function loadAuthSession() {
  try {
    const raw = JSON.parse(safeLocalGet(AUTH_KEY) || "null");
    if (raw && raw.uid && raw.idToken && raw.refreshToken) return raw;
  } catch { /* ignore */ }
  return null;
}

function saveAuthSession(sess) {
  if (sess && sess.uid && sess.idToken) safeLocalSet(AUTH_KEY, JSON.stringify(sess));
  else safeLocalRemove(AUTH_KEY);
}

function getAuthUser() {
  return loadAuthSession();
}

function isSignedIn() {
  return !!loadAuthSession();
}

function hasCustomTabGoogleSignIn() {
  return typeof window !== "undefined" && !!(window.AndroidBridge && typeof window.AndroidBridge.openCustomTabAuth === "function");
}

function hasNativeGoogleSignIn() {
  return typeof window !== "undefined" && !!(window.AndroidBridge && typeof window.AndroidBridge.signInWithGoogle === "function");
}

function isLegacyAndroidWebView() {
  return typeof window !== "undefined" && !!window.AndroidBridge && typeof window.AndroidBridge.signInWithGoogle !== "function";
}

function canUseWebGoogleSignIn() {
  if (hasNativeGoogleSignIn()) return true;
  if (isLegacyAndroidWebView()) return false;
  if (typeof window === "undefined" || !window.location) return false;
  return window.location.protocol === "https:" || window.location.protocol === "http:";
}

async function idToolkitPost(endpoint, payload) {
  if (typeof fetch !== "function") throw new Error("Network fetch is unavailable.");
  const res = await fetch(`${IDTOOLKIT_ROOT}/${endpoint}?key=${FIREBASE_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = body?.error?.message || `HTTP ${res.status}`;
    throw new Error(friendlyAuthError(msg));
  }
  return body;
}

function sessionFromAuthResponse(body, provider = "password", fallbackName = "") {
  const expiresSec = parseInt(body.expiresIn || "3600", 10) || 3600;
  const email = String(body.email || "").trim();
  const displayName = String(body.displayName || body.fullName || fallbackName || (email ? email.split("@")[0] : "")).trim().slice(0, 80);
  return {
    uid: String(body.localId || body.user_id || ""),
    email: email.slice(0, 160),
    displayName,
    photoUrl: String(body.photoUrl || ""),
    idToken: String(body.idToken || body.id_token || ""),
    refreshToken: String(body.refreshToken || body.refresh_token || ""),
    expiresAt: Date.now() + expiresSec * 1000,
    provider: body.providerId || provider,
  };
}

async function ensureValidIdToken({ forceRefresh = false } = {}) {
  const sess = loadAuthSession();
  if (!sess) return null;
  if (!forceRefresh && sess.idToken && (sess.expiresAt || 0) > Date.now() + 60_000) {
    return sess.idToken;
  }
  if (!sess.refreshToken || typeof fetch !== "function") return sess.idToken || null;
  const res = await fetch(SECURETOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(sess.refreshToken)}`,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.id_token) {
    if (res.status === 400 || res.status === 401) {
      saveAuthSession(null);
      throw new Error("Your session expired. Please sign in again.");
    }
    throw new Error(body?.error?.message || `Token refresh failed (HTTP ${res.status})`);
  }
  const expiresSec = parseInt(body.expires_in || "3600", 10) || 3600;
  const next = Object.assign({}, sess, {
    uid: body.user_id || sess.uid,
    idToken: body.id_token,
    refreshToken: body.refresh_token || sess.refreshToken,
    expiresAt: Date.now() + expiresSec * 1000,
  });
  saveAuthSession(next);
  return next.idToken;
}

async function authFetch(url, opts = {}) {
  if (typeof fetch !== "function") throw new Error("Network fetch is unavailable.");
  let token = await ensureValidIdToken();
  if (!token) throw new Error("Sign in required.");
  const makeReq = (tok) => fetch(url, Object.assign({}, opts, {
    headers: Object.assign({}, opts.headers || {}, { Authorization: `Bearer ${tok}` }),
  }));
  let res = await makeReq(token);
  if (res.status === 401) {
    token = await ensureValidIdToken({ forceRefresh: true });
    if (token) res = await makeReq(token);
  }
  return res;
}

async function upsertUserProfile(sess) {
  if (!sess || !sess.uid) return;
  try {
    const url = `${FIRESTORE_ROOT}/users/${encodeURIComponent(sess.uid)}?key=${FIREBASE_API_KEY}`;
    await authFetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fields: {
          displayName: { stringValue: String(sess.displayName || "").slice(0, 80) },
          email: { stringValue: String(sess.email || "").slice(0, 160) },
          updatedAt: { integerValue: String(Date.now()) },
        },
      }),
    });
  } catch { /* non-fatal profile upsert */ }
}

async function authSignUpEmail(email, password, displayName = "") {
  const cleanEmail = String(email || "").trim();
  const cleanPass = String(password || "");
  if (!cleanEmail || !cleanEmail.includes("@")) throw new Error("Enter a valid email address.");
  if (cleanPass.length < 6) throw new Error("Password must be at least 6 characters.");
  const body = await idToolkitPost("accounts:signUp", {
    email: cleanEmail,
    password: cleanPass,
    returnSecureToken: true,
  });
  const cleanName = String(displayName || "").trim().slice(0, 80);
  if (cleanName && body.idToken) {
    try {
      await idToolkitPost("accounts:update", {
        idToken: body.idToken,
        displayName: cleanName,
        returnSecureToken: false,
      });
    } catch { /* optional displayName update */ }
  }
  const sess = sessionFromAuthResponse(body, "password", cleanName);
  saveAuthSession(sess);
  await upsertUserProfile(sess);
  return sess;
}

async function authSignInEmail(email, password) {
  const cleanEmail = String(email || "").trim();
  const cleanPass = String(password || "");
  if (!cleanEmail || !cleanEmail.includes("@")) throw new Error("Enter a valid email address.");
  if (!cleanPass) throw new Error("Enter your password.");
  const body = await idToolkitPost("accounts:signInWithPassword", {
    email: cleanEmail,
    password: cleanPass,
    returnSecureToken: true,
  });
  const sess = sessionFromAuthResponse(body, "password");
  saveAuthSession(sess);
  await upsertUserProfile(sess);
  return sess;
}

async function authSendPasswordReset(email) {
  const cleanEmail = String(email || "").trim();
  if (!cleanEmail || !cleanEmail.includes("@")) throw new Error("Enter your account email first.");
  await idToolkitPost("accounts:sendOobCode", {
    requestType: "PASSWORD_RESET",
    email: cleanEmail,
  });
  return true;
}

async function authSignInWithGoogleIdToken(googleIdToken) {
  const tok = String(googleIdToken || "").trim();
  if (!tok) throw new Error("Missing Google ID token.");
  const reqUri = (typeof window !== "undefined" && window.location && /^https?:/.test(window.location.protocol))
    ? `${window.location.origin}${window.location.pathname}`
    : "https://dekiel666.github.io/char_dkl22/";
  const body = await idToolkitPost("accounts:signInWithIdp", {
    postBody: `id_token=${encodeURIComponent(tok)}&providerId=google.com`,
    requestUri: reqUri,
    returnIdpCredential: true,
    returnSecureToken: true,
  });
  const sess = sessionFromAuthResponse(body, "google.com");
  saveAuthSession(sess);
  await upsertUserProfile(sess);
  return sess;
}

async function authCompleteGoogleRedirect(callbackHref, sessionId) {
  const body = await idToolkitPost("accounts:signInWithIdp", {
    requestUri: String(callbackHref || ""),
    sessionId: String(sessionId || ""),
    returnIdpCredential: true,
    returnSecureToken: true,
  });
  const sess = sessionFromAuthResponse(body, "google.com");
  saveAuthSession(sess);
  await upsertUserProfile(sess);
  return sess;
}

const NATIVE_OAUTH_CONTINUE_URI = "https://dekiel666.github.io/char_dkl22/";
let nativeCustomTabPending = null;

async function authStartGoogleSignIn() {
  if (hasCustomTabGoogleSignIn()) {
    const res = await idToolkitPost("accounts:createAuthUri", {
      providerId: "google.com",
      continueUri: NATIVE_OAUTH_CONTINUE_URI,
    });
    if (!res.authUri || !res.sessionId) throw new Error("Could not initialize Google Sign-In.");
    safeLocalSet(OAUTH_PENDING_KEY, JSON.stringify({
      sessionId: res.sessionId,
      continueUri: NATIVE_OAUTH_CONTINUE_URI,
      reopenDrawer: !!syncState.drawerOpen,
      ts: Date.now(),
    }));
    return new Promise((resolve, reject) => {
      nativeCustomTabPending = { resolve, reject, sessionId: res.sessionId };
      try {
        window.AndroidBridge.openCustomTabAuth(res.authUri);
      } catch (err) {
        nativeCustomTabPending = null;
        safeLocalRemove(OAUTH_PENDING_KEY);
        reject(new Error(err?.message || "Failed to open browser for Google Sign-In."));
      }
    });
  }
  if (hasNativeGoogleSignIn() || isLegacyAndroidWebView()) {
    throw new Error("Install the latest Android APK (2.0.1-auth) for Google Sign-In, or sign in with Email & Password below.");
  }
  if (!canUseWebGoogleSignIn()) {
    throw new Error("Google Sign-In requires https:// or http://localhost (not file://). Use Email & Password when opening the local HTML file directly.");
  }
  const continueUri = `${window.location.origin}${window.location.pathname}`;
  const res = await idToolkitPost("accounts:createAuthUri", {
    providerId: "google.com",
    continueUri,
  });
  if (!res.authUri || !res.sessionId) throw new Error("Could not initialize Google Sign-In.");
  safeLocalSet(OAUTH_PENDING_KEY, JSON.stringify({
    sessionId: res.sessionId,
    continueUri,
    reopenDrawer: !!syncState.drawerOpen,
    ts: Date.now(),
  }));
  // Same-tab redirect avoids COOP (Cross-Origin-Opener-Policy) popup failures across all browsers
  window.location.assign(res.authUri);
  return null;
}

async function authHandleOAuthCallbackOnBoot() {
  if (typeof window === "undefined" || !window.location) return null;
  if (NATIVE_OAUTH_HANDOFF) return null;
  const href = String(window.location.href || "");
  const hasOAuthParams = href.includes("id_token=") || href.includes("oauth_error=")
    || (href.includes("code=") && href.includes("state="))
    || (href.includes("error=") && href.includes("state="));
  if (!hasOAuthParams) return null;
  let pending = null;
  try { pending = JSON.parse(safeLocalGet(OAUTH_PENDING_KEY) || safeSessionGet(OAUTH_PENDING_KEY) || "null"); } catch { /* ignore */ }
  safeLocalRemove(OAUTH_PENDING_KEY);
  safeSessionRemove(OAUTH_PENDING_KEY);
  try {
    if (window.history && typeof window.history.replaceState === "function") {
      window.history.replaceState(null, "", `${window.location.origin}${window.location.pathname}`);
    }
  } catch { /* ignore */ }
  if (href.includes("error=access_denied")) {
    throw new Error("Google Sign-In was cancelled.");
  }
  if (!pending || !pending.sessionId) return null;
  const sess = await authCompleteGoogleRedirect(href, pending.sessionId);
  return { session: sess, reopenDrawer: !!pending.reopenDrawer };
}

if (typeof window !== "undefined") {
  window.__onNativeOAuthCallback = async (callbackHref) => {
    const p = nativeCustomTabPending;
    nativeCustomTabPending = null;
    let stored = null;
    try { stored = JSON.parse(safeLocalGet(OAUTH_PENDING_KEY) || "null"); } catch { /* ignore */ }
    safeLocalRemove(OAUTH_PENDING_KEY);
    const href = String(callbackHref || "");
    const sessionId = p?.sessionId || stored?.sessionId || "";
    const finishErr = (msg) => {
      const err = new Error(msg);
      if (p) p.reject(err);
      else if (typeof window.__onColdNativeOAuthDone === "function") window.__onColdNativeOAuthDone(null, err);
    };
    if (!href || href.includes("error=access_denied")) {
      finishErr("Google Sign-In was cancelled.");
      return;
    }
    if (!sessionId) {
      finishErr("Google Sign-In session expired. Please try again.");
      return;
    }
    try {
      const sess = await authCompleteGoogleRedirect(href, sessionId);
      if (p) p.resolve(sess);
      else if (typeof window.__onColdNativeOAuthDone === "function") window.__onColdNativeOAuthDone(sess, null, !!stored?.reopenDrawer);
    } catch (err) {
      if (p) p.reject(err);
      else if (typeof window.__onColdNativeOAuthDone === "function") window.__onColdNativeOAuthDone(null, err);
    }
  };
  window.__onNativeOAuthCancelled = () => {
    const p = nativeCustomTabPending;
    nativeCustomTabPending = null;
    safeLocalRemove(OAUTH_PENDING_KEY);
    if (p) p.reject(new Error("Google Sign-In was cancelled."));
  };
  window.__onNativeGoogleSignIn = async (idToken, errorMsg) => {
    const p = nativeGooglePending;
    nativeGooglePending = null;
    if (!p) return;
    if (errorMsg || !idToken) {
      p.reject(new Error(errorMsg || "Google Sign-In cancelled."));
      return;
    }
    try {
      const sess = await authSignInWithGoogleIdToken(idToken);
      p.resolve(sess);
    } catch (err) {
      p.reject(err);
    }
  };
}

function authSignOut() {
  Object.keys(syncPushTimers).forEach((k) => { clearTimeout(syncPushTimers[k]); delete syncPushTimers[k]; });
  Object.keys(gmSecretPushTimers).forEach((k) => { clearTimeout(gmSecretPushTimers[k]); delete gmSecretPushTimers[k]; });
  const prevUid = getAuthUser()?.uid || "";
  saveAuthSession(null);
  initialSyncCompletedUid = null;
  // Remove cloud-synced characters of the signed-out account so signing back in or switching accounts never re-pushes stale clones
  if (prevUid) {
    const roster = loadRoster();
    let changed = false;
    Object.values(roster.chars).forEach((c) => {
      if (c && (c.ownerUid === prevUid || c.syncedUpdatedAt > 0 || roster.syncedUid === prevUid)) {
        delete roster.chars[c.id];
        changed = true;
      }
    });
    if (changed) {
      delete roster.syncedUid;
      delete roster.lastSyncAt;
      const remaining = Object.values(roster.chars).filter((c) => !c.deleted);
      roster.activeId = remaining.length ? remaining[0].id : null;
      saveRoster(roster);
      setTabActiveCharId(roster.activeId);
    }
  }
  safeLocalRemove(GM_CAMPAIGNS_KEY);
  safeLocalRemove(JOINED_CMPS_KEY);
  safeLocalRemove(PENDING_JOINS_KEY);
  safeSessionRemove(GM_ACTIVE_CMP_KEY);
  syncState.status = "idle";
  syncState.message = "";
  syncState.lastSync = null;
  gmHubState = { status: "idle", lastSync: null, error: "", verified: false, activeInvalidated: false };
}

async function authDeleteAccount() {
  const sess = loadAuthSession();
  if (!sess) throw new Error("Not signed in.");
  const token = await ensureValidIdToken({ forceRefresh: true });
  // Best-effort cleanup of user's characters and profile doc before deleting auth record
  try {
    const listUrl = `${userCharsBaseUrl(sess.uid)}?pageSize=50&key=${FIREBASE_API_KEY}`;
    const res = await authFetch(listUrl);
    if (res.ok) {
      const body = await res.json();
      for (const d of (body.documents || [])) {
        const cid = String(d.name || "").split("/").pop();
        if (cid) await authFetch(`${userCharsBaseUrl(sess.uid)}/${encodeURIComponent(cid)}?key=${FIREBASE_API_KEY}`, { method: "DELETE" });
      }
    }
    await authFetch(`${FIRESTORE_ROOT}/users/${encodeURIComponent(sess.uid)}?key=${FIREBASE_API_KEY}`, { method: "DELETE" });
  } catch { /* continue deleting auth account */ }
  await idToolkitPost("accounts:delete", { idToken: token });
  authSignOut();
  return true;
}

/* ---------- Local Character Roster (Per-Tab Isolated + Cross-Tab Aware) ---------- */
const TAB_INSTANCE_ID = randomId("tab_", 8);
tabActiveCharId = safeSessionGet(TAB_ACTIVE_CHAR_KEY) || null;
let tabBaseCharId = null;
let tabBaseData = null;

function setTabBaseSnapshot(charId, dataStr) {
  tabBaseCharId = charId || null;
  tabBaseData = typeof dataStr === "string" ? dataStr : null;
}

function isTabStateClean(st) {
  if (!tabBaseCharId || tabBaseCharId !== rosterActiveId() || !tabBaseData || !st) return false;
  try { return JSON.stringify(st) === tabBaseData; } catch { return false; }
}

/* ---------- 3-Way Domain Merge Engine (S0-1: Zero Silent Overwrites) ---------- */
function parseMergeState(raw) {
  if (!raw) return migrateState(newState());
  try {
    const obj = typeof raw === "string" ? JSON.parse(raw) : JSON.parse(JSON.stringify(raw));
    return migrateState(Object.assign(newState(), obj || {}));
  } catch {
    return migrateState(newState());
  }
}

function mergeDeepEq(a, b) {
  if (a === b) return true;
  if (a == null && b == null) return true;
  try { return JSON.stringify(a) === JSON.stringify(b); } catch { return false; }
}

function mergeAppendList(baseArr, localArr, remoteArr, keyFn) {
  const b = Array.isArray(baseArr) ? baseArr : [];
  const l = Array.isArray(localArr) ? localArr : [];
  const r = Array.isArray(remoteArr) ? remoteArr : [];
  if (mergeDeepEq(l, b)) return r.map((x) => JSON.parse(JSON.stringify(x)));
  if (mergeDeepEq(r, b)) return l.map((x) => JSON.parse(JSON.stringify(x)));
  const countMap = (arr) => {
    const m = new Map();
    arr.forEach((item) => {
      const k = keyFn(item);
      m.set(k, (m.get(k) || 0) + 1);
    });
    return m;
  };
  const bCnt = countMap(b);
  const lCnt = countMap(l);
  const rCnt = countMap(r);
  // Start with remote items (preserving deletions made by local against base)
  const out = [];
  const seenRemote = new Map();
  r.forEach((item) => {
    const k = keyFn(item);
    const idxInKey = seenRemote.get(k) || 0;
    seenRemote.set(k, idxInKey + 1);
    const bc = bCnt.get(k) || 0;
    const lc = lCnt.get(k) || 0;
    // If this copy existed in base (idxInKey < bc) and local explicitly removed it (lc <= idxInKey), honor deletion
    if (idxInKey < bc && lc <= idxInKey) return;
    out.push(JSON.parse(JSON.stringify(item)));
  });
  // Append items newly added on local beyond base count
  const seenLocal = new Map();
  l.forEach((item) => {
    const k = keyFn(item);
    const idxInKey = seenLocal.get(k) || 0;
    seenLocal.set(k, idxInKey + 1);
    const bc = bCnt.get(k) || 0;
    const rc = rCnt.get(k) || 0;
    if (idxInKey >= bc && idxInKey >= rc) {
      out.push(JSON.parse(JSON.stringify(item)));
    }
  });
  return out;
}

function mergeIndexedGearList(baseArr, localArr, remoteArr, prefix, baseLoc, localLoc, remoteLoc, baseNotes, localNotes, remoteNotes, keyFn) {
  const b = Array.isArray(baseArr) ? baseArr : [];
  const l = Array.isArray(localArr) ? localArr : [];
  const r = Array.isArray(remoteArr) ? remoteArr : [];
  const locOut = {};
  const notesOut = {};
  const copyMeta = (oldKey, newKey, srcLoc, srcNotes) => {
    if (srcLoc && Object.prototype.hasOwnProperty.call(srcLoc, oldKey)) locOut[newKey] = srcLoc[oldKey];
    if (srcNotes && Object.prototype.hasOwnProperty.call(srcNotes, oldKey)) notesOut[newKey] = srcNotes[oldKey];
  };
  if (mergeDeepEq(l, b)) {
    const out = r.map((item, idx) => {
      copyMeta(`${prefix}:${idx}`, `${prefix}:${idx}`, remoteLoc, remoteNotes);
      return JSON.parse(JSON.stringify(item));
    });
    return { items: out, itemLoc: locOut, itemNotes: notesOut };
  }
  if (mergeDeepEq(r, b)) {
    const out = l.map((item, idx) => {
      copyMeta(`${prefix}:${idx}`, `${prefix}:${idx}`, localLoc, localNotes);
      return JSON.parse(JSON.stringify(item));
    });
    return { items: out, itemLoc: locOut, itemNotes: notesOut };
  }
  const countMap = (arr) => {
    const m = new Map();
    arr.forEach((item) => { const k = keyFn(item); m.set(k, (m.get(k) || 0) + 1); });
    return m;
  };
  const bCnt = countMap(b);
  const lCnt = countMap(l);
  const rCnt = countMap(r);
  const out = [];
  const seenR = new Map();
  r.forEach((item, rIdx) => {
    const k = keyFn(item);
    const ord = seenR.get(k) || 0;
    seenR.set(k, ord + 1);
    const bc = bCnt.get(k) || 0;
    const lc = lCnt.get(k) || 0;
    if (ord < bc && lc <= ord) return; // local deleted this base item
    const newIdx = out.length;
    out.push(JSON.parse(JSON.stringify(item)));
    const rKey = `${prefix}:${rIdx}`;
    const nKey = `${prefix}:${newIdx}`;
    // Merge metadata for matching base item if local changed it
    const bLocV = baseLoc?.[rKey];
    const lLocV = localLoc?.[rKey];
    const rLocV = remoteLoc?.[rKey];
    if (!mergeDeepEq(lLocV, bLocV) && mergeDeepEq(rLocV, bLocV)) {
      if (lLocV !== undefined) locOut[nKey] = lLocV;
    } else if (rLocV !== undefined) {
      locOut[nKey] = rLocV;
    }
    const bNoteV = baseNotes?.[rKey];
    const lNoteV = localNotes?.[rKey];
    const rNoteV = remoteNotes?.[rKey];
    if (!mergeDeepEq(lNoteV, bNoteV) && mergeDeepEq(rNoteV, bNoteV)) {
      if (lNoteV !== undefined) notesOut[nKey] = lNoteV;
    } else if (rNoteV !== undefined) {
      notesOut[nKey] = rNoteV;
    }
  });
  const seenL = new Map();
  l.forEach((item, lIdx) => {
    const k = keyFn(item);
    const ord = seenL.get(k) || 0;
    seenL.set(k, ord + 1);
    const bc = bCnt.get(k) || 0;
    const rc = rCnt.get(k) || 0;
    if (ord >= bc && ord >= rc) {
      const newIdx = out.length;
      out.push(JSON.parse(JSON.stringify(item)));
      copyMeta(`${prefix}:${lIdx}`, `${prefix}:${newIdx}`, localLoc, localNotes);
    }
  });
  return { items: out, itemLoc: locOut, itemNotes: notesOut };
}

function mergeKeyMap3Way(baseMap, localMap, remoteMap, labelPrefix, conflicts) {
  const b = (baseMap && typeof baseMap === "object") ? baseMap : {};
  const l = (localMap && typeof localMap === "object") ? localMap : {};
  const r = (remoteMap && typeof remoteMap === "object") ? remoteMap : {};
  const out = {};
  const keys = new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)]);
  keys.forEach((k) => {
    const bv = b[k];
    const lv = l[k];
    const rv = r[k];
    const lCh = !mergeDeepEq(lv, bv);
    const rCh = !mergeDeepEq(rv, bv);
    let chosen;
    if (lCh && !rCh) chosen = lv;
    else if (!lCh && rCh) chosen = rv;
    else if (mergeDeepEq(lv, rv)) chosen = rv;
    else {
      chosen = rv;
      if (conflicts && labelPrefix) {
        conflicts.push(`${labelPrefix} ${k}: yours ${lv ?? "0"} vs remote ${rv ?? "0"}`);
      }
    }
    if (chosen !== undefined && chosen !== null && chosen !== 0 && chosen !== "") {
      out[k] = typeof chosen === "object" ? JSON.parse(JSON.stringify(chosen)) : chosen;
    } else if (chosen === 0 && labelPrefix === "Adv") {
      // skip zero advances
    } else if (chosen !== undefined && labelPrefix === "Map") {
      out[k] = chosen;
    }
  });
  return out;
}

function mergeCharacterStates(baseRaw, localRaw, remoteRaw) {
  const base = parseMergeState(baseRaw);
  const local = parseMergeState(localRaw);
  const remote = parseMergeState(remoteRaw);
  const merged = JSON.parse(JSON.stringify(remote));
  const conflicts = [];

  // 1. Scalar fields (3-way merge with explicit conflict reporting on same-field collision)
  const scalarFields = [
    ["curWounds", "Wounds", (v) => (v == null ? "Full" : String(v))],
    ["fortuneSpent", "Fortune spent", (v) => String(v || 0)],
    ["corruption", "Corruption", (v) => String(v || 0)],
    ["statusMod", "Status modifier", (v) => String(v || 0)],
    ["name", "Name", (v) => String(v || "(Unnamed)")],
    ["ambition", "Long-term Ambition", (v) => (v ? `"${String(v).slice(0, 30)}"` : "empty")],
    ["partyAmbition", "Party Ambition", (v) => (v ? `"${String(v).slice(0, 30)}"` : "empty")],
    ["characterNotes", "Character Notes", () => "edited"],
    ["notes", "Background Notes", () => "edited"],
    ["portrait", "Portrait", (v) => (v ? "set" : "removed")],
    ["species", "Species", (v) => String(v || "none")],
    ["speciesMode", "Species Mode", (v) => String(v || "none")],
    ["speciesRoll", "Species Roll", (v) => String(v ?? "none")],
    ["career", "Career", (v) => String(v || "none")],
    ["careerMode", "Career Mode", (v) => String(v || "none")],
    ["careerLevel", "Career Level", (v) => String(v || 1)],
    ["ticks", "Career Ticks", (v) => String(v || 0)],
    ["charMethod", "Char Method", (v) => String(v || "none")],
    ["manualChars", "Manual Chars", (v) => String(!!v)],
    ["rollsA", "Char Rolls", () => "changed"],
    ["rollsC", "Char Rolls C", () => "changed"],
    ["assign", "Char Assignment", () => "changed"],
    ["points", "Point Buy", () => "changed"],
    ["charBonus", "Career Char Bonus", () => "changed"],
    ["speciesSkills", "Species Skills", () => "changed"],
    ["careerSkillChoice", "Career Skill Choices", () => "changed"],
    ["careerAdv", "Creation Skill Adv", () => "changed"],
    ["speciesTalentChoice", "Species Talents", () => "changed"],
    ["randomTalents", "Random Talents", () => "changed"],
    ["dooming", "Dooming", () => "changed"],
    ["careerTalent", "Career Talent", (v) => String(v || "none")],
    ["careerTalentEntry", "Career Talent Entry", (v) => String(v || "none")],
    ["talentChoice", "Talent Choices", () => "changed"],
    ["trappingChoice", "Trapping Choices", () => "changed"],
    ["wealth", "Starting Wealth", () => "changed"],
    ["lore", "Lore", (v) => String(v || "none")],
    ["deity", "Deity", (v) => String(v || "none")],
    ["shareId", "Share Link", (v) => String(v || "none")],
    ["shareOwnerUid", "Share Owner", (v) => String(v || "none")],
    ["allowNonCareer", "Allow Non-Career", (v) => String(!!v)],
    ["allowIndividualAdv", "Allow +1 Advances", (v) => String(!!v)],
    ["advMode", "Advance Mode", (v) => (v === "1" ? "+1" : "+5")],
  ];
  scalarFields.forEach(([key, label, fmt]) => {
    const bv = base[key];
    const lv = local[key];
    const rv = remote[key];
    const lCh = !mergeDeepEq(lv, bv);
    const rCh = !mergeDeepEq(rv, bv);
    if (lCh && !rCh) {
      merged[key] = lv === undefined ? undefined : JSON.parse(JSON.stringify(lv));
    } else if (!lCh && rCh) {
      merged[key] = rv === undefined ? undefined : JSON.parse(JSON.stringify(rv));
    } else if (lCh && rCh && !mergeDeepEq(lv, rv)) {
      if ((key === "characterNotes" || key === "notes") && typeof lv === "string" && typeof rv === "string") {
        conflicts.push(`${label} edited in both sessions`);
      } else {
        conflicts.push(`${label}: yours ${fmt(lv)} vs remote ${fmt(rv)}`);
      }
      merged[key] = rv === undefined ? undefined : JSON.parse(JSON.stringify(rv));
    }
  });

  // 2. Appearance & Background sub-fields
  merged.appearance = mergeKeyMap3Way(base.appearance, local.appearance, remote.appearance, "Map", null);
  merged.bg = mergeKeyMap3Way(base.bg, local.bg, remote.bg, "Map", null);

  // 3. Conditions (per-condition 3-way merge so GM Bleeding + Player Stunned BOTH survive!)
  merged.conditions = mergeKeyMap3Way(base.conditions, local.conditions, remote.conditions, "Condition", conflicts);

  // 4. Characteristic modifiers & XP Advances (per-key 3-way merge)
  merged.charOther = mergeKeyMap3Way(base.charOther, local.charOther, remote.charOther, "Modifier", conflicts);
  merged.adv = {
    chars: mergeKeyMap3Way(base.adv?.chars, local.adv?.chars, remote.adv?.chars, "Adv", conflicts),
    skills: mergeKeyMap3Way(base.adv?.skills, local.adv?.skills, remote.adv?.skills, "Adv", conflicts),
  };
  merged.advPts = {
    chars: mergeKeyMap3Way(base.advPts?.chars, local.advPts?.chars, remote.advPts?.chars, "Adv", conflicts),
    skills: mergeKeyMap3Way(base.advPts?.skills, local.advPts?.skills, remote.advPts?.skills, "Adv", conflicts),
  };

  // 5. XP Log & Total (append-only union merge + additive delta on xp.total)
  const xpKey = (e) => `${e?.ts || 0}|${e?.source || ""}|${e?.type || ""}|${e?.label || ""}|${e?.award || 0}|${e?.cost || 0}`;
  const mergedXpLog = mergeAppendList(base.xp?.log, local.xp?.log, remote.xp?.log, xpKey);
  const bXp = Math.trunc(+base.xp?.total || 0);
  const lXp = Math.trunc(+local.xp?.total || 0);
  const rXp = Math.trunc(+remote.xp?.total || 0);
  merged.xp = {
    total: Math.max(0, bXp + (lXp - bXp) + (rXp - bXp)),
    log: mergedXpLog,
  };

  // 6. Purse cash logs & Fate log (append-only union merge!)
  const coinKey = (m) => `${Math.trunc(+m?.pennies || 0)}|${String(m?.note || "")}`;
  merged.moneyAdded = mergeAppendList(base.moneyAdded, local.moneyAdded, remote.moneyAdded, coinKey);
  merged.moneyLost = mergeAppendList(base.moneyLost, local.moneyLost, remote.moneyLost, coinKey);
  const fateKey = (f) => `${f?.stat || ""}|${f?.delta || 0}|${String(f?.note || "")}`;
  merged.fateLog = mergeAppendList(base.fateLog, local.fateLog, remote.fateLog, fateKey);

  // 7. Inventory, Custom Items, Storage Locations & Item Notes (union merge + index-safe metadata!)
  const invKey = (it) => `${String(it?.name || "")}|${it?.price ?? ""}|${it?.enc ?? ""}|${it?.loot ? 1 : 0}`;
  const custKey = (it) => `${String(it?.name || "")}|${it?.enc ?? ""}|${it?.category || "trap"}|${it?.damage || ""}|${it?.ap ?? ""}`;
  const invMerged = mergeIndexedGearList(base.inventory, local.inventory, remote.inventory, "buy", base.itemLoc, local.itemLoc, remote.itemLoc, base.itemNotes, local.itemNotes, remote.itemNotes, invKey);
  const custMerged = mergeIndexedGearList(base.customItems, local.customItems, remote.customItems, "custom", base.itemLoc, local.itemLoc, remote.itemLoc, base.itemNotes, local.itemNotes, remote.itemNotes, custKey);
  merged.inventory = invMerged.items;
  merged.customItems = custMerged.items;
  // Preserve start:* metadata via 3-way map merge + attach remapped buy:* and custom:* metadata
  const startLocBase = Object.fromEntries(Object.entries(base.itemLoc || {}).filter(([k]) => !k.startsWith("buy:") && !k.startsWith("custom:")));
  const startLocLocal = Object.fromEntries(Object.entries(local.itemLoc || {}).filter(([k]) => !k.startsWith("buy:") && !k.startsWith("custom:")));
  const startLocRemote = Object.fromEntries(Object.entries(remote.itemLoc || {}).filter(([k]) => !k.startsWith("buy:") && !k.startsWith("custom:")));
  const startNoteBase = Object.fromEntries(Object.entries(base.itemNotes || {}).filter(([k]) => !k.startsWith("buy:") && !k.startsWith("custom:")));
  const startNoteLocal = Object.fromEntries(Object.entries(local.itemNotes || {}).filter(([k]) => !k.startsWith("buy:") && !k.startsWith("custom:")));
  const startNoteRemote = Object.fromEntries(Object.entries(remote.itemNotes || {}).filter(([k]) => !k.startsWith("buy:") && !k.startsWith("custom:")));
  merged.itemLoc = Object.assign(mergeKeyMap3Way(startLocBase, startLocLocal, startLocRemote, "Map", null), invMerged.itemLoc, custMerged.itemLoc);
  merged.itemNotes = Object.assign(mergeKeyMap3Way(startNoteBase, startNoteLocal, startNoteRemote, "Map", null), invMerged.itemNotes, custMerged.itemNotes);

  // 8. Discarded log, Removed starting gear, Critical wounds, Spells, Miracles, Talents
  const discKey = (d) => `${d?.name || ""}|${d?.removedByGm ? 1 : 0}|${d?.gmReason || ""}|${d?.ts || 0}`;
  merged.discardedLog = mergeAppendList(base.discardedLog, local.discardedLog, remote.discardedLog, discKey);
  merged.removedGear = mergeAppendList(base.removedGear, local.removedGear, remote.removedGear, (x) => String(x));
  merged.critWounds = mergeAppendList(base.critWounds, local.critWounds, remote.critWounds, (c) => `${c?.loc || ""}|${c?.text || ""}`);
  merged.spells = mergeAppendList(base.spells, local.spells, remote.spells, (x) => String(x));
  merged.miracles = mergeAppendList(base.miracles, local.miracles, remote.miracles, (x) => String(x));
  merged.boughtTalents = mergeAppendList(base.boughtTalents, local.boughtTalents, remote.boughtTalents, (x) => String(x));
  merged.l2Trappings = mergeAppendList(base.l2Trappings, local.l2Trappings, remote.l2Trappings, (x) => String(x));
  merged.careerHistory = mergeAppendList(base.careerHistory, local.careerHistory, remote.careerHistory, (x) => String(x));

  // 9. Monotonic revision bump
  merged._rev = Math.max(Math.trunc(+base._rev || 0), Math.trunc(+local._rev || 0), Math.trunc(+remote._rev || 0)) + 1;
  migrateState(merged);
  return { merged, mergedJson: JSON.stringify(merged), conflicts };
}

let rosterBroadcastChannel = null;
try {
  if (typeof window !== "undefined" && typeof window.BroadcastChannel === "function") {
    rosterBroadcastChannel = new window.BroadcastChannel(ROSTER_CHANNEL_NAME);
    if (typeof rosterBroadcastChannel.unref === "function") rosterBroadcastChannel.unref();
    rosterBroadcastChannel.onmessage = (ev) => {
      const msg = ev?.data;
      if (!msg || msg.tabId === TAB_INSTANCE_ID) return;
      const curId = tabActiveCharId;
      const sameChar = !!(curId && msg.charId && msg.charId === curId);
      if (sameChar && msg.type === "char-updated" && msg.updatedAt && msg.updatedAt <= lastKnownActiveUpdatedAt) return;
      if (typeof window !== "undefined" && typeof window.__onCrossTabRosterChange === "function") {
        window.__onCrossTabRosterChange({ type: msg.type || "roster-changed", charId: msg.charId || "", sameChar, updatedAt: msg.updatedAt || 0 });
      }
    };
  }
} catch { rosterBroadcastChannel = null; }

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("storage", (ev) => {
    if (!ev || ev.key !== ROSTER_KEY || !ev.newValue) return;
    try {
      const next = JSON.parse(ev.newValue);
      if (!next || !next.chars) return;
      const curId = tabActiveCharId;
      if (!curId) return;
      const entry = next.chars[curId];
      if (!entry || entry.deleted) {
        if (typeof window.__onCrossTabRosterChange === "function") {
          window.__onCrossTabRosterChange({ type: "char-deleted", charId: curId, sameChar: true, updatedAt: Date.now() });
        }
      } else if ((entry.updatedAt || 0) > lastKnownActiveUpdatedAt) {
        lastKnownActiveUpdatedAt = entry.updatedAt || 0;
        if (typeof window.__onCrossTabRosterChange === "function") {
          window.__onCrossTabRosterChange({ type: "char-updated", charId: curId, sameChar: true, updatedAt: entry.updatedAt || 0 });
        }
      } else if (typeof window.__onCrossTabRosterChange === "function") {
        window.__onCrossTabRosterChange({ type: "roster-changed", charId: "", sameChar: false, updatedAt: 0 });
      }
    } catch { /* ignore malformed cross-tab storage */ }
  });
}

function broadcastRosterEvent(type, charId = "", updatedAt = Date.now()) {
  if (!rosterBroadcastChannel) return;
  try {
    rosterBroadcastChannel.postMessage({ type, tabId: TAB_INSTANCE_ID, charId, updatedAt });
  } catch { /* ignore closed/unsupported channel */ }
}

function setTabActiveCharId(id, { updateDefault = false } = {}) {
  tabActiveCharId = id || null;
  if (tabActiveCharId) safeSessionSet(TAB_ACTIVE_CHAR_KEY, tabActiveCharId);
  else safeSessionRemove(TAB_ACTIVE_CHAR_KEY);
  if (updateDefault && tabActiveCharId) {
    const roster = loadRoster();
    if (roster.chars[tabActiveCharId] && !roster.chars[tabActiveCharId].deleted) {
      roster.activeId = tabActiveCharId;
      saveRoster(roster);
    }
  }
}

function charSummaryFromState(st) {
  const spName = st.species && SPECIES[st.species] ? SPECIES[st.species].short : (st.species || "");
  return {
    name: String(st.name || "").slice(0, 120),
    species: String(spName || "").slice(0, 40),
    career: String(st.career || "").slice(0, 80),
  };
}

function loadRoster() {
  try {
    const r = JSON.parse(safeLocalGet(ROSTER_KEY));
    if (r && r.chars && typeof r.chars === "object") return r;
  } catch { /* ignore */ }
  return { activeId: null, chars: {} };
}

function saveRoster(roster) {
  safeLocalSet(ROSTER_KEY, JSON.stringify(roster));
  if (tabActiveCharId && (!roster?.chars?.[tabActiveCharId] || roster.chars[tabActiveCharId].deleted)) {
    const fallback = (roster?.activeId && roster?.chars?.[roster.activeId] && !roster.chars[roster.activeId].deleted)
      ? roster.activeId
      : null;
    tabActiveCharId = fallback;
    if (fallback) safeSessionSet(TAB_ACTIVE_CHAR_KEY, fallback);
    else safeSessionRemove(TAB_ACTIVE_CHAR_KEY);
  }
}

function ensureRosterInitialized(initialState) {
  const roster = loadRoster();
  if (tabActiveCharId && roster.chars[tabActiveCharId] && !roster.chars[tabActiveCharId].deleted) {
    lastKnownActiveUpdatedAt = roster.chars[tabActiveCharId].updatedAt || lastKnownActiveUpdatedAt;
    return roster;
  }
  const active = roster.activeId && roster.chars[roster.activeId];
  if (active && !active.deleted) {
    setTabActiveCharId(active.id);
    lastKnownActiveUpdatedAt = active.updatedAt || 0;
    return roster;
  }
  const existing = Object.values(roster.chars).find((c) => !c.deleted);
  if (existing) {
    roster.activeId = existing.id;
    setTabActiveCharId(existing.id);
    lastKnownActiveUpdatedAt = existing.updatedAt || 0;
    saveRoster(roster);
    return roster;
  }
  const id = randomId("ch_", 12);
  const st = initialState || newState();
  const sum = charSummaryFromState(st);
  const now = Date.now();
  roster.activeId = id;
  roster.chars[id] = {
    id, ...sum, campaignId: "", updatedAt: now, dirty: false, deleted: false,
    data: JSON.stringify(st),
  };
  setTabActiveCharId(id);
  lastKnownActiveUpdatedAt = now;
  saveRoster(roster);
  return roster;
}

function rosterEntries() {
  const roster = loadRoster();
  return Object.values(roster.chars)
    .filter((c) => !c.deleted)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

function canCreateAnotherChar() {
  return rosterEntries().length < MAX_CHARS_PER_ACCOUNT;
}

function rosterLimitError() {
  return `Character limit reached (max ${MAX_CHARS_PER_ACCOUNT} per account). Delete an unused character first.`;
}

function rosterActiveId() {
  const roster = loadRoster();
  if (tabActiveCharId && roster.chars[tabActiveCharId] && !roster.chars[tabActiveCharId].deleted) {
    return tabActiveCharId;
  }
  if (roster.activeId && roster.chars[roster.activeId] && !roster.chars[roster.activeId].deleted) {
    setTabActiveCharId(roster.activeId);
    return roster.activeId;
  }
  const first = Object.values(roster.chars).find((c) => !c.deleted);
  if (first) {
    setTabActiveCharId(first.id);
    return first.id;
  }
  return null;
}

function isBlankCharacterEntry(entry) {
  if (!entry) return true;
  if (String(entry.name || "").trim() || String(entry.species || "").trim() || String(entry.career || "").trim()) {
    return false;
  }
  try {
    const st = JSON.parse(entry.data || "{}");
    if (String(st.name || "").trim() || st.species || st.career) return false;
    if ((st.xp?.total || 0) > 0 || (st.inventory || []).length > 0 || (st.customItems || []).length > 0) return false;
  } catch { /* treat malformed empty as blank */ }
  return true;
}

function charContentFingerprint(dataStr) {
  try {
    const st = JSON.parse(String(dataStr || "{}"));
    const norm = {
      name: String(st.name || "").trim().toLowerCase(),
      species: st.species || "",
      career: st.career || "",
      careerLevel: st.careerLevel || 1,
      charMethod: st.charMethod || "",
      rollsA: st.rollsA || null,
      points: st.points || null,
      adv: st.adv || null,
      advPts: st.advPts || null,
      advMode: st.advMode || "5",
      xpTotal: st.xp?.total || 0,
      xpLen: (st.xp?.log || []).length,
      invLen: (st.inventory || []).length,
      customLen: (st.customItems || []).length,
      appearance: st.appearance || null,
      ambition: String(st.ambition || "").trim(),
    };
    return JSON.stringify(norm);
  } catch {
    return String(dataStr || "");
  }
}

function rosterSaveActiveState(st, { markDirty = true } = {}) {
  ensureRosterInitialized(st);
  const id = rosterActiveId();
  if (!id) return;
  // Re-read fresh roster from storage so sibling tabs' characters are never clobbered
  const roster = loadRoster();
  let json = JSON.stringify(st);
  const prev = roster.chars[id];
  if (prev && prev.data === json && !prev.deleted) {
    setTabBaseSnapshot(id, json);
    return;
  }
  // S0-1: If another tab updated this character in localStorage since our last load/save, 3-way merge instead of overwriting!
  if (prev && !prev.deleted && tabBaseCharId === id && tabBaseData && (prev.updatedAt || 0) > lastKnownActiveUpdatedAt && prev.data !== tabBaseData && prev.data !== json) {
    const res = mergeCharacterStates(tabBaseData, st, prev.data);
    if (res.conflicts.length) {
      const c = pushSyncConflict({
        charId: id, name: st.name || prev.name, species: charSummaryFromState(st).species, career: st.career || prev.career,
        data: json, updatedAt: Date.now(),
        reason: `Cross-tab conflict — ${res.conflicts.join("; ")}`,
      });
      if (c && typeof window !== "undefined" && typeof window.__onSyncConflicts === "function") {
        window.__onSyncConflicts([c]);
      }
    }
    Object.keys(st).forEach((k) => delete st[k]);
    Object.assign(st, res.merged);
    json = res.mergedJson;
  }
  const sum = charSummaryFromState(st);
  const now = Date.now();
  const signedUid = isSignedIn() ? (getAuthUser()?.uid || "") : "";
  const nextEntry = {
    id,
    ...sum,
    campaignId: prev?.campaignId || "",
    ownerUid: prev?.ownerUid || signedUid,
    syncedUpdatedAt: prev?.syncedUpdatedAt || 0,
    createdLocallyAt: prev?.createdLocallyAt || 0,
    userCreated: !!prev?.userCreated,
    copiedFrom: prev?.copiedFrom || "",
    baseData: prev?.baseData || (prev?.syncedUpdatedAt ? prev.data : ""),
    updatedAt: now,
    dirty: markDirty,
    deleted: false,
    data: json,
  };
  roster.chars[id] = nextEntry;
  if (!roster.activeId || !roster.chars[roster.activeId] || roster.chars[roster.activeId].deleted) {
    roster.activeId = id;
  }
  lastKnownActiveUpdatedAt = now;
  setTabBaseSnapshot(id, json);
  saveRoster(roster);
  broadcastRosterEvent("char-updated", id, now);
  if (markDirty && isSignedIn() && (nextEntry.userCreated || !isBlankCharacterEntry(nextEntry))) scheduleCloudPush(id);
}

function rosterReadStateById(id) {
  const roster = loadRoster();
  const entry = roster.chars[id];
  if (!entry || entry.deleted) return null;
  try {
    const st = Object.assign(newState(), JSON.parse(entry.data));
    migrateState(st);
    return st;
  } catch {
    return newState();
  }
}

function rosterSaveEntryById(id, st, { markDirty = true, pushNow = false } = {}) {
  const roster = loadRoster();
  if (!id || !roster.chars[id] || roster.chars[id].deleted) return false;
  const prev = roster.chars[id];
  const json = JSON.stringify(st);
  const sum = charSummaryFromState(st);
  const now = Date.now();
  const signedUid = isSignedIn() ? (getAuthUser()?.uid || "") : "";
  const nextEntry = {
    id,
    ...sum,
    campaignId: prev.campaignId || "",
    ownerUid: prev.ownerUid || signedUid,
    syncedUpdatedAt: prev.syncedUpdatedAt || 0,
    createdLocallyAt: prev.createdLocallyAt || 0,
    updatedAt: now,
    dirty: markDirty,
    deleted: false,
    data: json,
  };
  roster.chars[id] = nextEntry;
  if (id === tabActiveCharId) lastKnownActiveUpdatedAt = now;
  saveRoster(roster);
  broadcastRosterEvent("char-updated", id, now);
  if (markDirty && isSignedIn() && !isBlankCharacterEntry(nextEntry)) {
    if (pushNow) pushSingleUserChar(id);
    else scheduleCloudPush(id);
  }
  return true;
}

function validateCharacterJson(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: "Invalid JSON syntax — file could not be parsed." };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Invalid character file — expected a JSON object." };
  }
  const hasKnownKey = ["version", "species", "career", "name", "appearance", "xp", "charMethod", "inventory", "adv"]
    .some((k) => Object.prototype.hasOwnProperty.call(parsed, k));
  if (!hasKnownKey) {
    return { ok: false, error: "Unrecognized JSON schema — not a Character Creator save file." };
  }
  if (parsed.species != null && (typeof parsed.species !== "string" || !SPECIES[parsed.species])) {
    return { ok: false, error: `Invalid species value "${parsed.species}" in character file.` };
  }
  if (parsed.appearance != null && (typeof parsed.appearance !== "object" || Array.isArray(parsed.appearance))) {
    return { ok: false, error: "Malformed 'appearance' field in character file." };
  }
  if (parsed.xp != null && (typeof parsed.xp !== "object" || Array.isArray(parsed.xp))) {
    return { ok: false, error: "Malformed 'xp' field in character file." };
  }
  if (parsed.inventory != null && !Array.isArray(parsed.inventory)) {
    return { ok: false, error: "Malformed 'inventory' field in character file." };
  }
  if (parsed.name != null && typeof parsed.name !== "string") {
    return { ok: false, error: "Malformed 'name' field in character file." };
  }
  const rawId = parsed._charId || parsed.charId || parsed.id;
  const sourceId = typeof rawId === "string" && /^[a-zA-Z0-9_-]{8,40}$/.test(rawId) ? rawId : null;
  const clean = Object.assign({}, parsed);
  delete clean._charId;
  delete clean.charId;
  delete clean.id;
  const st = Object.assign(newState(), clean);
  migrateState(st);
  return { ok: true, state: st, sourceId };
}

function findImportMatch(stateObj, sourceId) {
  const entries = rosterEntries();
  if (sourceId) {
    const byId = entries.find((e) => e.id === sourceId);
    if (byId) return { entry: byId, matchedBy: "id" };
  }
  const normName = String(stateObj?.name || "").trim().toLowerCase();
  if (normName) {
    const byName = entries.find((e) => String(e.name || "").trim().toLowerCase() === normName);
    if (byName) return { entry: byName, matchedBy: "name" };
  }
  return null;
}

function rosterUpsertImported(stateObj, { mode = "new", targetId = null, sourceId = null } = {}) {
  const roster = loadRoster();
  let id;
  let prevCampaignId = "";
  if (mode === "overwrite" && targetId && roster.chars[targetId] && !roster.chars[targetId].deleted) {
    id = targetId;
    prevCampaignId = roster.chars[targetId].campaignId || "";
  } else {
    const activeCount = Object.values(roster.chars).filter((c) => !c.deleted).length;
    if (activeCount >= MAX_CHARS_PER_ACCOUNT) throw new Error(rosterLimitError());
    if (mode === "new" && sourceId && !roster.chars[sourceId]) id = sourceId;
    else id = randomId("ch_", 12);
  }
  const st = Object.assign(newState(), JSON.parse(JSON.stringify(stateObj)));
  migrateState(st);
  if (mode !== "overwrite") {
    st.shareId = "";
    st.shareOwnerUid = "";
  }
  if (mode === "copy" && st.name) {
    const existingNames = new Set(Object.values(roster.chars).filter((c) => !c.deleted).map((c) => (c.name || "").toLowerCase()));
    if (existingNames.has(st.name.toLowerCase())) st.name = `${st.name} (Imported)`;
  }
  const sum = charSummaryFromState(st);
  const now = Date.now();
  const prevEntry = roster.chars[id];
  const signedUid = isSignedIn() ? (getAuthUser()?.uid || "") : "";
  roster.activeId = id;
  roster.chars[id] = {
    id,
    ...sum,
    campaignId: prevCampaignId,
    ownerUid: prevEntry?.ownerUid || signedUid,
    syncedUpdatedAt: mode === "overwrite" ? (prevEntry?.syncedUpdatedAt || 0) : 0,
    createdLocallyAt: mode === "overwrite" ? (prevEntry?.createdLocallyAt || 0) : now,
    updatedAt: now,
    dirty: true,
    deleted: false,
    data: JSON.stringify(st),
  };
  setTabActiveCharId(id);
  lastKnownActiveUpdatedAt = now;
  saveRoster(roster);
  broadcastRosterEvent("roster-changed", id, now);
  if (isSignedIn() && !isBlankCharacterEntry(roster.chars[id])) pushSingleUserChar(id);
  return { id, state: st };
}

function rosterLoadStateById(id) {
  const roster = loadRoster();
  const entry = roster.chars[id];
  if (!entry || entry.deleted) return null;
  roster.activeId = id;
  setTabActiveCharId(id);
  lastKnownActiveUpdatedAt = entry.updatedAt || 0;
  setTabBaseSnapshot(id, entry.data);
  saveRoster(roster);
  try {
    const st = Object.assign(newState(), JSON.parse(entry.data));
    migrateState(st);
    return st;
  } catch {
    return newState();
  }
}

function rosterCreateNew(stateObj, { ignoreLimit = false, userCreated = true, copiedFrom = "" } = {}) {
  const roster = loadRoster();
  const activeCount = Object.values(roster.chars).filter((c) => !c.deleted).length;
  if (!ignoreLimit && activeCount >= MAX_CHARS_PER_ACCOUNT) {
    throw new Error(rosterLimitError());
  }
  const id = randomId("ch_", 12);
  const st = stateObj || newState();
  const sum = charSummaryFromState(st);
  const now = Date.now();
  const signedUid = isSignedIn() ? (getAuthUser()?.uid || "") : "";
  const dataStr = JSON.stringify(st);
  const entry = {
    id,
    ...sum,
    campaignId: "",
    ownerUid: signedUid,
    syncedUpdatedAt: 0,
    createdLocallyAt: now,
    userCreated: !!userCreated,
    copiedFrom: copiedFrom || "",
    baseData: "",
    updatedAt: now,
    dirty: true,
    deleted: false,
    data: dataStr,
  };
  roster.activeId = id;
  roster.chars[id] = entry;
  setTabActiveCharId(id);
  lastKnownActiveUpdatedAt = now;
  setTabBaseSnapshot(id, dataStr);
  saveRoster(roster);
  broadcastRosterEvent("roster-changed", id, now);
  if (isSignedIn() && (entry.userCreated || !isBlankCharacterEntry(entry))) scheduleCloudPush(id);
  return st;
}

/** Detect duplicate characters in the current roster (exact content clones, same name+species+career, or extra blank Unnamed placeholders). */
function findRosterDuplicates() {
  const entries = rosterEntries();
  if (entries.length < 2) return { groups: [], duplicates: [] };
  const scoreEntry = (e) => {
    let xp = 0;
    let inv = 0;
    try {
      const st = JSON.parse(e.data || "{}");
      xp = (st.xp?.total || 0) + Object.values(st.adv?.chars || {}).reduce((a, b) => a + (+b || 0), 0) * 10
        + Object.values(st.adv?.skills || {}).reduce((a, b) => a + (+b || 0), 0) * 10
        + Object.values(st.advPts?.chars || {}).reduce((a, b) => a + (+b || 0), 0) * 2
        + Object.values(st.advPts?.skills || {}).reduce((a, b) => a + (+b || 0), 0) * 2;
      inv = (st.inventory || []).length + (st.customItems || []).length;
    } catch { /* ignore */ }
    return (e.campaignId ? 1000000 : 0) + (xp * 100) + (inv * 10) + ((e.updatedAt || 0) / 1e13);
  };

  const realEntries = entries.filter((e) => !isBlankCharacterEntry(e) && !e.copiedFrom);
  const blankEntries = entries.filter((e) => isBlankCharacterEntry(e) && !e.userCreated);
  const groups = [];
  const dupIds = new Set();

  // 1. Extra blank placeholder characters when real characters exist (or >1 blank)
  if (blankEntries.length && (realEntries.length > 0 || blankEntries.length > 1)) {
    const keepBlank = realEntries.length > 0 ? null : blankEntries[0];
    const dropBlanks = realEntries.length > 0 ? blankEntries : blankEntries.slice(1);
    dropBlanks.forEach((b) => dupIds.add(b.id));
    if (dropBlanks.length) {
      groups.push({
        keep: keepBlank || realEntries[0],
        remove: dropBlanks,
        reason: "Empty placeholder character",
      });
    }
  }

  // 2. Group real characters by exact content fingerprint OR same normalized (name + species + career)
  const buckets = new Map();
  realEntries.forEach((e) => {
    const normName = String(e.name || "").trim().toLowerCase().replace(/\s*\((?:copy|imported|recovered)\)\s*$/i, "").trim();
    const fp = charContentFingerprint(e.data);
    const key = normName
      ? `nsc:${normName}|${String(e.species || "").toLowerCase()}|${String(e.career || "").toLowerCase()}`
      : `fp:${fp}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(e);
  });

  buckets.forEach((list) => {
    if (list.length < 2) return;
    const sorted = list.slice().sort((a, b) => scoreEntry(b) - scoreEntry(a));
    const keep = sorted[0];
    const remove = sorted.slice(1).filter((e) => !dupIds.has(e.id));
    if (remove.length) {
      remove.forEach((r) => dupIds.add(r.id));
      groups.push({ keep, remove, reason: "Duplicate character" });
    }
  });

  const duplicates = entries.filter((e) => dupIds.has(e.id));
  return { groups, duplicates };
}

async function deduplicateRosterAndCloud() {
  const { duplicates } = findRosterDuplicates();
  if (!duplicates.length) return { removed: 0 };
  const activeBefore = rosterActiveId();
  let removed = 0;
  for (const dup of duplicates) {
    if (isSignedIn()) {
      const roster = loadRoster();
      if (roster.chars[dup.id]) {
        roster.chars[dup.id].deleted = true;
        roster.chars[dup.id].dirty = true;
        roster.chars[dup.id].updatedAt = Date.now();
        saveRoster(roster);
      }
      await pushSingleUserChar(dup.id).catch(() => {});
    } else {
      const roster = loadRoster();
      delete roster.chars[dup.id];
      saveRoster(roster);
    }
    removed += 1;
  }
  const latest = loadRoster();
  const remaining = Object.values(latest.chars).filter((c) => !c.deleted).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  if (!latest.chars[activeBefore] || latest.chars[activeBefore].deleted) {
    latest.activeId = remaining.length ? remaining[0].id : null;
    setTabActiveCharId(latest.activeId);
    saveRoster(latest);
  }
  return { removed, activeId: rosterActiveId() };
}

function rosterDuplicateById(id) {
  const roster = loadRoster();
  const src = roster.chars[id];
  if (!src || src.deleted) return null;
  const activeCount = Object.values(roster.chars).filter((c) => !c.deleted).length;
  if (activeCount >= MAX_CHARS_PER_ACCOUNT) {
    throw new Error(rosterLimitError());
  }
  const st = Object.assign(newState(), JSON.parse(src.data));
  migrateState(st);
  st.shareId = "";
  st.shareOwnerUid = "";
  st.name = st.name ? `${st.name} (Copy)` : "Unnamed (Copy)";
  return rosterCreateNew(st, { ignoreLimit: true, userCreated: true, copiedFrom: id });
}

function rosterDeleteById(id) {
  const roster = loadRoster();
  const entry = roster.chars[id];
  if (!entry) return null;
  const now = Date.now();
  if (isSignedIn()) {
    entry.deleted = true;
    entry.dirty = true;
    entry.updatedAt = now;
  } else {
    delete roster.chars[id];
  }
  const remaining = Object.values(roster.chars)
    .filter((c) => !c.deleted)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const wasThisTab = tabActiveCharId === id || (!tabActiveCharId && roster.activeId === id);
  let nextState;
  if (remaining.length) {
    if (roster.activeId === id) roster.activeId = remaining[0].id;
    saveRoster(roster);
    const targetId = wasThisTab ? remaining[0].id : (tabActiveCharId || remaining[0].id);
    nextState = rosterLoadStateById(targetId);
  } else {
    roster.activeId = null;
    saveRoster(roster);
    nextState = rosterCreateNew(newState());
  }
  broadcastRosterEvent("char-deleted", id, now);
  if (isSignedIn()) pushSingleUserChar(id);
  return nextState;
}

/* ---------- Role & Developer View ---------- */
function loadAppRole() {
  const r = safeLocalGet(ROLE_KEY);
  return r === "player" || r === "gm" || r === "dev" ? r : null;
}
function saveAppRole(role) {
  if (role === "player" || role === "gm" || role === "dev") safeLocalSet(ROLE_KEY, role);
  else safeLocalRemove(ROLE_KEY);
}
function isDevUnlocked() {
  return safeSessionGet(DEV_SESSION_KEY) === "1";
}
function lockDevView() {
  safeSessionRemove(DEV_SESSION_KEY);
}
async function unlockDevView(pw) {
  try {
    const h = await sha256Salted(`dkl-dev-lock-v1:${String(pw || "")}`);
    if (h !== UNIVERSAL_DEV_HASH) return false;
    safeSessionSet(DEV_SESSION_KEY, "1");
    return true;
  } catch { return false; }
}
function listAppStorageEntries() {
  const keys = [
    "dkl-character-v1", AUTH_KEY, ROSTER_KEY, JOINED_CMPS_KEY, ROLE_KEY,
    GM_CAMPAIGNS_KEY, "dkl-theme", "dkl-ui-open", "dkl-trappings-prefs",
  ];
  const seen = new Set(keys);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("dkl-") && !seen.has(k)) { seen.add(k); keys.push(k); }
    }
  } catch { /* ignore */ }
  Object.keys(memLocal).forEach((k) => { if (!seen.has(k)) { seen.add(k); keys.push(k); } });
  return keys.map((k) => {
    const val = safeLocalGet(k);
    return val == null ? null : { key: k, bytes: val.length, val };
  }).filter(Boolean);
}
function devDeleteStorageKey(key) {
  safeLocalRemove(key);
}
function devCheckLocalStorageWritable() {
  try {
    const k = "__dkl_probe__";
    localStorage.setItem(k, "1");
    localStorage.removeItem(k);
    return true;
  } catch { return false; }
}

/* ---------- Firestore Document Converters ---------- */
function fsStr(v) { return { stringValue: String(v ?? "") }; }
function fsBool(v) { return { booleanValue: !!v }; }
function fsInt(v) { return { integerValue: String(Math.max(1, Math.trunc(+v || Date.now()))) }; }
function fsNonNegInt(v) { return { integerValue: String(Math.max(0, Math.trunc(+v || 0))) }; }
function fsStrArr(arr) {
  return { arrayValue: { values: (Array.isArray(arr) ? arr : []).map((s) => ({ stringValue: String(s) })) } };
}
function readFsStr(f, k) { return f?.[k]?.stringValue ?? ""; }
function readFsBool(f, k) { return f?.[k]?.booleanValue === true; }
function readFsInt(f, k) { return parseInt(f?.[k]?.integerValue || "0", 10) || 0; }
function readFsStrArr(f, k) {
  const vals = f?.[k]?.arrayValue?.values;
  return Array.isArray(vals) ? vals.map((v) => v.stringValue).filter((s) => typeof s === "string") : [];
}

function userCharsBaseUrl(uid) {
  return `${FIRESTORE_ROOT}/users/${encodeURIComponent(uid)}/characters`;
}

function toUserCharDoc(entry) {
  const cid = String(entry.campaignId || "");
  return {
    fields: {
      name: fsStr(String(entry.name || "").slice(0, 120)),
      species: fsStr(String(entry.species || "").slice(0, 40)),
      career: fsStr(String(entry.career || "").slice(0, 80)),
      campaignId: fsStr(/^cmp_[a-z0-9]{8,20}$/.test(cid) ? cid : ""),
      updatedAt: fsInt(entry.updatedAt || Date.now()),
      data: fsStr(String(entry.data || "{}").slice(0, 100000)),
    },
  };
}

function fromUserCharDoc(doc) {
  const f = doc?.fields || {};
  const id = String(doc?.name || "").split("/").pop();
  if (!id || !f.data?.stringValue) return null;
  const updatedAt = readFsInt(f, "updatedAt") || 1;
  const ownerUid = getAuthUser()?.uid || "";
  return {
    id,
    name: readFsStr(f, "name"),
    species: readFsStr(f, "species"),
    career: readFsStr(f, "career"),
    campaignId: readFsStr(f, "campaignId"),
    ownerUid,
    updatedAt,
    syncedUpdatedAt: updatedAt,
    createdLocallyAt: 0,
    baseData: f.data.stringValue,
    data: f.data.stringValue,
    dirty: false,
    deleted: false,
  };
}

function toPartyCardDoc(card) {
  const now = Date.now();
  const safePortrait = typeof isSafePortraitDataUrl === "function" && isSafePortraitDataUrl(card.portrait) ? card.portrait : "";
  return {
    fields: {
      charId: fsStr(String(card.charId || "")),
      ownerUid: fsStr(String(card.ownerUid || "")),
      playerLabel: fsStr(String(card.playerLabel || "").slice(0, 60)),
      name: fsStr(String(card.name || "").slice(0, 120)),
      species: fsStr(String(card.species || "").slice(0, 40)),
      career: fsStr(String(card.career || "").slice(0, 80)),
      careerTitle: fsStr(String(card.careerTitle || "").slice(0, 80)),
      status: fsStr(String(card.status || "").slice(0, 40)),
      curWounds: fsNonNegInt(Math.min(999, Math.max(0, Math.trunc(+card.curWounds || 0)))),
      maxWounds: fsNonNegInt(Math.min(999, Math.max(0, Math.trunc(+card.maxWounds || 0)))),
      ambition: fsStr(String(card.ambition || "").slice(0, 300)),
      partyAmbition: fsStr(String(card.partyAmbition || "").slice(0, 300)),
      portrait: fsStr(safePortrait.slice(0, 80000)),
      updatedAt: fsInt(card.updatedAt || now),
    },
  };
}

function fromPartyCardDoc(doc) {
  const f = doc?.fields || {};
  const charId = readFsStr(f, "charId") || String(doc?.name || "").split("/").pop();
  if (!charId || !/^[a-zA-Z0-9_-]{8,40}$/.test(charId)) return null;
  const rawPortrait = readFsStr(f, "portrait");
  return {
    charId,
    ownerUid: readFsStr(f, "ownerUid"),
    playerLabel: readFsStr(f, "playerLabel"),
    name: readFsStr(f, "name"),
    species: readFsStr(f, "species"),
    career: readFsStr(f, "career"),
    careerTitle: readFsStr(f, "careerTitle"),
    status: readFsStr(f, "status"),
    curWounds: readFsInt(f, "curWounds"),
    maxWounds: readFsInt(f, "maxWounds"),
    ambition: readFsStr(f, "ambition"),
    partyAmbition: readFsStr(f, "partyAmbition"),
    portrait: typeof isSafePortraitDataUrl === "function" && isSafePortraitDataUrl(rawPortrait) ? rawPortrait : "",
    updatedAt: readFsInt(f, "updatedAt") || 1,
  };
}

function buildPartyCardFromState({ charId, ownerUid, playerLabel = "", stateObj }) {
  if (!charId || !ownerUid || !stateObj) return null;
  const st = migrateState(Object.assign(newState(), JSON.parse(JSON.stringify(stateObj))));
  const D = typeof derive === "function" ? derive(st) : null;
  const maxW = Math.max(0, Math.trunc(D?.wounds ?? 0));
  const curW = st.curWounds != null ? Math.max(0, Math.min(maxW || 999, Math.trunc(+st.curWounds || 0))) : maxW;
  const spName = st.species && typeof SPECIES !== "undefined" && SPECIES[st.species] ? SPECIES[st.species].short : (st.species || "");
  return {
    charId,
    ownerUid,
    playerLabel: String(playerLabel || "").slice(0, 60),
    name: String(st.name || "Unnamed").slice(0, 120),
    species: spName,
    career: String(st.career || "").slice(0, 80),
    careerTitle: String(D?.level?.title || "").slice(0, 80),
    status: String(D?.status || "").slice(0, 40),
    curWounds: curW,
    maxWounds: maxW,
    ambition: String(st.ambition || "").slice(0, 300),
    partyAmbition: String(st.partyAmbition || "").slice(0, 300),
    portrait: typeof isSafePortraitDataUrl === "function" && isSafePortraitDataUrl(st.portrait) ? st.portrait : "",
    updatedAt: Date.now(),
  };
}

async function upsertPartyCard(campaignId, card) {
  if (!campaignId || !/^cmp_[a-z0-9]{8,20}$/.test(campaignId) || !card?.charId || !card?.ownerUid || !isSignedIn()) return false;
  const url = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(campaignId)}/partyCards/${encodeURIComponent(card.charId)}?key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toPartyCardDoc(card)),
  });
  return !!res.ok;
}

async function deletePartyCard(campaignId, charId) {
  if (!campaignId || !/^cmp_[a-z0-9]{8,20}$/.test(campaignId) || !charId || !isSignedIn()) return false;
  const url = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(campaignId)}/partyCards/${encodeURIComponent(charId)}?key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url, { method: "DELETE" });
  return !!res.ok || res.status === 404;
}

async function fetchCampaignPartyCards(campaignId) {
  if (!campaignId || !/^cmp_[a-z0-9]{8,20}$/.test(campaignId) || !isSignedIn()) return [];
  try {
    const url = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(campaignId)}/partyCards?pageSize=50&key=${FIREBASE_API_KEY}`;
    const res = await authFetch(url);
    if (!res.ok) return [];
    const body = await res.json();
    return (body.documents || [])
      .map(fromPartyCardDoc)
      .filter(Boolean)
      .sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  } catch {
    return [];
  }
}

/* ---------- Sync Conflict Stash (#9) & Player Notifications (#12) ---------- */
function loadSyncConflicts() {
  try {
    const raw = JSON.parse(safeLocalGet(CONFLICT_STASH_KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((c) => c && c.id && c.data) : [];
  } catch { return []; }
}
function saveSyncConflicts(list) {
  safeLocalSet(CONFLICT_STASH_KEY, JSON.stringify((Array.isArray(list) ? list : []).slice(0, 12)));
}
function pushSyncConflict({ charId, name, species, career, data, updatedAt, reason }) {
  if (!data) return null;
  const list = loadSyncConflicts();
  // Deduplicate identical data snapshot for same charId
  if (list.some((c) => c.charId === charId && c.data === data)) return null;
  const item = {
    id: randomId("cnf_", 10),
    charId: String(charId || ""),
    name: String(name || "Unnamed").slice(0, 120),
    species: String(species || "").slice(0, 40),
    career: String(career || "").slice(0, 80),
    data: String(data),
    updatedAt: Math.trunc(+updatedAt || Date.now()),
    stashedAt: Date.now(),
    reason: String(reason || "Sync conflict detected").slice(0, 200),
  };
  list.unshift(item);
  saveSyncConflicts(list);
  return item;
}
function dismissSyncConflict(conflictId) {
  saveSyncConflicts(loadSyncConflicts().filter((c) => c.id !== conflictId));
}
function restoreSyncConflict(conflictId, mode = "copy") {
  const list = loadSyncConflicts();
  const item = list.find((c) => c.id === conflictId);
  if (!item) return { ok: false, error: "Stashed conflict not found." };
  const res = validateCharacterJson(item.data);
  if (!res.ok) return { ok: false, error: res.error || "Stashed character data is invalid." };
  const st = res.state;
  const roster = loadRoster();
  if (mode === "overwrite" && item.charId && roster.chars[item.charId] && !roster.chars[item.charId].deleted) {
    const out = rosterUpsertImported(st, { mode: "overwrite", targetId: item.charId });
    dismissSyncConflict(conflictId);
    return { ok: true, id: out.id, state: out.state, mode: "overwrite" };
  }
  if (rosterEntries().length >= MAX_CHARS_PER_ACCOUNT) {
    return { ok: false, error: `Maximum ${MAX_CHARS_PER_ACCOUNT} characters per account reached. Delete a character or use Overwrite instead.` };
  }
  st.name = `${st.name || "Unnamed"} (Recovered)`.slice(0, 120);
  const created = rosterCreateNew(st);
  dismissSyncConflict(conflictId);
  return { ok: true, id: rosterActiveId(), state: created, mode: "copy" };
}

function loadPlayerNotifs() {
  try {
    const raw = JSON.parse(safeLocalGet(NOTIFS_KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((n) => n && n.id && n.summary) : [];
  } catch { return []; }
}
function savePlayerNotifs(list) {
  safeLocalSet(NOTIFS_KEY, JSON.stringify((Array.isArray(list) ? list : []).slice(0, 30)));
}
function addPlayerNotif({ charId = "", charName = "", kind = "gm", summary = "" }) {
  const clean = String(summary || "").trim().slice(0, 260);
  if (!clean) return null;
  const list = loadPlayerNotifs();
  const item = {
    id: randomId("ntf_", 10),
    charId: String(charId || ""),
    charName: String(charName || "").slice(0, 80),
    kind: String(kind || "gm"),
    summary: clean,
    ts: Date.now(),
    read: false,
  };
  list.unshift(item);
  savePlayerNotifs(list);
  return item;
}
function markAllNotifsRead() {
  const list = loadPlayerNotifs();
  let changed = false;
  list.forEach((n) => { if (!n.read) { n.read = true; changed = true; } });
  if (changed) savePlayerNotifs(list);
}
function clearPlayerNotifs() {
  savePlayerNotifs([]);
}
function unreadNotifCount() {
  return loadPlayerNotifs().filter((n) => !n.read).length;
}

function diffCharacterForNotifications(prevDataStr, nextDataStr, fallbackName = "Character") {
  if (!prevDataStr || !nextDataStr || prevDataStr === nextDataStr) return [];
  let prev, next;
  try {
    prev = migrateState(Object.assign(newState(), JSON.parse(prevDataStr)));
    next = migrateState(Object.assign(newState(), JSON.parse(nextDataStr)));
  } catch { return []; }
  const changes = [];
  const dPrev = typeof derive === "function" ? derive(prev) : null;
  const dNext = typeof derive === "function" ? derive(next) : null;

  // 1. XP changes
  const xpDelta = (next.xp?.total || 0) - (prev.xp?.total || 0);
  if (xpDelta !== 0) {
    const newLogs = (next.xp?.log || []).slice((prev.xp?.log || []).length);
    const gmLog = newLogs.find((e) => e && e.source === "gm") || newLogs[newLogs.length - 1];
    const reason = gmLog?.label ? ` (${String(gmLog.label).replace(/^GM:\s*/i, "")})` : "";
    changes.push(`XP ${xpDelta > 0 ? `+${xpDelta}` : xpDelta}${reason}`);
  }

  // 2. Wounds / HP changes
  const maxPrev = dPrev?.wounds ?? 0;
  const maxNext = dNext?.wounds ?? 0;
  const wPrev = prev.curWounds != null ? prev.curWounds : maxPrev;
  const wNext = next.curWounds != null ? next.curWounds : maxNext;
  if (wPrev !== wNext) {
    const dw = wNext - wPrev;
    changes.push(`Wounds ${wPrev} → ${wNext} (${dw > 0 ? `+${dw}` : dw} HP)`);
  }

  // 3. Conditions changes
  const cPrev = prev.conditions || {};
  const cNext = next.conditions || {};
  const allConds = new Set([...Object.keys(cPrev), ...Object.keys(cNext)]);
  const condDiffs = [];
  allConds.forEach((k) => {
    const a = cPrev[k] || 0;
    const b = cNext[k] || 0;
    if (a !== b) condDiffs.push(b > 0 ? `${k} ×${b}` : `−${k}`);
  });
  if (condDiffs.length) changes.push(`Conditions: ${condDiffs.join(", ")}`);

  // 4. Corruption & revealed mutations
  const corrPrev = prev.corruption || 0;
  const corrNext = next.corruption || 0;
  if (corrPrev !== corrNext) {
    const dc = corrNext - corrPrev;
    changes.push(`Corruption ${corrPrev} → ${corrNext} (${dc > 0 ? `+${dc}` : dc})`);
  }
  const prevNotes = String(prev.characterNotes || "");
  const nextNotes = String(next.characterNotes || "");
  if (nextNotes.length > prevNotes.length && nextNotes.includes("[Mutation")) {
    const addedLines = nextNotes.split("\n").filter((l) => l.includes("[Mutation") && !prevNotes.includes(l));
    if (addedLines.length) changes.push(`Mutation revealed: ${addedLines[0].replace(/^\[Mutation[^\]]*\]\s*/, "").slice(0, 80)}`);
  }

  // 5. Status & Fate / Fortune
  if (dPrev?.status && dNext?.status && dPrev.status !== dNext.status) {
    changes.push(`Status: ${dPrev.status} → ${dNext.status}`);
  }
  if ((next.fateLog || []).length > (prev.fateLog || []).length) {
    const fl = next.fateLog[next.fateLog.length - 1];
    changes.push(`${fl.stat === "fate" ? "Fate" : "Fortune"} ${fl.delta > 0 ? `+${fl.delta}` : fl.delta}${fl.note ? ` (${fl.note})` : ""}`);
  } else if ((next.fortuneSpent || 0) < (prev.fortuneSpent || 0) && (next.fortuneSpent || 0) === 0) {
    changes.push("Fortune restored to full");
  }

  // 6. Gear additions, GM removals, restore approvals/denials & coins
  const prevDiscLen = (prev.discardedLog || []).length;
  const nextDisc = next.discardedLog || [];
  if (nextDisc.length > prevDiscLen) {
    const addedGmRems = nextDisc.slice(prevDiscLen).filter((e) => e && e.removedByGm);
    if (addedGmRems.length) {
      const names = addedGmRems.map((e) => e.name).slice(0, 3).join(", ");
      changes.push(`GM removed gear: ${names}${addedGmRems.length > 3 ? ` (+${addedGmRems.length - 3})` : ""}`);
    }
  }
  if (nextDisc.length < prevDiscLen) {
    const prevGmCount = (prev.discardedLog || []).filter((e) => e && e.removedByGm).length;
    const nextGmCount = nextDisc.filter((e) => e && e.removedByGm).length;
    if (nextGmCount < prevGmCount) changes.push("GM restored removed gear");
  }
  const newDenied = nextDisc.filter((e, i) => e?.restoreRequest?.status === "denied" && (prev.discardedLog || [])[i]?.restoreRequest?.status !== "denied");
  if (newDenied.length) changes.push(`GM declined restore for ${newDenied[0].name}`);

  const prevInvCount = (prev.inventory || []).length + (prev.customItems || []).length;
  const nextInvCount = (next.inventory || []).length + (next.customItems || []).length;
  if (nextInvCount > prevInvCount) {
    const addedLoot = (next.inventory || []).slice((prev.inventory || []).length).map((x) => x.name)
      .concat((next.customItems || []).slice((prev.customItems || []).length).map((x) => x.name));
    if (addedLoot.length) changes.push(`Gear added: ${addedLoot.slice(0, 3).join(", ")}${addedLoot.length > 3 ? ` (+${addedLoot.length - 3})` : ""}`);
  }
  if (typeof purseTotal === "function" && typeof fmtMoney === "function") {
    const pDiff = purseTotal(next) - purseTotal(prev);
    if (pDiff !== 0) changes.push(`Purse ${pDiff > 0 ? `+${fmtMoney(pDiff)}` : `−${fmtMoney(Math.abs(pDiff))}`}`);
  }

  if (!changes.length) return [];
  const charName = next.name || prev.name || fallbackName;
  return [{ charName, summary: changes.join(" · ") }];
}

function toCampaignDoc(cmp) {
  return {
    fields: {
      name: fsStr(String(cmp.name || "").slice(0, 80)),
      gmUid: fsStr(String(cmp.gmUid || "")),
      gmUids: fsStrArr(cmp.gmUids && cmp.gmUids.length ? cmp.gmUids : [cmp.gmUid]),
      gmName: fsStr(String(cmp.gmName || "").slice(0, 60)),
      inviteCode: fsStr(String(cmp.inviteCode || "")),
      memberUids: fsStrArr(cmp.memberUids || []),
      order: fsStrArr(cmp.order || []),
      allowIndividualAdv: fsBool(!!cmp.allowIndividualAdv),
      createdAt: fsInt(cmp.createdAt || Date.now()),
      updatedAt: fsInt(cmp.updatedAt || Date.now()),
    },
  };
}

function fromCampaignDoc(doc) {
  const f = doc?.fields || {};
  const id = String(doc?.name || "").split("/").pop();
  if (!id || !readFsStr(f, "name") || !readFsStr(f, "gmUid")) return null;
  return {
    id,
    name: readFsStr(f, "name"),
    gmUid: readFsStr(f, "gmUid"),
    gmUids: readFsStrArr(f, "gmUids"),
    gmName: readFsStr(f, "gmName"),
    inviteCode: readFsStr(f, "inviteCode"),
    memberUids: readFsStrArr(f, "memberUids"),
    order: readFsStrArr(f, "order"),
    allowIndividualAdv: readFsBool(f, "allowIndividualAdv"),
    createdAt: readFsInt(f, "createdAt") || 1,
    updatedAt: readFsInt(f, "updatedAt") || 1,
    _updateTime: String(doc?.updateTime || ""),
  };
}

function toShareDoc(s) {
  return {
    fields: {
      ownerUid: fsStr(String(s.ownerUid || "")),
      charId: fsStr(String(s.charId || "")),
      name: fsStr(String(s.name || "").slice(0, 120)),
      species: fsStr(String(s.species || "").slice(0, 40)),
      career: fsStr(String(s.career || "").slice(0, 80)),
      updatedAt: fsInt(s.updatedAt || Date.now()),
      data: fsStr(String(s.data || "{}").slice(0, 100000)),
    },
  };
}

function fromShareDoc(doc) {
  const f = doc?.fields || {};
  const shareId = String(doc?.name || "").split("/").pop();
  if (!shareId || !/^shr_[a-zA-Z0-9_-]{12,24}$/.test(shareId) || !f.data?.stringValue) return null;
  return {
    shareId,
    ownerUid: readFsStr(f, "ownerUid"),
    charId: readFsStr(f, "charId"),
    name: readFsStr(f, "name"),
    species: readFsStr(f, "species"),
    career: readFsStr(f, "career"),
    updatedAt: readFsInt(f, "updatedAt") || 1,
    data: f.data.stringValue,
  };
}

function parseJsonMap(raw) {
  if (!raw || typeof raw !== "string") return {};
  try {
    const obj = JSON.parse(raw);
    return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
  } catch { return {}; }
}

function toMemberDoc(m) {
  const cleanIds = [...new Set((Array.isArray(m.charIds) ? m.charIds : (m.charId ? [m.charId] : []))
    .filter((id) => typeof id === "string" && /^[a-zA-Z0-9_-]{8,40}$/.test(id)))].slice(0, 10);
  const fields = {
    uid: fsStr(String(m.uid || "")),
    playerLabel: fsStr(String(m.playerLabel || "").slice(0, 60)),
    charIds: fsStrArr(cleanIds),
    inviteCode: fsStr(String(m.inviteCode || "")),
    joinedAt: fsInt(m.joinedAt || Date.now()),
    updatedAt: fsInt(m.updatedAt || Date.now()),
  };
  const locksStr = typeof m.setupLocksRaw === "string"
    ? m.setupLocksRaw
    : (m.setupLocks && typeof m.setupLocks === "object" && Object.keys(m.setupLocks).length ? JSON.stringify(m.setupLocks) : "");
  if (locksStr) fields.setupLocks = fsStr(locksStr.slice(0, 8000));
  const reqStr = typeof m.unlockRequestsRaw === "string"
    ? m.unlockRequestsRaw
    : (m.unlockRequests && typeof m.unlockRequests === "object" && Object.keys(m.unlockRequests).length ? JSON.stringify(m.unlockRequests) : "");
  if (reqStr) fields.unlockRequests = fsStr(reqStr.slice(0, 4000));
  return { fields };
}

function fromMemberDoc(doc) {
  const f = doc?.fields || {};
  const uid = readFsStr(f, "uid") || String(doc?.name || "").split("/").pop();
  if (!uid) return null;
  let charIds = readFsStrArr(f, "charIds");
  if (!charIds.length) {
    const legacy = readFsStr(f, "charId");
    if (legacy) charIds = [legacy];
  }
  const setupLocksRaw = readFsStr(f, "setupLocks");
  const unlockRequestsRaw = readFsStr(f, "unlockRequests");
  return {
    uid,
    slotId: uid,
    memberUid: uid,
    playerLabel: readFsStr(f, "playerLabel"),
    charIds,
    inviteCode: readFsStr(f, "inviteCode"),
    joinedAt: readFsInt(f, "joinedAt") || 1,
    updatedAt: readFsInt(f, "updatedAt") || 1,
    setupLocksRaw,
    setupLocks: parseJsonMap(setupLocksRaw),
    unlockRequestsRaw,
    unlockRequests: parseJsonMap(unlockRequestsRaw),
  };
}

function toInviteDoc(inv) {
  return {
    fields: {
      campaignId: fsStr(inv.campaignId),
      name: fsStr(String(inv.name || "").slice(0, 80)),
      gmName: fsStr(String(inv.gmName || "").slice(0, 60)),
      gmUid: fsStr(inv.gmUid),
      createdAt: fsInt(inv.createdAt || Date.now()),
    },
  };
}

function fromInviteDoc(doc) {
  const f = doc?.fields || {};
  const code = String(doc?.name || "").split("/").pop();
  if (!code || !readFsStr(f, "campaignId")) return null;
  return {
    inviteCode: code,
    campaignId: readFsStr(f, "campaignId"),
    name: readFsStr(f, "name"),
    gmName: readFsStr(f, "gmName"),
    gmUid: readFsStr(f, "gmUid"),
    createdAt: readFsInt(f, "createdAt") || 1,
  };
}

function toJoinRequestDoc(req) {
  const now = Date.now();
  return {
    fields: {
      uid: fsStr(String(req.uid || "")),
      playerLabel: fsStr(String(req.playerLabel || "").slice(0, 60)),
      charId: fsStr(String(req.charId || "")),
      charName: fsStr(String(req.charName || "").slice(0, 120)),
      charSpecies: fsStr(String(req.charSpecies || "").slice(0, 40)),
      charCareer: fsStr(String(req.charCareer || "").slice(0, 80)),
      inviteCode: fsStr(String(req.inviteCode || "")),
      note: fsStr(String(req.note || "").slice(0, 200)),
      status: fsStr(req.status === "denied" ? "denied" : "pending"),
      deniedReason: fsStr(String(req.deniedReason || "").slice(0, 200)),
      createdAt: fsInt(req.createdAt || now),
      updatedAt: fsInt(req.updatedAt || now),
    },
  };
}

function fromJoinRequestDoc(doc) {
  const f = doc?.fields || {};
  const uid = readFsStr(f, "uid") || String(doc?.name || "").split("/").pop();
  if (!uid || !readFsStr(f, "charId")) return null;
  return {
    uid,
    playerLabel: readFsStr(f, "playerLabel"),
    charId: readFsStr(f, "charId"),
    charName: readFsStr(f, "charName"),
    charSpecies: readFsStr(f, "charSpecies"),
    charCareer: readFsStr(f, "charCareer"),
    inviteCode: readFsStr(f, "inviteCode"),
    note: readFsStr(f, "note"),
    status: readFsStr(f, "status") === "denied" ? "denied" : "pending",
    deniedReason: readFsStr(f, "deniedReason"),
    createdAt: readFsInt(f, "createdAt") || 1,
    updatedAt: readFsInt(f, "updatedAt") || 1,
  };
}

function toArchiveDoc(arc) {
  const now = Date.now();
  const reason = ["left", "deleted", "removed"].includes(arc.reason) ? arc.reason : "left";
  const archivedAt = Math.max(1, Math.trunc(+arc.archivedAt || now));
  const restoreUntil = reason === "deleted"
    ? Math.min(archivedAt + ARCHIVE_RESTORE_WINDOW_MS, Math.max(archivedAt, Math.trunc(+arc.restoreUntil || (archivedAt + ARCHIVE_RESTORE_WINDOW_MS))))
    : 0;
  return {
    fields: {
      ownerUid: fsStr(String(arc.ownerUid || "")),
      charId: fsStr(String(arc.charId || "")),
      playerLabel: fsStr(String(arc.playerLabel || "").slice(0, 60)),
      name: fsStr(String(arc.name || "").slice(0, 120)),
      species: fsStr(String(arc.species || "").slice(0, 40)),
      career: fsStr(String(arc.career || "").slice(0, 80)),
      reason: fsStr(reason),
      archivedAt: fsInt(archivedAt),
      restoreUntil: fsNonNegInt(restoreUntil),
      updatedAt: fsInt(arc.updatedAt || now),
      data: fsStr(String(arc.data || "{}").slice(0, 100000)),
    },
  };
}

function fromArchiveDoc(doc) {
  const f = doc?.fields || {};
  const charId = readFsStr(f, "charId") || String(doc?.name || "").split("/").pop();
  if (!charId || !f.data?.stringValue) return null;
  return {
    ownerUid: readFsStr(f, "ownerUid"),
    charId,
    playerLabel: readFsStr(f, "playerLabel"),
    name: readFsStr(f, "name"),
    species: readFsStr(f, "species"),
    career: readFsStr(f, "career"),
    reason: readFsStr(f, "reason") || "left",
    archivedAt: readFsInt(f, "archivedAt") || 1,
    restoreUntil: readFsInt(f, "restoreUntil") || 0,
    updatedAt: readFsInt(f, "updatedAt") || 1,
    data: f.data.stringValue,
  };
}

async function writeCampaignArchiveSnapshot(campaignId, { ownerUid, charId, playerLabel = "", data, reason = "left", archivedAt = Date.now() }) {
  if (!campaignId || !charId || !ownerUid || !data) return false;
  if (!/^cmp_[a-z0-9]{8,20}$/.test(campaignId) || !/^[a-zA-Z0-9_-]{8,40}$/.test(charId)) return false;
  let sum = { name: "", species: "", career: "" };
  try {
    const parsed = JSON.parse(data);
    sum = charSummaryFromState(parsed);
  } catch { /* fallback empty summary */ }
  const doc = toArchiveDoc({
    ownerUid,
    charId,
    playerLabel,
    ...sum,
    reason,
    archivedAt,
    restoreUntil: reason === "deleted" ? archivedAt + ARCHIVE_RESTORE_WINDOW_MS : 0,
    updatedAt: Date.now(),
    data,
  });
  const url = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(campaignId)}/archives/${encodeURIComponent(charId)}?key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(doc),
  });
  return !!res.ok;
}

async function runCampaignsQuery(fieldPath, uid) {
  const url = `${FIRESTORE_ROOT}:runQuery?key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "campaigns" }],
        where: {
          fieldFilter: {
            field: { fieldPath },
            op: "ARRAY_CONTAINS",
            value: { stringValue: uid },
          },
        },
        limit: 50,
      },
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const rows = await res.json();
  return (Array.isArray(rows) ? rows : [])
    .map((r) => (r.document ? fromCampaignDoc(r.document) : null))
    .filter(Boolean);
}

/* ---------- Authenticated Player Cloud Sync ---------- */
function scheduleCloudPush(charId) {
  if (!charId) return;
  if (syncPushTimers[charId]) clearTimeout(syncPushTimers[charId]);
  const t = setTimeout(() => {
    delete syncPushTimers[charId];
    const user = getAuthUser();
    if (!user) return;
    // Wait until initial cloud reconciliation finishes for this user so stale/boot characters never race ahead and duplicate!
    if (initialSyncCompletedUid !== user.uid) return;
    pushSingleUserChar(charId);
  }, 1500);
  if (t && typeof t.unref === "function") t.unref();
  syncPushTimers[charId] = t;
}

async function pushSingleUserChar(charId) {
  const user = getAuthUser();
  if (!user || typeof fetch !== "function") return;
  const roster = loadRoster();
  const entry = roster.chars[charId];
  if (!entry) return;
  if (!entry.deleted && isBlankCharacterEntry(entry) && !entry.userCreated) return;
  syncState.status = "syncing";
  syncState.message = "";
  updateSyncUiOnly();
  try {
    const url = `${userCharsBaseUrl(user.uid)}/${encodeURIComponent(charId)}?key=${FIREBASE_API_KEY}`;
    if (entry.deleted) {
      let deletedShareId = "";
      try {
        const parsed = JSON.parse(entry.data || "{}");
        if (parsed.shareId && parsed.shareOwnerUid === user.uid) deletedShareId = parsed.shareId;
      } catch { /* ignore */ }
      if (entry.campaignId && /^cmp_[a-z0-9]{8,20}$/.test(entry.campaignId)) {
        const joinedEntry = loadPlayerJoinedCampaigns().find((j) => j.campaignId === entry.campaignId);
        const label = joinedEntry?.playerLabel || user.displayName || user.email?.split("@")[0] || "Player";
        await writeCampaignArchiveSnapshot(entry.campaignId, {
          ownerUid: user.uid,
          charId,
          playerLabel: label,
          data: entry.data,
          reason: "deleted",
        }).catch(() => {});
        await removeCharFromMemberDoc(entry.campaignId, user.uid, charId).catch(() => {});
        await deletePartyCard(entry.campaignId, charId).catch(() => {});
      }
      const res = await authFetch(url, { method: "DELETE" });
      if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`);
      const latest = loadRoster();
      delete latest.chars[charId];
      saveRoster(latest);
      if (deletedShareId) revokeCharacterShare(deletedShareId).catch(() => {});
    } else {
      // S0-1: Read remote before writing so concurrent GM / peer-tab edits are 3-way merged instead of silently wiped!
      let entryToPush = entry;
      let conflictStashed = false;
      try {
        const getRes = await authFetch(url);
        if (getRes.ok) {
          const remDoc = fromUserCharDoc(await getRes.json());
          if (remDoc && remDoc.data && remDoc.data !== entry.data && remDoc.updatedAt > (entry.syncedUpdatedAt || 0)) {
            const baseRaw = entry.baseData || null;
            const mRes = mergeCharacterStates(baseRaw, entry.data, remDoc.data);
            if (mRes.conflicts.length) {
              const c = pushSyncConflict({
                charId, name: entry.name, species: entry.species, career: entry.career,
                data: entry.data, updatedAt: entry.updatedAt,
                reason: `Sync conflict — ${mRes.conflicts.join("; ")}`,
              });
              if (c) {
                conflictStashed = true;
                if (typeof window !== "undefined" && typeof window.__onSyncConflicts === "function") {
                  window.__onSyncConflicts([c]);
                }
              }
            }
            const mSum = charSummaryFromState(mRes.merged);
            entryToPush = Object.assign({}, entry, mSum, { data: mRes.mergedJson, updatedAt: Math.max(Date.now(), remDoc.updatedAt + 1) });
          }
        }
      } catch { /* proceed with direct push if pre-read fails offline */ }
      const res = await authFetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toUserCharDoc(entryToPush)),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const latest = loadRoster();
      if (latest.chars[charId] && latest.chars[charId].updatedAt === entry.updatedAt) {
        const mergedDiff = entryToPush.data !== entry.data;
        latest.chars[charId] = Object.assign({}, latest.chars[charId], charSummaryFromState(parseMergeState(entryToPush.data)), {
          data: entryToPush.data,
          baseData: entryToPush.data,
          updatedAt: entryToPush.updatedAt,
          dirty: false,
          syncedUpdatedAt: entryToPush.updatedAt,
          ownerUid: user.uid,
          createdLocallyAt: 0,
        });
        saveRoster(latest);
        if (charId === rosterActiveId()) {
          lastKnownActiveUpdatedAt = entryToPush.updatedAt;
          setTabBaseSnapshot(charId, entryToPush.data);
          if (mergedDiff && typeof window !== "undefined" && typeof window.__onLocalRosterActiveUpdated === "function") {
            window.__onLocalRosterActiveUpdated(charId, entryToPush.data);
          }
        }
      }
      syncLiveShareIfOwned(charId, entryToPush.data).catch(() => {});
      if (entryToPush.campaignId && /^cmp_[a-z0-9]{8,20}$/.test(entryToPush.campaignId)) {
        const joinedEntry = loadPlayerJoinedCampaigns().find((j) => j.campaignId === entryToPush.campaignId);
        if (joinedEntry) {
          try {
            const parsed = JSON.parse(entryToPush.data || "{}");
            const card = buildPartyCardFromState({
              charId,
              ownerUid: user.uid,
              playerLabel: joinedEntry.playerLabel || user.displayName || user.email?.split("@")[0] || "Player",
              stateObj: parsed,
            });
            if (card) upsertPartyCard(entryToPush.campaignId, card).catch(() => {});
          } catch { /* ignore */ }
        }
      }
      if (conflictStashed) {
        syncState.status = "conflict";
        syncState.lastSync = Date.now();
        syncState.message = "Sync conflict stashed — review in Account";
        updateSyncUiOnly();
        return;
      }
    }
    syncState.status = "synced";
    syncState.lastSync = Date.now();
    syncState.message = "";
  } catch (err) {
    syncState.status = navigator.onLine === false ? "offline" : "error";
    syncState.message = navigator.onLine === false ? "Offline — saved locally" : `Sync failed (${err.message || err})`;
  }
  updateSyncUiOnly();
}

async function syncAccountNow({ onActiveUpdated, onAnyUpdated } = {}) {
  const user = getAuthUser();
  if (!user || typeof fetch !== "function") return;
  if (syncInFlightPromise) return syncInFlightPromise;
  syncInFlightPromise = (async () => {
    syncState.status = "syncing";
    syncState.message = "";
    updateSyncUiOnly();
    try {
      const listUrl = `${userCharsBaseUrl(user.uid)}?pageSize=50&key=${FIREBASE_API_KEY}`;
      const res = await authFetch(listUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = await res.json();
      const remoteDocs = (body.documents || []).map(fromUserCharDoc).filter(Boolean);
      const remoteById = new Map(remoteDocs.map((d) => [d.id, d]));

      // Re-read fresh roster AFTER async fetch so concurrent tab edits are preserved
      const roster = loadRoster();
      const activeId = (tabActiveCharId && roster.chars[tabActiveCharId] && !roster.chars[tabActiveCharId].deleted)
        ? tabActiveCharId
        : roster.activeId;
      let activeChanged = false;
      let anyChanged = false;
      const toPush = [];
      const newNotifs = [];
      const newConflicts = [];

      remoteById.forEach((rem, id) => {
        const loc = roster.chars[id];
        if (!loc) {
          roster.chars[id] = rem;
          anyChanged = true;
        } else if (loc.deleted) {
          toPush.push(id);
        } else if (loc.dirty && rem.updatedAt > (loc.syncedUpdatedAt || 0) && rem.data !== loc.data) {
          // S0-1: 3-way domain merge instead of last-writer-wins!
          // Non-overlapping GM & Player edits merge cleanly; true same-field collisions go to Conflict Stash with exact diff.
          const baseRaw = loc.baseData || null;
          const mRes = mergeCharacterStates(baseRaw, loc.data, rem.data);
          if (mRes.conflicts.length) {
            const c = pushSyncConflict({
              charId: id, name: loc.name, species: loc.species, career: loc.career,
              data: loc.data, updatedAt: loc.updatedAt,
              reason: `Sync conflict — ${mRes.conflicts.join("; ")}`,
            });
            if (c) newConflicts.push(c);
          }
          const diffs = diffCharacterForNotifications(loc.data, mRes.mergedJson, rem.name);
          diffs.forEach((d) => {
            const n = addPlayerNotif({ charId: id, charName: d.charName, kind: "gm", summary: d.summary });
            if (n) newNotifs.push(n);
          });
          const mSum = charSummaryFromState(mRes.merged);
          const nextTs = Math.max(Date.now(), rem.updatedAt + 1);
          roster.chars[id] = Object.assign({}, loc, mSum, {
            campaignId: rem.campaignId || loc.campaignId || "",
            data: mRes.mergedJson,
            baseData: rem.data,
            syncedUpdatedAt: rem.updatedAt,
            updatedAt: nextTs,
            dirty: mRes.mergedJson !== rem.data,
          });
          anyChanged = true;
          if (mRes.mergedJson !== rem.data) toPush.push(id);
          if (activeId === id) {
            activeChanged = true;
            lastKnownActiveUpdatedAt = nextTs;
            setTabBaseSnapshot(id, mRes.mergedJson);
          }
        } else if (rem.updatedAt > (loc.updatedAt || 0)) {
          if (rem.data !== loc.data) {
            const diffs = diffCharacterForNotifications(loc.data, rem.data, rem.name);
            diffs.forEach((d) => {
              const n = addPlayerNotif({ charId: id, charName: d.charName, kind: "gm", summary: d.summary });
              if (n) newNotifs.push(n);
            });
          }
          roster.chars[id] = Object.assign({}, rem, { copiedFrom: loc.copiedFrom || "" });
          anyChanged = true;
          if (activeId === id) {
            activeChanged = true;
            lastKnownActiveUpdatedAt = rem.updatedAt || lastKnownActiveUpdatedAt;
            setTabBaseSnapshot(id, rem.data);
          }
        } else if ((loc.updatedAt || 0) > rem.updatedAt || loc.dirty) {
          toPush.push(id);
        } else if (!loc.syncedUpdatedAt) {
          loc.syncedUpdatedAt = rem.updatedAt;
          if (!loc.baseData) loc.baseData = rem.data;
        }
      });

      const remoteNames = new Set(remoteDocs.map((r) => String(r.name || "").trim().toLowerCase()).filter(Boolean));
      const remoteFps = new Map();
      remoteDocs.forEach((r) => {
        remoteFps.set(charContentFingerprint(r.data), r);
      });
      const prevSyncedSameUser = roster.syncedUid === user.uid;
      let projectedCount = remoteDocs.length;
      const dropLocalAndSwitch = (locId, replacementId = "") => {
        delete roster.chars[locId];
        anyChanged = true;
        if (activeId === locId) {
          const targetId = replacementId
            || (remoteDocs.length ? remoteDocs.slice().sort((a, b) => b.updatedAt - a.updatedAt)[0].id : null);
          if (targetId) {
            roster.activeId = targetId;
            setTabActiveCharId(targetId);
            lastKnownActiveUpdatedAt = roster.chars[targetId]?.updatedAt || 0;
            activeChanged = true;
          }
        }
      };

      Object.values(roster.chars).forEach((loc) => {
        if (!remoteById.has(loc.id)) {
          if (loc.deleted) {
            delete roster.chars[loc.id];
            return;
          }
          // 1. Never push untouched auto-boot blank placeholder characters to cloud
          //    (but ALWAYS preserve and upload characters explicitly created by the user!)
          if (isBlankCharacterEntry(loc) && !loc.userCreated && !(loc.syncedUpdatedAt > 0)) {
            if (remoteDocs.length) dropLocalAndSwitch(loc.id);
            return;
          }
          // 2. Different account's cached character -> never cross-contaminate into this user's cloud!
          if (loc.ownerUid && loc.ownerUid !== user.uid) {
            dropLocalAndSwitch(loc.id);
            return;
          }
          // 3. Previously synced character that is now GONE from cloud -> another device deleted it!
          //    NEVER resurrect it into Firebase! (Stash dirty local edits in Conflict Stash instead.)
          const wasPreviouslySynced = (loc.syncedUpdatedAt || 0) > 0
            || (!loc.createdLocallyAt && !loc.userCreated && (prevSyncedSameUser || loc.ownerUid === user.uid || !loc.dirty));
          if (wasPreviouslySynced) {
            if (loc.dirty) {
              const c = pushSyncConflict({
                charId: loc.id, name: loc.name, species: loc.species, career: loc.career,
                data: loc.data, updatedAt: loc.updatedAt,
                reason: "Character was deleted on another device — your unsynced local edits were stashed instead of re-creating a duplicate.",
              });
              if (c) newConflicts.push(c);
            }
            dropLocalAndSwitch(loc.id);
            return;
          }
          // 4. Exact content duplicate of an existing cloud character -> merge silently onto cloud ID
          //    (skip for explicitly user-created blank characters or intentional user copies!)
          const fpMatch = (!loc.copiedFrom && (!loc.userCreated || !isBlankCharacterEntry(loc)))
            ? remoteFps.get(charContentFingerprint(loc.data))
            : null;
          if (fpMatch) {
            dropLocalAndSwitch(loc.id, fpMatch.id);
            return;
          }
          // 5. Name collision with an existing cloud character OR exceeds 10-character cap -> stash instead of duplicating!
          const locNameKey = String(loc.name || "").trim().toLowerCase();
          const collidesName = remoteDocs.length > 0 && locNameKey && remoteNames.has(locNameKey);
          const overflowsCap = remoteDocs.length > 0 && projectedCount >= MAX_CHARS_PER_ACCOUNT;
          if (collidesName || overflowsCap) {
            const c = pushSyncConflict({
              charId: loc.id, name: loc.name, species: loc.species, career: loc.career,
              data: loc.data, updatedAt: loc.updatedAt,
              reason: overflowsCap
                ? `Local character stashed to avoid exceeding the ${MAX_CHARS_PER_ACCOUNT}-character cloud limit.`
                : `Local browser character "${loc.name}" stashed to avoid duplicating your cloud character.`,
            });
            if (c) newConflicts.push(c);
            dropLocalAndSwitch(loc.id);
            return;
          }
          projectedCount += 1;
          toPush.push(loc.id);
        }
      });

      // Only replace an untouched boot placeholder (never replace a user-created or dirty character)
      const activeEntry = activeId ? roster.chars[activeId] : null;
      if (activeEntry && isBlankCharacterEntry(activeEntry) && !activeEntry.userCreated && remoteDocs.length) {
        const newestRemote = remoteDocs.slice().sort((a, b) => b.updatedAt - a.updatedAt)[0];
        if (newestRemote && newestRemote.id !== activeId) {
          delete roster.chars[activeId];
          const idx = toPush.indexOf(activeId);
          if (idx >= 0) toPush.splice(idx, 1);
          roster.activeId = newestRemote.id;
          setTabActiveCharId(newestRemote.id);
          lastKnownActiveUpdatedAt = newestRemote.updatedAt || 0;
          activeChanged = true;
        }
      }

      roster.syncedUid = user.uid;
      roster.lastSyncAt = Date.now();
      saveRoster(roster);
      initialSyncCompletedUid = user.uid;

      const uniquePush = [...new Set(toPush)].filter((id) => !!roster.chars[id]);
      for (const id of uniquePush) {
        await pushSingleUserChar(id);
      }

      await syncPlayerCampaigns().catch(() => {});

      if (newConflicts.length) {
        syncState.status = "conflict";
        syncState.lastSync = Date.now();
        syncState.message = "Sync conflict stashed — review in Account";
      } else {
        syncState.status = "synced";
        syncState.lastSync = Date.now();
        syncState.message = "";
      }

      if (newConflicts.length && typeof window !== "undefined" && typeof window.__onSyncConflicts === "function") {
        window.__onSyncConflicts(newConflicts);
      }
      if (newNotifs.length && typeof window !== "undefined" && typeof window.__onPlayerNotifications === "function") {
        window.__onPlayerNotifications(newNotifs);
      }

      if (activeChanged && typeof onActiveUpdated === "function") {
        const updated = rosterLoadStateById(rosterActiveId());
        if (updated) onActiveUpdated(updated);
      } else if (anyChanged && typeof onAnyUpdated === "function") {
        onAnyUpdated();
      }
    } catch (err) {
      syncState.status = navigator.onLine === false ? "offline" : "error";
      syncState.message = navigator.onLine === false ? "Offline — saved locally" : `Sync error (${err.message || err})`;
    }
    updateSyncUiOnly();
  })();
  try {
    return await syncInFlightPromise;
  } finally {
    syncInFlightPromise = null;
  }
}

/* ---------- Live Read-Only Character View Sharing (/shares/{shareId}) ---------- */
function buildShareUrl(shareId) {
  const cleanId = encodeURIComponent(String(shareId || ""));
  if (typeof window !== "undefined" && window.location && /^https?:$/.test(window.location.protocol) && !window.AndroidBridge) {
    return `${window.location.origin}${window.location.pathname}?share=${cleanId}`;
  }
  return `${SHARE_PUBLIC_BASE_URL}?share=${cleanId}`;
}

function getShareIdFromLocation() {
  try {
    if (typeof window === "undefined" || !window.location || !window.location.search) return "";
    const params = new URLSearchParams(window.location.search);
    const id = String(params.get("share") || "").trim();
    return /^shr_[a-zA-Z0-9_-]{12,24}$/.test(id) ? id : "";
  } catch { return ""; }
}

function sanitizeStateForShare(stateObj) {
  const st = migrateState(Object.assign(newState(), JSON.parse(JSON.stringify(stateObj || {}))));
  st.shareOwnerUid = "";
  return st;
}

function randomShareId() {
  const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-";
  const len = 20;
  const bytes = new Uint8Array(len);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < len; i++) bytes[i] = Math.floor(Math.random() * 256);
  let out = "shr_";
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] & 63];
  return out;
}

async function publishCharacterShare({ charId, stateObj, existingShareId = "" }) {
  const user = getAuthUser();
  if (!user) throw new Error("Sign in first to share a live character view.");
  const cleanCharId = /^[a-zA-Z0-9_-]{8,40}$/.test(String(charId || "")) ? String(charId) : randomId("ch_", 12);
  let shareId = /^shr_[a-zA-Z0-9_-]{12,24}$/.test(String(existingShareId || "")) ? String(existingShareId) : randomShareId();
  const cleanState = sanitizeStateForShare(stateObj);
  cleanState.shareId = shareId;
  const sum = charSummaryFromState(cleanState);
  const now = Date.now();
  const buildPayload = (sid) => {
    cleanState.shareId = sid;
    return toShareDoc({
      ownerUid: user.uid,
      charId: cleanCharId,
      ...sum,
      updatedAt: now,
      data: JSON.stringify(cleanState),
    });
  };
  let url = `${FIRESTORE_ROOT}/shares/${encodeURIComponent(shareId)}?key=${FIREBASE_API_KEY}`;
  let res = await authFetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(buildPayload(shareId)),
  });
  if (res.status === 403 && existingShareId) {
    // Existing shareId belonged to a different owner — mint a fresh shareId owned by current user
    shareId = randomShareId();
    url = `${FIRESTORE_ROOT}/shares/${encodeURIComponent(shareId)}?key=${FIREBASE_API_KEY}`;
    res = await authFetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildPayload(shareId)),
    });
  }
  if (!res.ok) throw new Error(`Could not publish share link (HTTP ${res.status})`);
  return { shareId, ownerUid: user.uid, url: buildShareUrl(shareId), updatedAt: now };
}

async function revokeCharacterShare(shareId) {
  const user = getAuthUser();
  if (!user) throw new Error("Sign in first to revoke a share link.");
  const cleanId = String(shareId || "").trim();
  if (!/^shr_[a-zA-Z0-9_-]{12,24}$/.test(cleanId)) return;
  const url = `${FIRESTORE_ROOT}/shares/${encodeURIComponent(cleanId)}?key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`Could not revoke share link (HTTP ${res.status})`);
}

async function fetchCharacterShare(shareId) {
  const cleanId = String(shareId || "").trim();
  if (!/^shr_[a-zA-Z0-9_-]{12,24}$/.test(cleanId)) throw new Error("Invalid share link.");
  if (typeof fetch !== "function") throw new Error("Network fetch is unavailable.");
  const url = `${FIRESTORE_ROOT}/shares/${encodeURIComponent(cleanId)}?key=${FIREBASE_API_KEY}`;
  const res = await fetch(url);
  if (res.status === 404) throw new Error("This shared character link was not found or has been revoked.");
  if (!res.ok) throw new Error(`Could not load shared character (HTTP ${res.status})`);
  const doc = fromShareDoc(await res.json());
  if (!doc) throw new Error("Malformed shared character data.");
  const state = migrateState(Object.assign(newState(), JSON.parse(doc.data)));
  state.shareId = cleanId;
  state.shareOwnerUid = "";
  return { ...doc, state };
}

async function syncLiveShareIfOwned(charId, rawDataJson) {
  const user = getAuthUser();
  if (!user || !rawDataJson) return;
  let parsed;
  try { parsed = JSON.parse(rawDataJson); } catch { return; }
  const sid = typeof parsed?.shareId === "string" ? parsed.shareId : "";
  if (!/^shr_[a-zA-Z0-9_-]{12,24}$/.test(sid)) return;
  if (parsed.shareOwnerUid !== user.uid) return;
  await publishCharacterShare({ charId, stateObj: parsed, existingShareId: sid });
}

/* ---------- Player Joined Campaigns & Pending Join Requests ---------- */
function loadPlayerJoinedCampaigns() {
  try {
    const raw = JSON.parse(safeLocalGet(JOINED_CMPS_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}
function savePlayerJoinedCampaigns(list) {
  safeLocalSet(JOINED_CMPS_KEY, JSON.stringify(Array.isArray(list) ? list : []));
}
function loadPlayerPendingJoins() {
  try {
    const raw = JSON.parse(safeLocalGet(PENDING_JOINS_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}
function savePlayerPendingJoins(list) {
  safeLocalSet(PENDING_JOINS_KEY, JSON.stringify(Array.isArray(list) ? list : []));
}

function releaseLocalRosterCharFromCampaign(charId) {
  const roster = loadRoster();
  const entry = roster.chars[charId];
  if (!entry || entry.deleted) return false;
  let changed = false;
  if (entry.campaignId) {
    entry.campaignId = "";
    changed = true;
  }
  try {
    const st = migrateState(Object.assign(newState(), JSON.parse(entry.data || "{}")));
    if (typeof releaseCharacterFromCampaignConstraints === "function" && releaseCharacterFromCampaignConstraints(st)) {
      entry.data = JSON.stringify(st);
      changed = true;
    }
  } catch { /* ignore malformed local data */ }
  if (!changed) return false;
  entry.updatedAt = Date.now();
  entry.dirty = true;
  saveRoster(roster);
  if (rosterActiveId() === charId) {
    safeLocalSet("dkl-character-v1", entry.data);
    if (typeof window !== "undefined" && typeof window.__onLocalRosterActiveUpdated === "function") {
      window.__onLocalRosterActiveUpdated(charId, entry.data);
    }
  }
  return true;
}

async function syncPlayerCampaigns() {
  const user = getAuthUser();
  if (!user) return [];
  const prevJoined = loadPlayerJoinedCampaigns();
  const prevJoinedMap = new Map(prevJoined.map((j) => [j.campaignId, j]));
  const cmps = await runCampaignsQuery("memberUids", user.uid);
  const out = [];
  const cmpNotifs = [];
  for (const c of cmps) {
    let mem = null;
    try {
      const mRes = await authFetch(`${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(c.id)}/members/${encodeURIComponent(user.uid)}?key=${FIREBASE_API_KEY}`);
      if (mRes.ok) mem = fromMemberDoc(await mRes.json());
    } catch { /* ignore */ }
    const partyCards = await fetchCampaignPartyCards(c.id);
    const prevJ = prevJoinedMap.get(c.id);
    const nextLocks = mem?.setupLocks || {};
    const nextReqs = mem?.unlockRequests || {};
    if (prevJ) {
      const prevLocks = prevJ.setupLocks || {};
      const prevReqs = prevJ.unlockRequests || {};
      const rosterSnap = loadRoster();
      Object.keys(nextLocks).forEach((cid) => {
        if (prevLocks[cid]?.locked !== nextLocks[cid]?.locked) {
          const chName = rosterSnap.chars[cid]?.name || "Character";
          const n = addPlayerNotif({
            charId: cid,
            charName: chName,
            kind: "gm",
            summary: nextLocks[cid]?.locked ? `GM locked Setup for ${chName}` : `GM unlocked Setup for ${chName}`,
          });
          if (n) cmpNotifs.push(n);
        }
      });
      Object.keys(nextReqs).forEach((cid) => {
        if (nextReqs[cid]?.status === "denied" && prevReqs[cid]?.status !== "denied") {
          const chName = rosterSnap.chars[cid]?.name || "Character";
          const n = addPlayerNotif({
            charId: cid,
            charName: chName,
            kind: "gm",
            summary: `GM declined Setup unlock request for ${chName}`,
          });
          if (n) cmpNotifs.push(n);
        }
      });
      if (!!prevJ.allowIndividualAdv !== !!c.allowIndividualAdv) {
        const n = addPlayerNotif({
          charId: (mem?.charIds || [])[0] || "",
          charName: c.name,
          kind: "gm",
          summary: c.allowIndividualAdv
            ? `GM enabled +1 Individual Advances (Appendix II) in ${c.name}`
            : `GM disabled +1 Individual Advances in ${c.name} (standard +5)`,
        });
        if (n) cmpNotifs.push(n);
      }
    }
    out.push({
      campaignId: c.id,
      name: c.name,
      gmName: c.gmName,
      inviteCode: c.inviteCode,
      allowIndividualAdv: !!c.allowIndividualAdv,
      charIds: mem?.charIds || [],
      playerLabel: mem?.playerLabel || user.displayName || "",
      setupLocks: nextLocks,
      unlockRequests: nextReqs,
      partyCards,
    });
  }
  savePlayerJoinedCampaigns(out);

  // Reconcile pending join requests (auto-link character if GM approved; surface declines)
  const joinedMap = new Map(out.map((j) => [j.campaignId, j]));
  const prevPending = loadPlayerPendingJoins();
  const nextPending = [];
  const toLinkAfterApproval = [];
  for (const pj of prevPending) {
    if (!pj || !pj.campaignId) continue;
    const approvedCmp = joinedMap.get(pj.campaignId);
    if (approvedCmp) {
      if (pj.charId && approvedCmp.charIds.includes(pj.charId)) {
        toLinkAfterApproval.push({ charId: pj.charId, campaignId: pj.campaignId });
      }
      const n = addPlayerNotif({
        charId: pj.charId || "",
        charName: pj.charName || "",
        kind: "gm",
        summary: `GM approved your join request for "${approvedCmp.name || pj.campaignName || "Campaign"}"!`,
      });
      if (n) cmpNotifs.push(n);
      continue;
    }
    try {
      const rUrl = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(pj.campaignId)}/joinRequests/${encodeURIComponent(user.uid)}?key=${FIREBASE_API_KEY}`;
      const rRes = await authFetch(rUrl);
      if (rRes.ok) {
        const doc = fromJoinRequestDoc(await rRes.json());
        if (doc) {
          if (doc.status === "denied" && pj.status !== "denied") {
            const n = addPlayerNotif({
              charId: pj.charId || "",
              charName: pj.charName || "",
              kind: "gm",
              summary: `GM declined join request for "${pj.campaignName || "Campaign"}"${doc.deniedReason ? `: ${doc.deniedReason}` : ""}`,
            });
            if (n) cmpNotifs.push(n);
          }
          nextPending.push({
            ...pj,
            status: doc.status,
            deniedReason: doc.deniedReason || "",
            updatedAt: doc.updatedAt || Date.now(),
          });
        }
      } else if (rRes.status !== 404) {
        nextPending.push(pj);
      }
    } catch {
      nextPending.push(pj);
    }
  }
  savePlayerPendingJoins(nextPending);
  for (const item of toLinkAfterApproval) {
    await setSingleCharacterCampaignId(item.charId, item.campaignId).catch(() => {});
    // Also ensure partyCard exists right after approval
    const joinedObj = joinedMap.get(item.campaignId);
    const r = loadRoster();
    const ce = r.chars[item.charId];
    if (joinedObj && ce?.data) {
      try {
        const card = buildPartyCardFromState({
          charId: item.charId,
          ownerUid: user.uid,
          playerLabel: joinedObj.playerLabel || user.displayName || user.email?.split("@")[0] || "Player",
          stateObj: JSON.parse(ce.data),
        });
        if (card) upsertPartyCard(item.campaignId, card).catch(() => {});
      } catch { /* ignore */ }
    }
  }
  if (cmpNotifs.length && typeof window !== "undefined" && typeof window.__onPlayerNotifications === "function") {
    window.__onPlayerNotifications(cmpNotifs);
  }

  // Also ensure any approved member charIds are linked locally, and release any character removed/kicked from a campaign
  const activeApprovedLinks = new Map();
  out.forEach((j) => {
    (j.charIds || []).forEach((cid) => activeApprovedLinks.set(cid, j.campaignId));
  });
  const pendingCharCmps = new Map();
  nextPending.forEach((pj) => {
    if (pj.status === "pending" && pj.charId) pendingCharCmps.set(pj.charId, pj.campaignId);
  });
  const roster = loadRoster();
  const toPushReleased = [];
  Object.values(roster.chars).forEach((entry) => {
    if (!entry || entry.deleted) return;
    const approvedCid = activeApprovedLinks.get(entry.id) || "";
    if (approvedCid) {
      if (entry.campaignId !== approvedCid) {
        entry.campaignId = approvedCid;
        entry.updatedAt = Date.now();
        entry.dirty = true;
        toPushReleased.push(entry.id);
      }
      return;
    }
    if (entry.campaignId && pendingCharCmps.get(entry.id) !== entry.campaignId) {
      // Character is no longer in that campaign (kicked/unlinked/campaign deleted) -> release player constraints!
      if (releaseLocalRosterCharFromCampaign(entry.id)) toPushReleased.push(entry.id);
    }
  });
  if (toPushReleased.length) {
    saveRoster(loadRoster());
    for (const cid of [...new Set(toPushReleased)]) {
      await pushSingleUserChar(cid).catch(() => {});
    }
  }
  return out;
}

async function setSingleCharacterCampaignId(charId, campaignId) {
  const roster = loadRoster();
  const entry = charId ? roster.chars[charId] : null;
  if (!entry || entry.deleted) return;
  const nextCid = campaignId || "";
  if ((entry.campaignId || "") === nextCid && !entry.dirty && entry.syncedUpdatedAt) return;
  entry.campaignId = nextCid;
  entry.updatedAt = Date.now();
  entry.dirty = true;
  saveRoster(roster);
  await pushSingleUserChar(charId);
}

async function playerJoinCampaign(rawCode, charId, playerLabel = "", note = "") {
  const user = getAuthUser();
  if (!user) throw new Error("Sign in first to join a campaign.");
  const code = String(rawCode || "").trim().toUpperCase();
  if (!/^[A-Z0-9-]{6,24}$/.test(code)) throw new Error("Enter a valid invite code (e.g. WFRP-4K9M-2X7P).");
  const invRes = await authFetch(`${FIRESTORE_ROOT}/invites/${encodeURIComponent(code)}?key=${FIREBASE_API_KEY}`);
  if (invRes.status === 404) throw new Error("Invite code not found. Check the code with your GM.");
  if (!invRes.ok) throw new Error(`Invite lookup failed (HTTP ${invRes.status})`);
  const inv = fromInviteDoc(await invRes.json());
  if (!inv) throw new Error("Malformed invite document.");

  const cid = inv.campaignId;
  const label = String(playerLabel || user.displayName || user.email?.split("@")[0] || "Player").trim().slice(0, 60);
  const chosenCharId = charId || rosterActiveId() || "";
  if (!chosenCharId) throw new Error("Create a character first before joining a campaign.");
  const now = Date.now();
  const roster = loadRoster();
  const charEntry = roster.chars[chosenCharId];
  const charName = charEntry?.name || "Unnamed";
  const charSpecies = charEntry?.species || "";
  const charCareer = charEntry?.career || "";

  // Check if user is already an approved member of this campaign
  const memberUrl = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cid)}/members/${encodeURIComponent(user.uid)}?key=${FIREBASE_API_KEY}`;
  let existingMember = null;
  try {
    const checkRes = await authFetch(memberUrl);
    if (checkRes.ok) existingMember = fromMemberDoc(await checkRes.json());
  } catch { /* not yet member */ }

  const isSelfGm = inv.gmUid === user.uid;
  if (existingMember || isSelfGm) {
    // Already approved member (or GM adding own character to own campaign) -> link directly
    const prevCmpId = chosenCharId ? (roster.chars[chosenCharId]?.campaignId || "") : "";
    if (prevCmpId && prevCmpId !== cid) {
      await archiveAndUnlinkCharFromPrevCampaign(prevCmpId, user.uid, chosenCharId, label).catch(() => {});
    }
    const nextCharIds = [...new Set([...(existingMember?.charIds || []), chosenCharId])].slice(0, 10);
    const memberPayload = toMemberDoc({
      uid: user.uid,
      playerLabel: label,
      charIds: nextCharIds,
      inviteCode: existingMember ? existingMember.inviteCode : code,
      joinedAt: existingMember ? existingMember.joinedAt : now,
      updatedAt: now,
      setupLocksRaw: existingMember ? existingMember.setupLocksRaw : "",
      unlockRequestsRaw: existingMember ? existingMember.unlockRequestsRaw : "",
    });
    const mRes = await authFetch(memberUrl, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(memberPayload),
    });
    if (!mRes.ok) throw new Error(`Could not register membership (HTTP ${mRes.status})`);
    if (isSelfGm) {
      await patchCampaignWithConcurrency(
        cid,
        (fresh) => {
          if (!(fresh.memberUids || []).includes(user.uid)) fresh.memberUids = [...(fresh.memberUids || []), user.uid];
          const slotKey = `${user.uid}:${chosenCharId}`;
          if (!(fresh.order || []).includes(slotKey) && !(fresh.order || []).includes(user.uid)) {
            fresh.order = [...(fresh.order || []), slotKey];
          }
        },
        { fieldPaths: ["memberUids", "order", "updatedAt"] }
      );
    }
    await setSingleCharacterCampaignId(chosenCharId, cid);
    await syncPlayerCampaigns();
    return { ...inv, status: "joined" };
  }

  // Non-GM player joining a new campaign -> submit a validated Join Request for GM approval (anti-spam: 1 doc per uid)
  const reqUrl = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cid)}/joinRequests/${encodeURIComponent(user.uid)}?key=${FIREBASE_API_KEY}`;
  try {
    const existingReqRes = await authFetch(reqUrl);
    if (existingReqRes.ok) {
      const existingReq = fromJoinRequestDoc(await existingReqRes.json());
      if (existingReq?.status === "pending") {
        throw new Error(`You already have a pending join request for "${inv.name}". Wait for your GM to approve it.`);
      }
      if (existingReq?.status === "denied") {
        throw new Error(`Your join request for "${inv.name}" was declined by the GM${existingReq.deniedReason ? `: "${existingReq.deniedReason}"` : ""}.`);
      }
    }
  } catch (err) {
    if (err && /already have a pending|was declined/.test(err.message)) throw err;
  }

  const reqPayload = toJoinRequestDoc({
    uid: user.uid,
    playerLabel: label,
    charId: chosenCharId,
    charName,
    charSpecies,
    charCareer,
    inviteCode: code,
    note: String(note || "").trim().slice(0, 200),
    status: "pending",
    deniedReason: "",
    createdAt: now,
    updatedAt: now,
  });
  const createRes = await authFetch(reqUrl, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(reqPayload),
  });
  if (createRes.status === 403) {
    throw new Error("Join request could not be submitted (invite code may have changed or you were previously declined).");
  }
  if (!createRes.ok) throw new Error(`Could not submit join request (HTTP ${createRes.status})`);

  // Pre-link campaignId on the chosen character (if not in another campaign) so GM sees the character
  // IMMEDIATELY upon approving the join request without waiting for the player to refresh!
  // (Firestore rules still block GM read until the GM approves & adds uid to memberUids.)
  const prevCmpId = chosenCharId ? (roster.chars[chosenCharId]?.campaignId || "") : "";
  if (chosenCharId && !prevCmpId) {
    await setSingleCharacterCampaignId(chosenCharId, cid).catch(() => {});
  }

  // Pre-mark local pending list so player sees waiting status immediately
  const pendingList = loadPlayerPendingJoins().filter((p) => p.campaignId !== cid);
  pendingList.unshift({
    campaignId: cid,
    campaignName: inv.name,
    gmName: inv.gmName,
    charId: chosenCharId,
    charName,
    inviteCode: code,
    status: "pending",
    deniedReason: "",
    at: now,
  });
  savePlayerPendingJoins(pendingList);
  return { ...inv, status: "pending" };
}

async function playerCancelJoinRequest(campaignId) {
  const user = getAuthUser();
  if (!user || !campaignId) return;
  const reqUrl = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(campaignId)}/joinRequests/${encodeURIComponent(user.uid)}?key=${FIREBASE_API_KEY}`;
  const res = await authFetch(reqUrl, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`Could not cancel join request (HTTP ${res.status})`);
  const prev = loadPlayerPendingJoins().find((p) => p.campaignId === campaignId);
  savePlayerPendingJoins(loadPlayerPendingJoins().filter((p) => p.campaignId !== campaignId));
  if (prev?.charId) {
    const r = loadRoster();
    if (r.chars[prev.charId]?.campaignId === campaignId) {
      await setSingleCharacterCampaignId(prev.charId, "").catch(() => {});
    }
  }
}

function playerDismissPendingJoin(campaignId) {
  savePlayerPendingJoins(loadPlayerPendingJoins().filter((p) => p.campaignId !== campaignId));
}

async function archiveAndUnlinkCharFromPrevCampaign(campaignId, uid, charId, playerLabel = "") {
  const roster = loadRoster();
  const entry = roster.chars[charId];
  if (entry?.data) {
    await writeCampaignArchiveSnapshot(campaignId, {
      ownerUid: uid,
      charId,
      playerLabel,
      data: entry.data,
      reason: "left",
    }).catch(() => {});
  }
  await removeCharFromMemberDoc(campaignId, uid, charId).catch(() => {});
  await deletePartyCard(campaignId, charId).catch(() => {});
  releaseLocalRosterCharFromCampaign(charId);
}

async function removeCharFromMemberDoc(campaignId, uid, charId) {
  const memberUrl = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(campaignId)}/members/${encodeURIComponent(uid)}?key=${FIREBASE_API_KEY}`;
  const getRes = await authFetch(memberUrl);
  if (getRes.status === 404) return;
  if (!getRes.ok) throw new Error(`Could not read member record (HTTP ${getRes.status})`);
  const cur = fromMemberDoc(await getRes.json());
  if (!cur) return;
  const nextIds = (cur.charIds || []).filter((id) => id !== charId);
  if (nextIds.length === (cur.charIds || []).length) return;
  cur.charIds = nextIds;
  cur.updatedAt = Date.now();
  const pRes = await authFetch(memberUrl, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toMemberDoc(cur)),
  });
  if (!pRes.ok) throw new Error(`Could not update member characters (HTTP ${pRes.status})`);
}

async function playerToggleCampaignChar(campaignId, charId, shouldLink) {
  const user = getAuthUser();
  if (!user || !campaignId || !charId) throw new Error("Sign in first.");
  const memberUrl = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(campaignId)}/members/${encodeURIComponent(user.uid)}?key=${FIREBASE_API_KEY}`;
  const getRes = await authFetch(memberUrl);
  if (!getRes.ok) throw new Error(`Could not read membership (HTTP ${getRes.status})`);
  const cur = fromMemberDoc(await getRes.json());
  if (!cur) throw new Error("Membership not found.");

  const label = cur.playerLabel || user.displayName || user.email?.split("@")[0] || "Player";
  if (shouldLink) {
    if ((cur.charIds || []).length >= 10 && !cur.charIds.includes(charId)) {
      throw new Error("Maximum 10 characters per account in one campaign.");
    }
    const roster = loadRoster();
    const prevCmpId = roster.chars[charId]?.campaignId || "";
    if (prevCmpId && prevCmpId !== campaignId) {
      await archiveAndUnlinkCharFromPrevCampaign(prevCmpId, user.uid, charId, label).catch(() => {});
    }
    cur.charIds = [...new Set([...(cur.charIds || []), charId])];
  } else {
    // Archive snapshot permanently for GM BEFORE unlinking, then clear unlock request & release player constraints
    const roster = loadRoster();
    const entry = roster.chars[charId];
    if (entry?.data) {
      await writeCampaignArchiveSnapshot(campaignId, {
        ownerUid: user.uid,
        charId,
        playerLabel: label,
        data: entry.data,
        reason: "left",
      }).catch(() => {});
    }
    cur.charIds = (cur.charIds || []).filter((id) => id !== charId);
    if (cur.unlockRequests && cur.unlockRequests[charId]) {
      const nextReqs = Object.assign({}, cur.unlockRequests);
      delete nextReqs[charId];
      cur.unlockRequests = nextReqs;
      cur.unlockRequestsRaw = Object.keys(nextReqs).length ? JSON.stringify(nextReqs) : "";
    }
  }
  cur.updatedAt = Date.now();
  const pRes = await authFetch(memberUrl, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toMemberDoc(cur)),
  });
  if (!pRes.ok) throw new Error(`Could not update campaign characters (HTTP ${pRes.status})`);
  if (shouldLink) {
    await setSingleCharacterCampaignId(charId, campaignId);
  } else {
    await deletePartyCard(campaignId, charId).catch(() => {});
    releaseLocalRosterCharFromCampaign(charId);
    await pushSingleUserChar(charId);
  }
  await syncPlayerCampaigns();
}

function getPlayerCharCampaignLockInfo(charId) {
  if (!charId) return null;
  const roster = loadRoster();
  const cid = roster.chars[charId]?.campaignId || "";
  if (!cid) return null;
  const joined = loadPlayerJoinedCampaigns();
  const cmp = joined.find((c) => c.campaignId === cid);
  return {
    campaignId: cid,
    campaignName: cmp?.name || "Campaign",
    gmName: cmp?.gmName || "GM",
    allowIndividualAdv: !!cmp?.allowIndividualAdv,
    setupLock: cmp?.setupLocks?.[charId] || null,
    unlockRequest: cmp?.unlockRequests?.[charId] || null,
  };
}

async function playerRequestSetupUnlock(charId, reason) {
  const user = getAuthUser();
  if (!user) throw new Error("Sign in first.");
  const info = getPlayerCharCampaignLockInfo(charId);
  if (!info) throw new Error("Character is not linked to a campaign.");
  const cleanReason = String(reason || "").trim().slice(0, 200);
  if (!cleanReason) throw new Error("Please enter a short reason for your GM.");
  const memberUrl = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(info.campaignId)}/members/${encodeURIComponent(user.uid)}?key=${FIREBASE_API_KEY}`;
  const getRes = await authFetch(memberUrl);
  if (!getRes.ok) throw new Error(`Could not read campaign membership (HTTP ${getRes.status})`);
  const cur = fromMemberDoc(await getRes.json());
  if (!cur) throw new Error("Campaign membership not found.");
  const reqs = Object.assign({}, cur.unlockRequests || {});
  reqs[charId] = { status: "pending", reason: cleanReason, at: Date.now() };
  cur.unlockRequests = reqs;
  cur.unlockRequestsRaw = JSON.stringify(reqs);
  cur.updatedAt = Date.now();
  const pRes = await authFetch(memberUrl, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toMemberDoc(cur)),
  });
  if (!pRes.ok) throw new Error(`Could not send unlock request (HTTP ${pRes.status})`);
  const joined = loadPlayerJoinedCampaigns();
  const hit = joined.find((c) => c.campaignId === info.campaignId);
  if (hit) {
    hit.unlockRequests = reqs;
    savePlayerJoinedCampaigns(joined);
  }
  return reqs[charId];
}

async function playerCancelSetupUnlockRequest(charId) {
  const user = getAuthUser();
  if (!user) throw new Error("Sign in first.");
  const info = getPlayerCharCampaignLockInfo(charId);
  if (!info) return;
  const memberUrl = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(info.campaignId)}/members/${encodeURIComponent(user.uid)}?key=${FIREBASE_API_KEY}`;
  const getRes = await authFetch(memberUrl);
  if (!getRes.ok) throw new Error(`Could not read campaign membership (HTTP ${getRes.status})`);
  const cur = fromMemberDoc(await getRes.json());
  if (!cur) return;
  const reqs = Object.assign({}, cur.unlockRequests || {});
  delete reqs[charId];
  cur.unlockRequests = reqs;
  cur.unlockRequestsRaw = Object.keys(reqs).length ? JSON.stringify(reqs) : "";
  cur.updatedAt = Date.now();
  const pRes = await authFetch(memberUrl, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toMemberDoc(cur)),
  });
  if (!pRes.ok) throw new Error(`Could not cancel unlock request (HTTP ${pRes.status})`);
  const joined = loadPlayerJoinedCampaigns();
  const hit = joined.find((c) => c.campaignId === info.campaignId);
  if (hit) {
    hit.unlockRequests = reqs;
    savePlayerJoinedCampaigns(joined);
  }
}

async function playerLeaveCampaign(campaignId) {
  const user = getAuthUser();
  if (!user || !campaignId) return;
  const roster = loadRoster();
  const joinedEntry = loadPlayerJoinedCampaigns().find((j) => j.campaignId === campaignId);
  const label = joinedEntry?.playerLabel || user.displayName || user.email?.split("@")[0] || "Player";
  const toUnlink = [...new Set([
    ...Object.values(roster.chars).filter((c) => !c.deleted && c.campaignId === campaignId).map((c) => c.id),
    ...(joinedEntry?.charIds || []).filter((cid) => roster.chars[cid] && !roster.chars[cid].deleted),
  ])];

  // 0. Write permanent archived snapshot(s) for GM BEFORE removing self from memberUids!
  for (const cid of toUnlink) {
    const entry = roster.chars[cid];
    if (entry?.data) {
      await writeCampaignArchiveSnapshot(campaignId, {
        ownerUid: user.uid,
        charId: cid,
        playerLabel: label,
        data: entry.data,
        reason: "left",
      }).catch(() => {});
    }
  }

  // 1. Unlink all local characters attached to this campaign & release GM constraints (GM-removed flags, pending requests, setup lock)
  for (const cid of toUnlink) {
    await deletePartyCard(campaignId, cid).catch(() => {});
    releaseLocalRosterCharFromCampaign(cid);
  }
  for (const cid of toUnlink) await pushSingleUserChar(cid);

  // 2. Remove self (uid + any uid:charId slot keys) from campaigns/{id}.memberUids and .order
  const orderRemovals = [{ stringValue: user.uid }];
  toUnlink.forEach((cid) => orderRemovals.push({ stringValue: `${user.uid}:${cid}` }));
  (joinedEntry?.charIds || []).forEach((cid) => {
    const k = `${user.uid}:${cid}`;
    if (!orderRemovals.some((v) => v.stringValue === k)) orderRemovals.push({ stringValue: k });
  });
  orderRemovals.push({ stringValue: `${user.uid}:` });

  const commitUrl = `${FIRESTORE_ROOT}:commit?key=${FIREBASE_API_KEY}`;
  const docPath = `projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/campaigns/${campaignId}`;
  await authFetch(commitUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      writes: [{
        update: { name: docPath, fields: { updatedAt: fsInt(Date.now()) } },
        updateMask: { fieldPaths: ["updatedAt"] },
        updateTransforms: [
          { fieldPath: "memberUids", removeAllFromArray: { values: [{ stringValue: user.uid }] } },
          { fieldPath: "order", removeAllFromArray: { values: orderRemovals } },
        ],
      }],
    }),
  }).catch(() => {});

  // 3. Delete member slot
  await authFetch(`${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(campaignId)}/members/${encodeURIComponent(user.uid)}?key=${FIREBASE_API_KEY}`, {
    method: "DELETE",
  }).catch(() => {});

  await syncPlayerCampaigns().catch(() => {});
}

/* ---------- GM Campaigns (Account-Scoped: Only Creator's / Co-GM's Campaigns) ---------- */
function loadGmCampaigns() {
  const user = getAuthUser();
  if (!user) return [];
  try {
    const raw = JSON.parse(safeLocalGet(GM_CAMPAIGNS_KEY) || "null");
    if (raw && raw.uid === user.uid && Array.isArray(raw.list)) return raw.list;
  } catch { /* ignore */ }
  return [];
}

function saveGmCampaigns(list) {
  const user = getAuthUser();
  if (!user) return;
  safeLocalSet(GM_CAMPAIGNS_KEY, JSON.stringify({ uid: user.uid, list: Array.isArray(list) ? list : [] }));
}

function getActiveGmCampaignId() {
  const id = safeSessionGet(GM_ACTIVE_CMP_KEY) || null;
  const list = loadGmCampaigns();
  if (id && list.some((c) => c.id === id)) return id;
  if (id) safeSessionRemove(GM_ACTIVE_CMP_KEY);
  if (list.length) {
    safeSessionSet(GM_ACTIVE_CMP_KEY, list[0].id);
    return list[0].id;
  }
  return null;
}

function setActiveGmCampaignId(campaignId) {
  if (campaignId) safeSessionSet(GM_ACTIVE_CMP_KEY, campaignId);
  else safeSessionRemove(GM_ACTIVE_CMP_KEY);
}

function getActiveGmCampaign() {
  const id = getActiveGmCampaignId();
  if (!id) return null;
  return loadGmCampaigns().find((c) => c.id === id) || null;
}

function isGmUnlocked() {
  return isSignedIn();
}

async function pushGmSecretsToCloud(cmp) {
  if (!cmp || !isSignedIn()) return false;
  try {
    const payload = JSON.stringify({
      secrets: cmp.secrets || {},
      hiddenTalents: cmp.hiddenTalents || {},
      corruptionData: cmp.corruptionData || {},
      gearData: cmp.gearData || {},
      combatTracker: cmp.combatTracker || { round: 1, turnIdx: 0, npcs: [] },
    });
    const url = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/gmSecrets/state?key=${FIREBASE_API_KEY}`;
    const res = await authFetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fields: {
          updatedAt: fsInt(Date.now()),
          data: fsStr(payload.slice(0, 100000)),
        },
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    gmHubState.status = "synced";
    gmHubState.lastSync = Date.now();
    gmHubState.error = "";
    return true;
  } catch (err) {
    gmHubState.status = "error";
    gmHubState.error = err.message || String(err);
    return false;
  }
}

function scheduleGmSecretsPush(campaignId) {
  if (!campaignId || !isSignedIn()) return;
  if (gmSecretPushTimers[campaignId]) clearTimeout(gmSecretPushTimers[campaignId]);
  const t = setTimeout(() => {
    delete gmSecretPushTimers[campaignId];
    const cmp = loadGmCampaigns().find((c) => c.id === campaignId);
    if (cmp) pushGmSecretsToCloud(cmp);
  }, 700);
  if (t && typeof t.unref === "function") t.unref();
  gmSecretPushTimers[campaignId] = t;
}

function sanitizeCombatTracker(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const round = Math.max(1, Math.trunc(+r.round || 1));
  const turnIdx = Math.max(0, Math.trunc(+r.turnIdx || 0));
  const npcs = Array.isArray(r.npcs) ? r.npcs.filter((n) => n && typeof n === "object" && n.id && n.name).map((n) => ({
    id: String(n.id),
    name: String(n.name).slice(0, 80),
    init: Math.max(0, Math.min(200, Math.trunc(+n.init || 0))),
    maxW: Math.max(1, Math.min(999, Math.trunc(+n.maxW || 1))),
    curW: Math.max(0, Math.min(Math.max(1, Math.min(999, Math.trunc(+n.maxW || 1))), Math.trunc(n.curW == null ? (+n.maxW || 1) : +n.curW))),
    tb: Math.max(0, Math.min(50, Math.trunc(+n.tb || 0))),
    note: String(n.note || "").slice(0, 140),
    conds: n.conds && typeof n.conds === "object" ? Object.assign({}, n.conds) : {},
  })) : [];
  return { round, turnIdx, npcs };
}

async function fetchGmSecrets(campaignId) {
  const empty = () => ({ secrets: {}, hiddenTalents: {}, corruptionData: {}, gearData: {}, combatTracker: sanitizeCombatTracker(null) });
  try {
    const url = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(campaignId)}/gmSecrets/state?key=${FIREBASE_API_KEY}`;
    const res = await authFetch(url);
    if (!res.ok) return empty();
    const doc = await res.json();
    const parsed = JSON.parse(doc?.fields?.data?.stringValue || "{}");
    return {
      secrets: parsed.secrets && typeof parsed.secrets === "object" ? parsed.secrets : {},
      hiddenTalents: parsed.hiddenTalents && typeof parsed.hiddenTalents === "object" ? parsed.hiddenTalents : {},
      corruptionData: parsed.corruptionData && typeof parsed.corruptionData === "object" ? parsed.corruptionData : {},
      gearData: parsed.gearData && typeof parsed.gearData === "object" ? parsed.gearData : {},
      combatTracker: sanitizeCombatTracker(parsed.combatTracker),
    };
  } catch {
    return empty();
  }
}

async function fetchCampaignJoinRequests(campaignId) {
  try {
    const url = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(campaignId)}/joinRequests?pageSize=50&key=${FIREBASE_API_KEY}`;
    const res = await authFetch(url);
    if (!res.ok) return [];
    const body = await res.json();
    return (body.documents || [])
      .map(fromJoinRequestDoc)
      .filter(Boolean)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch {
    return [];
  }
}

async function fetchCampaignArchives(campaignId) {
  try {
    const url = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(campaignId)}/archives?pageSize=50&key=${FIREBASE_API_KEY}`;
    const res = await authFetch(url);
    if (!res.ok) return [];
    const body = await res.json();
    return (body.documents || [])
      .map(fromArchiveDoc)
      .filter(Boolean)
      .sort((a, b) => (b.archivedAt || 0) - (a.archivedAt || 0));
  } catch {
    return [];
  }
}

async function fetchCampaignMembersWithChars(cmp, { prevParty = null, existingArchives = null } = {}) {
  const url = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/members?pageSize=50&key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  const rawMembers = (body.documents || []).map(fromMemberDoc).filter(Boolean);

  // Expand each member's linked charIds into individual character slots (supports multiple characters per account!)
  const expanded = [];
  rawMembers.forEach((m) => {
    const ids = Array.isArray(m.charIds) && m.charIds.length ? m.charIds : [""];
    ids.forEach((cid) => {
      expanded.push({
        slotId: `${m.uid}:${cid}`,
        uid: m.uid,
        memberUid: m.uid,
        playerLabel: m.playerLabel,
        charId: cid,
        selectedCharId: cid || null,
        inviteCode: m.inviteCode,
        joinedAt: m.joinedAt,
        updatedAt: m.updatedAt,
        setupLock: (m.setupLocks && m.setupLocks[cid]) || null,
        unlockRequest: (m.unlockRequests && m.unlockRequests[cid]) || null,
        chars: [],
      });
    });
  });

  // Sort by cmp.order: prefer exact slotId (`uid:charId`), fall back to `uid` position, then join order
  const orderArr = Array.isArray(cmp.order) ? cmp.order : [];
  const rankOf = (slot) => {
    const exact = orderArr.indexOf(slot.slotId);
    if (exact >= 0) return exact * 100;
    const byUid = orderArr.indexOf(slot.uid);
    if (byUid >= 0) return byUid * 100 + 50;
    return 100000;
  };
  const ordered = expanded.map((s, idx) => ({ s, idx })).sort((a, b) => (rankOf(a.s) - rankOf(b.s)) || (a.idx - b.idx)).map((x) => x.s);
  const prevBySlot = new Map((Array.isArray(prevParty) ? prevParty : []).map((s) => [s.slotId, s]));
  const archivedCharIds = new Set((Array.isArray(existingArchives) ? existingArchives : []).map((a) => a.charId));
  let autoArchivedAny = false;

  await Promise.all(ordered.map(async (slot) => {
    slot.chars = [];
    if (!slot.charId) {
      slot.status = "synced";
      slot.lastSync = Date.now();
      slot.error = "";
      return;
    }
    try {
      const cUrl = `${userCharsBaseUrl(slot.uid)}/${encodeURIComponent(slot.charId)}?key=${FIREBASE_API_KEY}`;
      const cRes = await authFetch(cUrl);
      if (cRes.status === 404 || cRes.status === 403) {
        const prevSlot = prevBySlot.get(slot.slotId);
        const cachedData = prevSlot?.chars?.[0]?.data;
        slot.chars = [];
        slot.status = "error";
        slot.error = cRes.status === 403
          ? (cachedData ? "Player unlinked this character" : "Waiting for player's app to sync character…")
          : "Character deleted or not found";
        // Fallback auto-archive from GM's last known snapshot if player deleted/unlinked on an older app
        if (cachedData && !archivedCharIds.has(slot.charId)) {
          const ok = await writeCampaignArchiveSnapshot(cmp.id, {
            ownerUid: slot.uid,
            charId: slot.charId,
            playerLabel: slot.playerLabel || prevSlot.playerLabel || "",
            data: cachedData,
            reason: cRes.status === 404 ? "deleted" : "left",
          }).catch(() => false);
          if (ok) {
            archivedCharIds.add(slot.charId);
            autoArchivedAny = true;
          }
        }
        return;
      }
      if (!cRes.ok) throw new Error(`HTTP ${cRes.status}`);
      const ch = fromUserCharDoc(await cRes.json());
      slot.chars = ch ? [ch] : [];
      slot.selectedCharId = ch ? ch.id : null;
      slot.lastSync = Date.now();
      slot.status = "synced";
      slot.error = "";
      if (ch?.data) {
        try {
          const card = buildPartyCardFromState({
            charId: ch.id,
            ownerUid: slot.uid,
            playerLabel: slot.playerLabel || "",
            stateObj: JSON.parse(ch.data),
          });
          if (card) upsertPartyCard(cmp.id, card).catch(() => {});
        } catch { /* ignore */ }
      }
    } catch (err) {
      slot.status = "error";
      slot.error = err.message || String(err);
    }
  }));
  ordered._autoArchivedAny = autoArchivedAny;
  return ordered;
}

async function syncGmCampaignsFromCloud() {
  const user = getAuthUser();
  if (!user || typeof fetch !== "function") return false;
  gmHubState.status = "syncing";
  gmHubState.error = "";
  gmHubState.activeInvalidated = false;
  const prevActiveId = safeSessionGet(GM_ACTIVE_CMP_KEY) || null;
  try {
    const remoteCmps = await runCampaignsQuery("gmUids", user.uid);
    const prevList = loadGmCampaigns();
    const prevById = new Map(prevList.map((c) => [c.id, c]));
    const nextList = [];

    for (const rem of remoteCmps) {
      const prev = prevById.get(rem.id);
      const sec = await fetchGmSecrets(rem.id);
      nextList.push(Object.assign({}, rem, {
        party: prev?.party || [],
        joinRequests: prev?.joinRequests || [],
        archives: prev?.archives || [],
        secrets: sec.secrets,
        hiddenTalents: sec.hiddenTalents,
        corruptionData: sec.corruptionData,
        gearData: sec.gearData,
        combatTracker: sec.combatTracker,
      }));
    }
    nextList.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
    saveGmCampaigns(nextList);

    const prevStillExists = !!prevActiveId && nextList.some((c) => c.id === prevActiveId);
    const activeInvalidated = !!prevActiveId && !prevStillExists;
    if (activeInvalidated) {
      setActiveGmCampaignId(nextList.length === 1 ? nextList[0].id : null);
    } else if (!prevActiveId && nextList.length === 1) {
      setActiveGmCampaignId(nextList[0].id);
    }
    gmHubState.activeInvalidated = activeInvalidated;

    const active = (activeInvalidated && nextList.length !== 1) ? null : getActiveGmCampaign();
    if (active) {
      const [joinRequests, archivesInitial] = await Promise.all([
        fetchCampaignJoinRequests(active.id),
        fetchCampaignArchives(active.id),
      ]);
      const party = await fetchCampaignMembersWithChars(active, { prevParty: active.party, existingArchives: archivesInitial });
      const archives = party._autoArchivedAny ? await fetchCampaignArchives(active.id) : archivesInitial;
      updateActiveGmCampaign((c) => {
        c.party = party;
        c.joinRequests = joinRequests;
        c.archives = archives;
      }, { syncSecrets: false });
    }
    gmHubState.status = "synced";
    gmHubState.verified = true;
    gmHubState.lastSync = Date.now();
    gmHubState.error = "";
    return true;
  } catch (err) {
    gmHubState.status = navigator.onLine === false ? "offline" : "error";
    gmHubState.error = err.message || String(err);
    return false;
  }
}

async function createGmCampaign(name, gmName = "") {
  const user = getAuthUser();
  if (!user) throw new Error("Sign in first to create a campaign.");
  const cleanName = String(name || "").trim().slice(0, 80);
  if (!cleanName) throw new Error("Enter a campaign name.");
  const list = loadGmCampaigns();
  if (list.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new Error(`You already have a campaign named "${cleanName}".`);
  }
  const id = randomId("cmp_", 10);
  const inviteCode = generateInviteCode();
  const now = Date.now();
  const cleanGmName = String(gmName || user.displayName || user.email?.split("@")[0] || "GM").trim().slice(0, 60);
  const cmp = {
    id,
    name: cleanName,
    gmUid: user.uid,
    gmUids: [user.uid],
    gmName: cleanGmName,
    inviteCode,
    memberUids: [],
    order: [],
    allowIndividualAdv: false,
    createdAt: now,
    updatedAt: now,
    party: [],
    joinRequests: [],
    archives: [],
    secrets: {},
    hiddenTalents: {},
    corruptionData: {},
    gearData: {},
    combatTracker: sanitizeCombatTracker(null),
  };

  // 1. Create /campaigns/{id}
  const cmpRes = await authFetch(`${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(id)}?key=${FIREBASE_API_KEY}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toCampaignDoc(cmp)),
  });
  if (!cmpRes.ok) throw new Error(`Failed to create campaign (HTTP ${cmpRes.status})`);

  // 2. Create /invites/{inviteCode}
  const invRes = await authFetch(`${FIRESTORE_ROOT}/invites/${encodeURIComponent(inviteCode)}?key=${FIREBASE_API_KEY}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toInviteDoc({ campaignId: id, name: cleanName, gmName: cleanGmName, gmUid: user.uid, createdAt: now })),
  });
  if (!invRes.ok) throw new Error(`Campaign created, but invite creation failed (HTTP ${invRes.status})`);

  list.unshift(cmp);
  saveGmCampaigns(list);
  setActiveGmCampaignId(id);
  return cmp;
}

async function patchCampaignWithConcurrency(campaignId, mutator, { fieldPaths = null, maxRetries = 3 } = {}) {
  const baseUrl = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(campaignId)}`;
  let lastErr = null;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const getRes = await authFetch(`${baseUrl}?key=${FIREBASE_API_KEY}`);
    if (!getRes.ok) throw new Error(`Could not load latest campaign state (HTTP ${getRes.status})`);
    const rawDoc = await getRes.json();
    const fresh = fromCampaignDoc(rawDoc);
    if (!fresh) throw new Error("Campaign document is malformed.");
    const updateTime = String(rawDoc.updateTime || fresh._updateTime || "");
    const before = Object.assign({}, fresh);
    mutator(fresh, before);
    fresh.updatedAt = Date.now();
    const docBody = toCampaignDoc(fresh);
    const params = [`key=${FIREBASE_API_KEY}`];
    if (updateTime) params.push(`currentDocument.updateTime=${encodeURIComponent(updateTime)}`);
    if (Array.isArray(fieldPaths) && fieldPaths.length) {
      fieldPaths.forEach((fp) => params.push(`updateMask.fieldPaths=${encodeURIComponent(fp)}`));
      const masked = {};
      fieldPaths.forEach((fp) => {
        if (Object.prototype.hasOwnProperty.call(docBody.fields, fp)) masked[fp] = docBody.fields[fp];
      });
      docBody.fields = masked;
    }
    const pRes = await authFetch(`${baseUrl}?${params.join("&")}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(docBody),
    });
    if (pRes.ok) {
      const saved = fromCampaignDoc(await pRes.json()) || fresh;
      return { saved, before };
    }
    if (pRes.status === 400 || pRes.status === 409) {
      // Concurrent write (e.g. player joined simultaneously) — re-fetch and retry cleanly
      lastErr = new Error(`Campaign changed concurrently (HTTP ${pRes.status})`);
      continue;
    }
    throw new Error(`Failed to save campaign (HTTP ${pRes.status})`);
  }
  throw lastErr || new Error("Campaign save conflicted with another update. Please try again.");
}

async function regenerateGmInviteCode(campaignId) {
  const list = loadGmCampaigns();
  const cmp = list.find((c) => c.id === campaignId);
  if (!cmp) throw new Error("Campaign not found.");
  const newCode = generateInviteCode();
  const { saved, before } = await patchCampaignWithConcurrency(
    cmp.id,
    (fresh) => { fresh.inviteCode = newCode; },
    { fieldPaths: ["inviteCode", "updatedAt"] }
  );
  const oldCode = before.inviteCode || cmp.inviteCode;

  const invRes = await authFetch(`${FIRESTORE_ROOT}/invites/${encodeURIComponent(newCode)}?key=${FIREBASE_API_KEY}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toInviteDoc({ campaignId: saved.id, name: saved.name, gmName: saved.gmName, gmUid: saved.gmUid, createdAt: saved.updatedAt })),
  });
  if (!invRes.ok) throw new Error(`Invite code updated on campaign, but invite lookup failed (HTTP ${invRes.status})`);
  if (oldCode && oldCode !== newCode) {
    const delRes = await authFetch(`${FIRESTORE_ROOT}/invites/${encodeURIComponent(oldCode)}?key=${FIREBASE_API_KEY}`, { method: "DELETE" });
    if (!delRes.ok && delRes.status !== 404) {
      throw new Error(`New invite created, but could not revoke old invite (HTTP ${delRes.status})`);
    }
  }
  const latestList = loadGmCampaigns();
  const target = latestList.find((c) => c.id === campaignId);
  if (target) {
    target.inviteCode = saved.inviteCode;
    target.memberUids = saved.memberUids;
    target.order = saved.order;
    target.updatedAt = saved.updatedAt;
    target._updateTime = saved._updateTime;
    saveGmCampaigns(latestList);
  }
  return newCode;
}

async function setGmCampaignIndividualAdv(campaignId, enabled) {
  const list = loadGmCampaigns();
  const cmp = list.find((c) => c.id === campaignId);
  if (!cmp) throw new Error("Campaign not found.");
  const flag = !!enabled;
  const { saved } = await patchCampaignWithConcurrency(
    cmp.id,
    (fresh) => { fresh.allowIndividualAdv = flag; },
    { fieldPaths: ["allowIndividualAdv", "updatedAt"] }
  );
  const latestList = loadGmCampaigns();
  const target = latestList.find((c) => c.id === campaignId);
  if (target) {
    target.allowIndividualAdv = !!saved.allowIndividualAdv;
    target.updatedAt = saved.updatedAt;
    target._updateTime = saved._updateTime;
    saveGmCampaigns(latestList);
  }
  return !!saved.allowIndividualAdv;
}

async function deleteGmCampaign(campaignId) {
  const list = loadGmCampaigns();
  const cmp = list.find((c) => c.id === campaignId);
  if (cmp) {
    // Delete gmSecrets, invite, members, then campaign doc
    await authFetch(`${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/gmSecrets/state?key=${FIREBASE_API_KEY}`, { method: "DELETE" }).catch(() => {});
    if (cmp.inviteCode) {
      await authFetch(`${FIRESTORE_ROOT}/invites/${encodeURIComponent(cmp.inviteCode)}?key=${FIREBASE_API_KEY}`, { method: "DELETE" }).catch(() => {});
    }
    for (const mUid of (cmp.memberUids || [])) {
      await authFetch(`${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/members/${encodeURIComponent(mUid)}?key=${FIREBASE_API_KEY}`, { method: "DELETE" }).catch(() => {});
    }
    const [reqs, arcs] = await Promise.all([
      fetchCampaignJoinRequests(cmp.id),
      fetchCampaignArchives(cmp.id),
    ]);
    for (const r of reqs) {
      await authFetch(`${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/joinRequests/${encodeURIComponent(r.uid)}?key=${FIREBASE_API_KEY}`, { method: "DELETE" }).catch(() => {});
    }
    for (const a of arcs) {
      await authFetch(`${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/archives/${encodeURIComponent(a.charId)}?key=${FIREBASE_API_KEY}`, { method: "DELETE" }).catch(() => {});
    }
    const res = await authFetch(`${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}?key=${FIREBASE_API_KEY}`, { method: "DELETE" });
    if (!res.ok && res.status !== 404) throw new Error(`Failed to delete campaign (HTTP ${res.status})`);
  }
  const prevActive = safeSessionGet(GM_ACTIVE_CMP_KEY) || null;
  const next = list.filter((c) => c.id !== campaignId);
  saveGmCampaigns(next);
  if (prevActive === campaignId || !prevActive || !next.some((c) => c.id === prevActive)) {
    setActiveGmCampaignId(next.length === 1 ? next[0].id : null);
  }
}

function updateActiveGmCampaign(mutator, { syncSecrets = true } = {}) {
  const id = getActiveGmCampaignId();
  if (!id) return false;
  const list = loadGmCampaigns();
  const cmp = list.find((c) => c.id === id);
  if (!cmp) return false;
  mutator(cmp);
  saveGmCampaigns(list);
  if (syncSecrets) scheduleGmSecretsPush(id);
  return true;
}

function loadGmSecrets() {
  const cmp = getActiveGmCampaign();
  return cmp && cmp.secrets && typeof cmp.secrets === "object" ? cmp.secrets : {};
}
function saveGmSecrets(map) {
  updateActiveGmCampaign((cmp) => { cmp.secrets = map || {}; });
}
function getGmSecretDamage(charKey) {
  const v = loadGmSecrets()[charKey];
  return Number.isFinite(+v) ? Math.trunc(+v) : 0;
}
function setGmSecretDamage(charKey, val) {
  const map = Object.assign({}, loadGmSecrets());
  const n = Math.trunc(+val || 0);
  if (n === 0) delete map[charKey];
  else map[charKey] = n;
  saveGmSecrets(map);
}
function getGmHiddenTalents(charKey) {
  const cmp = getActiveGmCampaign();
  const arr = cmp?.hiddenTalents?.[charKey];
  return Array.isArray(arr) ? arr : [];
}
function toggleGmHiddenTalent(charKey, talentName) {
  updateActiveGmCampaign((cmp) => {
    cmp.hiddenTalents = cmp.hiddenTalents && typeof cmp.hiddenTalents === "object" ? cmp.hiddenTalents : {};
    const cur = Array.isArray(cmp.hiddenTalents[charKey]) ? cmp.hiddenTalents[charKey].slice() : [];
    const idx = cur.indexOf(talentName);
    if (idx >= 0) cur.splice(idx, 1);
    else cur.push(talentName);
    if (cur.length) cmp.hiddenTalents[charKey] = cur;
    else delete cmp.hiddenTalents[charKey];
  });
}
function getGmCorruptionRecord(charKey) {
  const cmp = getActiveGmCampaign();
  const raw = cmp?.corruptionData?.[charKey];
  return {
    secretOffset: Number.isFinite(+raw?.secretOffset) ? Math.trunc(+raw.secretOffset) : 0,
    log: Array.isArray(raw?.log) ? raw.log : [],
    mutations: Array.isArray(raw?.mutations) ? raw.mutations : [],
  };
}
function updateGmCorruptionRecord(charKey, mutator) {
  updateActiveGmCampaign((cmp) => {
    cmp.corruptionData = cmp.corruptionData && typeof cmp.corruptionData === "object" ? cmp.corruptionData : {};
    const cur = getGmCorruptionRecord(charKey);
    const next = {
      secretOffset: cur.secretOffset,
      log: cur.log.slice(),
      mutations: cur.mutations.slice(),
    };
    mutator(next);
    next.secretOffset = Math.trunc(+next.secretOffset || 0);
    if (next.secretOffset === 0 && !next.log.length && !next.mutations.length) {
      delete cmp.corruptionData[charKey];
    } else {
      cmp.corruptionData[charKey] = next;
    }
  });
}
function getGmGearRecord(charKey) {
  const cmp = getActiveGmCampaign();
  const raw = cmp?.gearData?.[charKey];
  return {
    adds: Array.isArray(raw?.adds) ? raw.adds : [],
    removals: Array.isArray(raw?.removals) ? raw.removals : [],
    coins: Array.isArray(raw?.coins) ? raw.coins : [],
  };
}
function updateGmGearRecord(charKey, mutator) {
  updateActiveGmCampaign((cmp) => {
    cmp.gearData = cmp.gearData && typeof cmp.gearData === "object" ? cmp.gearData : {};
    const cur = getGmGearRecord(charKey);
    const next = {
      adds: cur.adds.slice(),
      removals: cur.removals.slice(),
      coins: cur.coins.slice(),
    };
    mutator(next);
    if (!next.adds.length && !next.removals.length && !next.coins.length) {
      delete cmp.gearData[charKey];
    } else {
      cmp.gearData[charKey] = next;
    }
  });
}
function getGmCombatTracker() {
  const cmp = getActiveGmCampaign();
  return sanitizeCombatTracker(cmp?.combatTracker);
}
function updateGmCombatTracker(mutator) {
  updateActiveGmCampaign((cmp) => {
    const cur = sanitizeCombatTracker(cmp.combatTracker);
    mutator(cur);
    cmp.combatTracker = sanitizeCombatTracker(cur);
  });
}

/* ---------- GM Party Members Management ---------- */
function loadGmParty() {
  const cmp = getActiveGmCampaign();
  return cmp && Array.isArray(cmp.party) ? cmp.party : [];
}

async function gmSyncAllVaults() {
  const cmp = getActiveGmCampaign();
  if (!cmp || !isSignedIn()) return false;
  try {
    // Refresh campaign doc (for updated memberUids/order) + secrets + members + characters
    const cRes = await authFetch(`${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}?key=${FIREBASE_API_KEY}`);
    if (cRes.status === 404 || cRes.status === 403) {
      const nextList = loadGmCampaigns().filter((c) => c.id !== cmp.id);
      saveGmCampaigns(nextList);
      setActiveGmCampaignId(nextList.length === 1 ? nextList[0].id : null);
      gmHubState.activeInvalidated = true;
      gmHubState.verified = true;
      gmHubState.status = "synced";
      gmHubState.lastSync = Date.now();
      gmHubState.error = "";
      return true;
    }
    if (cRes.ok) {
      const fresh = fromCampaignDoc(await cRes.json());
      if (fresh) {
        updateActiveGmCampaign((c) => {
          c.name = fresh.name;
          c.gmName = fresh.gmName;
          c.inviteCode = fresh.inviteCode;
          c.memberUids = fresh.memberUids;
          c.order = fresh.order;
          c.gmUids = fresh.gmUids;
          c.allowIndividualAdv = !!fresh.allowIndividualAdv;
          c.updatedAt = fresh.updatedAt;
        }, { syncSecrets: false });
      }
    }
    const latestCmp = getActiveGmCampaign();
    const [sec, joinRequests, archivesInitial] = await Promise.all([
      fetchGmSecrets(latestCmp.id),
      fetchCampaignJoinRequests(latestCmp.id),
      fetchCampaignArchives(latestCmp.id),
    ]);
    const party = await fetchCampaignMembersWithChars(latestCmp, { prevParty: latestCmp.party, existingArchives: archivesInitial });
    const archives = party._autoArchivedAny ? await fetchCampaignArchives(latestCmp.id) : archivesInitial;
    const stripVolatileSyncTs = (list) => (Array.isArray(list) ? list : []).map((s) => {
      if (!s || typeof s !== "object") return s;
      const copy = Object.assign({}, s);
      delete copy.lastSync;
      return copy;
    });
    const prevSnap = JSON.stringify([
      stripVolatileSyncTs(latestCmp.party),
      latestCmp.joinRequests || [],
      latestCmp.archives || [],
      latestCmp.secrets || {},
      latestCmp.hiddenTalents || {},
      latestCmp.corruptionData || {},
      latestCmp.gearData || {},
      latestCmp.combatTracker || null,
    ]);
    const nextSnap = JSON.stringify([
      stripVolatileSyncTs(party),
      joinRequests,
      archives,
      sec.secrets || {},
      sec.hiddenTalents || {},
      sec.corruptionData || {},
      sec.gearData || {},
      sec.combatTracker || null,
    ]);
    updateActiveGmCampaign((c) => {
      c.party = party;
      c.joinRequests = joinRequests;
      c.archives = archives;
      c.secrets = sec.secrets;
      c.hiddenTalents = sec.hiddenTalents;
      c.corruptionData = sec.corruptionData;
      c.gearData = sec.gearData;
      c.combatTracker = sec.combatTracker;
    }, { syncSecrets: false });
    gmHubState.status = "synced";
    gmHubState.lastSync = Date.now();
    gmHubState.error = "";
    return prevSnap !== nextSnap;
  } catch (err) {
    gmHubState.status = navigator.onLine === false ? "offline" : "error";
    gmHubState.error = err.message || String(err);
    return false;
  }
}

async function gmMovePlayerVault(slotId, delta) {
  const cmp = getActiveGmCampaign();
  if (!cmp) return false;
  const party = (cmp.party || []).slice();
  const idx = party.findIndex((s) => s.slotId === slotId);
  const nextIdx = idx + (+delta || 0);
  if (idx < 0 || nextIdx < 0 || nextIdx >= party.length || nextIdx === idx) return false;
  const [item] = party.splice(idx, 1);
  party.splice(nextIdx, 0, item);
  const desiredOrder = party.map((s) => s.slotId).slice(0, 40);
  const desiredSet = new Set(desiredOrder);
  const { saved } = await patchCampaignWithConcurrency(
    cmp.id,
    (fresh) => {
      // Preserve any newly joined member keys not yet present in our local party snapshot
      const extras = (fresh.order || []).filter((k) => !desiredSet.has(k) && !party.some((s) => s.uid === k));
      fresh.order = [...desiredOrder, ...extras].slice(0, 40);
    },
    { fieldPaths: ["order", "updatedAt"] }
  );
  updateActiveGmCampaign((c) => {
    c.party = party;
    c.memberUids = saved.memberUids;
    c.order = saved.order;
    c.updatedAt = saved.updatedAt;
    c._updateTime = saved._updateTime;
  }, { syncSecrets: false });
  return true;
}

async function gmRemovePlayerVault(slotId) {
  const cmp = getActiveGmCampaign();
  if (!cmp) throw new Error("No active campaign.");
  const slot = (cmp.party || []).find((s) => s.slotId === slotId);
  if (!slot) return { removedMember: false, newInviteCode: null };
  const uid = slot.uid;
  const nextParty = (cmp.party || []).filter((s) => s.slotId !== slotId);
  const remainingSameUid = nextParty.filter((s) => s.uid === uid && s.charId);
  const removeEntireMember = remainingSameUid.length === 0;
  const rotatedCode = removeEntireMember ? generateInviteCode() : null;

  // 0. Archive permanent read-only snapshot of character before removing from party
  const removedCharData = slot.chars?.[0]?.data;
  if (slot.charId && removedCharData) {
    await writeCampaignArchiveSnapshot(cmp.id, {
      ownerUid: uid,
      charId: slot.charId,
      playerLabel: slot.playerLabel || "",
      data: removedCharData,
      reason: "removed",
    }).catch(() => {});
  }
  if (slot.charId) {
    await deletePartyCard(cmp.id, slot.charId).catch(() => {});
  }

  // 1. Update Firestore member slot FIRST (or remove charId) so errors abort before mutating local state
  if (removeEntireMember) {
    const delMemRes = await authFetch(
      `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/members/${encodeURIComponent(uid)}?key=${FIREBASE_API_KEY}`,
      { method: "DELETE" }
    );
    if (!delMemRes.ok && delMemRes.status !== 404) {
      throw new Error(`Could not remove player membership (HTTP ${delMemRes.status})`);
    }
  } else {
    await removeCharFromMemberDoc(cmp.id, uid, slot.charId);
  }

  // 2. Atomically update campaign doc with optimistic concurrency (and rotate inviteCode on full member kick!)
  const fieldsToPatch = removeEntireMember
    ? ["memberUids", "order", "inviteCode", "updatedAt"]
    : ["order", "updatedAt"];
  const { saved, before } = await patchCampaignWithConcurrency(
    cmp.id,
    (fresh) => {
      if (removeEntireMember) {
        fresh.memberUids = (fresh.memberUids || []).filter((u) => u !== uid);
        fresh.inviteCode = rotatedCode;
      }
      fresh.order = (fresh.order || []).filter((k) => k !== slotId && (!removeEntireMember || (k !== uid && !k.startsWith(`${uid}:`))));
    },
    { fieldPaths: fieldsToPatch }
  );

  // 3. Publish new invite lookup & revoke old invite code so the removed player cannot rejoin with the old code
  if (removeEntireMember && rotatedCode) {
    const oldCode = before.inviteCode || cmp.inviteCode;
    const invRes = await authFetch(`${FIRESTORE_ROOT}/invites/${encodeURIComponent(rotatedCode)}?key=${FIREBASE_API_KEY}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toInviteDoc({ campaignId: saved.id, name: saved.name, gmName: saved.gmName, gmUid: saved.gmUid, createdAt: saved.updatedAt })),
    });
    if (!invRes.ok) {
      throw new Error(`Player removed, but new invite code failed to register (HTTP ${invRes.status}). Click Rotate Code.`);
    }
    if (oldCode && oldCode !== rotatedCode) {
      const delInvRes = await authFetch(`${FIRESTORE_ROOT}/invites/${encodeURIComponent(oldCode)}?key=${FIREBASE_API_KEY}`, { method: "DELETE" });
      if (!delInvRes.ok && delInvRes.status !== 404) {
        throw new Error(`Player removed, but failed to revoke old invite code (HTTP ${delInvRes.status}).`);
      }
    }
  }

  // 4. Commit local state only after Firestore writes succeed
  const freshArchives = (slot.charId && removedCharData) ? await fetchCampaignArchives(cmp.id).catch(() => cmp.archives || []) : (cmp.archives || []);
  updateActiveGmCampaign((c) => {
    c.memberUids = saved.memberUids;
    c.order = saved.order;
    c.inviteCode = saved.inviteCode;
    c.party = nextParty;
    c.archives = freshArchives;
    c.updatedAt = saved.updatedAt;
    c._updateTime = saved._updateTime;
    if (c.secrets) delete c.secrets[slotId];
    if (c.hiddenTalents) delete c.hiddenTalents[slotId];
    if (c.corruptionData) delete c.corruptionData[slotId];
    if (c.gearData) delete c.gearData[slotId];
  });
  return { removedMember: removeEntireMember, newInviteCode: rotatedCode };
}

async function gmApproveJoinRequest(requesterUid) {
  const cmp = getActiveGmCampaign();
  if (!cmp || !isSignedIn()) throw new Error("No active campaign.");
  const req = (cmp.joinRequests || []).find((r) => r.uid === requesterUid);
  if (!req) throw new Error("Join request not found.");
  const now = Date.now();
  const memberUrl = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/members/${encodeURIComponent(requesterUid)}?key=${FIREBASE_API_KEY}`;
  let existingMember = null;
  try {
    const checkRes = await authFetch(memberUrl);
    if (checkRes.ok) existingMember = fromMemberDoc(await checkRes.json());
  } catch { /* new member */ }
  const nextCharIds = [...new Set([...(existingMember?.charIds || []), ...(req.charId ? [req.charId] : [])])].slice(0, 10);
  const memberPayload = toMemberDoc({
    uid: requesterUid,
    playerLabel: req.playerLabel || "Player",
    charIds: nextCharIds,
    inviteCode: cmp.inviteCode,
    joinedAt: existingMember ? existingMember.joinedAt : now,
    updatedAt: now,
    setupLocksRaw: existingMember ? existingMember.setupLocksRaw : "",
    unlockRequestsRaw: existingMember ? existingMember.unlockRequestsRaw : "",
  });
  const mRes = await authFetch(memberUrl, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(memberPayload),
  });
  if (!mRes.ok) throw new Error(`Could not create campaign member (HTTP ${mRes.status})`);

  const slotKey = req.charId ? `${requesterUid}:${req.charId}` : requesterUid;
  const { saved } = await patchCampaignWithConcurrency(
    cmp.id,
    (fresh) => {
      if (!(fresh.memberUids || []).includes(requesterUid)) {
        fresh.memberUids = [...(fresh.memberUids || []), requesterUid];
      }
      if (!(fresh.order || []).includes(slotKey) && !(fresh.order || []).includes(requesterUid)) {
        fresh.order = [...(fresh.order || []), slotKey];
      }
    },
    { fieldPaths: ["memberUids", "order", "updatedAt"] }
  );

  // Remove the fulfilled join request
  await authFetch(`${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/joinRequests/${encodeURIComponent(requesterUid)}?key=${FIREBASE_API_KEY}`, {
    method: "DELETE",
  }).catch(() => {});

  updateActiveGmCampaign((c) => {
    c.memberUids = saved.memberUids;
    c.order = saved.order;
    c.updatedAt = saved.updatedAt;
    c._updateTime = saved._updateTime;
    c.joinRequests = (c.joinRequests || []).filter((r) => r.uid !== requesterUid);
  }, { syncSecrets: false });

  await gmSyncAllVaults().catch(() => {});
  return req;
}

async function gmDenyJoinRequest(requesterUid, denyReason = "") {
  const cmp = getActiveGmCampaign();
  if (!cmp || !isSignedIn()) throw new Error("No active campaign.");
  const req = (cmp.joinRequests || []).find((r) => r.uid === requesterUid);
  if (!req) throw new Error("Join request not found.");
  const updatedReq = {
    ...req,
    status: "denied",
    deniedReason: String(denyReason || "").trim().slice(0, 200),
    updatedAt: Date.now(),
  };
  const url = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/joinRequests/${encodeURIComponent(requesterUid)}?key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toJoinRequestDoc(updatedReq)),
  });
  if (!res.ok) throw new Error(`Could not decline join request (HTTP ${res.status})`);
  updateActiveGmCampaign((c) => {
    c.joinRequests = (c.joinRequests || []).map((r) => (r.uid === requesterUid ? updatedReq : r));
  }, { syncSecrets: false });
  return updatedReq;
}

async function gmDeleteJoinRequest(requesterUid) {
  const cmp = getActiveGmCampaign();
  if (!cmp || !isSignedIn()) throw new Error("No active campaign.");
  const url = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/joinRequests/${encodeURIComponent(requesterUid)}?key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`Could not clear join request (HTTP ${res.status})`);
  updateActiveGmCampaign((c) => {
    c.joinRequests = (c.joinRequests || []).filter((r) => r.uid !== requesterUid);
  }, { syncSecrets: false });
}

async function gmRestoreArchivedCharacter(charId) {
  const cmp = getActiveGmCampaign();
  if (!cmp || !isSignedIn()) throw new Error("No active campaign.");
  const arc = (cmp.archives || []).find((a) => a.charId === charId);
  if (!arc) throw new Error("Archived character not found.");
  if (arc.reason !== "deleted") {
    throw new Error("Only deleted characters can be restored directly to a player's account. Use Save JSON or Copy to Roster for departed characters.");
  }
  if (!arc.restoreUntil || Date.now() > arc.restoreUntil) {
    throw new Error("The 14-day restore window has expired. You can still View Sheet or export its JSON.");
  }
  if (!(cmp.memberUids || []).includes(arc.ownerUid)) {
    throw new Error("This player is no longer a member of the campaign. Use Save JSON to share the snapshot back with them.");
  }
  const now = Date.now();
  const charEntry = {
    id: arc.charId,
    name: arc.name || "",
    species: arc.species || "",
    career: arc.career || "",
    campaignId: cmp.id,
    updatedAt: now,
    data: arc.data,
    dirty: false,
    deleted: false,
  };
  // 1. Recreate /users/{ownerUid}/characters/{charId} (permitted by Firestore Rules while archive exists & within 14d!)
  const charUrl = `${userCharsBaseUrl(arc.ownerUid)}/${encodeURIComponent(arc.charId)}?key=${FIREBASE_API_KEY}`;
  const cRes = await authFetch(charUrl, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toUserCharDoc(charEntry)),
  });
  if (!cRes.ok) throw new Error(`Could not restore character to player account (HTTP ${cRes.status})`);

  // 2. Re-add charId to member doc so it appears in the active party again
  const memberUrl = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/members/${encodeURIComponent(arc.ownerUid)}?key=${FIREBASE_API_KEY}`;
  const mGet = await authFetch(memberUrl);
  if (mGet.ok) {
    const cur = fromMemberDoc(await mGet.json());
    if (cur && !(cur.charIds || []).includes(arc.charId)) {
      cur.charIds = [...(cur.charIds || []), arc.charId].slice(0, 10);
      cur.updatedAt = now;
      await authFetch(memberUrl, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toMemberDoc(cur)),
      });
    }
  }

  // 3. Remove the deleted archive entry now that the character is live again
  await authFetch(`${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/archives/${encodeURIComponent(arc.charId)}?key=${FIREBASE_API_KEY}`, {
    method: "DELETE",
  }).catch(() => {});

  // 4. Mirror into local roster if GM is also the owner
  const me = getAuthUser();
  if (me && me.uid === arc.ownerUid) {
    const roster = loadRoster();
    roster.chars[arc.charId] = charEntry;
    saveRoster(roster);
    if (roster.activeId === arc.charId) {
      safeLocalSet("dkl-character-v1", charEntry.data);
      if (typeof window !== "undefined" && typeof window.__onLocalRosterActiveUpdated === "function") {
        window.__onLocalRosterActiveUpdated(arc.charId, charEntry.data);
      }
    }
  }

  await gmSyncAllVaults().catch(() => {});
  return arc;
}

async function gmDeleteCampaignArchive(charId) {
  const cmp = getActiveGmCampaign();
  if (!cmp || !isSignedIn()) throw new Error("No active campaign.");
  const url = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/archives/${encodeURIComponent(charId)}?key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`Could not delete archive (HTTP ${res.status})`);
  updateActiveGmCampaign((c) => {
    c.archives = (c.archives || []).filter((a) => a.charId !== charId);
  }, { syncSecrets: false });
}

async function gmSaveSlotCharacter(slotId, charId, stateObj) {
  const cmp = getActiveGmCampaign();
  if (!cmp) throw new Error("No active campaign.");
  const initialSlot = (cmp.party || []).find((s) => s.slotId === slotId);
  if (!initialSlot) throw new Error("Player slot not found.");
  const slotUid = initialSlot.uid;
  const slotPlayerLabel = initialSlot.playerLabel || "";
  const baseChar = (initialSlot.chars || []).find((c) => c.id === charId) || initialSlot.chars?.[0] || null;
  const baseRaw = baseChar?.data || "";
  const url = `${userCharsBaseUrl(slotUid)}/${encodeURIComponent(charId)}?key=${FIREBASE_API_KEY}`;

  // S0-1: Read fresh player doc before PATCHing so concurrent Player edits (Fortune, Conditions, Gear, Notes) are preserved via 3-way merge!
  let finalState = stateObj;
  try {
    const getRes = await authFetch(url);
    if (getRes.ok) {
      const remDoc = fromUserCharDoc(await getRes.json());
      if (remDoc && remDoc.data && baseRaw && remDoc.data !== baseRaw) {
        // Preserve all non-overlapping Player edits while keeping GM's explicit reveal authoritative on direct same-field collisions
        const mRes = mergeCharacterStates(baseRaw, remDoc.data, stateObj);
        finalState = mRes.merged;
      }
    }
  } catch { /* fallback to direct patch if pre-read unavailable */ }

  const sum = charSummaryFromState(finalState);
  const now = Date.now();
  const dataJson = JSON.stringify(finalState);
  const updated = {
    id: charId,
    ...sum,
    campaignId: cmp.id,
    ownerUid: slotUid,
    syncedUpdatedAt: now,
    baseData: dataJson,
    updatedAt: now,
    data: dataJson,
    dirty: false,
    deleted: false,
  };
  const res = await authFetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toUserCharDoc(updated)),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  // Mutate ONLY this slot against the latest campaign state (never overwrite concurrent slot updates!)
  updateActiveGmCampaign((c) => {
    const freshParty = Array.isArray(c.party) ? c.party.slice() : [];
    const target = freshParty.find((s) => s.slotId === slotId);
    if (target) {
      target.chars = [updated];
      target.selectedCharId = charId;
      target.lastSync = updated.updatedAt;
      target.status = "synced";
      target.error = "";
    }
    c.party = freshParty;
  }, { syncSecrets: false });
  // Mirror into local roster AND active in-memory character if GM is also the owner (same-session sync fix)
  const me = getAuthUser();
  if (me && me.uid === slotUid) {
    const roster = loadRoster();
    if (roster.chars[charId]) {
      roster.chars[charId] = Object.assign({}, roster.chars[charId], updated);
      saveRoster(roster);
      if (roster.activeId === charId) {
        lastKnownActiveUpdatedAt = now;
        setTabBaseSnapshot(charId, updated.data);
        safeLocalSet("dkl-character-v1", updated.data);
        if (typeof window !== "undefined" && typeof window.__onLocalRosterActiveUpdated === "function") {
          window.__onLocalRosterActiveUpdated(charId, updated.data);
        }
      }
    }
  }
  syncLiveShareIfOwned(charId, updated.data).catch(() => {});
  const card = buildPartyCardFromState({
    charId,
    ownerUid: slotUid,
    playerLabel: slotPlayerLabel,
    stateObj: finalState,
  });
  if (card) upsertPartyCard(cmp.id, card).catch(() => {});
  return updated;
}

async function gmSetCharSetupLock(slotId, locked, reason = "") {
  const cmp = getActiveGmCampaign();
  if (!cmp || !isSignedIn()) throw new Error("No active campaign.");
  const party = (cmp.party || []).slice();
  const slot = party.find((s) => s.slotId === slotId);
  if (!slot || !slot.charId) throw new Error("Character slot not found.");
  const memberUrl = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/members/${encodeURIComponent(slot.uid)}?key=${FIREBASE_API_KEY}`;
  const getRes = await authFetch(memberUrl);
  if (!getRes.ok) throw new Error(`Could not read member record (HTTP ${getRes.status})`);
  const cur = fromMemberDoc(await getRes.json());
  if (!cur) throw new Error("Member record not found.");
  const cleanReason = String(reason || "").trim().slice(0, 200);
  const locks = Object.assign({}, cur.setupLocks || {});
  locks[slot.charId] = { locked: !!locked, reason: cleanReason, by: cmp.gmName || "GM", at: Date.now() };
  const reqs = Object.assign({}, cur.unlockRequests || {});
  delete reqs[slot.charId];
  cur.setupLocks = locks;
  cur.setupLocksRaw = JSON.stringify(locks);
  cur.unlockRequests = reqs;
  cur.unlockRequestsRaw = Object.keys(reqs).length ? JSON.stringify(reqs) : "";
  cur.updatedAt = Date.now();
  const pRes = await authFetch(memberUrl, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toMemberDoc(cur)),
  });
  if (!pRes.ok) throw new Error(`Failed to update setup lock (HTTP ${pRes.status})`);
  slot.setupLock = locks[slot.charId];
  slot.unlockRequest = null;
  updateActiveGmCampaign((c) => { c.party = party; }, { syncSecrets: false });
  // Append transparent audit trail entry to the character's log (0 XP impact)
  const ch = (slot.chars || []).find((c) => c.id === slot.charId) || slot.chars?.[0];
  if (ch?.data) {
    try {
      const st = migrateState(Object.assign(newState(), JSON.parse(ch.data)));
      st.xp = st.xp || { total: 0, log: [] };
      st.xp.log = Array.isArray(st.xp.log) ? st.xp.log : [];
      st.xp.log.push({
        type: "setup",
        source: "gm",
        label: `${locked ? "Setup locked by GM" : "Setup unlocked by GM"}${cleanReason ? ` — ${cleanReason}` : ""}`,
        cost: 0,
        award: 0,
        ts: Date.now(),
      });
      await gmSaveSlotCharacter(slotId, slot.charId, st).catch(() => {});
    } catch { /* ignore audit write failure */ }
  }
  // Mirror into local player joined-campaigns cache if GM is also the player
  const me = getAuthUser();
  if (me && me.uid === slot.uid) {
    const joined = loadPlayerJoinedCampaigns();
    const hit = joined.find((c) => c.campaignId === cmp.id);
    if (hit) {
      hit.setupLocks = locks;
      hit.unlockRequests = reqs;
      savePlayerJoinedCampaigns(joined);
    }
  }
  return locks[slot.charId];
}

async function gmDenySetupUnlockRequest(slotId, denyReason = "") {
  const cmp = getActiveGmCampaign();
  if (!cmp || !isSignedIn()) throw new Error("No active campaign.");
  const party = (cmp.party || []).slice();
  const slot = party.find((s) => s.slotId === slotId);
  if (!slot || !slot.charId) throw new Error("Character slot not found.");
  const memberUrl = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/members/${encodeURIComponent(slot.uid)}?key=${FIREBASE_API_KEY}`;
  const getRes = await authFetch(memberUrl);
  if (!getRes.ok) throw new Error(`Could not read member record (HTTP ${getRes.status})`);
  const cur = fromMemberDoc(await getRes.json());
  if (!cur) throw new Error("Member record not found.");
  const reqs = Object.assign({}, cur.unlockRequests || {});
  const prev = reqs[slot.charId] || {};
  const cleanReason = String(denyReason || "").trim().slice(0, 200);
  reqs[slot.charId] = {
    status: "denied",
    reason: prev.reason || "",
    at: prev.at || Date.now(),
    deniedReason: cleanReason,
    deniedAt: Date.now(),
  };
  cur.unlockRequests = reqs;
  cur.unlockRequestsRaw = JSON.stringify(reqs);
  cur.updatedAt = Date.now();
  const pRes = await authFetch(memberUrl, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toMemberDoc(cur)),
  });
  if (!pRes.ok) throw new Error(`Failed to deny unlock request (HTTP ${pRes.status})`);
  slot.unlockRequest = reqs[slot.charId];
  updateActiveGmCampaign((c) => { c.party = party; }, { syncSecrets: false });
  const me = getAuthUser();
  if (me && me.uid === slot.uid) {
    const joined = loadPlayerJoinedCampaigns();
    const hit = joined.find((c) => c.campaignId === cmp.id);
    if (hit) {
      hit.unlockRequests = reqs;
      savePlayerJoinedCampaigns(joined);
    }
  }
  return reqs[slot.charId];
}

async function gmBulkSetSetupLock(locked, reason = "") {
  const cmp = getActiveGmCampaign();
  if (!cmp || !isSignedIn()) throw new Error("No active campaign.");
  const party = (cmp.party || []).slice();
  const byUid = new Map();
  party.forEach((s) => {
    if (!s.uid || !s.charId) return;
    if (!byUid.has(s.uid)) byUid.set(s.uid, []);
    byUid.get(s.uid).push(s);
  });
  const cleanReason = String(reason || "").trim().slice(0, 200);
  const now = Date.now();
  await Promise.all([...byUid.entries()].map(async ([uid, slots]) => {
    const memberUrl = `${FIRESTORE_ROOT}/campaigns/${encodeURIComponent(cmp.id)}/members/${encodeURIComponent(uid)}?key=${FIREBASE_API_KEY}`;
    const getRes = await authFetch(memberUrl);
    if (!getRes.ok) return;
    const cur = fromMemberDoc(await getRes.json());
    if (!cur) return;
    const locks = Object.assign({}, cur.setupLocks || {});
    const reqs = Object.assign({}, cur.unlockRequests || {});
    slots.forEach((s) => {
      locks[s.charId] = { locked: !!locked, reason: cleanReason, by: cmp.gmName || "GM", at: now };
      delete reqs[s.charId];
      s.setupLock = locks[s.charId];
      s.unlockRequest = null;
    });
    cur.setupLocks = locks;
    cur.setupLocksRaw = JSON.stringify(locks);
    cur.unlockRequests = reqs;
    cur.unlockRequestsRaw = Object.keys(reqs).length ? JSON.stringify(reqs) : "";
    cur.updatedAt = now;
    await authFetch(memberUrl, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toMemberDoc(cur)),
    });
  }));
  updateActiveGmCampaign((c) => { c.party = party; }, { syncSecrets: false });
}

/* ---------- In-App Bug Reports & Improvement Ideas (/feedback) ---------- */
function toFeedbackDoc(r) {
  const now = Date.now();
  return {
    fields: {
      kind: fsStr(r.kind === "idea" ? "idea" : "bug"),
      title: fsStr(String(r.title || "").trim().slice(0, 120)),
      details: fsStr(String(r.details || "").trim().slice(0, 2000)),
      authorLabel: fsStr(String(r.authorLabel || "").trim().slice(0, 60)),
      screen: fsStr(String(r.screen || "").trim().slice(0, 80)),
      platform: fsStr(String(r.platform || "").trim().slice(0, 80)),
      status: fsStr(["open", "done", "wontfix"].includes(r.status) ? r.status : "open"),
      resolution: fsStr(String(r.resolution || "").trim().slice(0, 300)),
      createdAt: fsInt(r.createdAt || now),
      updatedAt: fsInt(r.updatedAt || now),
    },
  };
}

function fromFeedbackDoc(doc) {
  const f = doc?.fields || {};
  const id = String(doc?.name || "").split("/").pop();
  if (!id || !/^fb_[a-z0-9]{8,20}$/.test(id)) return null;
  return {
    id,
    kind: readFsStr(f, "kind") === "idea" ? "idea" : "bug",
    title: readFsStr(f, "title"),
    details: readFsStr(f, "details"),
    authorLabel: readFsStr(f, "authorLabel"),
    screen: readFsStr(f, "screen"),
    platform: readFsStr(f, "platform"),
    status: readFsStr(f, "status") || "open",
    resolution: readFsStr(f, "resolution"),
    createdAt: readFsInt(f, "createdAt") || 1,
    updatedAt: readFsInt(f, "updatedAt") || 1,
  };
}

async function getFeedbackSubmitToken() {
  if (isSignedIn()) {
    const tok = await ensureValidIdToken();
    if (tok) return tok;
  }
  try {
    const cached = JSON.parse(safeSessionGet(ANON_FB_KEY) || "null");
    if (cached && cached.idToken && (cached.expiresAt || 0) > Date.now() + 60_000) {
      return cached.idToken;
    }
  } catch { /* ignore */ }
  try {
    const body = await idToolkitPost("accounts:signUp", { returnSecureToken: true });
    if (!body?.idToken) throw new Error("Sign in first to submit feedback.");
    const expiresSec = parseInt(body.expiresIn || "3600", 10) || 3600;
    safeSessionSet(ANON_FB_KEY, JSON.stringify({
      idToken: body.idToken,
      expiresAt: Date.now() + expiresSec * 1000,
    }));
    return body.idToken;
  } catch {
    throw new Error("Please sign in first to submit feedback.");
  }
}

async function submitFeedbackReport({ kind, title, details, authorLabel, screen, platform }) {
  const cleanTitle = String(title || "").trim().slice(0, 120);
  const cleanDetails = String(details || "").trim().slice(0, 2000);
  if (!cleanTitle) throw new Error("Please enter a short summary.");
  if (!cleanDetails) throw new Error("Please describe the bug or improvement idea.");
  const token = await getFeedbackSubmitToken();
  const id = randomId("fb_", 12);
  const now = Date.now();
  const rec = {
    id,
    kind: kind === "idea" ? "idea" : "bug",
    title: cleanTitle,
    details: cleanDetails,
    authorLabel: String(authorLabel || "").trim().slice(0, 60),
    screen: String(screen || "").trim().slice(0, 80),
    platform: String(platform || "").trim().slice(0, 80),
    status: "open",
    resolution: "",
    createdAt: now,
    updatedAt: now,
  };
  const url = `${FIRESTORE_ROOT}/feedback/${encodeURIComponent(id)}?key=${FIREBASE_API_KEY}`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(toFeedbackDoc(rec)),
  });
  if (!res.ok) throw new Error(`Could not submit report (HTTP ${res.status})`);
  return rec;
}

async function listFeedbackReports(limit = 50) {
  if (!isSignedIn()) throw new Error("Sign in as the developer account first to view feedback.");
  const n = Math.max(1, Math.min(50, +limit || 50));
  const url = `${FIRESTORE_ROOT}/feedback?pageSize=${n}&key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url);
  if (res.status === 403) throw new Error("Developer account sign-in required to read feedback.");
  if (!res.ok) throw new Error(`Failed to load feedback (HTTP ${res.status})`);
  const body = await res.json();
  return (body.documents || [])
    .map(fromFeedbackDoc)
    .filter(Boolean)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

async function updateFeedbackReport(report, { status, resolution }) {
  if (!isSignedIn()) throw new Error("Sign in as the developer account first.");
  if (!report || !report.id) throw new Error("Invalid feedback report.");
  const next = {
    ...report,
    status: ["open", "done", "wontfix"].includes(status) ? status : report.status,
    resolution: resolution !== undefined ? String(resolution || "").trim().slice(0, 300) : (report.resolution || ""),
    updatedAt: Date.now(),
  };
  const url = `${FIRESTORE_ROOT}/feedback/${encodeURIComponent(report.id)}?key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toFeedbackDoc(next)),
  });
  if (!res.ok) throw new Error(`Failed to update report (HTTP ${res.status})`);
  return next;
}

async function deleteFeedbackReport(id) {
  if (!isSignedIn()) throw new Error("Sign in as the developer account first.");
  const url = `${FIRESTORE_ROOT}/feedback/${encodeURIComponent(id)}?key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`Failed to delete report (HTTP ${res.status})`);
}

/* ---------- Automatic App Error Logs (/errorLogs — separate from /feedback) ---------- */
const VALID_ERROR_SOURCES = ["onerror", "unhandledrejection", "sync", "toast"];
const errorLogSession = {
  sent: 0,
  lastAt: 0,
  inFlight: false,
  seen: new Set(),
};

function sanitizeErrorText(raw, maxLen = 400) {
  return String(raw || "")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [redacted]")
    .replace(/([?&](?:key|token|id_token|access_token)=)[^&\s]+/gi, "$1[redacted]")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]")
    .trim()
    .slice(0, maxLen);
}

function toErrorLogDoc(r) {
  const now = Date.now();
  const source = VALID_ERROR_SOURCES.includes(r.source) ? r.source : "toast";
  const status = ["open", "resolved", "ignored"].includes(r.status) ? r.status : "open";
  const msg = sanitizeErrorText(r.message || "Unknown error", 400) || "Unknown error";
  return {
    fields: {
      source: fsStr(source),
      message: fsStr(msg),
      stack: fsStr(sanitizeErrorText(r.stack || "", 2000)),
      screen: fsStr(String(r.screen || "").trim().slice(0, 80)),
      platform: fsStr(String(r.platform || "").trim().slice(0, 80)),
      appVersion: fsStr(String(r.appVersion || APP_VERSION).trim().slice(0, 40)),
      fingerprint: fsStr(String(r.fingerprint || "").trim().slice(0, 120)),
      status: fsStr(status),
      createdAt: fsInt(r.createdAt || now),
      updatedAt: fsInt(r.updatedAt || now),
    },
  };
}

function fromErrorLogDoc(doc) {
  const f = doc?.fields || {};
  const id = String(doc?.name || "").split("/").pop();
  if (!id || !/^err_[a-z0-9]{8,20}$/.test(id)) return null;
  return {
    id,
    source: VALID_ERROR_SOURCES.includes(readFsStr(f, "source")) ? readFsStr(f, "source") : "toast",
    message: readFsStr(f, "message"),
    stack: readFsStr(f, "stack"),
    screen: readFsStr(f, "screen"),
    platform: readFsStr(f, "platform"),
    appVersion: readFsStr(f, "appVersion"),
    fingerprint: readFsStr(f, "fingerprint"),
    status: readFsStr(f, "status") || "open",
    createdAt: readFsInt(f, "createdAt") || 1,
    updatedAt: readFsInt(f, "updatedAt") || 1,
  };
}

async function reportAppError({ source = "toast", message = "", stack = "", screen = "", platform = "" } = {}) {
  try {
    if (typeof fetch !== "function") return null;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
    const cleanMsg = sanitizeErrorText(message, 400);
    if (!cleanMsg) return null;
    if (/\/errorLogs\b/i.test(cleanMsg) || /\/errorLogs\b/i.test(String(stack || ""))) return null;
    const cleanSrc = VALID_ERROR_SOURCES.includes(source) ? source : "toast";
    const fp = `${cleanSrc}|${String(screen || "").slice(0, 30)}|${cleanMsg.slice(0, 80)}`.slice(0, 120);
    const now = Date.now();
    if (errorLogSession.seen.has(fp)) return null;
    if (errorLogSession.sent >= 10) return null;
    if (errorLogSession.inFlight || (now - errorLogSession.lastAt) < 1500) return null;
    errorLogSession.seen.add(fp);
    errorLogSession.inFlight = true;
    errorLogSession.lastAt = now;
    try {
      const token = await getFeedbackSubmitToken();
      const id = randomId("err_", 12);
      const rec = {
        id,
        source: cleanSrc,
        message: cleanMsg,
        stack: sanitizeErrorText(stack, 2000),
        screen: String(screen || "").trim().slice(0, 80),
        platform: String(platform || "").trim().slice(0, 80),
        appVersion: APP_VERSION,
        fingerprint: fp,
        status: "open",
        createdAt: now,
        updatedAt: now,
      };
      const url = `${FIRESTORE_ROOT}/errorLogs/${encodeURIComponent(id)}?key=${FIREBASE_API_KEY}`;
      const res = await fetch(url, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(toErrorLogDoc(rec)),
      });
      if (!res.ok) return null;
      errorLogSession.sent += 1;
      return rec;
    } finally {
      errorLogSession.inFlight = false;
    }
  } catch {
    errorLogSession.inFlight = false;
    return null;
  }
}

async function listErrorLogs(limit = 50) {
  if (!isSignedIn()) throw new Error("Sign in as the developer account first to view error logs.");
  const n = Math.max(1, Math.min(50, +limit || 50));
  const url = `${FIRESTORE_ROOT}/errorLogs?pageSize=${n}&key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url);
  if (res.status === 403) throw new Error("Developer account sign-in required to read error logs.");
  if (!res.ok) throw new Error(`Failed to load error logs (HTTP ${res.status})`);
  const body = await res.json();
  return (body.documents || [])
    .map(fromErrorLogDoc)
    .filter(Boolean)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

async function updateErrorLog(log, { status }) {
  if (!isSignedIn()) throw new Error("Sign in as the developer account first.");
  if (!log || !log.id) throw new Error("Invalid error log.");
  const next = {
    ...log,
    status: ["open", "resolved", "ignored"].includes(status) ? status : log.status,
    updatedAt: Date.now(),
  };
  const url = `${FIRESTORE_ROOT}/errorLogs/${encodeURIComponent(log.id)}?key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toErrorLogDoc(next)),
  });
  if (!res.ok) throw new Error(`Failed to update error log (HTTP ${res.status})`);
  return next;
}

async function deleteErrorLog(id) {
  if (!isSignedIn()) throw new Error("Sign in as the developer account first.");
  const url = `${FIRESTORE_ROOT}/errorLogs/${encodeURIComponent(id)}?key=${FIREBASE_API_KEY}`;
  const res = await authFetch(url, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`Failed to delete error log (HTTP ${res.status})`);
}

function updateSyncUiOnly() {
  if (typeof renderVaultDrawerIntoDom === "function") renderVaultDrawerIntoDom();
}
