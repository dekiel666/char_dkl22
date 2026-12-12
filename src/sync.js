/* global S, newState, migrateState, SPECIES, render */

const FIREBASE_PROJECT_ID = "char-dkl22-vault";
const FIREBASE_API_KEY = "AIzaSyC6DjnkjYW1ZXlhs8v3zFgbT9_cOz2Wz_Y";
const ROSTER_KEY = "dkl-roster-v1";
const VAULT_KEY = "dkl-vault-v1";
const VAULT_SALT = "dkl-char-vault-v1";

let syncState = {
  status: "idle", // idle | syncing | synced | offline | error
  message: "",
  lastSync: null,
  drawerOpen: false,
  showCode: false,
  codeInput: "",
};
let syncPushTimer = null;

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
  if (typeof crypto === "undefined" || !crypto.subtle) {
    throw new Error("Web Crypto is unavailable in this browser context.");
  }
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey("raw", enc.encode(normalized), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(VAULT_SALT), iterations: 100000, hash: "SHA-256" },
    keyMat,
    256
  );
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
}

function loadVaultMeta() {
  try {
    const v = JSON.parse(localStorage.getItem(VAULT_KEY));
    return v && v.vaultId && v.code ? v : null;
  } catch { return null; }
}

function saveVaultMeta(meta) {
  try {
    if (meta) localStorage.setItem(VAULT_KEY, JSON.stringify(meta));
    else localStorage.removeItem(VAULT_KEY);
  } catch { /* storage blocked */ }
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
    const r = JSON.parse(localStorage.getItem(ROSTER_KEY));
    if (r && r.chars && typeof r.chars === "object") return r;
  } catch { /* ignore */ }
  return { activeId: null, chars: {} };
}

function saveRoster(roster) {
  try { localStorage.setItem(ROSTER_KEY, JSON.stringify(roster)); } catch { /* storage full */ }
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

async function syncVaultNow({ onActiveUpdated } = {}) {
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
    const toPush = [];

    // 1. Merge remote -> local
    remoteById.forEach((rem, id) => {
      const loc = roster.chars[id];
      if (!loc) {
        roster.chars[id] = rem;
      } else if (loc.deleted) {
        toPush.push(id);
      } else if (rem.updatedAt > (loc.updatedAt || 0)) {
        roster.chars[id] = rem;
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
