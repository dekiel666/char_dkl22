/* global S, newState, migrateState, SPECIES, render */

const FIREBASE_PROJECT_ID = "char-dkl22-vault";
const FIREBASE_API_KEY = "AIzaSyC6DjnkjYW1ZXlhs8v3zFgbT9_cOz2Wz_Y";
const ROSTER_KEY = "dkl-roster-v1";
const VAULT_KEY = "dkl-vault-v1";
const VAULT_SALT = "dkl-char-vault-v1";
const GM_SECRETS_KEY = "dkl-gm-secrets-v1";
const ROLE_KEY = "dkl-role-v1";
const GM_AUTH_KEY = "dkl-gm-auth-v1";
const GM_SESSION_KEY = "dkl-gm-campaign-session-v1";
const GM_PARTY_KEY = "dkl-gm-party-v1";
const GM_CAMPAIGNS_KEY = "dkl-gm-campaigns-v1";
const GM_HUB_CODE_KEY = "dkl-gm-hub-code-v1";
const DEFAULT_GM_HUB_CODE = "dkl-party-84f2-c19b-3e7a-5d04";
const GM_CAMPAIGN_MARKER = "__gm_campaign__";
const DEV_AUTH_KEY = "dkl-dev-auth-v1";
const DEV_SESSION_KEY = "dkl-dev-session-v1";

let gmHubState = { status: "idle", lastSync: null, error: "" };
let gmHubVaultCache = { code: null, vaultId: null };
const gmCmpPushTimers = Object.create(null);

let syncState = {
  status: "idle", // idle | syncing | synced | offline | error
  message: "",
  lastSync: null,
  drawerOpen: false,
  showCode: false,
  codeInput: "",
};
let syncPushTimer = null;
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

/* Compact pure-JS SHA-256 / PBKDF2-HMAC-SHA256 fallback for insecure contexts (e.g. Firefox file://) */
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
function pbkdf2Sha256HexFallback(passwordStr, saltStr, iterations) {
  const enc = new TextEncoder();
  let key = enc.encode(passwordStr);
  if (key.length > 64) key = sha256Bytes(key);
  const ipad = new Uint8Array(64);
  const opad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    const k = i < key.length ? key[i] : 0;
    ipad[i] = k ^ 0x36;
    opad[i] = k ^ 0x5c;
  }
  const hmac = (data) => {
    const inner = new Uint8Array(64 + data.length);
    inner.set(ipad, 0); inner.set(data, 64);
    const h1 = sha256Bytes(inner);
    const outer = new Uint8Array(96);
    outer.set(opad, 0); outer.set(h1, 64);
    return sha256Bytes(outer);
  };
  const saltBytes = enc.encode(saltStr);
  const saltBlock = new Uint8Array(saltBytes.length + 4);
  saltBlock.set(saltBytes, 0);
  saltBlock[saltBytes.length + 3] = 1;
  let u = hmac(saltBlock);
  const res = new Uint8Array(u);
  for (let i = 1; i < iterations; i++) {
    u = hmac(u);
    for (let j = 0; j < 32; j++) res[j] ^= u[j];
  }
  return Array.from(res, (b) => b.toString(16).padStart(2, "0")).join("");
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

function generateVaultCode() {
  const raw = randomId("", 16);
  return `dkl-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

async function deriveVaultId(code) {
  const normalized = String(code || "").trim();
  if (normalized.length < 12) throw new Error("Vault code must be at least 12 characters.");
  if (typeof crypto !== "undefined" && crypto.subtle) {
    try {
      const enc = new TextEncoder();
      const keyMat = await crypto.subtle.importKey("raw", enc.encode(normalized), "PBKDF2", false, ["deriveBits"]);
      const bits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", salt: enc.encode(VAULT_SALT), iterations: 100000, hash: "SHA-256" },
        keyMat,
        256
      );
      return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
    } catch { /* fall back to pure-JS PBKDF2-SHA256 */ }
  }
  return pbkdf2Sha256HexFallback(normalized, VAULT_SALT, 100000);
}

function loadVaultMeta() {
  try {
    const v = JSON.parse(safeLocalGet(VAULT_KEY));
    return v && v.vaultId && v.code ? v : null;
  } catch { return null; }
}

function saveVaultMeta(meta) {
  if (meta) safeLocalSet(VAULT_KEY, JSON.stringify(meta));
  else safeLocalRemove(VAULT_KEY);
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
}

function ensureRosterInitialized(initialState) {
  const roster = loadRoster();
  const active = roster.activeId && roster.chars[roster.activeId];
  if (active && !active.deleted) return roster;
  const existing = Object.values(roster.chars).find((c) => !c.deleted);
  if (existing) {
    roster.activeId = existing.id;
    saveRoster(roster);
    return roster;
  }
  const id = randomId("ch_", 12);
  const st = initialState || newState();
  const sum = charSummaryFromState(st);
  roster.activeId = id;
  roster.chars[id] = {
    id, ...sum, updatedAt: Date.now(), dirty: false, deleted: false,
    data: JSON.stringify(st),
  };
  saveRoster(roster);
  return roster;
}

function rosterEntries() {
  const roster = loadRoster();
  return Object.values(roster.chars)
    .filter((c) => !c.deleted)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

function rosterActiveId() {
  return loadRoster().activeId;
}

function rosterSaveActiveState(st, { markDirty = true } = {}) {
  const roster = ensureRosterInitialized(st);
  const id = roster.activeId;
  const json = JSON.stringify(st);
  const prev = roster.chars[id];
  if (prev && prev.data === json && !prev.deleted) return;
  const sum = charSummaryFromState(st);
  roster.chars[id] = {
    id, ...sum, updatedAt: Date.now(), dirty: markDirty, deleted: false, data: json,
  };
  saveRoster(roster);
  if (markDirty && loadVaultMeta()) scheduleCloudPush(id);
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
  const json = JSON.stringify(st);
  const sum = charSummaryFromState(st);
  roster.chars[id] = {
    id, ...sum, updatedAt: Date.now(), dirty: markDirty, deleted: false, data: json,
  };
  saveRoster(roster);
  const vault = loadVaultMeta();
  if (markDirty && vault) {
    if (pushNow) pushSingleEntry(vault, id);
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
  if (mode === "overwrite" && targetId && roster.chars[targetId] && !roster.chars[targetId].deleted) {
    id = targetId;
  } else if (mode === "new" && sourceId && !roster.chars[sourceId]) {
    id = sourceId;
  } else {
    id = randomId("ch_", 12);
  }
  const st = Object.assign(newState(), JSON.parse(JSON.stringify(stateObj)));
  migrateState(st);
  if (mode === "copy" && st.name) {
    const existingNames = new Set(Object.values(roster.chars).filter((c) => !c.deleted).map((c) => (c.name || "").toLowerCase()));
    if (existingNames.has(st.name.toLowerCase())) st.name = `${st.name} (Imported)`;
  }
  const sum = charSummaryFromState(st);
  roster.activeId = id;
  roster.chars[id] = {
    id, ...sum, updatedAt: Date.now(), dirty: true, deleted: false, data: JSON.stringify(st),
  };
  saveRoster(roster);
  const vault = loadVaultMeta();
  if (vault) pushSingleEntry(vault, id);
  return { id, state: st };
}

/* ---------- Role & Per-Campaign GM Auth / Sessions ---------- */
function loadAppRole() {
  const r = safeLocalGet(ROLE_KEY);
  return r === "player" || r === "gm" || r === "dev" ? r : null;
}
function saveAppRole(role) {
  if (role === "player" || role === "gm" || role === "dev") safeLocalSet(ROLE_KEY, role);
  else safeLocalRemove(ROLE_KEY);
}
function hasDevPassword() {
  try {
    const a = JSON.parse(safeLocalGet(DEV_AUTH_KEY));
    return !!(a && typeof a.hash === "string" && a.hash.length >= 16);
  } catch { return false; }
}
function isDevUnlocked() {
  return safeSessionGet(DEV_SESSION_KEY) === "1" && hasDevPassword();
}
function lockDevView() {
  safeSessionRemove(DEV_SESSION_KEY);
}
async function setDevPassword(pw) {
  const s = String(pw || "");
  if (s.length < 4) throw new Error("Developer password must be at least 4 characters.");
  const hash = await sha256Salted(`dkl-dev-lock-v1:${s}`);
  safeLocalSet(DEV_AUTH_KEY, JSON.stringify({ hash }));
  safeSessionSet(DEV_SESSION_KEY, "1");
}
async function unlockDevView(pw) {
  try {
    const a = JSON.parse(safeLocalGet(DEV_AUTH_KEY));
    if (!a || !a.hash) return false;
    const h = await sha256Salted(`dkl-dev-lock-v1:${String(pw || "")}`);
    if (h !== a.hash) return false;
    safeSessionSet(DEV_SESSION_KEY, "1");
    return true;
  } catch { return false; }
}
function resetDevLock() {
  safeLocalRemove(DEV_AUTH_KEY);
  safeSessionRemove(DEV_SESSION_KEY);
}
function listAppStorageEntries() {
  const keys = [
    "dkl-character-v1", ROSTER_KEY, VAULT_KEY, ROLE_KEY, GM_CAMPAIGNS_KEY,
    DEV_AUTH_KEY, "dkl-theme", "dkl-ui-open", "dkl-trappings-prefs",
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
async function hashCampaignPassword(campaignId, pw, legacy = false) {
  const salted = legacy
    ? `dkl-gm-lock-v1:${String(pw || "")}`
    : `dkl-gm-cmp-v1:${campaignId}:${String(pw || "")}`;
  return sha256Salted(salted);
}
function loadGmCampaigns() {
  try {
    const raw = safeLocalGet(GM_CAMPAIGNS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return arr;
    }
  } catch { /* ignore */ }
  // Migrate legacy single-password GM data if present
  try {
    const oldAuth = JSON.parse(safeLocalGet(GM_AUTH_KEY) || "null");
    if (oldAuth && oldAuth.hash) {
      const oldParty = JSON.parse(safeLocalGet(GM_PARTY_KEY) || "[]");
      const oldSecrets = JSON.parse(safeLocalGet(GM_SECRETS_KEY) || "{}");
      const migrated = [{
        id: randomId("cmp_", 10),
        name: "Campaign 1",
        gmName: "",
        pwHash: oldAuth.hash,
        legacyHash: true,
        createdAt: Date.now(),
        party: Array.isArray(oldParty) ? oldParty : [],
        secrets: oldSecrets && typeof oldSecrets === "object" && !Array.isArray(oldSecrets) ? oldSecrets : {},
      }];
      safeLocalSet(GM_CAMPAIGNS_KEY, JSON.stringify(migrated));
      safeLocalRemove(GM_AUTH_KEY);
      safeLocalRemove(GM_PARTY_KEY);
      safeLocalRemove(GM_SECRETS_KEY);
      return migrated;
    }
  } catch { /* ignore */ }
  return [];
}
function saveGmCampaigns(list) {
  safeLocalSet(GM_CAMPAIGNS_KEY, JSON.stringify(Array.isArray(list) ? list : []));
}
function getGmHubCode() {
  const custom = safeLocalGet(GM_HUB_CODE_KEY);
  return custom && custom.trim().length >= 12 ? custom.trim() : DEFAULT_GM_HUB_CODE;
}
function setGmHubCode(code) {
  const clean = String(code || "").trim();
  if (!clean || clean === DEFAULT_GM_HUB_CODE) safeLocalRemove(GM_HUB_CODE_KEY);
  else if (clean.length < 12) throw new Error("GM Hub code must be at least 12 characters.");
  else safeLocalSet(GM_HUB_CODE_KEY, clean);
  gmHubVaultCache = { code: null, vaultId: null };
}
async function getGmHubVaultId() {
  const code = getGmHubCode();
  if (gmHubVaultCache.code === code && gmHubVaultCache.vaultId) return gmHubVaultCache.vaultId;
  const vaultId = await deriveVaultId(code);
  gmHubVaultCache = { code, vaultId };
  return vaultId;
}
function serializeCampaignForCloud(cmp) {
  const slimParty = (cmp.party || []).map((s) => ({
    slotId: s.slotId,
    playerLabel: s.playerLabel || "",
    code: s.code,
    vaultId: s.vaultId,
    selectedCharId: s.selectedCharId || null,
  }));
  const payload = {
    id: cmp.id,
    name: cmp.name,
    gmName: cmp.gmName || "",
    pwHash: cmp.pwHash,
    legacyHash: !!cmp.legacyHash,
    createdAt: cmp.createdAt || Date.now(),
    updatedAt: cmp.updatedAt || Date.now(),
    party: slimParty,
    secrets: cmp.secrets || {},
    hiddenTalents: cmp.hiddenTalents || {},
    corruptionData: cmp.corruptionData || {},
  };
  return {
    id: cmp.id,
    name: String(cmp.name || "").slice(0, 120),
    species: GM_CAMPAIGN_MARKER,
    career: String(cmp.gmName || "").slice(0, 80),
    updatedAt: payload.updatedAt,
    data: JSON.stringify(payload),
  };
}
async function pushGmCampaignToCloud(cmp) {
  if (!cmp || typeof fetch !== "function") return false;
  try {
    const hubId = await getGmHubVaultId();
    const docEntry = serializeCampaignForCloud(cmp);
    await pushVaultCharacterDoc(hubId, docEntry);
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
async function deleteGmCampaignFromCloud(campaignId) {
  if (!campaignId || typeof fetch !== "function") return false;
  try {
    const hubId = await getGmHubVaultId();
    const url = `${firestoreBaseUrl(hubId)}/${encodeURIComponent(campaignId)}?key=${FIREBASE_API_KEY}`;
    const res = await fetch(url, { method: "DELETE" });
    if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`);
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
function scheduleGmCampaignPush(campaignId) {
  if (!campaignId || typeof fetch !== "function") return;
  if (gmCmpPushTimers[campaignId]) clearTimeout(gmCmpPushTimers[campaignId]);
  const t = setTimeout(() => {
    delete gmCmpPushTimers[campaignId];
    const cmp = loadGmCampaigns().find((c) => c.id === campaignId);
    if (cmp) pushGmCampaignToCloud(cmp);
  }, 700);
  if (t && typeof t.unref === "function") t.unref();
  gmCmpPushTimers[campaignId] = t;
}
async function syncGmCampaignsFromCloud() {
  if (typeof fetch !== "function") return false;
  gmHubState.status = "syncing";
  gmHubState.error = "";
  try {
    const hubId = await getGmHubVaultId();
    const docs = await fetchVaultCharacters(hubId);
    const remoteCmps = [];
    docs.forEach((d) => {
      if (d.species !== GM_CAMPAIGN_MARKER) return;
      try {
        const obj = JSON.parse(d.data);
        if (obj && obj.id && obj.name && obj.pwHash) {
          obj.updatedAt = Math.max(obj.updatedAt || 0, d.updatedAt || 1);
          remoteCmps.push(obj);
        }
      } catch { /* ignore malformed doc */ }
    });
    const localList = loadGmCampaigns();
    const localById = new Map(localList.map((c) => [c.id, c]));
    const remoteById = new Map(remoteCmps.map((c) => [c.id, c]));
    const merged = [];
    const toPush = [];
    let changed = false;

    remoteCmps.forEach((rem) => {
      const loc = localById.get(rem.id);
      if (!loc) {
        merged.push(rem);
        changed = true;
      } else if ((rem.updatedAt || 0) >= (loc.updatedAt || 0)) {
        // Preserve locally cached player chars while accepting newer campaign config/secrets/party links
        const locSlots = new Map((loc.party || []).map((s) => [s.slotId, s]));
        rem.party = (rem.party || []).map((s) => {
          const prev = locSlots.get(s.slotId);
          return prev && prev.chars ? Object.assign({}, s, { chars: prev.chars, lastSync: prev.lastSync, status: prev.status }) : s;
        });
        if ((rem.updatedAt || 0) > (loc.updatedAt || 0)) changed = true;
        merged.push(rem);
      } else {
        merged.push(loc);
        toPush.push(loc);
      }
    });
    localList.forEach((loc) => {
      if (!remoteById.has(loc.id)) {
        merged.push(loc);
        toPush.push(loc);
      }
    });
    merged.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
    saveGmCampaigns(merged);
    for (const c of toPush) {
      await pushGmCampaignToCloud(c);
    }
    gmHubState.status = "synced";
    gmHubState.lastSync = Date.now();
    gmHubState.error = "";
    return changed;
  } catch (err) {
    gmHubState.status = navigator.onLine === false ? "offline" : "error";
    gmHubState.error = err.message || String(err);
    return false;
  }
}
function getActiveGmCampaignId() {
  return safeSessionGet(GM_SESSION_KEY) || null;
}
function getActiveGmCampaign() {
  const id = getActiveGmCampaignId();
  if (!id) return null;
  return loadGmCampaigns().find((c) => c.id === id) || null;
}
function isGmUnlocked() {
  return !!getActiveGmCampaign();
}
function lockGmCampaign() {
  safeSessionRemove(GM_SESSION_KEY);
}
async function createGmCampaign(name, gmName, password) {
  const cleanName = String(name || "").trim().slice(0, 60);
  if (!cleanName) throw new Error("Enter a campaign name.");
  const pw = String(password || "");
  if (pw.length < 4) throw new Error("Campaign password must be at least 4 characters.");
  const list = loadGmCampaigns();
  if (list.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new Error(`A campaign named "${cleanName}" already exists.`);
  }
  const id = randomId("cmp_", 10);
  const pwHash = await hashCampaignPassword(id, pw, false);
  const now = Date.now();
  const cmp = {
    id,
    name: cleanName,
    gmName: String(gmName || "").trim().slice(0, 40),
    pwHash,
    legacyHash: false,
    createdAt: now,
    updatedAt: now,
    party: [],
    secrets: {},
    hiddenTalents: {},
    corruptionData: {},
  };
  list.unshift(cmp);
  saveGmCampaigns(list);
  safeSessionSet(GM_SESSION_KEY, id);
  await pushGmCampaignToCloud(cmp);
  return cmp;
}
async function unlockGmCampaign(campaignId, password) {
  const list = loadGmCampaigns();
  const cmp = list.find((c) => c.id === campaignId);
  if (!cmp || !cmp.pwHash) return false;
  const h = await hashCampaignPassword(cmp.id, password, !!cmp.legacyHash);
  if (h !== cmp.pwHash) return false;
  safeSessionSet(GM_SESSION_KEY, cmp.id);
  return true;
}
async function changeGmCampaignPassword(campaignId, newPassword) {
  const pw = String(newPassword || "");
  if (pw.length < 4) throw new Error("Campaign password must be at least 4 characters.");
  const list = loadGmCampaigns();
  const cmp = list.find((c) => c.id === campaignId);
  if (!cmp) throw new Error("Campaign not found.");
  cmp.pwHash = await hashCampaignPassword(cmp.id, pw, false);
  cmp.legacyHash = false;
  cmp.updatedAt = Date.now();
  saveGmCampaigns(list);
  await pushGmCampaignToCloud(cmp);
}
function deleteGmCampaign(campaignId) {
  const list = loadGmCampaigns().filter((c) => c.id !== campaignId);
  saveGmCampaigns(list);
  if (getActiveGmCampaignId() === campaignId) lockGmCampaign();
  deleteGmCampaignFromCloud(campaignId);
}
function updateActiveGmCampaign(mutator, { syncCloud = true } = {}) {
  const id = getActiveGmCampaignId();
  if (!id) return false;
  const list = loadGmCampaigns();
  const cmp = list.find((c) => c.id === id);
  if (!cmp) return false;
  mutator(cmp);
  if (syncCloud) cmp.updatedAt = Date.now();
  saveGmCampaigns(list);
  if (syncCloud) scheduleGmCampaignPush(id);
  return true;
}

function loadGmSecrets() {
  const cmp = getActiveGmCampaign();
  return cmp && cmp.secrets && typeof cmp.secrets === "object" ? cmp.secrets : {};
}
function saveGmSecrets(map) {
  updateActiveGmCampaign((cmp) => { cmp.secrets = map || {}; });
}
function getGmSecretDamage(charId) {
  const v = loadGmSecrets()[charId];
  return Number.isFinite(+v) ? Math.trunc(+v) : 0;
}
function setGmSecretDamage(charId, val) {
  const map = Object.assign({}, loadGmSecrets());
  const n = Math.trunc(+val || 0);
  if (n === 0) delete map[charId];
  else map[charId] = n;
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

/* ---------- GM Multi-Vault Party Manager (Scoped to Active Campaign) ---------- */
function loadGmParty() {
  const cmp = getActiveGmCampaign();
  return cmp && Array.isArray(cmp.party) ? cmp.party : [];
}
function saveGmParty(list, { syncCloud = true } = {}) {
  updateActiveGmCampaign((cmp) => { cmp.party = Array.isArray(list) ? list : []; }, { syncCloud });
}
async function fetchVaultCharacters(vaultId) {
  if (typeof fetch !== "function") throw new Error("Network fetch is unavailable.");
  const listUrl = `${firestoreBaseUrl(vaultId)}?pageSize=50&key=${FIREBASE_API_KEY}`;
  const res = await fetch(listUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  return (body.documents || [])
    .map(fromFirestoreDoc)
    .filter(Boolean)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}
async function pushVaultCharacterDoc(vaultId, entry) {
  if (typeof fetch !== "function") throw new Error("Network fetch is unavailable.");
  const url = `${firestoreBaseUrl(vaultId)}/${encodeURIComponent(entry.id)}?key=${FIREBASE_API_KEY}`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toFirestoreDoc(entry)),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}
async function gmAddPlayerVault(rawCode, playerLabel = "") {
  const code = String(rawCode || "").trim();
  if (code.length < 12) throw new Error("Player vault code must be at least 12 characters.");
  const vaultId = await deriveVaultId(code);
  const party = loadGmParty();
  if (party.some((s) => s.vaultId === vaultId)) {
    throw new Error("That player vault is already linked in your GM party.");
  }
  const chars = await fetchVaultCharacters(vaultId);
  const slot = {
    slotId: randomId("gmp_", 10),
    playerLabel: String(playerLabel || "").trim().slice(0, 40),
    code,
    vaultId,
    selectedCharId: chars.length ? chars[0].id : null,
    chars,
    lastSync: Date.now(),
    status: "synced",
    error: "",
  };
  party.push(slot);
  saveGmParty(party);
  return slot;
}
function gmRemovePlayerVault(slotId) {
  const party = loadGmParty();
  const slot = party.find((s) => s.slotId === slotId);
  const next = party.filter((s) => s.slotId !== slotId);
  saveGmParty(next);
  if (slot) {
    const secrets = loadGmSecrets();
    Object.keys(secrets).forEach((k) => { if (k.startsWith(`${slot.vaultId}:`)) delete secrets[k]; });
    saveGmSecrets(secrets);
    updateActiveGmCampaign((cmp) => {
      if (cmp.hiddenTalents) {
        Object.keys(cmp.hiddenTalents).forEach((k) => { if (k.startsWith(`${slot.vaultId}:`)) delete cmp.hiddenTalents[k]; });
      }
      if (cmp.corruptionData) {
        Object.keys(cmp.corruptionData).forEach((k) => { if (k.startsWith(`${slot.vaultId}:`)) delete cmp.corruptionData[k]; });
      }
    });
  }
}
function gmSelectVaultChar(slotId, charId) {
  const party = loadGmParty();
  const slot = party.find((s) => s.slotId === slotId);
  if (!slot) return false;
  slot.selectedCharId = charId || null;
  saveGmParty(party);
  return true;
}
function gmMovePlayerVault(slotId, delta) {
  const party = loadGmParty();
  const idx = party.findIndex((s) => s.slotId === slotId);
  const nextIdx = idx + (+delta || 0);
  if (idx < 0 || nextIdx < 0 || nextIdx >= party.length || nextIdx === idx) return false;
  const [item] = party.splice(idx, 1);
  party.splice(nextIdx, 0, item);
  saveGmParty(party);
  return true;
}
async function gmSyncAllVaults() {
  const party = loadGmParty();
  if (!party.length) return false;
  let changed = false;
  await Promise.all(party.map(async (slot) => {
    try {
      const chars = await fetchVaultCharacters(slot.vaultId);
      const prevJson = JSON.stringify(slot.chars || []);
      const nextJson = JSON.stringify(chars);
      if (prevJson !== nextJson) changed = true;
      slot.chars = chars;
      if (!slot.selectedCharId || !chars.some((c) => c.id === slot.selectedCharId)) {
        slot.selectedCharId = chars.length ? chars[0].id : null;
        changed = true;
      }
      slot.lastSync = Date.now();
      slot.status = "synced";
      slot.error = "";
    } catch (err) {
      slot.status = "error";
      slot.error = err.message || String(err);
    }
  }));
  saveGmParty(party, { syncCloud: false });
  return changed;
}
async function gmSaveSlotCharacter(slotId, charId, stateObj) {
  const party = loadGmParty();
  const slot = party.find((s) => s.slotId === slotId);
  if (!slot) throw new Error("Player vault not found.");
  const sum = charSummaryFromState(stateObj);
  const updated = {
    id: charId,
    ...sum,
    updatedAt: Date.now(),
    data: JSON.stringify(stateObj),
    dirty: false,
    deleted: false,
  };
  await pushVaultCharacterDoc(slot.vaultId, updated);
  const idx = (slot.chars || []).findIndex((c) => c.id === charId);
  if (idx >= 0) slot.chars[idx] = updated;
  else (slot.chars = slot.chars || []).unshift(updated);
  slot.lastSync = updated.updatedAt;
  slot.status = "synced";
  slot.error = "";
  saveGmParty(party, { syncCloud: false });
  // If this device's own Player vault matches the same vaultId, mirror into local roster too
  const localVault = loadVaultMeta();
  if (localVault && localVault.vaultId === slot.vaultId) {
    const roster = loadRoster();
    if (roster.chars[charId]) {
      roster.chars[charId] = updated;
      saveRoster(roster);
    }
  }
  return updated;
}

function rosterLoadStateById(id) {
  const roster = loadRoster();
  const entry = roster.chars[id];
  if (!entry || entry.deleted) return null;
  roster.activeId = id;
  saveRoster(roster);
  try {
    const st = Object.assign(newState(), JSON.parse(entry.data));
    migrateState(st);
    return st;
  } catch {
    return newState();
  }
}

function rosterCreateNew(stateObj) {
  const roster = loadRoster();
  const id = randomId("ch_", 12);
  const st = stateObj || newState();
  const sum = charSummaryFromState(st);
  roster.activeId = id;
  roster.chars[id] = {
    id, ...sum, updatedAt: Date.now(), dirty: true, deleted: false, data: JSON.stringify(st),
  };
  saveRoster(roster);
  if (loadVaultMeta()) scheduleCloudPush(id);
  return st;
}

function rosterDuplicateById(id) {
  const roster = loadRoster();
  const src = roster.chars[id];
  if (!src || src.deleted) return null;
  const st = Object.assign(newState(), JSON.parse(src.data));
  migrateState(st);
  st.name = st.name ? `${st.name} (Copy)` : "Copy";
  return rosterCreateNew(st);
}

function rosterDeleteById(id) {
  const roster = loadRoster();
  const entry = roster.chars[id];
  if (!entry) return null;
  const vault = loadVaultMeta();
  if (vault) {
    entry.deleted = true;
    entry.dirty = true;
    entry.updatedAt = Date.now();
  } else {
    delete roster.chars[id];
  }
  const remaining = Object.values(roster.chars)
    .filter((c) => !c.deleted)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  let nextState;
  if (remaining.length) {
    roster.activeId = remaining[0].id;
    saveRoster(roster);
    nextState = rosterLoadStateById(remaining[0].id);
  } else {
    saveRoster(roster);
    nextState = rosterCreateNew(newState());
  }
  if (vault) pushSingleEntry(vault, id);
  return nextState;
}

/* ---------- Firestore REST Sync ---------- */
function firestoreBaseUrl(vaultId) {
  return `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/vaults/${vaultId}/characters`;
}

function toFirestoreDoc(entry) {
  return {
    fields: {
      name: { stringValue: String(entry.name || "").slice(0, 120) },
      species: { stringValue: String(entry.species || "").slice(0, 40) },
      career: { stringValue: String(entry.career || "").slice(0, 80) },
      updatedAt: { integerValue: String(Math.max(1, Math.trunc(entry.updatedAt || Date.now()))) },
      data: { stringValue: String(entry.data || "{}").slice(0, 100000) },
    },
  };
}

function fromFirestoreDoc(doc) {
  const f = doc.fields || {};
  const id = String(doc.name || "").split("/").pop();
  if (!id || !f.data?.stringValue) return null;
  return {
    id,
    name: f.name?.stringValue || "",
    species: f.species?.stringValue || "",
    career: f.career?.stringValue || "",
    updatedAt: parseInt(f.updatedAt?.integerValue || "1", 10) || 1,
    data: f.data.stringValue,
    dirty: false,
    deleted: false,
  };
}

function scheduleCloudPush(charId) {
  if (syncPushTimer) clearTimeout(syncPushTimer);
  syncPushTimer = setTimeout(() => {
    syncPushTimer = null;
    const vault = loadVaultMeta();
    if (vault) pushSingleEntry(vault, charId);
  }, 1500);
}

async function pushSingleEntry(vault, charId) {
  if (typeof fetch !== "function") return;
  const roster = loadRoster();
  const entry = roster.chars[charId];
  if (!entry) return;
  syncState.status = "syncing";
  syncState.message = "";
  updateSyncUiOnly();
  try {
    const url = `${firestoreBaseUrl(vault.vaultId)}/${encodeURIComponent(charId)}?key=${FIREBASE_API_KEY}`;
    if (entry.deleted) {
      const res = await fetch(url, { method: "DELETE" });
      if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`);
      const latest = loadRoster();
      delete latest.chars[charId];
      saveRoster(latest);
    } else {
      const res = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toFirestoreDoc(entry)),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const latest = loadRoster();
      if (latest.chars[charId] && latest.chars[charId].updatedAt === entry.updatedAt) {
        latest.chars[charId].dirty = false;
        saveRoster(latest);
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

async function syncVaultNow({ onActiveUpdated, onAnyUpdated } = {}) {
  const vault = loadVaultMeta();
  if (!vault || typeof fetch !== "function") return;
  syncState.status = "syncing";
  syncState.message = "";
  updateSyncUiOnly();
  try {
    const listUrl = `${firestoreBaseUrl(vault.vaultId)}?pageSize=50&key=${FIREBASE_API_KEY}`;
    const res = await fetch(listUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    const remoteDocs = (body.documents || []).map(fromFirestoreDoc).filter(Boolean);
    const remoteById = new Map(remoteDocs.map((d) => [d.id, d]));

    const roster = loadRoster();
    let activeChanged = false;
    let anyChanged = false;
    const toPush = [];

    // 1. Merge remote -> local
    remoteById.forEach((rem, id) => {
      const loc = roster.chars[id];
      if (!loc) {
        roster.chars[id] = rem;
        anyChanged = true;
      } else if (loc.deleted) {
        toPush.push(id);
      } else if (rem.updatedAt > (loc.updatedAt || 0)) {
        roster.chars[id] = rem;
        anyChanged = true;
        if (roster.activeId === id) activeChanged = true;
      } else if ((loc.updatedAt || 0) > rem.updatedAt || loc.dirty) {
        toPush.push(id);
      }
    });

    // 2. Push local-only / dirty / deleted entries -> remote
    Object.values(roster.chars).forEach((loc) => {
      if (!remoteById.has(loc.id)) {
        if (loc.deleted) {
          delete roster.chars[loc.id];
        } else {
          toPush.push(loc.id);
        }
      }
    });

    // If local active slot was just an untouched blank starter and remote has characters, switch to newest remote
    const activeEntry = roster.chars[roster.activeId];
    if (activeEntry && !activeEntry.species && !activeEntry.career && !activeEntry.name && remoteDocs.length) {
      const newestRemote = remoteDocs.slice().sort((a, b) => b.updatedAt - a.updatedAt)[0];
      if (newestRemote && newestRemote.id !== roster.activeId) {
        delete roster.chars[roster.activeId];
        roster.activeId = newestRemote.id;
        activeChanged = true;
      }
    }

    saveRoster(roster);

    const uniquePush = [...new Set(toPush)];
    for (const id of uniquePush) {
      await pushSingleEntry(vault, id);
    }

    vault.lastSync = Date.now();
    saveVaultMeta(vault);
    syncState.status = "synced";
    syncState.lastSync = vault.lastSync;
    syncState.message = "";

    if (activeChanged && typeof onActiveUpdated === "function") {
      const updated = rosterLoadStateById(loadRoster().activeId);
      if (updated) onActiveUpdated(updated);
    } else if (anyChanged && typeof onAnyUpdated === "function") {
      onAnyUpdated();
    }
  } catch (err) {
    syncState.status = navigator.onLine === false ? "offline" : "error";
    syncState.message = navigator.onLine === false ? "Offline — saved locally" : `Sync error (${err.message || err})`;
  }
  updateSyncUiOnly();
}

async function connectVault(rawCode, { onActiveUpdated } = {}) {
  const code = String(rawCode || "").trim();
  const vaultId = await deriveVaultId(code);
  saveVaultMeta({ code, vaultId, lastSync: null });
  syncState.codeInput = "";
  await syncVaultNow({ onActiveUpdated });
}

function disconnectVault() {
  if (syncPushTimer) { clearTimeout(syncPushTimer); syncPushTimer = null; }
  saveVaultMeta(null);
  syncState.status = "idle";
  syncState.message = "";
  syncState.lastSync = null;
}

function updateSyncUiOnly() {
  if (typeof renderVaultDrawerIntoDom === "function") renderVaultDrawerIntoDom();
}
