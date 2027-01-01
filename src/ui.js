/* global DATA, CHARS, CHAR_NAMES, SPECIES, SPECIES_ORDER, RANDOM_TALENTS, DOOMINGS, CLASS_TRAPPINGS, CHAR_XP, SKILL_XP, CHAR_XP_1, SKILL_XP_1, SPELL_XP,
   PETTY_XP, TALENT_XP, ADVANCE_CAREER_XP, CHANGE_CAREER_XP, DEITIES, BLESSINGS_BY_CULT, COLOUR_LORES, OTHER_LORES,
   CHAOS_LORES, BACKGROUND_QUESTIONS, CONDITIONS, CRIT_LOCATIONS, newState, rnd, rollDice, d100, bonus, skillBase, skillSpec, findSkill, findTalent,
   findCareer, speciesCareers, parseChoice, isResolved, speciesFromRoll, careerFromRoll, rollUniqueCareer, randomTalentFromRoll, doomingFromRoll, baseChars,
   charBonusLimit, manualCharRollsValid, characteristicRollPool, creationTalents, allTalents, groupTalentsByName, talentCount, hasTalent, talentStackLimit, canAddCreationTalent, creationTalentDuplicateIssues,
   resolvedCareerSkills, creationSkillAdv,
   isCareerSkill, careerListsSkill, talentAdvanceCareerSkills, careerLevelSkills, derive, parseAmount, parseCoinsInput, parsePrice, fmtMoney, rollWealth, gearIndex, findGear, gearForInventoryItem, encOf,
   purseTotal, extraMoneyPennies, itemEnc, inventoryItems, computeEncumbrance, itemStorageLoc, gearForArmourSheet, isShieldGear, armourVisibleOnSheet, itemIsWeapon,
   ownedStorageLocations, containerStorageLabel, isMountOrVehicle, allowedStorageLocationsForItem, migrateState, isSafePortraitDataUrl, discardGearByKey, returnBuyItem, restoreDiscardedGear, itemNoteOf,
   TRAPPING_CAT_ORDER, trappingCategory, trappingEffectiveEnc, stackTrappingItems, STATUS_LADDER,
   startingTrappings, advCost, charAdvPoints, skillAdvPoints, nextCharAdvCost, nextSkillAdvCost, partialAdvances, canReturnToFiveMode, applyCharAdvance, applySkillAdvance,
   spellCost, charAvailable, careerTalentEntries, ticksNeeded, xpSpent, magicProfile,
   spellsOfLore, findSpell, findMiracle, invalidMagicItems, pruneInvalidMagic, skillMatchesEntry,
   syncState, ensureRosterInitialized, rosterEntries, rosterActiveId,
   rosterSaveActiveState, rosterLoadStateById, rosterReadStateById, rosterSaveEntryById,
   rosterCreateNew, rosterDuplicateById, rosterDeleteById,
   findRosterDuplicates, deduplicateRosterAndCloud,
   validateCharacterJson, findImportMatch, rosterUpsertImported, getGmSecretDamage, setGmSecretDamage,
   getGmHiddenTalents, toggleGmHiddenTalent, getGmCorruptionRecord, updateGmCorruptionRecord, getGmGearRecord, updateGmGearRecord,
   getGmCombatTracker, updateGmCombatTracker, randomId,
   loadSyncConflicts, dismissSyncConflict, restoreSyncConflict,
   loadPlayerNotifs, markAllNotifsRead, clearPlayerNotifs, unreadNotifCount,
   reportAppError, listErrorLogs, updateErrorLog, deleteErrorLog,
   loadAppRole, saveAppRole, loadGmCampaigns, getActiveGmCampaign, getActiveGmCampaignId, setActiveGmCampaignId, isGmUnlocked,
   createGmCampaign, regenerateGmInviteCode, setGmCampaignIndividualAdv, deleteGmCampaign,
   gmHubState, syncGmCampaignsFromCloud,
   isDevUnlocked, lockDevView, unlockDevView,
   listAppStorageEntries, devDeleteStorageKey, devCheckLocalStorageWritable,
   loadGmParty, gmRemovePlayerVault, gmMovePlayerVault, gmSyncAllVaults, gmSaveSlotCharacter,
   safeLocalGet, safeLocalSet, safeSessionGet, safeSessionSet,
   getAuthUser, isSignedIn, hasNativeGoogleSignIn, isLegacyAndroidWebView, canUseWebGoogleSignIn,
   authSignUpEmail, authSignInEmail, authSendPasswordReset, authStartGoogleSignIn,
   authHandleOAuthCallbackOnBoot, authSignOut, authDeleteAccount,
   syncAccountNow, loadPlayerJoinedCampaigns,
   playerJoinCampaign, playerToggleCampaignChar, playerLeaveCampaign,
   publishCharacterShare, revokeCharacterShare, fetchCharacterShare, buildShareUrl, getShareIdFromLocation */

const STORE_KEY = "dkl-character-v1";
const STEP_KEY = "dkl-step";
const UNDO_STORE_KEY = "dkl-xp-undo-v1";
const WH_ICONS = {
  sheet: `<path d="M6 3h11a2 2 0 0 1 2 2v13a3 3 0 0 1-3 3H7a2 2 0 0 1-2-2V5a2 2 0 0 1 1-2z"/><path d="M9 8h6M9 12h6M9 16h4"/>`,
  xp: `<path d="M12 2.5l2.2 6.2L20.5 11l-6.3 2.3L12 19.5l-2.2-6.2L3.5 11l6.3-2.3z"/><circle cx="12" cy="11" r="1.4" fill="currentColor" stroke="none"/>`,
  gear: `<path d="M5 9a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9z"/><path d="M9 7V5.5A2.5 2.5 0 0 1 11.5 3h1A2.5 2.5 0 0 1 15 5.5V7"/><path d="M5 12h14"/><rect x="10.5" y="11" width="3" height="3.2" rx="0.6"/>`,
  market: `<path d="M12 4v16M7 20h10M5 8h14"/><path d="M7 8l-2.5 5.5a3 3 0 0 0 5 0L7 8zM17 8l-2.5 5.5a3 3 0 0 0 5 0L17 8z"/>`,
  purse: `<path d="M9 4l1.5 3h3L15 4"/><path d="M9.5 7h5c2.8 1.4 4.5 4.2 4.5 7.4A5.6 5.6 0 0 1 13.4 20h-2.8A5.6 5.6 0 0 1 5 14.4C5 11.2 6.7 8.4 9.5 7z"/><circle cx="12" cy="14" r="2.2"/>`,
  setup: `<path d="M20 4c-5.5.5-10 3.5-12.8 8.2L5 19l6.8-2.2C16.5 14 19.5 9.5 20 4z"/><path d="M5 19l6-6M11 9.5l3.5 3.5"/>`,
  lock: `<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/><circle cx="12" cy="16" r="1.2" fill="currentColor" stroke="none"/>`,
  unlock: `<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 7.6-1.7"/><circle cx="12" cy="16" r="1.2" fill="currentColor" stroke="none"/>`,
  search: `<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.4 15.4L20.5 20.5"/><circle cx="10.5" cy="10.5" r="2.5" stroke-dasharray="2 2"/>`,
  combat: `<path d="M5 19L19 5M15 5h4v4M6.5 14.5l3 3"/><path d="M19 19L5 5M9 5H5v4M17.5 14.5l-3 3"/>`,
  skills: `<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>`,
  talents: `<path d="M12 3l6 3v5c0 4-2.6 7.5-6 9-3.4-1.5-6-5-6-9V6l6-3z"/><path d="M12 8l1.2 2.5 2.8.4-2 2 .5 2.7-2.5-1.3-2.5 1.3.5-2.7-2-2 2.8-.4z"/>`,
  story: `<path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H19v17H7.5A2.5 2.5 0 0 0 5 21.5V4.5z"/><path d="M5 19.5A2.5 2.5 0 0 1 7.5 17H19"/><path d="M9 7h6M9 11h5"/>`,
  all: `<path d="M2.5 5.5h7A3.5 3.5 0 0 1 12 7.5a3.5 3.5 0 0 1 2.5-2h7v13h-7a3.5 3.5 0 0 0-2.5 1.5 3.5 3.5 0 0 0-2.5-1.5h-7v-13z"/><path d="M12 7.5v12.5"/>`,
  party: `<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="16.5" cy="9" r="2.3"/><path d="M15.5 19h5a4.2 4.2 0 0 0-4.2-4.2"/>`,
  stats: `<path d="M6 3v18M6 4h11l-2.5 4L17 12H6"/>`,
  corruption: `<path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"/><path d="M10.2 4.2L12 2l1.8 2.2M10.2 19.8L12 22l1.8-2.2M4.2 10.2L2 12l2.2 1.8M19.8 10.2L22 12l-2.2 1.8"/><circle cx="12" cy="12" r="2.8" fill="var(--card, #1b1815)"/>`,
  invite: `<circle cx="12" cy="12" r="6"/><path d="M12 2.5l1.5 2.2 2.6-.3.3 2.6 2.2 1.5-1.2 2.3 1.2 2.4-2.2 1.5-.3 2.6-2.6-.3L12 21.5l-1.5-2.2-2.6.3-.3-2.6-2.2-1.5 1.2-2.4-1.2-2.3 2.2-1.5.3-2.6 2.6.3z"/><path d="M10 12h4M12 10v4"/>`,
  feedback: `<path d="M4 6h16v12H4z"/><path d="M4 7l8 6 8-6"/><circle cx="12" cy="13" r="1.6" fill="currentColor" stroke="none"/>`,
  bug: `<ellipse cx="12" cy="13.5" rx="4.5" ry="5.5"/><path d="M9.5 8.5a2.5 2.5 0 0 1 5 0M4.5 11h3M16.5 11h3M4 15h3.5M16.5 15H20M6 19l2-1.5M18 19l-2-1.5M12 8v11"/>`,
  idea: `<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.7.6 1 1.3 1 2.1h5c0-.8.3-1.5 1-2.1A6 6 0 0 0 12 3z"/>`,
  shield: `<path d="M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6l7-3z"/><path d="M12 7v10M8.5 11h7"/>`,
  dice: `<polygon points="12,2.5 20.5,10 12,21.5 3.5,10"/><path d="M12 2.5v19M3.5 10l8.5 3 8.5-3"/>`,
  cloud: `<path d="M6.5 19h11a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.6 9.3 3.8 3.8 0 0 0 6.5 19z"/>`,
  sun: `<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/>`,
  moon: `<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>`,
  portrait: `<circle cx="12" cy="8.5" r="3.8"/><path d="M5 20c.8-4 3.5-6.2 7-6.2s6.2 2.2 7 6.2"/>`,
  camera: `<path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5V10A1.5 1.5 0 0 1 4 8.5z"/><circle cx="12" cy="14" r="3.2"/>`,
  share: `<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.3 10.8l7.4-4.1M8.3 13.2l7.4 4.1"/>`,
  bell: `<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>`,
  eye: `<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>`,
  users: `<circle cx="9" cy="8.5" r="3.2"/><path d="M3 20c.6-3.6 2.8-5.5 6-5.5s5.4 1.9 6 5.5"/><circle cx="16.5" cy="9.5" r="2.4"/><path d="M15.8 14.8c2.4.4 4.2 2 4.7 5.2"/>`,
};
function ico(name, cls = "") {
  const path = WH_ICONS[name] || "";
  return `<svg class="wh-ico${cls ? ` ${cls}` : ""}" viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
}
function renderPortraitThumb(st, sizeCls = "md", { editable = false, placeholder = false, interactive = true } = {}) {
  const src = st && isSafePortraitDataUrl(st.portrait) ? st.portrait : "";
  const inner = src
    ? `<img src="${esc(src)}" alt="${esc(st.name || "Character")} portrait" class="portrait-img">`
    : `<span class="portrait-empty">${ico("portrait", "lg")}</span>`;
  const sub = st
    ? [st.species && SPECIES[st.species] ? SPECIES[st.species].short : (st.species || ""), st.career || ""].filter(Boolean).join(" · ")
    : "";
  if (src && !interactive) {
    return `<span class="portrait-frame ${sizeCls}" aria-hidden="true">${inner}</span>`;
  }
  if (src) {
    return `<button type="button" class="portrait-frame ${sizeCls}${editable ? " editable" : " viewable"}" data-act="openPortraitModal" data-portrait-src="${esc(src)}" data-portrait-name="${esc(st.name || "Character")}" data-portrait-sub="${esc(sub)}" data-portrait-edit="${editable ? "1" : "0"}" title="${editable ? "View or change portrait" : "View large portrait"}" aria-label="${editable ? "View or change character portrait" : "View large character portrait"}">${inner}${editable ? `<span class="portrait-cam no-print">${ico("camera")}</span>` : ""}</button>`;
  }
  if (editable) {
    return `<button type="button" class="portrait-frame ${sizeCls} editable is-empty" data-act="uploadPortrait" title="Upload portrait" aria-label="Upload character portrait">${inner}<span class="portrait-cam no-print">${ico("camera")}</span></button>`;
  }
  return placeholder ? `<span class="portrait-frame ${sizeCls} is-empty gm-empty-slot" aria-hidden="true">${inner}</span>` : "";
}
function drawCroppedPortraitToDataUrl(imgSource, w, h) {
  const size = 240;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#1b1815";
  ctx.fillRect(0, 0, size, size);
  const side = Math.min(w, h);
  const sx = Math.floor((w - side) / 2);
  const sy = Math.floor((h - side) / 2);
  ctx.drawImage(imgSource, sx, sy, side, side, 0, 0, size, size);
  let dataUrl = canvas.toDataURL("image/jpeg", 0.78);
  if (dataUrl.length > 26000) dataUrl = canvas.toDataURL("image/jpeg", 0.60);
  if (dataUrl.length > 34000) {
    const small = document.createElement("canvas");
    small.width = 160; small.height = 160;
    small.getContext("2d").drawImage(canvas, 0, 0, 160, 160);
    dataUrl = small.toDataURL("image/jpeg", 0.64);
  }
  return dataUrl;
}
function compressPortraitFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || (file.type && !file.type.startsWith("image/"))) {
      reject(new Error("Please pick an image file (PNG, JPG, or WebP)."));
      return;
    }
    const tryBitmapFallback = () => {
      if (typeof createImageBitmap !== "function") {
        reject(new Error("Unsupported or unreadable image on this device."));
        return;
      }
      createImageBitmap(file).then((bmp) => {
        try {
          const url = drawCroppedPortraitToDataUrl(bmp, bmp.width, bmp.height);
          if (typeof bmp.close === "function") bmp.close();
          resolve(url);
        } catch (err) {
          if (typeof bmp.close === "function") bmp.close();
          reject(new Error(err?.message || "Could not process image."));
        }
      }).catch(() => reject(new Error("Unsupported or corrupted image.")));
    };
    const reader = new FileReader();
    reader.onerror = () => tryBitmapFallback();
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => tryBitmapFallback();
      img.onload = () => {
        try {
          resolve(drawCroppedPortraitToDataUrl(img, img.naturalWidth || img.width, img.naturalHeight || img.height));
        } catch (err) {
          reject(new Error(err?.message || "Could not process image."));
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
const legacyKey = (b64) => { try { return atob(b64); } catch { return ""; } };
let S = load() || newState();
let step = safeSessionGet(STEP_KEY) || safeSessionGet(legacyKey("d2ZycDZlLXN0ZXA=")) || "";
const undoStack = [];
function loadUndoMap() {
  try {
    const raw = JSON.parse(safeLocalGet(UNDO_STORE_KEY) || "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  } catch { return {}; }
}
function saveUndoStackForActive() {
  const cid = typeof rosterActiveId === "function" ? rosterActiveId() : "";
  if (!cid) return;
  const map = loadUndoMap();
  const tail = undoStack.slice(-10);
  if (tail.length) map[cid] = tail;
  else delete map[cid];
  try { safeLocalSet(UNDO_STORE_KEY, JSON.stringify(map)); } catch { /* quota fallback */ }
}
function loadUndoStackForChar(charId) {
  undoStack.length = 0;
  if (!charId) return;
  const arr = loadUndoMap()[charId];
  if (Array.isArray(arr)) {
    arr.slice(-10).forEach((snap) => { if (typeof snap === "string") undoStack.push(snap); });
  }
}
loadUndoStackForChar(typeof rosterActiveId === "function" ? rosterActiveId() : "");
let shopFilter = { q: "", table: "", cat: "All", all: false, tab: "market", affordable: false, customOpen: false, cashMode: "add", noteKey: "", restoreSel: {}, restoreReason: "" };
let careerFilter = { cls: "All", q: "", open: false };
let lookupFilter = { q: "", type: "all", ownedOnly: false, open: false };
let sheetUi = { mobileTab: "combat", skillQ: "", trainedOnly: false };
let navShowCompleted = false;
let liveUi = { condTip: null, showCritForm: false, showPurseForm: false };
let appRole = loadAppRole(); // null (pick) | "player" | "gm"
let pendingImport = null;
let authUi = {
  mode: "signin", // signin | signup
  email: "",
  password: "",
  displayName: "",
  busy: false,
  error: "",
};
let gmUi = {
  tab: "overview", // overview | party | xp | combat | corruption | vaults
  xpAmount: "100",
  xpNote: "",
  xpTarget: "all",
  secretInputs: {},
  corrInputs: {},
  gearInputs: {},
  singleXpInputs: {},
  fateNotes: {},
  inspectSlotId: null,
  inspectArchiveCharId: null,
  showSwitcher: false,
  showNewCampaign: false,
  newCmpName: "",
  newCmpGm: "",
  newCmpError: "",
  editXp: null,
  xpBusy: false,
  collapsedCards: {},
  openBoxes: {},
  gmRestoreExclude: {},
  gmCardRestoreSel: {},
  moreOpen: false,
  combatSortByInit: true,
  partyLoot: { gc: "", ss: "", dd: "", note: "", splitEqually: true, itemName: "", itemEnc: "", itemLoc: "Carried", itemNote: "" },
  npcDraft: { name: "", init: "30", wounds: "12", tb: "3", note: "" },
};
const GM_QUICK_CONDS = ["Bleeding", "Prone", "Stunned", "Fatigued", "Poisoned", "Ablaze", "Blinded", "Entangled", "Surprised", "Unconscious"];
let advEditXp = null;
let setupLockUi = { reason: "", busy: false };
let devUi = {
  lockPass: "",
  lockError: "",
  rawJson: "",
  resetCmpId: "",
  resetCmpPass: "",
  feedback: { items: [], filter: "open", loading: false, loaded: false, error: "" },
  errorLogs: { items: [], filter: "open", loading: false, loaded: false, error: "" },
};
let feedbackUi = { open: false, kind: "bug", title: "", details: "", author: "", busy: false, error: "" };
let shareUi = { open: false, source: "player", slotId: "", charId: "", name: "", shareId: "", shareOwnerUid: "", busy: false, error: "" };
let sharedView = { shareId: typeof getShareIdFromLocation === "function" ? getShareIdFromLocation() : "", loading: false, error: "", record: null };
let portraitModal = { open: false, src: "", name: "", sub: "", editable: false };
let notifUi = { open: false };
let partyUi = { open: false, campaignId: "" };
const WAKE_KEY = "dkl-keep-awake-v1";
let keepAwakeEnabled = safeLocalGet(WAKE_KEY) === "1";
let wakeLockSentinel = null;
let charAssignUi = { pickIdx: null, swapCh: null };
let prevAutoRollsA = null;
const OVERLAY_ORDER = ["gmInspect", "vault", "lookup", "gmMore", "import", "feedback", "share", "party", "notif", "portrait"];
let overlayStack = [];
let suppressOverlayPop = 0;
function isOverlayCurrentlyOpen(id) {
  switch (id) {
    case "portrait": return !!portraitModal.open;
    case "notif": return !!notifUi.open;
    case "party": return !!partyUi.open;
    case "share": return !!shareUi.open;
    case "feedback": return !!feedbackUi.open;
    case "import": return !!pendingImport;
    case "gmMore": return !!gmUi.moreOpen;
    case "vault": return !!syncState.drawerOpen;
    case "lookup": return !!(lookupFilter.open || (lookupFilter.q || "").trim().length > 0);
    case "gmInspect": return !!(gmUi.inspectSlotId || gmUi.inspectArchiveCharId);
    default: return false;
  }
}
function closeOverlayById(id) {
  if (id === "portrait") portraitModal.open = false;
  else if (id === "notif") notifUi.open = false;
  else if (id === "party") partyUi.open = false;
  else if (id === "share") { shareUi.open = false; shareUi.error = ""; }
  else if (id === "feedback") { feedbackUi.open = false; feedbackUi.error = ""; }
  else if (id === "import") pendingImport = null;
  else if (id === "gmMore") gmUi.moreOpen = false;
  else if (id === "vault") { syncState.drawerOpen = false; syncState.frozenOrder = null; }
  else if (id === "lookup") { lookupFilter.open = false; lookupFilter.q = ""; }
  else if (id === "gmInspect") { gmUi.inspectSlotId = null; gmUi.inspectArchiveCharId = null; }
}
function syncOverlayHistory({ popClosed = true } = {}) {
  if (typeof window === "undefined" || !window.history || typeof window.history.pushState !== "function" || sharedView.shareId) return;
  const href = String(window.location?.href || "");
  if (/[?#&](code|id_token|oauth_error|error)=/.test(href)) return;
  const openNow = OVERLAY_ORDER.filter(isOverlayCurrentlyOpen);
  const removed = overlayStack.filter((id) => !openNow.includes(id));
  const added = openNow.filter((id) => !overlayStack.includes(id));
  const hash = window.location.hash || currentRouteHash();

  // Direct overlay swap (e.g. Account drawer -> Party modal, or Share -> Account):
  // replace the synthetic history entry in-place so we NEVER fire an async history.back() popstate that closes the new modal!
  if (removed.length && added.length) {
    overlayStack = overlayStack.filter((id) => openNow.includes(id));
    const curOv = window.history.state && window.history.state.__overlay;
    const replaceFirst = !!(curOv && removed.includes(curOv));
    added.forEach((id, idx) => {
      overlayStack.push(id);
      const nextState = { __overlay: id, __overlayDepth: overlayStack.length };
      try {
        if (replaceFirst && idx === 0 && typeof window.history.replaceState === "function") {
          window.history.replaceState(nextState, "", hash);
        } else {
          window.history.pushState(nextState, "", hash);
        }
      } catch { /* ignore history restrictions on opaque origins */ }
    });
    return;
  }

  if (removed.length) {
    overlayStack = overlayStack.filter((id) => openNow.includes(id));
    if (popClosed && !suppressHashPush) {
      const curOv = window.history.state && window.history.state.__overlay;
      if (curOv && removed.includes(curOv)) {
        suppressOverlayPop += 1;
        const resetTimer = typeof setTimeout === "function"
          ? setTimeout(() => { suppressOverlayPop = Math.max(0, suppressOverlayPop - 1); }, 120)
          : null;
        if (resetTimer && typeof resetTimer.unref === "function") resetTimer.unref();
        try { window.history.back(); } catch { suppressOverlayPop = Math.max(0, suppressOverlayPop - 1); }
      }
    }
  }
  if (added.length) {
    suppressOverlayPop = 0;
    added.forEach((id) => {
      overlayStack.push(id);
      try {
        window.history.pushState({ __overlay: id, __overlayDepth: overlayStack.length }, "", hash);
      } catch { /* ignore history restrictions on opaque origins */ }
    });
  }
}
let toastState = { msg: "", kind: "info", actionAct: "", actionLabel: "", actionArg: "", timer: null };
let gmPollTimer = null;
let gmPollInFlight = false;
let playerPollTimer = null;
function updateWakeBtnDom() {
  const b = document.getElementById("wakeToggleBtn");
  if (b) {
    b.classList.toggle("active", !!keepAwakeEnabled);
    b.setAttribute("aria-pressed", keepAwakeEnabled ? "true" : "false");
    b.setAttribute("title", keepAwakeEnabled ? "Keep Screen Awake: ON (tap to turn off)" : "Keep Screen Awake: OFF (tap to stay awake)");
  }
  const mb = document.getElementById("menuWakeBtn");
  if (mb) {
    mb.textContent = keepAwakeEnabled ? "Keep Screen Awake: ON" : "Keep Screen Awake: OFF";
    mb.setAttribute("aria-pressed", keepAwakeEnabled ? "true" : "false");
  }
}
async function applyKeepAwake(enabled, { quiet = false } = {}) {
  keepAwakeEnabled = !!enabled;
  safeLocalSet(WAKE_KEY, keepAwakeEnabled ? "1" : "0");
  updateWakeBtnDom();
  if (typeof window !== "undefined" && window.AndroidBridge?.setKeepScreenOn) {
    try { window.AndroidBridge.setKeepScreenOn(keepAwakeEnabled); } catch { /* ignore */ }
  }
  if (keepAwakeEnabled) {
    if (typeof navigator !== "undefined" && navigator.wakeLock?.request) {
      try {
        if (!wakeLockSentinel || wakeLockSentinel.released) {
          wakeLockSentinel = await navigator.wakeLock.request("screen");
          wakeLockSentinel.addEventListener?.("release", () => { wakeLockSentinel = null; });
        }
      } catch { /* fallback to Android bridge or browser unsupported */ }
    }
    if (!quiet) showToast("Keep Screen Awake: ON", "ok");
  } else {
    if (wakeLockSentinel) {
      try { await wakeLockSentinel.release(); } catch { /* ignore */ }
      wakeLockSentinel = null;
    }
    if (!quiet) showToast("Keep Screen Awake: OFF", "info");
  }
}
function renderNotifBadgeIntoDom() {
  const btnEl = document.getElementById("notifBtn");
  const badgeEl = document.getElementById("notifBadge");
  if (!btnEl) return;
  const list = loadPlayerNotifs();
  const unread = unreadNotifCount();
  const show = appRole === "player" && !sharedView.shareId && (isSignedIn() || list.length > 0);
  btnEl.style.display = show ? "" : "none";
  btnEl.classList.toggle("has-unread", unread > 0);
  if (badgeEl) {
    badgeEl.hidden = unread <= 0;
    badgeEl.textContent = unread > 9 ? "9+" : String(unread);
  }
}
function renderPartyFriendsCardsHtml(partyCards, activeCharId = "") {
  const cards = Array.isArray(partyCards) ? partyCards : [];
  if (!cards.length) {
    return `<p class="small muted" style="margin:6px 0">No party mates synced yet. Characters appear here once party members or the GM syncs.</p>`;
  }
  return `<div class="party-friends-grid">${cards.map((c) => {
    const isMe = activeCharId && c.charId === activeCharId;
    const wPct = c.maxWounds > 0 ? Math.min(100, Math.round((c.curWounds / c.maxWounds) * 100)) : 100;
    const wCls = c.maxWounds > 0 && c.curWounds <= Math.max(1, Math.floor(c.maxWounds * 0.35)) ? " over" : c.maxWounds > 0 && c.curWounds < c.maxWounds ? " near" : " ok-fill";
    const meta = [c.species, c.career ? `${c.career}${c.careerTitle ? ` (${c.careerTitle})` : ""}` : ""].filter(Boolean).join(" · ");
    const thumb = renderPortraitThumb({ name: c.name, species: c.species, career: c.career, portrait: c.portrait }, "gm", { editable: false, placeholder: true });
    return `<div class="party-friend-card${isMe ? " is-me" : ""}">
      <div class="party-friend-head">
        ${thumb}
        <div class="party-friend-info">
          <div class="party-friend-name"><b>${esc(c.name || "Unnamed")}</b>${isMe ? ` <span class="tag active-tag">You</span>` : ""}${c.playerLabel ? ` <span class="tag">${esc(c.playerLabel)}</span>` : ""}</div>
          <div class="small muted">${esc(meta || "Adventurer")}${c.status ? ` · ${esc(c.status)}` : ""}</div>
        </div>
      </div>
      ${c.maxWounds > 0 ? `<div class="party-friend-hp">
        <span class="small muted">Wounds</span>
        <div class="trap-enc-bar"><div class="trap-enc-fill${wCls}" style="width:${wPct}%"></div></div>
        <b class="small tabular-nums">${c.curWounds}/${c.maxWounds}</b>
      </div>` : ""}
      ${c.ambition ? `<div class="small party-friend-amb"><span class="muted">Ambition:</span> ${esc(c.ambition)}</div>` : ""}
    </div>`;
  }).join("")}</div>`;
}
function shouldAutoReportToastError(msg) {
  const s = String(msg || "").trim();
  if (!s || s.length < 4) return false;
  // Skip expected user-input validation hints (only auto-report real runtime/network/app errors)
  if (/^(?:Enter |Please |Complete this step|Not enough |Select |Tick |Invalid (?:email|password|height|age)|Height |Age |2d10 |Maximum (?:allowed|\d+ characters)|Must be (?:at least|at most|a )|You already have|Create a character|Sign in first|Google Sign-In was cancelled)/i.test(s)) {
    return false;
  }
  if (/already listed|already selected|cannot contain HTML|must be between|must be a whole|must be a valid|must be at least|must be at most/i.test(s)) {
    return false;
  }
  return true;
}
function showToast(msg, kind = "info", opts = {}) {
  if (toastState.timer) { clearTimeout(toastState.timer); toastState.timer = null; }
  toastState.msg = String(msg || "");
  toastState.kind = kind;
  toastState.actionAct = String(opts?.actionAct || "");
  toastState.actionLabel = String(opts?.actionLabel || "");
  toastState.actionArg = String(opts?.actionArg || "");
  renderToastIntoDom();
  if (kind === "error" && shouldAutoReportToastError(toastState.msg) && typeof reportAppError === "function") {
    const ctx = currentFeedbackContext();
    reportAppError({ source: "toast", message: toastState.msg, stack: "", screen: ctx.screen, platform: ctx.platform });
  }
  if (toastState.msg && typeof setTimeout === "function") {
    const dur = toastState.actionAct ? 8000 : 4500;
    const t = setTimeout(() => {
      toastState.msg = "";
      toastState.actionAct = "";
      toastState.actionLabel = "";
      toastState.actionArg = "";
      toastState.timer = null;
      renderToastIntoDom();
    }, dur);
    if (t && typeof t.unref === "function") t.unref();
    toastState.timer = t;
  }
}
function renderToastIntoDom() {
  const el = document.getElementById("toastHost");
  if (!el) return;
  const actBtn = (toastState.actionAct && toastState.actionLabel)
    ? `<button type="button" class="btn sm toast-act-btn" data-act="${esc(toastState.actionAct)}" data-arg="${esc(toastState.actionArg)}">${esc(toastState.actionLabel)}</button>`
    : "";
  el.innerHTML = toastState.msg
    ? `<div class="toast-box toast-${esc(toastState.kind)}" role="status"><span>${esc(toastState.msg)}</span>${actBtn}<button type="button" class="toast-close" data-act="dismissToast" aria-label="Dismiss">×</button></div>`
    : "";
}
function currentFeedbackContext() {
  const screen = appRole === "gm"
    ? `gm:${gmUi.tab || "overview"}`
    : appRole === "dev"
      ? "dev"
      : appRole === "player"
        ? `player:${step || "sheet"}`
        : "role-picker";
  const isApp = typeof window !== "undefined" && !!window.AndroidBridge;
  const w = typeof window !== "undefined" && window.innerWidth ? window.innerWidth : 0;
  const theme = typeof document !== "undefined" && document.documentElement?.getAttribute?.("data-theme") === "dark" ? "dark" : "light";
  const env = isApp ? "Android App" : (w && w <= 700 ? "Mobile Web" : "Desktop Web");
  return { screen, platform: `${env}${w ? ` (${w}px` : " ("}${w ? `, ${theme})` : `${theme})`}` };
}
function renderModalIntoDom() {
  const el = document.getElementById("appModal");
  if (!el) return;
  try {
    renderModalIntoDomInner(el);
  } finally {
    syncOverlayHistory();
  }
}
function renderModalIntoDomInner(el) {
  if (portraitModal.open && portraitModal.src) {
    el.innerHTML = `<div class="modal-backdrop" data-backdrop-close="portrait" role="dialog" aria-modal="true" aria-label="Character Portrait">
      <div class="modal-card portrait-modal-card">
        <div class="fb-modal-head">
          <div>
            <h3 style="margin:0">${esc(portraitModal.name || "Character Portrait")}</h3>
            ${portraitModal.sub ? `<div class="small muted">${esc(portraitModal.sub)}</div>` : ""}
          </div>
          <button type="button" class="btn sm" data-act="closePortraitModal" aria-label="Close">×</button>
        </div>
        <div class="portrait-modal-img-wrap">
          <img src="${esc(portraitModal.src)}" alt="${esc(portraitModal.name || "Character")} portrait" class="portrait-modal-img">
        </div>
        <div class="modal-actions">
          ${portraitModal.editable ? `${btn("uploadPortrait", `${ico("camera")} Change Portrait`, "", "primary")}${btn("removePortraitFromModal", "Remove", "", "")}` : ""}
          ${btn("closePortraitModal", "Close", "", portraitModal.editable ? "" : "primary")}
        </div>
      </div>
    </div>`;
    return;
  }
  if (notifUi.open) {
    const list = loadPlayerNotifs();
    const rows = list.length
      ? list.map((n) => `<div class="notif-row${n.read ? "" : " is-unread"}">
          <div class="notif-row-head">
            <b>${esc(n.charName || "Campaign Update")}</b>
            <span class="small muted">${esc(fmtShortTime(n.ts))}</span>
          </div>
          <div class="small">${esc(n.summary)}</div>
        </div>`).join("")
      : `<p class="small muted" style="margin:8px 0">No GM changes or campaign notifications yet. When your GM awards XP, changes wounds/conditions, reveals mutations, or updates gear, updates appear here automatically.</p>`;
    el.innerHTML = `<div class="modal-backdrop" data-backdrop-close="notif" role="dialog" aria-modal="true" aria-label="Campaign Notifications">
      <div class="modal-card fb-modal-card">
        <div class="fb-modal-head">
          <h3>${ico("bell")} Campaign Notifications</h3>
          <button type="button" class="btn sm" data-act="closeNotifs" aria-label="Close">×</button>
        </div>
        <div class="notif-list">${rows}</div>
        <div class="modal-actions">
          ${list.length ? btn("clearNotifs", "Clear All", "", "sm") : ""}
          ${btn("closeNotifs", "Close", "", "sm primary")}
        </div>
      </div>
    </div>`;
    return;
  }
  if (partyUi.open) {
    const joined = loadPlayerJoinedCampaigns();
    const cmp = joined.find((j) => j.campaignId === partyUi.campaignId) || joined[0];
    const cards = cmp?.partyCards || [];
    const sharedAmbs = [...new Set(cards.map((c) => (c.partyAmbition || "").trim()).filter(Boolean))];
    el.innerHTML = `<div class="modal-backdrop" data-backdrop-close="party" role="dialog" aria-modal="true" aria-label="Campaign Party">
      <div class="modal-card party-modal-card">
        <div class="fb-modal-head">
          <div>
            <h3 style="margin:0">${ico("users")} ${esc(cmp?.name || "Campaign Party")}</h3>
            ${cmp?.gmName ? `<div class="small muted">GM: ${esc(cmp.gmName)} · Basic companion info</div>` : ""}
          </div>
          <button type="button" class="btn sm" data-act="closePartyModal" aria-label="Close">×</button>
        </div>
        ${sharedAmbs.length ? `<div class="party-shared-amb small"><b>Party Ambition:</b> ${sharedAmbs.map(esc).join(" / ")}</div>` : ""}
        ${renderPartyFriendsCardsHtml(cards, rosterActiveId())}
        <div class="modal-actions">
          ${btn("vaultSync", "↻ Refresh Party", "", "sm")}
          ${btn("closePartyModal", "Close", "", "sm primary")}
        </div>
      </div>
    </div>`;
    return;
  }
  if (pendingImport) {
    const { state, match } = pendingImport;
    const impSp = state.species && SPECIES[state.species] ? SPECIES[state.species].short : (state.species || "—");
    const exName = match.entry.name || "Unnamed character";
    const reason = match.matchedBy === "id" ? "same character ID" : "same character name";
    el.innerHTML = `<div class="modal-backdrop" data-backdrop-close="import" role="dialog" aria-modal="true" aria-label="Character Import Conflict">
      <div class="modal-card">
        <h3>Character Already Exists</h3>
        <p class="small">The imported character <b>${esc(state.name || "Unnamed")}</b> (${esc(impSp)}${state.career ? ` · ${esc(state.career)}` : ""}) matches an existing character in your roster/cloud sync by <b>${reason}</b>: <b>${esc(exName)}</b>.</p>
        <p class="small muted">Other characters and vault data will not be affected.</p>
        <div class="modal-actions">
          ${btn("importConfirmOverwrite", "Overwrite existing character", "", "primary")}
          ${btn("importConfirmCopy", "Import as new copy", "")}
          ${btn("importCancel", "Cancel", "")}
        </div>
      </div>
    </div>`;
    return;
  }
  if (feedbackUi.open) {
    const ctx = currentFeedbackContext();
    el.innerHTML = `<div class="modal-backdrop" data-backdrop-close="feedback" role="dialog" aria-modal="true" aria-label="Bug Report or Improvement Idea">
      <div class="modal-card fb-modal-card">
        <div class="fb-modal-head">
          <h3>${ico("feedback")} Report Bug / Suggest Idea</h3>
          <button type="button" class="btn sm" data-act="closeFeedback" aria-label="Close">×</button>
        </div>
        <div class="fb-kind-seg">
          <button type="button" class="chip-btn${feedbackUi.kind === "bug" ? " active" : ""}" data-act="feedbackKind" data-arg="bug">${ico("bug")} Bug Report</button>
          <button type="button" class="chip-btn${feedbackUi.kind === "idea" ? " active" : ""}" data-act="feedbackKind" data-arg="idea">${ico("idea")} Improvement Idea</button>
        </div>
        ${feedbackUi.error ? `<p class="warn small" style="margin:0">${esc(feedbackUi.error)}</p>` : ""}
        <label class="wide">Summary
          <input type="text" maxlength="120" data-fb="title" value="${esc(feedbackUi.title)}" placeholder="${feedbackUi.kind === "bug" ? "e.g. Bottom bar overlaps text on Combat tab" : "e.g. Add quick-roll button for Initiative"}">
        </label>
        <label class="wide">Details
          <textarea rows="4" maxlength="2000" data-fb="details" placeholder="${feedbackUi.kind === "bug" ? "What happened and how to reproduce it…" : "Describe what would make this better…"}">${esc(feedbackUi.details)}</textarea>
        </label>
        <label class="wide">Your name <span class="muted small">(optional)</span>
          <input type="text" maxlength="60" data-fb="author" value="${esc(feedbackUi.author)}" placeholder="e.g. Mateusz or character name">
        </label>
        <div class="small muted fb-ctx-line">Auto-attached: <code>${esc(ctx.screen)}</code> · ${esc(ctx.platform)}</div>
        <div class="modal-actions">
          ${btn("submitFeedback", feedbackUi.busy ? "Sending…" : "Send Feedback", "", "primary", feedbackUi.busy)}
          ${btn("closeFeedback", "Cancel", "", "", feedbackUi.busy)}
        </div>
      </div>
    </div>`;
    return;
  }
  if (shareUi.open) {
    const user = getAuthUser();
    const hasLink = !!shareUi.shareId;
    const shareUrl = hasLink ? buildShareUrl(shareUi.shareId) : "";
    const isOwner = !!(user && shareUi.shareOwnerUid && shareUi.shareOwnerUid === user.uid);
    const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
    const bodyHtml = !user
      ? `<p class="small">Sign in to your Firebase account to publish a live read-only Character Sheet link.</p>
         <div class="modal-actions">
           ${btn("shareOpenSignIn", "Sign In", "", "primary")}
           ${btn("closeShareModal", "Close", "")}
         </div>`
      : hasLink
        ? `<p class="small">Anyone with this link can view a <b>read-only</b> Character Sheet for <b>${esc(shareUi.name || "Unnamed")}</b> (no sign-in needed).${isOwner ? " Live updates sync automatically when you edit this character." : ""}</p>
           ${shareUi.error ? `<p class="warn small" style="margin:0">${esc(shareUi.error)}</p>` : ""}
           <div class="share-url-row">
             <input type="text" class="share-url-in" value="${esc(shareUrl)}" readonly aria-label="Read-only character share URL">
             ${btn("shareCopyUrl", "Copy Link", "", "sm primary", shareUi.busy)}
           </div>
           <div class="modal-actions">
             ${canNativeShare ? btn("shareNativeUrl", `${ico("share")} Share…`, "", "sm", shareUi.busy) : ""}
             ${isOwner ? btn("sharePublish", shareUi.busy ? "Updating…" : "↻ Update Snapshot", "", "sm", shareUi.busy) : btn("sharePublishNew", shareUi.busy ? "Creating…" : "Create My Own Link", "", "sm", shareUi.busy)}
             ${isOwner ? btn("shareRevoke", shareUi.busy ? "Revoking…" : "Revoke Link", "", "sm", shareUi.busy) : ""}
             ${btn("closeShareModal", "Done", "", "sm", shareUi.busy)}
           </div>`
        : `<p class="small">Publish a private, <b>read-only</b> Character Sheet link for <b>${esc(shareUi.name || "Unnamed")}</b>. Anyone with the link can view it without signing in, and you can revoke access anytime.</p>
           ${shareUi.error ? `<p class="warn small" style="margin:0">${esc(shareUi.error)}</p>` : ""}
           <div class="modal-actions">
             ${btn("sharePublish", shareUi.busy ? "Creating…" : `${ico("share")} Create Live Share Link`, "", "primary", shareUi.busy)}
             ${btn("closeShareModal", "Cancel", "", "", shareUi.busy)}
           </div>`;
    el.innerHTML = `<div class="modal-backdrop" data-backdrop-close="share" role="dialog" aria-modal="true" aria-label="Share Character View">
      <div class="modal-card fb-modal-card">
        <div class="fb-modal-head">
          <h3>${ico("share")} Share Character View</h3>
          <button type="button" class="btn sm" data-act="closeShareModal" aria-label="Close">×</button>
        </div>
        ${bodyHtml}
      </div>
    </div>`;
    return;
  }
  if (gmUi.moreOpen && appRole === "gm" && isSignedIn() && getActiveGmCampaign() && !gmUi.showSwitcher) {
    const moreTabs = [
      { arg: "party", icon: ico("stats", "nav"), label: "Party Overview" },
      { arg: "corruption", icon: ico("corruption", "nav"), label: "Corruption & Mutations" },
      { arg: "gear", icon: ico("gear", "nav"), label: "Gear & Secret Items" },
    ];
    const cmp = getActiveGmCampaign();
    const hasGearBadge = Object.values(cmp?.gearData || {}).some((rec) =>
      (rec?.adds?.length || 0) + (rec?.removals?.length || 0) + (rec?.coins?.length || 0) > 0
    );
    el.innerHTML = `<div class="gm-more-backdrop" data-backdrop-close="gmMore" role="dialog" aria-modal="true" aria-label="More GM views">
      <div class="gm-more-sheet" role="menu">
        <div class="gm-more-head"><b>More GM Views</b><button type="button" class="btn sm" data-act="gmCloseMore" aria-label="Close">×</button></div>
        ${moreTabs.map((t) => `<button type="button" role="menuitem" class="gm-more-item${gmUi.tab === t.arg ? " active" : ""}" data-act="gmTab" data-arg="${t.arg}">
          <span class="gm-more-ico" aria-hidden="true">${t.icon}</span>
          <span>${t.label}</span>
          ${t.arg === "gear" && hasGearBadge ? `<span class="badge">•</span>` : ""}
        </button>`).join("")}
      </div>
    </div>`;
    return;
  }
  el.innerHTML = "";
}
function handleJsonImportText(text) {
  const res = validateCharacterJson(text);
  if (!res.ok) {
    showToast(res.error, "error");
    return false;
  }
  const match = findImportMatch(res.state, res.sourceId);
  if (match) {
    pendingImport = { state: res.state, sourceId: res.sourceId, match };
    renderModalIntoDom();
    return true;
  }
  let out;
  try {
    out = rosterUpsertImported(res.state, { mode: "new", sourceId: res.sourceId });
  } catch (err) {
    showToast(err.message || String(err), "error");
    return false;
  }
  S = out.state;
  undoStack.length = 0;
  step = "sheet";
  render();
  showToast(`Imported "${S.name || "Character"}" as a new entry.`, "ok");
  return true;
}
function updatePlayerPolling() {
  if (playerPollTimer) { clearInterval(playerPollTimer); playerPollTimer = null; }
  if (appRole !== "player" || !isSignedIn() || sharedView.shareId || typeof setInterval !== "function") return;
  const hasPending = loadPlayerPendingJoins().some((p) => p && p.status === "pending");
  const hasJoined = loadPlayerJoinedCampaigns().length > 0;
  if (!hasPending && !hasJoined) return;
  const t = setInterval(() => {
    if (appRole !== "player" || !isSignedIn() || sharedView.shareId) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    if (syncState.status === "syncing") return;
    const activeTag = typeof document !== "undefined" ? document.activeElement?.tagName : "";
    if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    syncAccountNow({ onActiveUpdated: applySyncedActiveCharacter, onAnyUpdated: () => render() });
  }, 5000);
  if (t && typeof t.unref === "function") t.unref();
  playerPollTimer = t;
}
function updateGmPolling() {
  if (gmPollTimer) { clearInterval(gmPollTimer); gmPollTimer = null; }
  if (appRole === "gm" && isSignedIn() && getActiveGmCampaign() && !gmUi.showSwitcher && typeof setInterval === "function") {
    const t = setInterval(() => {
      if (appRole !== "gm" || !isSignedIn() || !getActiveGmCampaign() || gmPollInFlight) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      const activeTag = typeof document !== "undefined" ? (document.activeElement?.tagName || "") : "";
      if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") return;
      gmPollInFlight = true;
      gmSyncAllVaults().then((changed) => {
        if (gmHubState.activeInvalidated) {
          if (loadGmCampaigns().length !== 1) gmUi.showSwitcher = true;
          gmUi.inspectSlotId = null;
          gmUi.inspectArchiveCharId = null;
        }
        if ((changed || gmHubState.activeInvalidated) && appRole === "gm") render();
      }).finally(() => { gmPollInFlight = false; });
    }, 3000);
    if (t && typeof t.unref === "function") t.unref();
    gmPollTimer = t;
  }
  updatePlayerPolling();
}
const THEME_KEY = "dkl-theme";
function loadTheme() {
  try { return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light"; } catch { return "light"; }
}
function applyTheme(theme) {
  const dark = theme === "dark";
  if (document.documentElement?.setAttribute) document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  const b = document.getElementById("themeToggleBtn");
  if (b) {
    b.innerHTML = ico(dark ? "sun" : "moon");
    b.setAttribute("title", dark ? "Switch to Light Mode" : "Switch to Dark Mode");
    b.setAttribute("aria-label", dark ? "Switch to Light Mode" : "Switch to Dark Mode");
  }
}
const CREATION_STEPS = new Set(["species", "appearance", "career", "chars", "skills", "talents", "background"]);
const LOCKABLE_SETUP_STEPS = new Set(["species", "appearance", "career", "chars", "skills", "talents", "magic"]);
function isCharSetupComplete(st) {
  if (!st) return false;
  return ["species", "appearance", "career", "chars", "skills", "talents", "magic", "background"].every((k) => issues(st, k).length === 0);
}
function effectiveSetupLock(st, campaignInfo) {
  if (!campaignInfo || !campaignInfo.campaignId) {
    return { locked: false, mode: "none", reason: "", by: "", at: 0, campaignName: "", unlockRequest: null };
  }
  const ov = campaignInfo.setupLock || null;
  const req = campaignInfo.unlockRequest || null;
  const by = ov?.by || campaignInfo.gmName || "GM";
  if (ov && ov.locked === true) {
    return { locked: true, mode: "gm", reason: ov.reason || "", by, at: ov.at || 0, campaignName: campaignInfo.campaignName || "Campaign", unlockRequest: req };
  }
  if (ov && ov.locked === false) {
    return { locked: false, mode: "gm-unlocked", reason: ov.reason || "", by, at: ov.at || 0, campaignName: campaignInfo.campaignName || "Campaign", unlockRequest: req };
  }
  if (isCharSetupComplete(st)) {
    return { locked: true, mode: "auto", reason: "", by, at: 0, campaignName: campaignInfo.campaignName || "Campaign", unlockRequest: req };
  }
  return { locked: false, mode: "draft", reason: "", by, at: 0, campaignName: campaignInfo.campaignName || "Campaign", unlockRequest: req };
}
function activeSetupLockState() {
  const charId = typeof rosterActiveId === "function" ? rosterActiveId() : "";
  const cmpInfo = typeof getPlayerCharCampaignLockInfo === "function" ? getPlayerCharCampaignLockInfo(charId) : null;
  return effectiveSetupLock(S, cmpInfo);
}
function activeIndividualAdvPolicy() {
  const charId = typeof rosterActiveId === "function" ? rosterActiveId() : "";
  const cmpInfo = typeof getPlayerCharCampaignLockInfo === "function" ? getPlayerCharCampaignLockInfo(charId) : null;
  if (cmpInfo && cmpInfo.campaignId) {
    return {
      inCampaign: true,
      campaignName: cmpInfo.campaignName || "Campaign",
      gmName: cmpInfo.gmName || "GM",
      allowed: !!cmpInfo.allowIndividualAdv,
    };
  }
  return {
    inCampaign: false,
    campaignName: "",
    gmName: "",
    allowed: !!S.allowIndividualAdv,
  };
}
function renderSetupLockBanner(lock) {
  if (!lock || lock.mode === "none" || lock.mode === "draft") return "";
  if (!lock.locked && lock.mode === "gm-unlocked") {
    return `<div class="setup-lock-banner unlocked" role="status">
      <div class="slb-head"><b>${ico("unlock")} Setup Unlocked by ${esc(lock.by)}</b>${lock.reason ? ` <span class="small">— "${esc(lock.reason)}"</span>` : ""}</div>
      <p class="small muted">Make your agreed corrections now. Your GM will re-lock setup once changes sync.</p>
    </div>`;
  }
  const req = lock.unlockRequest;
  const sub = lock.mode === "gm"
    ? `Locked by <b>${esc(lock.by)}</b>${lock.reason ? ` (“${esc(lock.reason)}”)` : ""} in <b>${esc(lock.campaignName)}</b>.`
    : `Auto-locked upon joining <b>${esc(lock.campaignName)}</b> (creation complete).`;
  let reqHtml = "";
  if (req && req.status === "pending") {
    reqHtml = `<div class="slb-pending">
      <span class="tag slb-req-tag">⏳ Unlock Requested</span>
      <span class="small">“${esc(req.reason || "Unlock requested")}”</span>
      <div class="slb-pending-ctl">
        ${btn("syncNow", "↻ Check Status", "", "sm")}
        ${btn("playerCancelUnlock", "Cancel", "", "sm", setupLockUi.busy)}
      </div>
    </div>`;
  } else {
    const deniedNote = req && req.status === "denied"
      ? `<p class="small warn slb-denied">Previous unlock request was declined by GM${req.deniedReason ? `: “${esc(req.deniedReason)}”` : ""}.</p>`
      : "";
    reqHtml = `${deniedNote}<div class="slb-req-row">
      <input type="text" data-unlock-reason="1" value="${esc(setupLockUi.reason)}" placeholder="Need a fix? Enter reason for GM (e.g. wrong skill specialisation)…">
      ${btn("playerRequestUnlock", setupLockUi.busy ? "Sending…" : `${ico("unlock")} Request GM Unlock`, "", "sm primary", setupLockUi.busy)}
    </div>`;
  }
  return `<div class="setup-lock-banner locked" role="status">
    <div class="slb-head"><b>${ico("lock")} Character Setup Locked</b></div>
    <p class="small muted">${sub} Creation choices are read-only; use <b>Advancement (XP)</b>, <b>Gear Shop</b>, or <b>7 · Personality</b> (Ambitions &amp; Notes) for ongoing play.</p>
    ${reqHtml}
  </div>`;
}
const MOBILE_SHOP_LIMIT = 30;
const SHOP_CATS = ["All", "Weapons", "Armour", "Containers", "Provisions", "Tools & Kits"];
function shopCatMatch(g, cat) {
  if (!cat || cat === "All") return true;
  if (cat === "Weapons") return /WEAPON|AMMUNITION/i.test(g.table);
  if (cat === "Armour") return g.table === "ARMOUR";
  if (cat === "Containers") return g.table === "PACKS AND CONTAINERS";
  if (cat === "Provisions") return /FOOD|HERBS|POISONS/i.test(g.table);
  if (cat === "Tools & Kits") return /TOOLS|BOOKS|TRADE/i.test(g.table);
  return true;
}

const STEPS = [
  ["species", "1 · Species"], ["appearance", "2 · Name & Appearance"], ["career", "3 · Career"], ["chars", "4 · Characteristics"],
  ["skills", "5 · Skills"], ["talents", "6 · Talents & Trappings"], ["magic", "Magic & Prayers"], ["background", "7 · Personality"],
  ["sheet", "Character Sheet"], ["advance", "Advancement (XP)"], ["gear", "Gear Shop"],
  ["modifiers", "Modifiers & Notes"],
];

/* ---------- persistence ---------- */
function loadLegacySingle() {
  try {
    let raw = localStorage.getItem(STORE_KEY);
    if (!raw) {
      const old = legacyKey("d2ZycDZlLWNoYXJhY3Rlci12MQ==");
      raw = old ? localStorage.getItem(old) : null;
      if (raw) localStorage.setItem(STORE_KEY, raw);
    }
    const s = JSON.parse(raw);
    if (!s) return null;
    const st = Object.assign(newState(), s);
    migrateState(st);
    return st;
  } catch { return null; }
}
function load() {
  const legacy = loadLegacySingle();
  const roster = ensureRosterInitialized(legacy || newState());
  return rosterLoadStateById(rosterActiveId() || roster.activeId) || legacy || newState();
}
function save() {
  safeLocalSet(STORE_KEY, JSON.stringify(S));
  rosterSaveActiveState(S);
}

/* ---------- helpers ---------- */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const opt = (v, label, sel) => `<option value="${esc(v)}"${sel ? " selected" : ""}>${esc(label ?? v)}</option>`;
const pg = (p) => (p ? `<span class="pg">p.${p}</span>` : "");
const UI_OPEN_KEY = "dkl-ui-open";
const TRAPPINGS_PREFS_KEY = "dkl-trappings-prefs";
const isMobile = () => !!(window.matchMedia && window.matchMedia("(max-width: 700px)").matches);
function uiOpenState() {
  try { return JSON.parse(localStorage.getItem(UI_OPEN_KEY)) || {}; } catch { return {}; }
}
function setUiSectionOpen(key, open) {
  const st = uiOpenState();
  st[key] = !!open;
  try { localStorage.setItem(UI_OPEN_KEY, JSON.stringify(st)); } catch { /* ignore */ }
}
function trappingsPrefs() {
  const defaults = { stack: true, hideCombat: true, quickMove: true };
  try { return Object.assign(defaults, JSON.parse(localStorage.getItem(TRAPPINGS_PREFS_KEY)) || {}); } catch { return defaults; }
}
function saveTrappingsPrefs(prefs) {
  try { localStorage.setItem(TRAPPINGS_PREFS_KEY, JSON.stringify(prefs)); } catch { /* storage full or blocked */ }
}
/** `<details>` whose open/closed state survives re-renders and reloads. */
function uiDetails(key, summary, body, { open = true, cls = "" } = {}) {
  const st = uiOpenState();
  const isOpen = key in st ? st[key] : open;
  return `<details class="${cls}" data-ui="${esc(key)}"${isOpen ? " open" : ""}><summary>${summary}</summary>${body}</details>`;
}
/** Collapsible `.box` section, styled like the phone Character Sheet sections. `title` must not contain buttons. */
function section(key, title, body, { count = "", open = true, mobileOpen = open, cls = "" } = {}) {
  const cnt = count !== "" ? `<span class="m-cnt">${count}</span>` : "";
  return uiDetails(key, `<span class="sec-t">${title}</span>${cnt}`, `<div class="sec-body">${body}</div>`,
    { open: isMobile() ? mobileOpen : open, cls: `box sec ${cls}`.trim() });
}
/** Ten characteristic inputs as labelled tiles (10 across on desktop, 5×2 on phones). */
function charInputTiles(cells) {
  return `<div class="ch-tiles">${CHARS.map((ch, i) => `<label class="ch-tile"><span>${ch}</span>${cells(ch, i)}</label>`).join("")}</div>`;
}
const btn = (act, label, arg = "", cls = "", dis = false) =>
  `<button type="button" class="btn ${cls}" data-act="${act}" data-arg="${esc(arg)}"${dis ? " disabled" : ""}>${label}</button>`;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
function getPath(obj, path) { return path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj); }
function setPath(obj, path, val) {
  const keys = path.split("."); const last = keys.pop();
  const tgt = keys.reduce((o, k) => (o[k] == null ? (o[k] = {}) : o[k]), obj);
  if (val === null || val === undefined) delete tgt[last]; else tgt[last] = val;
}
function talentTip(name) {
  const t = findTalent(name);
  return t ? `${t.desc} (p.${t.page})` : "";
}
function talentDisplayDesc(name, st = S) {
  if (skillBase(name) === "Doomed" && st?.dooming?.text) return `“${st.dooming.text}”`;
  return findTalent(name)?.desc || "";
}
function talentLabel(name) {
  return `<span class="tip" title="${esc(talentTip(name))}">${esc(name)}</span>`;
}

/* A control that resolves a choice entry ("A or B", "Lore (Any One)") into a concrete name stored at `path`. */
function choiceWidget(entry, path, opts = {}) {
  const ch = parseChoice(entry);
  const val = getPath(S, path);
  const exclude = opts.exclude instanceof Set ? opts.exclude : null;
  if (ch.fixed) return esc(ch.fixed);
  if (ch.options) {
    const inner = ch.options
      .filter((o) => !exclude || !exclude.has(o) || val === o)
      .map((o) => {
        const sub = parseChoice(o);
        return opt(o, sub.any ? `${o} …` : o, val === o || (sub.any && val && skillBase(val) === sub.any));
      }).join("");
    const sel = `<select data-bind="${path}" data-rerender ${opts.disabled ? "disabled" : ""}>${opt("", `Choose: ${entry}`, !val)}${inner}</select>`;
    const chosenSub = val && parseChoice(val).any ? parseChoice(val) : null;
    return chosenSub ? sel + " " + anyInput(chosenSub, path, null, opts) : sel;
  }
  return anyInput(ch, path, val, opts);
}
function anyInput(ch, path, val, opts = {}) {
  const exclude = opts.exclude instanceof Set ? opts.exclude : null;
  const cur = val && skillBase(val) === ch.any && isResolved(val) ? skillSpec(val) || "" : "";
  const specs = exclude
    ? ch.specs.filter((s) => s === cur || !exclude.has(`${ch.any} (${s})`))
    : ch.specs;
  const suffix = exclude && exclude.size ? `-${String(path || "").replace(/\W/g, "")}` : "";
  const id = `dl-${ch.any.replace(/\W/g, "")}${suffix}`;
  const list = specs.length ? `<datalist id="${id}">${specs.map((s) => opt(s)).join("")}</datalist>` : "";
  return `<span class="any">${esc(ch.any)} (<input class="spec" list="${id}" placeholder="choose…" value="${esc(cur)}"
    data-bind="${path}" data-wrap="${esc(ch.any)}" data-rerender>)${list}</span>`;
}

/* ---------- validation ---------- */
function bonusTrappingsNeeded(st) {
  const c = findCareer(st.career);
  const need = st.careerMode === "first" ? 2 : st.careerMode === "three" ? 1 : 0;
  return c ? Math.min(need, c.levels[1].trappings.length) : need;
}
function issues(st, key) {
  const out = [];
  const D = derive(st);
  if (key === "species") { if (!st.species) out.push("Choose or roll a Species."); }
  if (key === "appearance") {
    if (!st.species) out.push("Choose a Species first.");
    if (!st.name) out.push("Give your Character a name.");
  }
  if (key === "career") {
    if (!st.career) out.push("Choose or roll a Career.");
    const need = bonusTrappingsNeeded(st);
    if (st.career && st.l2Trappings.length < need) out.push(`Pick ${need} bonus Trapping(s) from Career level 2.`);
  }
  if (key === "chars") {
    if (!baseChars(st)) out.push("Determine all ten Characteristics.");
    if (st.manualChars && !manualCharRollsValid(st)) out.push("Manual 2d10 totals must be 2–20 for each value in the roll set.");
    if (st.charMethod === "P") {
      const sum = CHARS.reduce((a, c) => a + ((st.points || {})[c] || 0), 0);
      if (sum !== 100) out.push(`Point-buy must total exactly 100 (currently ${sum}).`);
    }
    const used = Object.values(st.charBonus).reduce((a, b) => a + b, 0);
    if (["A", "B"].includes(st.charMethod) && used < charBonusLimit(st)) out.push(`You still have ${charBonusLimit(st) - used} Career Characteristic point(s) to assign.`);
  }
  if (key === "skills") {
    if (st.speciesSkills.length !== 5) out.push("Pick exactly 5 Species Skills.");
    if (st.speciesSkills.some((s) => !isResolved(s.name))) out.push("Choose a specialisation for every Species Skill.");
    const rc = resolvedCareerSkills(st);
    if (rc.some((s) => !s.name || !isResolved(s.name))) out.push("Resolve every Career Skill choice.");
    const used = Object.values(st.careerAdv).reduce((a, b) => a + b, 0);
    if (used !== 8) out.push(`Assign exactly 8 Career Skill Advances (currently ${used}).`);
  }
  if (key === "talents") {
    const sp = SPECIES[st.species];
    if (sp) {
      sp.talents.forEach((t, i) => { if (!parseChoice(t).fixed && !st.speciesTalentChoice[i]) out.push(`Choose: ${t}.`); });
      if (st.randomTalents.filter((r) => r?.name && isResolved(r.name)).length < sp.randomTalents) out.push(`Roll ${sp.randomTalents} Random Talent(s) and resolve specialisations.`);
    }
    if (!st.careerTalent || !isResolved(st.careerTalent)) out.push("Choose one Talent from your Career's first level.");
    if (startingTrappings(st).some((t) => t.pending)) out.push("Resolve Trapping choices.");
    if (!st.wealth) out.push("Roll your starting wealth.");
    if (hasTalent(st, "Doomed") && !st.dooming?.text) out.push("Roll your Dooming (Doomings table, p.118).");
    out.push(...creationTalentDuplicateIssues(st));
  }
  if (key === "magic") {
    const M = magicProfile(st, D);
    if (!M.isCaster && !M.isPriest) return out;
    const creationSecondSightHint = hasTalent(st, "Petty Magic") && (st.xp?.total || 0) === 0 && !(st.boughtTalents || []).length;
    if (M.isCaster) M.casterReq.forEach(([l, ok]) => {
      if (!ok && !(creationSecondSightHint && l === "Second Sight talent")) out.push(`Spellcaster missing: ${l}.`);
    });
    if (M.isPriest) M.priestReq.forEach(([l, ok]) => !ok && out.push(`Priest missing: ${l}.`));
    if ((M.hasBless || M.hasInvoke) && !M.deity) out.push("Choose your deity.");
  }
  if (key === "background") {
    if (!st.ambition) out.push("Choose a personal Ambition.");
  }
  return out;
}

/* ---------- step: species ---------- */
function viewSpecies() {
  const sel = S.species;
  let rollBox = "";
  if (S.speciesRoll == null) {
    rollBox = `<p>Roll on the Species Table and keep the first result to gain <b>+1 Fortune</b> (and towards the Fickle Fate bonus).</p>
      ${btn("rollSpecies", "Roll d100 on Species Table", "", "primary")}`;
  } else {
    const rolled = speciesFromRoll(S.speciesRoll);
    rollBox = `<p>You rolled <b>${S.speciesRoll}</b>: <b>${SPECIES[rolled].name}</b>.
      ${S.speciesMode === "first" ? "<span class='ok'>Kept — +1 Fortune.</span>" : ""}</p>
      ${S.speciesMode !== "first" ? btn("keepSpecies", `Keep ${SPECIES[rolled].short} (+1 Fortune)`, "", "primary") : ""}`;
  }
  const cards = SPECIES_ORDER.map((id) => {
    const sp = SPECIES[id];
    const lockedByRoll = S.speciesMode === "first";
    const modCells = CHARS.map((ch) => {
      const v = sp.mods[ch];
      const cls = v >= 30 ? " hi" : v <= 10 ? " lo" : "";
      return `<div class="sp-mod${cls}"><span>${ch}</span><b>${v}</b></div>`;
    }).join("");
    const talPills = sp.talents.map((t) => `<span class="tag">${esc(t)}</span>`).join("")
      + (sp.randomTalents ? `<span class="tag">+${sp.randomTalents} Random</span>` : "");
    return `<div class="card ${sel === id ? "selected" : ""}">
      <div class="sp-card-head"><h3>${esc(sp.name)} ${pg(sp.page)}</h3>${sel === id ? `<span class="tag active-tag">Selected</span>` : ""}</div>
      <div class="sp-stats-grid"><div><span>Fate</span><b>${sp.fate}</b></div><div><span>Fortune</span><b>${sp.fortune}</b></div><div><span>Move</span><b>${sp.move}</b></div></div>
      <div class="sp-mods-grid" aria-label="Starting characteristic modifiers">${modCells}</div>
      <div class="sp-tags">${talPills}</div>
      <p class="small"><b>Languages:</b> ${sp.languages.map((l) => esc(skillSpec(l))).join(", ")} (+30)</p>
      <p class="small muted"><b>Skills:</b> ${sp.skills.map(esc).join(", ")}</p>
      ${sp.option ? `<p class="small note">${esc(sp.option)}</p>` : ""}
      ${sel === id ? "" : btn("chooseSpecies", "Choose", id, "", lockedByRoll)}
    </div>`;
  }).join("");
  const sp = SPECIES[sel];
  return `<h1>1. Species ${pg(23)}</h1><div class="box">${rollBox}</div>
    ${section("species.list", "Species", `<div class="cards">${cards}</div>`, { count: sp ? `${esc(sp.short)} ✔ · Edit` : "", open: !sel, mobileOpen: !sel })}`;
}

/* ---------- step: appearance ---------- */
function viewAppearance() {
  const sp = SPECIES[S.species];
  if (!sp) return `<h1>2. Name &amp; Appearance</h1><p class="warn">Choose a Species first.</p>`;
  const lock = activeSetupLockState();
  const coreHtml = `<div class="box">
      <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:10px">
        <span class="small muted">Species: <b>${esc(sp.name)}</b> — fill in or roll your character's name and physical traits.</span>
        ${btn("rollAllAppearance", `${ico("dice")} Roll All`, "", "sm primary")}
      </div>
      <div class="grid2">
        <label><span class="lbl-t">Name</span> <input data-bind="name" value="${esc(S.name)}" placeholder="Character name…"> ${btn("randomName", "Random")}</label>
        <label><span class="lbl-t">Age</span> <input type="number" min="1" max="999" step="1" inputmode="numeric" data-bind="appearance.age" data-validate-on-change value="${esc(S.appearance.age)}" placeholder="e.g. 22"> ${btn("rollAge", `Roll ${sp.age[0]}+${sp.age[1]}d10`)}</label>
        <label><span class="lbl-t">Height</span> <input type="text" maxlength="40" data-bind="appearance.height" data-validate-on-change value="${esc(S.appearance.height)}" placeholder="${S.appearance.heightFreeText ? "e.g. Tall for a Halfling" : "e.g. 5'10\" or 178 cm"}"> ${btn("rollHeight", "Roll")}</label>
        <label><span class="lbl-t">Eyes</span> <select data-bind="appearance.eyes">${opt("", "—")}${sp.eyes.map((e) => opt(e, e, S.appearance.eyes === e)).join("")}</select> ${btn("rollEyes", "Roll")}</label>
        <label><span class="lbl-t">Hair</span> <select data-bind="appearance.hair">${opt("", "—")}${sp.hair.map((e) => opt(e, e, S.appearance.hair === e)).join("")}</select> ${btn("rollHair", "Roll")}</label>
        <label class="chk small wide" style="margin:2px 0 0"><input type="checkbox" data-bind="appearance.heightFreeText" data-bool data-rerender ${S.appearance.heightFreeText ? "checked" : ""}> Allow free-text height description</label>
      </div>
    </div>`;
  const descHtml = `<div class="box">
      <div class="portrait-editor-row">
        ${renderPortraitThumb(S, "lg", { editable: true })}
        <div class="portrait-editor-meta">
          <div class="small"><b>Character Portrait</b> ${lock.locked ? `<span class="tag">Editable in play</span>` : ""}</div>
          <p class="small muted" style="margin:2px 0 6px">Shown on your Character Sheet and as a thumbnail in GM View (auto-cropped &amp; compressed).</p>
          <div class="row" style="gap:6px">
            ${btn("uploadPortrait", `${ico("camera")} ${S.portrait ? "Change Portrait" : "Upload Portrait"}`, "", "sm primary")}
            ${S.portrait ? btn("removePortrait", "Remove", "", "sm") : ""}
          </div>
        </div>
      </div>
      <label class="wide" style="margin-top:10px"><span class="lbl-t">Description ${lock.locked ? `<span class="tag">Editable in play</span>` : ""}</span>
        <input data-bind="appearance.desc" value="${esc(S.appearance.desc)}" placeholder="Scars, clothing, mannerisms…"></label>
    </div>`;
  return `<h1>2. Name &amp; Appearance ${pg(23)}</h1>${renderSetupLockBanner(lock)}${lock.locked ? `<div class="setup-locked-body" data-setup-locked="1">${coreHtml}</div>` : coreHtml}${descHtml}`;
}

/* ---------- step: career ---------- */
function careerCard(c, compact) {
  const lv = c.levels[0];
  const scheme = CHARS.map((ch) => {
    const l = c.advance_scheme[ch];
    return `<td class="lv${l || 0}">${l ? (l === 1 ? "★" : l) : ""}</td>`;
  }).join("");
  return `<div class="career">
    <h3>${esc(c.name)} <span class="muted">— ${esc(c.class)}</span> ${pg(c.page)}</h3>
    <p class="muted">${esc(c.summary)}</p>
    <table class="scheme"><tr>${CHARS.map((ch) => `<th>${ch}</th>`).join("")}</tr><tr>${scheme}</tr></table>
    <p class="small">★ advanceable at level 1; numbers show the level where the Characteristic opens.</p>
    ${(compact ? [lv] : c.levels).map((l, i) => `<div class="level"><b>${i + 1}. ${esc(l.title)}</b> — ${l.status} ${l.standing}
      <div><i>Skills:</i> ${l.skills.map((s) => (s === c.income_skill ? `<u title="Income skill">${esc(s)}</u>` : esc(s))).join(", ")}</div>
      <div><i>Talents:</i> ${l.talents.map(talentLabel).join(", ")}</div>
      <div><i>Trappings:</i> ${l.trappings.map(esc).join(", ")}</div></div>`).join("")}
  </div>`;
}
function viewCareer() {
  if (!S.species) return `<h1>3. Class and Career</h1><p class="warn">Choose a Species first.</p>`;
  const avail = speciesCareers(S.species);
  let rollBox;
  const rolls = S.careerRolls;
  if (!rolls.length) {
    rollBox = `<p>Roll on your Species' Career table. Keep the first result to start with <b>two</b> Trappings from Career level 2;
      otherwise roll twice more and pick any of the three for <b>one</b> level-2 Trapping. Duplicate careers on the extra rolls are rerolled automatically.</p>
      ${btn("rollCareer", "Roll d100 for Career", "", "primary")}`;
  } else {
    const names = rolls.map((r) => careerFromRoll(S.species, r));
    rollBox = `<p>Rolls: ${rolls.map((r, i) => `<b>${r}</b> → ${esc(names[i])}`).join("; ")}</p>`;
    if (!S.careerMode) {
      if (rolls.length === 1) rollBox += `<div class="career-roll-btns">${btn("keepCareer", `Keep ${names[0]} (+2 level-2 Trappings)`, "0", "primary")}${btn("rollCareer2", "Roll twice more")}</div>`;
      else rollBox += `<div class="career-roll-btns">${names.map((n, i) => btn("pickCareerRoll", `Take ${n} (+1 level-2 Trapping)`, String(i), "primary")).join("")}</div>`;
    } else if (S.careerMode === "first") rollBox += "<p class='ok'>First result kept: pick 2 Trappings from level 2.</p>";
    else if (S.careerMode === "three") rollBox += "<p class='ok'>Picked from three rolls: pick 1 Trapping from level 2.</p>";
  }
  const byClass = {};
  avail.forEach((c) => (byClass[c.class] = byClass[c.class] || []).push(c));
  const chooser = `<label>Or choose freely (no bonus Trappings):
    <select data-act-change="chooseCareer">${opt("", "— choose a career —")}
    ${Object.entries(byClass).map(([cls, cs]) => `<optgroup label="${esc(cls)}">${cs.map((c) => opt(c.name, `${c.name} (${c.levels[0].status} ${c.levels[0].standing})`, S.career === c.name)).join("")}</optgroup>`).join("")}
    </select></label>`;
  const clsList = ["All", ...Object.keys(byClass).sort()];
  const cq = careerFilter.q.trim().toLowerCase();
  const filteredCareers = avail.filter((x) => (careerFilter.cls === "All" || x.class === careerFilter.cls)
    && (!cq || x.name.toLowerCase().includes(cq) || x.summary.toLowerCase().includes(cq) || x.levels[0].title.toLowerCase().includes(cq)));
  const browser = `<details class="box sec career-browser-sec" data-ephemeral-ui="careerBrowser"${careerFilter.open ? " open" : ""}><summary><span class="sec-t">Browse Careers</span><span class="m-cnt">${filteredCareers.length}</span></summary><div class="sec-body">
    <div class="shop-chips">${clsList.map((cls) => `<button type="button" class="chip-btn${careerFilter.cls === cls ? " active" : ""}" data-act="careerClass" data-arg="${esc(cls)}">${esc(cls)}</button>`).join("")}</div>
    <div class="shop-controls"><input placeholder="Filter careers…" value="${esc(careerFilter.q)}" data-career="q"></div>
    <div class="career-browser-grid">${filteredCareers.map((x) => {
      const sel = S.career === x.name;
      const tier1 = x.levels[0];
      const schemeChars = CHARS.filter((ch) => x.advance_scheme[ch] === 1);
      return `<div class="cb-card${sel ? " selected" : ""}">
        <div class="cb-head"><div><b>${esc(x.name)}</b><div class="small muted">${esc(x.class)} · ${esc(tier1.title)} (${esc(`${tier1.status} ${tier1.standing}`)})</div></div>
          ${sel ? `<span class="tag active-tag">Chosen</span>` : btn("chooseCareerBtn", "Choose", x.name, "sm")}</div>
        <p class="small muted">${esc(x.summary)}</p>
        <div class="cb-scheme">${schemeChars.map((ch) => `<span class="tag">★ ${ch}</span>`).join("")}</div>
      </div>`;
    }).join("") || `<p class="small muted">No matching careers for this species.</p>`}</div></div></details>`;
  const c = findCareer(S.career);
  let bonusBox = "";
  const need = bonusTrappingsNeeded(S);
  if (c && need) {
    bonusBox = `<div class="box"><h3>Bonus Trappings from ${esc(c.levels[1].title)} (pick ${need})</h3>
      ${c.levels[1].trappings.map((t) => `<label class="chk"><input type="checkbox" data-act="toggleL2" data-arg="${esc(t)}"
        ${S.l2Trappings.includes(t) ? "checked" : ""} ${!S.l2Trappings.includes(t) && S.l2Trappings.length >= need ? "disabled" : ""}> ${esc(t)}</label>`).join("")}
      <p class="small">Each bonus Trapping ticks a box on your Career Advancement Tracker.</p></div>`;
  }
  return `<h1>3. Class and Career ${pg(36)}</h1><div class="box">${rollBox}<hr>${chooser}</div>${bonusBox}
    ${c ? section("career.card", "Career path", careerCard(c), { count: esc(c.name) }) : ""}${browser}`;
}

/* ---------- step: characteristics ---------- */
function charRollInput(i, key) {
  const arr = S[key];
  const v = arr?.[i];
  return `<input type="number" min="2" max="20" step="1" inputmode="numeric" class="num" data-bind="${key}.${i}" data-num data-rerender value="${v == null || v === "" ? "" : v}">`;
}
function manualCharRollPoolEditor(poolKey) {
  return `<p class="small">Enter each 2d10 total (2–20). ${poolKey === "rollsC" ? "These are your new set for method C." : "For method B, assign them below."}</p>
    ${charInputTiles((_, i) => charRollInput(i, poolKey))}`;
}
function unassignedRollIndices(rolls, assign) {
  if (!Array.isArray(rolls)) return [];
  const used = new Set(CHARS.map((c) => assign?.[c]).filter((v) => v != null && v !== ""));
  return rolls.map((_, idx) => idx)
    .filter((idx) => !used.has(idx))
    .sort((a, b) => (rolls[b] ?? -1) - (rolls[a] ?? -1) || a - b);
}
function viewChars() {
  if (!S.species || !S.career) return `<h1>4. Characteristics</h1><p class="warn">Choose Species and Career first.</p>`;
  const sp = SPECIES[S.species];
  const c = findCareer(S.career);
  const careerChars = CHARS.filter((ch) => c.advance_scheme[ch] === 1);
  const manualToggle = `<label class="chk small"><input type="checkbox" data-bind="manualChars" data-bool data-rerender ${S.manualChars ? "checked" : ""}> Enter 2d10 totals manually (with GM permission)</label>`;
  if (!S.rollsA) {
    const manualBlock = S.manualChars ? `<div class="manual-chars">${manualCharRollPoolEditor("rollsA")}
      ${btn("confirmManualChars", "Use these values", "", "primary")}</div>` : "";
    return `<h1>4. Characteristics ${pg(38)}</h1><div class="box">
      <p>Roll 2d10 for each Characteristic in order. You can then keep them (A, +6 Career points, counts for Fickle Fate),
      rearrange them (B, +3 Career points), roll a new set (C), or use 100-point buy (D, no bonus).</p>
      ${btn("rollChars", "Roll 2d10 × 10", "", "primary")} ${manualToggle}
      ${manualBlock}</div>`;
  }
  const m = S.charMethod;
  const methods = [
    ["A", "A · Keep in order (+6)"], ["B", "B · Rearrange (+3)"], ["C", "C · Roll new set & assign"], ["P", "D · 100-point buy"],
  ].map(([k, l]) => btn("charMethod", l, k, m === k ? "primary" : "")).join(" ");
  const methodsBar = `<div class="methods">${methods}</div>`;
  const rolls = m === "C" ? S.rollsC : S.rollsA;
  const canRearrange = (m === "B" || m === "C") && Array.isArray(rolls);
  if (canRearrange && !S.assign) S.assign = Object.fromEntries(CHARS.map((ch, idx) => [ch, idx]));
  const freeIndices = canRearrange ? unassignedRollIndices(rolls, S.assign) : [];
  if (charAssignUi.pickIdx != null && !freeIndices.includes(charAssignUi.pickIdx)) charAssignUi.pickIdx = null;
  if (charAssignUi.swapCh && (!canRearrange || !CHARS.includes(charAssignUi.swapCh))) charAssignUi.swapCh = null;
  const ownerByIdx = {};
  if (canRearrange) {
    CHARS.forEach((ch) => {
      const idx = S.assign[ch];
      if (idx != null && idx !== "") ownerByIdx[idx] = ch;
    });
  }
  const limit = charBonusLimit(S);
  const used = Object.values(S.charBonus).reduce((a, b) => a + b, 0);
  const D = derive(S);
  const rollCol = S.manualChars ? "2d10 (manual)" : "2d10";
  const pickVal = charAssignUi.pickIdx != null && canRearrange ? (rolls[charAssignUi.pickIdx] ?? "?") : null;
  const rows = CHARS.map((ch, i) => {
    let rollCell;
    const assignedIdx = canRearrange ? S.assign[ch] : null;
    const curRollVal = canRearrange && assignedIdx != null ? rolls[assignedIdx] : null;
    if (m === "A") rollCell = S.manualChars ? charRollInput(i, "rollsA") : (S.rollsA[i] ?? "—");
    else if (m === "P") rollCell = `<input type="number" min="4" max="16" step="1" inputmode="numeric" pattern="[0-9]*" class="num" data-bind="points.${ch}" data-num data-rerender value="${S.points[ch]}">`;
    else if (canRearrange) {
      if (charAssignUi.pickIdx != null) {
        rollCell = curRollVal == null
          ? btn("placeRollFromPool", `+ Place ${pickVal}`, ch, "sm primary char-place-btn")
          : `<div class="char-assign-ctl"><b class="tabular-nums">${curRollVal}</b>${btn("placeRollFromPool", `⇄ ${pickVal}`, ch, "sm")}</div>`;
      } else if (charAssignUi.swapCh) {
        if (charAssignUi.swapCh === ch) {
          rollCell = `<div class="char-assign-ctl"><span class="tag char-swap-src">${curRollVal ?? "—"}</span>${btn("startCharSwap", "×", ch, "sm")}</div>`;
        } else {
          rollCell = `<div class="char-assign-ctl"><span class="tabular-nums">${curRollVal ?? "—"}</span>${btn("swapCharWith", "⇄ Swap", ch, "sm primary")}</div>`;
        }
      } else {
        const opts = [];
        if (assignedIdx != null) opts.push(opt(assignedIdx, `${curRollVal ?? "?"}`, true));
        opts.push(opt("", assignedIdx == null ? "— Pick —" : "— Unassign —", assignedIdx == null));
        freeIndices.forEach((ri) => {
          opts.push(opt(ri, `${rolls[ri] ?? "?"} (free)`, false));
        });
        CHARS.forEach((otherCh) => {
          if (otherCh === ch) return;
          const ri = S.assign[otherCh];
          if (ri == null) return;
          opts.push(opt(ri, `${rolls[ri] ?? "?"} (from ${otherCh})`, false));
        });
        rollCell = `<div class="char-assign-ctl">
          <select class="char-roll-sel" data-act-change="assignRoll" data-arg="${ch}" aria-label="Roll for ${CHAR_NAMES[ch]}">${opts.join("")}</select>
          <button type="button" class="btn sm char-swap-btn" data-act="startCharSwap" data-arg="${ch}" title="Swap ${ch} with another characteristic" aria-label="Swap ${CHAR_NAMES[ch]}">⇄</button>
        </div>`;
      }
    } else rollCell = "–";
    const isCareer = careerChars.includes(ch);
    const b = S.charBonus[ch] || 0;
    const bonusCell = isCareer && limit ? `<div class="pm-ctl">${btn("charBonus", "−", `${ch}|-1`, "sm", b <= 0)}<b class="pm-val tabular-nums">${b}</b>${btn("charBonus", "+", `${ch}|1`, "sm", used >= limit)}</div>` : "";
    const previewInit = D.chars[ch].initial ?? (curRollVal != null ? (curRollVal + sp.mods[ch] + b) : null);
    const previewBonus = D.chars[ch].bonus ?? (previewInit != null ? Math.floor(previewInit / 10) : "");
    const rowCls = [
      isCareer ? "hl" : "",
      charAssignUi.swapCh === ch ? "char-row-swapping" : "",
      canRearrange && assignedIdx == null ? "char-row-empty" : "",
    ].filter(Boolean).join(" ");
    return `<tr class="${rowCls}"><th title="${CHAR_NAMES[ch]}">${ch}</th><td>${rollCell}</td><td>+${sp.mods[ch]}</td>
      <td>${bonusCell}</td><td><b>${previewInit ?? "–"}</b></td><td>${previewBonus}</td></tr>`;
  }).join("");
  const pointsSum = m === "P" ? CHARS.reduce((a, ch) => a + (S.points[ch] || 0), 0) : null;
  const poolEdit = S.manualChars && m === "B" ? `<div class="manual-chars">${manualCharRollPoolEditor("rollsA")}</div>` : "";
  const poolEditC = S.manualChars && m === "C" && S.rollsC ? `<div class="manual-chars">${manualCharRollPoolEditor("rollsC")}</div>` : "";
  let poolBar = "";
  if (canRearrange) {
    const swapHint = charAssignUi.swapCh
      ? `<span class="small">Swapping <b>${charAssignUi.swapCh}</b> (${S.assign[charAssignUi.swapCh] != null ? rolls[S.assign[charAssignUi.swapCh]] : "empty"}) — tap <b>⇄ Swap</b> on another row, or ${btn("startCharSwap", "Cancel", charAssignUi.swapCh, "sm")}</span>`
      : charAssignUi.pickIdx != null
        ? `<span class="small">Placing <b>${pickVal}</b> — tap <b>+ Place ${pickVal}</b> on any row (auto-advances to next roll).</span>`
        : freeIndices.length
          ? `<span class="small"><b>${freeIndices.length} unassigned roll${freeIndices.length === 1 ? "" : "s"}</b> — tap a roll below to place it, or pick from any row.</span>`
          : `<span class="small ok">All 10 rolls assigned ✔ · Tap <b>⇄</b> to swap two rows, or <b>Clear all</b> to place from scratch.</span>`;
    const chipsHtml = freeIndices.length
      ? `<div class="char-pool-chips">${freeIndices.map((ri) =>
          `<button type="button" class="chip-btn char-pool-chip${charAssignUi.pickIdx === ri ? " active" : ""}" data-act="pickPoolRoll" data-arg="${ri}">${rolls[ri] ?? "?"}</button>`
        ).join("")}</div>`
      : "";
    poolBar = `<div class="char-pool-bar">
      <div class="char-pool-head">
        <div class="grow">${swapHint}</div>
        <div class="char-pool-ctl">
          ${btn("clearCharAssign", "Clear all", "", "sm", freeIndices.length === rolls.length)}
          ${btn("resetCharAssign", "Reset order", "", "sm")}
        </div>
      </div>
      ${chipsHtml}
    </div>`;
  }
  const missingRollsCount = Array.isArray(rolls) ? rolls.filter((r) => r == null || r === "").length : 0;
  const rollMissingBar = (m !== "P" && Array.isArray(rolls) && missingRollsCount > 0 && !S.manualChars)
    ? `<div class="row" style="gap:8px;margin:8px 0">${btn("rollRemainingChars", missingRollsCount === CHARS.length ? "Roll 2d10 × 10" : `Roll remaining (${missingRollsCount})`, m === "C" ? "rollsC" : "rollsA", "primary")}${m !== "C" && Array.isArray(prevAutoRollsA) && prevAutoRollsA.every((r) => r != null) ? btn("restorePrevRollsA", "Restore previous rolls", "", "sm") : ""}</div>`
    : "";
  return `<h1>4. Characteristics ${pg(38)}</h1>
    <div class="box">${methodsBar} ${manualToggle}
    <p class="small">${m === "A" ? "Rolls kept in order. Distribute up to 6 points among your highlighted Career Characteristics." :
      m === "B" ? "Assign the rolled values as you like (each value once), then distribute up to 3 Career points." :
      m === "C" ? "A brand new set, assigned as you like. No other increases." : "Distribute 100 points, minimum 4 and maximum 16 each. No other increases."}
      Talent bonuses (e.g. Savvy) are included in the total.</p>
    ${m === "C" && !S.rollsC ? `<p>${S.manualChars ? btn("initManualRollsC", "Start manual set (2d10 × 10)", "", "primary") : btn("rollCharsC", "Roll a new set of 2d10 × 10", "", "primary")}</p>` : ""}
    ${rollMissingBar}${poolEdit}${poolEditC}${poolBar}
    ${pointsSum != null ? `<p>Points used: <b class="${pointsSum === 100 ? "ok" : "warn"}">${pointsSum} / 100</b></p>
      <div class="trap-enc-bar step-prog"><div class="trap-enc-fill${pointsSum > 100 ? " over" : ""}" style="width:${Math.min(100, pointsSum)}%"></div></div>` : ""}
    ${limit ? `<p>Career points used: <b>${used} / ${limit}</b> (Career Characteristics: ${careerChars.join(", ")})</p>
      <div class="trap-enc-bar step-prog"><div class="trap-enc-fill" style="width:${Math.round((used / limit) * 100)}%"></div></div>` : ""}
    <div class="tbl-scroll"><table class="grid char-assign"><tr><th></th><th>${rollCol}</th><th>Species</th><th>Career bonus</th><th>Total</th><th>Bonus</th></tr>${rows}</table></div></div>`;
}

/* ---------- step: skills ---------- */
function viewSkills() {
  if (!baseChars(S)) return `<h1>5. Skills</h1><p class="warn">Determine Characteristics first.</p>`;
  const sp = SPECIES[S.species];
  const D = derive(S);
  const val = (n) => { const r = D.skills.find((s) => s.name === n); return r ? r.value : null; };
  const speciesRows = sp.skills.map((opt0, i) => {
    const picked = S.speciesSkills.find((s) => s.opt === opt0);
    const idx = S.speciesSkills.indexOf(picked);
    const ch = parseChoice(opt0);
    const otherSpSkills = new Set(S.speciesSkills.filter((s, j) => j !== idx && s?.name).map((s) => s.name));
    const control = picked && !ch.fixed ? choiceWidget(opt0, `speciesSkills.${idx}.name`, { exclude: otherSpSkills }) : esc(opt0);
    return `<tr><td><input type="checkbox" data-act="toggleSpeciesSkill" data-arg="${i}" ${picked ? "checked" : ""}
      ${!picked && S.speciesSkills.length >= 5 ? "disabled" : ""}></td><td>${control}</td><td>${picked && picked.name ? val(picked.name) ?? "" : ""}</td></tr>`;
  }).join("");
  const rc = resolvedCareerSkills(S);
  const used = Object.values(S.careerAdv).reduce((a, b) => a + b, 0);
  const speciesAdv = (n) => S.speciesSkills.filter((s) => s.name === n).length;
  const seenCareerNames = new Set();
  const careerRows = rc.filter((s) => {
    if (!s.name || !parseChoice(s.entry).fixed) return true;
    if (seenCareerNames.has(s.name)) return false;
    seenCareerNames.add(s.name);
    return true;
  }).filter((s) => {
    if (!s.name || parseChoice(s.entry).fixed) return true;
    if (seenCareerNames.has(s.name)) return false;
    seenCareerNames.add(s.name);
    return true;
  }).map((s) => {
    const n = s.name;
    const a = n ? S.careerAdv[n] || 0 : 0;
    const cap = n ? 3 - speciesAdv(n) : 0;
    const info = n ? findSkill(n) : null;
    const otherCareerNames = new Set(rc.filter((o) => o.index !== s.index && o.name).map((o) => o.name));
    const pips = [1, 2, 3].map((pip) => {
      const canSet = n && isResolved(n) && pip <= cap && (pip <= a || used + (pip - a) <= 8);
      return `<button type="button" class="sk-pip${a >= pip ? " on" : ""}" data-act="setCareerAdv" data-arg="${esc(n || "")}|${pip}"${canSet ? "" : " disabled"} aria-label="${esc(n || "Skill")} ${pip} advances"></button>`;
    }).join("");
    return `<tr><td>${choiceWidget(s.entry, `careerSkillChoice.${s.index}`, { exclude: otherCareerNames })}</td>
      <td>${info ? info.char : ""}${info && info.advanced ? " <span class='tag'>adv</span>" : ""}</td>
      <td><div class="sk-adv-ctl"><span class="sk-pips">${pips}</span><span class="pm-ctl">${btn("careerAdv", "−", `${n}|-1`, "sm", !n || a <= 0)}<b class="pm-val tabular-nums">${a}</b>${btn("careerAdv", "+", `${n}|1`, "sm", !n || !isResolved(n) || a >= cap || used >= 8)}</span></div></td>
      <td class="sk-roll">${n && isResolved(n) ? `<b>${val(n) ?? ""}</b>` : ""}</td></tr>`;
  }).join("");
  const langs = sp.languages.map((l) => `${esc(l)} <b>${val(l)}</b>`).join(", ");
  const spSkillsDone = S.speciesSkills.length >= 5;
  const carSkillsDone = used >= 8;
  return `<h1>5. Skills ${pg(38)}</h1>
    <div class="box"><p><b>Fluent languages</b> (+30): ${langs}</p></div>
    <div class="skills-cols">
      ${section("skills.species", "Species Skills — pick 5 (+5 each)", `<div class="trap-enc-bar step-prog"><div class="trap-enc-fill" style="width:${Math.min(100, (S.speciesSkills.length / 5) * 100)}%"></div></div><table class="grid">${speciesRows}</table>`, { count: spSkillsDone ? "5/5 ✔ · Edit" : `${S.speciesSkills.length}/5`, open: !spSkillsDone, mobileOpen: !spSkillsDone })}
      ${section("skills.career", "Career Skills — assign 8 Advances", `<div class="trap-enc-bar step-prog"><div class="trap-enc-fill" style="width:${Math.min(100, (used / 8) * 100)}%"></div></div><p class="small">Max 3 Advances (+15) per Skill at creation, including Species Advances.</p>
        <div class="tbl-scroll"><table class="grid career-skills-tbl"><tr><th>Skill</th><th>Char</th><th>Advances</th><th class="sk-val-col" title="Total">#</th></tr>${careerRows}</table></div>`, { count: carSkillsDone ? "8/8 ✔ · Edit" : `${used}/8`, open: !carSkillsDone, mobileOpen: !carSkillsDone })}
    </div>`;
}

/* ---------- step: talents & trappings ---------- */
function viewTalents() {
  if (!S.species || !S.career) return `<h1>6. Talents & Trappings</h1><p class="warn">Choose Species and Career first.</p>`;
  const sp = SPECIES[S.species];
  const c = findCareer(S.career);
  const talentDescHtml = (name) => {
    const info = findTalent(name);
    const desc = talentDisplayDesc(name, S);
    return desc ? `<div class="tal-card-desc small muted">${esc(desc)}${info?.page ? ` ${pg(info.page)}` : ""}</div>` : "";
  };
  const spTal = sp.talents.map((t, i) => {
    const ch = parseChoice(t);
    if (ch.fixed) return `<li class="tal-card-li">${talentLabel(t)}${talentDescHtml(t)}</li>`;
    const chosen = S.speciesTalentChoice[i];
    return `<li class="tal-card-li">${ch.options.map((o) => `<label class="chk"><input type="radio" name="spt${i}" data-act="speciesTalent" data-arg="${i}|${esc(o)}"
      ${chosen === o ? "checked" : ""}> ${talentLabel(o)}</label>`).join(" or ")}${chosen ? talentDescHtml(chosen) : ""}</li>`;
  }).join("");
  let rnd = "";
  if (sp.randomTalents) {
    const slots = Array.from({ length: sp.randomTalents }, (_, i) => {
      const rt = S.randomTalents[i];
      if (!rt) {
        const picks = [...new Set(RANDOM_TALENTS.map(([, n]) => n))].filter((n) => canAddCreationTalent(S, n, { skipRandomIndex: i }));
        return `<li class="tal-card-li">${S.manualRandom ? `<select data-act-change="manualRandom" data-arg="${i}">${opt("", "— choose —")}${picks.map((n) => opt(n)).join("")}</select>` : btn("rollRandomTalent", "Roll d100", String(i))}</li>`;
      }
      const ch = parseChoice(rt.name);
      const label = ch.any ? choiceWidget(rt.base || rt.name, `randomTalents.${i}.name`) : talentLabel(rt.name);
      return `<li class="tal-card-li">${rt.roll ? `<span class="tag">${rt.roll}</span> ` : ""}${label} ${btn("clearRandomTalent", "×", String(i), "sm")}${talentDescHtml(rt.name)}</li>`;
    }).join("");
    rnd = `<h3>Random Talents (${sp.randomTalents}) ${pg(23)}</h3><ul class="tal-card-list">${slots}</ul>
      <label class="chk small"><input type="checkbox" data-bind="manualRandom" data-bool data-rerender ${S.manualRandom ? "checked" : ""}> Choose instead of rolling (with GM permission)</label>`;
  }
  let doom = "";
  if (hasTalent(S, "Doomed")) {
    const d = S.dooming;
    const manualDoomUi = `<select data-act-change="manualDooming">${opt("", "— from table —")}${DOOMINGS.map(([, t]) => opt(t, t)).join("")}</select>
        <div class="row add-custom">
          <label class="grow">Custom dooming <input data-bind="_customDoomingText" value="${esc(S._customDoomingText || "")}" placeholder="GM-approved prophecy…"></label>
          ${btn("setCustomDooming", "Use custom", "", "sm")}
        </div>`;
    const doomBody = !d?.text
      ? (S.manualDooming ? manualDoomUi : btn("rollDooming", "Roll d100", "", "sm"))
      : `<div class="dooming-banner">
          <div class="dooming-head"><span>Dooming${d.roll != null ? ` (Rolled ${d.roll})` : ""}${d.custom ? " · Custom" : ""}</span>${btn("clearDooming", "×", "", "sm")}</div>
          <p class="dooming-text">“${esc(d.text)}”</p>
        </div>`;
    doom = `<h3>DOOMINGS! ${pg(118)}</h3>
      <p class="small">Your Character has the <b>Doomed</b> Talent — roll on the Doomings table, pick a result, or enter custom text (with GM permission).</p>
      ${doomBody}
      <label class="chk small"><input type="checkbox" data-bind="manualDooming" data-bool data-rerender ${S.manualDooming ? "checked" : ""}> Choose or enter custom instead of rolling (with GM permission)</label>`;
  }
  const careerTal = c.levels[0].talents.map((t) => {
    const ch = parseChoice(t);
    const selected = S.careerTalentEntry === t;
    return `<li class="tal-card-li"><label class="chk"><input type="radio" name="ct" data-act="careerTalent" data-arg="${esc(t)}" ${selected ? "checked" : ""}>
      ${ch.fixed ? talentLabel(t) : esc(t)}</label> ${selected && !ch.fixed ? choiceWidget(t, "careerTalent") : ""}${talentDescHtml(ch.fixed || t)}</li>`;
  }).join("");
  const trap = c.levels[0].trappings.map((t, i) => {
    const ch = parseChoice(t);
    return ch.fixed ? "" : `<li>${choiceWidget(t, `trappingChoice.${i}`)}</li>`;
  }).join("");
  const D = derive(S);
  const lvl = c.levels[0];
  const careerTalentHeading = lvl.title && lvl.title !== c.name ? `${c.name} — ${lvl.title} (Level 1)` : `${c.name} (Level 1)`;
  return `<h1>6. Talents, Trappings, and Final Details ${pg(39)}</h1>
    <div class="cols">
      ${section("talents.talents", "Talents", `<h3>Species Talents</h3><ul class="tal-card-list">${spTal}</ul>${rnd}${doom}
        <h3>Career Talent — choose 1 from ${esc(careerTalentHeading)}</h3><ul class="tal-card-list">${careerTal}</ul>`)}
      ${section("talents.trappings", "Trappings, Wealth &amp; Final details", `<h3>Starting Trappings</h3>
        ${trap ? `<ul>${trap}</ul>` : ""}
        <ul class="small">${startingTrappings(S).map((t) => `<li>${esc(t.name)} <span class="muted">— ${esc(t.source)}</span></li>`).join("")}</ul>
        <h3>Starting Wealth (${lvl.status} ${lvl.standing})</h3>
        ${S.wealth ? `<p><b>${fmtMoney(S.wealth.pennies)}</b> <span class="muted">(${esc(S.wealth.text)})</span></p>` : btn("rollWealth", "Roll starting wealth", "", "primary")}
        <h3>Final details</h3>
        <div class="final-details-grid">
          <div class="fd-card"><span class="lbl">Wnd</span><b class="tabular-nums">${D.wounds}</b><span class="small muted">SB + WPB + 2×TB${hasTalent(S, "Hardy") ? " + TB (Hardy)" : ""}</span></div>
          <div class="fd-card"><span class="lbl">Move</span><b class="tabular-nums">${D.move}</b><span class="small muted">Walk ${D.walk} yd · Run ${D.run} yd</span></div>
          <div class="fd-card"><span class="lbl">Max Enc</span><b class="tabular-nums">${D.enc}</b><span class="small muted">SB + TB${D.sp.doubleEnc ? ", doubled (Dwarf)" : ""}</span></div>
          <div class="fd-card"><span class="lbl">Fate</span><b class="tabular-nums">${D.fate}</b><span class="small muted">${D.firstKept ? "+1 Fickle Fate (all first kept)" : "Keep first Species, Career &amp; Chars for +1"}</span></div>
          <div class="fd-card"><span class="lbl">Fortune</span><b class="tabular-nums">${D.fortune}</b><span class="small muted">${S.speciesMode === "first" ? "+1 for keeping rolled Species" : "Base Species Fortune"}</span></div>
        </div>`)}
      </div>`;
}

/* ---------- step: magic ---------- */
function viewMagic() {
  const D = derive(S);
  const M = magicProfile(S, D);
  const creationSecondSightHint = hasTalent(S, "Petty Magic") && (S.xp?.total || 0) === 0 && !(S.boughtTalents || []).length;
  const casterReqDisplay = M.casterReq.map(([l, ok]) => {
    if (!ok && creationSecondSightHint && l === "Second Sight talent") {
      return ["Second Sight talent — typically bought with XP on Advancement (you only pick 1 Career Talent at creation)", false, true];
    }
    return [l, ok, false];
  });
  const req = (list) => `<ul class="req">${list.map(([l, ok, hint]) => `<li class="${ok ? "ok" : (hint ? "muted" : "warn")}">${ok ? "✔" : (hint ? "ⓘ" : "✘")} ${esc(l)}</li>`).join("")}</ul>`;
  if (!M.isCaster && !M.isPriest) {
    return `<h1>Magic & Prayers ${pg(40)} <span class="tag">optional</span></h1>
      <div class="box"><p>Your Character has no magical or divine Talents yet. You can <b>skip this step</b> and continue to Personality.</p>
      <p class="small muted">If you pursue magic later, a starting spellcaster typically needs Second Sight, Language (Magick), Channelling, and Petty Magic.
      A priest needs Bless (Deity) and the Pray Skill — often bought on the Advancement tab.</p>
      <details class="optional-checklists">
        <summary>Reference checklists (optional)</summary>
        <h3>Spellcaster checklist</h3>${req(casterReqDisplay)}
        <h3>Priest checklist</h3>${req(M.priestReq)}
      </details></div>`;
  }
  let html = `<h1>Magic & Prayers ${pg(40)}</h1>`;
  if (M.isCaster) {
    const wpb = D.chars.WP.bonus || 0;
    const petty = S.spells.filter((n) => (findSpell(n) || {}).lore === "Petty");
    const loreSpells = S.spells.filter((n) => (findSpell(n) || {}).lore !== "Petty");
    const loreSlots = (M.arcane ? 1 : 0) + (hasTalent(S, "Witch!") ? 1 : 0);
    const spellList = (lore, limit, current) => `<div class="spells">${spellsOfLore(lore).map((sp) => {
      const on = S.spells.includes(sp.name);
      const pills = [sp.cn && `CN ${sp.cn}`, sp.range && `Range ${sp.range}`, sp.target && `Target ${sp.target}`, sp.duration && `${sp.duration}`]
        .filter(Boolean).map((p) => `<span class="tag">${esc(p)}</span>`).join(" ");
      return `<label class="spell ${on ? "on" : ""}"><div class="spell-top"><input type="checkbox" data-act="toggleSpell" data-arg="${esc(sp.name)}"
        ${on ? "checked" : ""} ${!on && current >= limit ? "disabled" : ""}> <b>${esc(sp.name)}</b></div>
        <div class="magic-meta-pills">${pills}</div>
        ${sp.desc ? `<div class="small muted spell-desc">${esc(sp.desc)}</div>` : ""}</label>`;
    }).join("")}</div>`;
    const casterOk = casterReqDisplay.every(([, ok, hint]) => ok || hint);
    html += section("magic.caster", "Spellcaster checklist", req(casterReqDisplay), { count: casterOk ? "✔" : "", mobileOpen: !casterOk });
    if (hasTalent(S, "Petty Magic")) html += section("magic.petty", `Petty Spells — choose ${wpb} (Willpower Bonus) ${pg(240)}`, spellList("Petty", wpb, petty.length), { count: `${petty.length}/${wpb}` });
    if (loreSlots) {
      const lores = M.arcane && skillBase(M.arcane.name) === "Chaos Magic" ? CHAOS_LORES : Object.keys(COLOUR_LORES).concat(OTHER_LORES);
      const loreSel = M.fixedLore
        ? `<p>Lore: <b>${esc(M.lore)}</b></p>`
        : `<label>Lore: <select data-bind="lore" data-rerender>${opt("", "— choose —")}${lores.map((l) => opt(l, l, S.lore === l)).join("")}</select></label>`;
      html += section("magic.lore", `Lore Spells — choose ${loreSlots}`, `
        <p class="small">Arcane Magic grants one Spell from your Lore; Witch! grants one from any Colour Lore or Witchcraft.
        General Arcane Spells (p.242) are open to any Arcane Lore.</p>${loreSel}
        ${M.lore ? `<h4>Lore of ${esc(M.lore)}</h4>${spellList(M.lore, loreSlots, loreSpells.length)}<h4>Arcane Spells</h4>${spellList("Arcane", loreSlots, loreSpells.length)}` : ""}`, { count: `${loreSpells.length}/${loreSlots}` });
    }
  }
  if (M.isPriest) {
    let pr = `<h3>Priest checklist</h3>${req(M.priestReq)}
      <label>Deity: <select data-bind="deity" data-rerender>${opt("", "— choose —")}${DEITIES.map((d) => opt(d, d, M.deity === d)).join("")}</select></label>`;
    if (M.deity && M.hasBless) {
      pr += `<h4>Blessings of ${esc(M.deity)} ${pg(220)}</h4><div class="spells">${(BLESSINGS_BY_CULT[M.deity] || []).map((b) => {
        const bl = DATA.blessings.find((x) => x.name === `Blessing of ${b}`);
        const pills = bl ? [bl.range && `Range ${bl.range}`, bl.target && `Target ${bl.target}`, bl.duration && `${bl.duration}`].filter(Boolean).map((p) => `<span class="tag">${esc(p)}</span>`).join(" ") : "";
        return `<div class="spell blessing-card"><b>Blessing of ${esc(b)}</b>${pills ? `<div class="magic-meta-pills">${pills}</div>` : ""}${bl?.desc ? `<div class="small muted spell-desc">${esc(bl.desc)}</div>` : ""}</div>`;
      }).join("")}</div>`;
    }
    if (M.deity && M.hasInvoke) {
      const mir = DATA.miracles.filter((m) => m.god === M.deity);
      const limit = 1;
      pr += `<h4>Miracles of ${esc(M.deity)} — choose ${limit} ${pg(222)}</h4><div class="spells">${mir.map((m) => {
        const on = S.miracles.includes(m.name);
        return `<label class="spell ${on ? "on" : ""}" title="${esc(m.desc)}"><input type="checkbox" data-act="toggleMiracle" data-arg="${esc(m.name)}" ${on ? "checked" : ""}
          ${!on && S.miracles.length >= limit ? "disabled" : ""}> <b>${esc(m.name)}</b> <span class="muted">${esc(m.range)} · ${esc(m.duration)}</span></label>`;
      }).join("")}</div>`;
    }
    html += section("magic.priest", "Prayers", pr, { count: M.deity ? esc(M.deity) : "" });
  }
  return html;
}

/* ---------- step: gear ---------- */
function encTotals() {
  const enc = computeEncumbrance(S);
  return { items: enc.items, total: enc.personTotal, containers: enc.containers };
}
function storageSelect(it, locations) {
  const loc = itemStorageLoc(S, it.key);
  const opts = allowedStorageLocationsForItem(S, it, locations);
  return `<select data-act-change="setItemStorage" data-arg="${esc(it.key)}">${opts.map((l) => opt(l, l, loc === l)).join("")}</select>`;
}
function containerPanels(containers) {
  if (!containers.length) return "";
  return `<div class="gear-subhead"><h3>Containers &amp; Mounts</h3><span class="small muted">Stowed items count against container/mount capacity, not yours ${pg(299)}</span></div>
    <div class="gear-containers-grid">${containers.map((c) => {
      const pct = c.capacity > 0 ? Math.min(100, Math.round((c.used / c.capacity) * 100)) : 0;
      const barCls = c.used > c.capacity ? " over" : c.used >= Math.ceil(c.capacity * 0.8) ? " near" : "";
      const locBadge = c.mountedOn ? ` <span class="tag gm-src-tag">on ${esc(c.mountedOn)}</span>` : "";
      return `<div class="gear-cont-card">
        <div class="gear-cont-head">
          <div><b>${esc(c.label)}</b> <span class="small muted">${esc(c.name)}</span>${locBadge}</div>
          <span class="tabular-nums small ${c.used > c.capacity ? "warn" : "ok"}"><b>${c.used}</b> / ${c.capacity} Enc</span>
        </div>
        <div class="trap-enc-bar"><div class="trap-enc-fill${barCls}" style="width:${pct}%"></div></div>
        <ul class="small gear-cont-list">${c.items.length ? c.items.map((i) => {
          const note = itemNoteOf(S, i.key).trim();
          const encVal = i._mountedContainerUsed != null ? itemEnc(i) + i._mountedContainerUsed : itemEnc(i);
          const nestedSub = i._mountedContainerUsed != null ? ` <span class="muted">(${itemEnc(i)} + ${i._mountedContainerUsed} inside)</span>` : "";
          return `<li><span>${esc(i.name)}${nestedSub}${note ? ` <span class="item-note-inline">— ${esc(note)}</span>` : ""}</span><span class="muted tabular-nums">${encVal} Enc</span></li>`;
        }).join("") : "<li class='muted'>Empty</li>"}</ul>
      </div>`;
    }).join("")}</div>`;
}
function purse() { return purseTotal(S); }
function gearItemActions(it) {
  const parts = [];
  if (it.kind === "buy" && !it.loot) parts.push(btn("sellItem", "Return", String(it.idx), "sm"));
  parts.push(btn("discardGear", "Discard", it.key, "sm"));
  return parts.join(" ");
}
function eligibleGmDiscardIndices(st = S) {
  const out = [];
  (st.discardedLog || []).forEach((e, i) => {
    if (e && e.removedByGm && e.restoreRequest?.status !== "pending") out.push(i);
  });
  return out;
}
function isDiscardRestoreSelected(idx, eligibleIdxs) {
  if (eligibleIdxs.length === 1) return shopFilter.restoreSel?.[idx] !== false;
  return !!shopFilter.restoreSel?.[idx];
}
function selectedDiscardRestoreIndices(st = S) {
  const eligible = eligibleGmDiscardIndices(st);
  return eligible.filter((idx) => isDiscardRestoreSelected(idx, eligible));
}
function clearGmRestoreSelectionForSlot(slotId) {
  const pref = `${slotId}|`;
  [gmUi.gmRestoreExclude, gmUi.gmCardRestoreSel].forEach((map) => {
    if (!map) return;
    Object.keys(map).forEach((k) => { if (k.startsWith(pref)) delete map[k]; });
  });
}
function discardedGearPanel() {
  const log = S.discardedLog || [];
  if (!log.length) return "";
  const gmItems = [];
  const playerItems = [];
  log.forEach((e, i) => {
    if (!e) return;
    if (e.removedByGm) gmItems.push({ e, i });
    else playerItems.push({ e, i });
  });
  const formatMeta = (e) => [e.source, e.kind === "buy" && e.price ? `paid ${fmtMoney(e.price)}` : null, e.storageLoc, e.note ? `note: ${e.note}` : null].filter(Boolean);
  let gmSectionHtml = "";
  if (gmItems.length) {
    const eligibleIdxs = eligibleGmDiscardIndices(S);
    const selectedIdxs = selectedDiscardRestoreIndices(S);
    const pendingIdxs = gmItems.filter(({ e }) => e.restoreRequest?.status === "pending").map(({ i }) => i);
    let quickBarHtml = "";
    if (eligibleIdxs.length >= 2) {
      const allSel = selectedIdxs.length === eligibleIdxs.length;
      const reasonMap = new Map();
      eligibleIdxs.forEach((idx) => {
        const r = String(log[idx]?.gmReason || "").trim();
        if (!r) return;
        if (!reasonMap.has(r)) reasonMap.set(r, []);
        reasonMap.get(r).push(idx);
      });
      const grpChips = [...reasonMap.entries()]
        .filter(([, idxs]) => idxs.length >= 2)
        .map(([reason, idxs]) => {
          const on = idxs.every((idx) => isDiscardRestoreSelected(idx, eligibleIdxs));
          return `<button type="button" class="chip-btn sm discard-grp-chip${on ? " active" : ""}" data-act="selectDiscardRestoreGroup" data-arg="${esc(reason)}" title="${esc(reason)}">${on ? "✓ " : ""}${esc(reason)} (${idxs.length})</button>`;
        }).join("");
      quickBarHtml = `<div class="discard-quick-bar">
        <span class="small muted">Quick select:</span>
        <button type="button" class="chip-btn sm${allSel ? " active" : ""}" data-act="selectAllDiscardRestore">${allSel ? `✓ All selected (${eligibleIdxs.length})` : `Select all (${eligibleIdxs.length})`}</button>
        ${grpChips}
      </div>`;
    }
    const gmRowsHtml = gmItems.map(({ e, i }) => {
      const meta = formatMeta(e);
      const req = e.restoreRequest;
      const gmWhy = e.gmReason ? `GM: ${e.gmReason}` : "Removed by GM";
      if (req && req.status === "pending") {
        return `<li class="discard-row is-gm-removed is-pending">
          <div class="discard-info">
            <span class="tag slb-req-tag">⏳ Requested</span>
            <b>${esc(e.name)}</b>${meta.length ? ` <span class="muted small">(${esc(meta.join(" · "))})</span>` : ""}
            <div class="small muted">${esc(gmWhy)} · Request: “${esc(req.reason || "")}”</div>
          </div>
          <div class="discard-ctl">
            ${btn("cancelDiscardedRestore", "Cancel", String(i), "sm")}
            ${btn("deleteDiscardedPermanently", "Delete", String(i), "sm")}
          </div>
        </li>`;
      }
      const isSel = isDiscardRestoreSelected(i, eligibleIdxs);
      const deniedHtml = req && req.status === "denied"
        ? `<div class="small warn discard-denied-note">Declined by GM${req.deniedReason ? `: “${esc(req.deniedReason)}”` : ""}.</div>`
        : "";
      return `<li class="discard-row is-gm-removed${isSel ? " is-selected" : ""}">
        <label class="discard-check-row">
          <input type="checkbox" data-act="toggleDiscardRestoreSel" data-arg="${i}"${isSel ? " checked" : ""}>
          <div class="discard-info">
            <span class="tag gm-gear-rem-tag">GM Removed</span>
            <b>${esc(e.name)}</b>${meta.length ? ` <span class="muted small">(${esc(meta.join(" · "))})</span>` : ""}
            <div class="small muted">${esc(gmWhy)}</div>
            ${deniedHtml}
          </div>
        </label>
        <div class="discard-ctl">${btn("deleteDiscardedPermanently", "Delete", String(i), "sm")}</div>
      </li>`;
    }).join("");
    const batchBarHtml = eligibleIdxs.length ? `<div class="discard-batch-bar">
      <input type="text" data-discard-req="batch" value="${esc(shopFilter.restoreReason || "")}" placeholder="${selectedIdxs.length > 1 ? `Reason for restoring ${selectedIdxs.length} selected items…` : "Reason for GM approval (e.g. Recovered confiscated gear)…"}">
      <div class="discard-batch-btns">
        ${btn("requestDiscardedRestore", selectedIdxs.length > 0 ? `Request GM Restore (${selectedIdxs.length})` : "Request GM Restore", "", "sm primary")}
        ${selectedIdxs.length > 0 ? btn("deleteSelectedDiscarded", `Delete (${selectedIdxs.length})`, "", "sm") : ""}
      </div>
    </div>` : "";
    const cancelAllHtml = pendingIdxs.length >= 2 ? `<div class="discard-pending-foot">${btn("cancelAllDiscardedRestores", `Cancel all pending (${pendingIdxs.length})`, "", "sm")}</div>` : "";
    gmSectionHtml = `<p class="small">Items removed by your <b>GM</b> require GM approval to restore. Tick items to request restore, or click <b>Delete</b> to permanently remove them from this log.</p>
      ${quickBarHtml}
      <ul class="small discard-log">${gmRowsHtml}</ul>
      ${batchBarHtml}${cancelAllHtml}`;
  }
  let playerSectionHtml = "";
  if (playerItems.length) {
    const pRowsHtml = playerItems.map(({ e, i }) => {
      const meta = formatMeta(e);
      return `<li class="discard-row">
        <div class="discard-info"><b>${esc(e.name)}</b>${meta.length ? ` <span class="muted small">(${esc(meta.join(" · "))})</span>` : ""}</div>
        <div class="discard-ctl">
          ${btn("restoreDiscarded", "Restore", String(i), "sm")}
          ${btn("deleteDiscardedPermanently", "Delete", String(i), "sm")}
        </div>
      </li>`;
    }).join("");
    const clearAllBtn = playerItems.length >= 2 ? btn("clearPlayerDiscarded", `Clear all (${playerItems.length})`, "", "sm") : "";
    playerSectionHtml = `${gmItems.length
      ? `<div class="discard-subhead-row"><span class="discard-subhead small muted">Player-discarded — restore anytime</span>${clearAllBtn}</div>`
      : `<div class="discard-subhead-row"><span class="small">Player-discarded items can be restored anytime or permanently deleted.</span>${clearAllBtn}</div>`}
      <ul class="small discard-log">${pRowsHtml}</ul>`;
  }
  return `${gmSectionHtml}${playerSectionHtml}`;
}
function viewGear() {
  if (!S.career) return `<h1>Gear Shop</h1><p class="warn">Choose a Career first.</p>`;
  const D = derive(S);
  const { items, total, containers } = encTotals();
  const storageLocs = ownedStorageLocations(S);
  const money = purse();
  const encPct = D.enc > 0 ? Math.min(100, Math.round((total / D.enc) * 100)) : 0;
  const encBarCls = total > D.enc ? " over" : total >= Math.ceil(D.enc * 0.8) ? " near" : "";
  const tab = ["market", "owned", "purse"].includes(shopFilter.tab) ? shopFilter.tab : "market";

  const tables = [...new Set(gearIndex().map((g) => g.table))];
  const q = shopFilter.q.toLowerCase();
  const ownedCounts = new Map();
  items.forEach((it) => {
    const k = it.name.toLowerCase();
    ownedCounts.set(k, (ownedCounts.get(k) || 0) + 1);
  });
  const matches = gearIndex().filter((g) =>
    shopCatMatch(g, shopFilter.cat)
    && (!shopFilter.table || g.table === shopFilter.table)
    && (!shopFilter.affordable || (g.price != null && g.price <= money))
    && (!q || g.name.toLowerCase().includes(q) || (g.group || "").toLowerCase().includes(q) || (g.qualities || "").toLowerCase().includes(q))
  );

  // Top KPI HUD strip
  const hud = `<div class="gear-hud">
    <button type="button" class="gear-kpi${tab === "purse" ? " active" : ""}" data-act="shopTab" data-arg="purse">
      <span class="lbl">Purse</span>
      <b class="tabular-nums ${money < 0 ? "warn" : "ok"}">${fmtMoney(money)}</b>
      <span class="gear-kpi-sub">${(S.moneyAdded?.length || 0) + (S.moneyLost?.length || 0) ? "Manage cash &amp; log" : "Add / log cash"}</span>
    </button>
    <button type="button" class="gear-kpi${tab === "owned" ? " active" : ""}" data-act="shopTab" data-arg="owned">
      <span class="lbl">Encumbrance</span>
      <b class="tabular-nums ${total > D.enc ? "warn" : ""}">${total} <span class="muted">/ ${D.enc}</span></b>
      <div class="trap-enc-bar"><div class="trap-enc-fill${encBarCls}" style="width:${encPct}%"></div></div>
    </button>
    <button type="button" class="gear-kpi${tab === "owned" ? " active" : ""}" data-act="shopTab" data-arg="owned">
      <span class="lbl">My Gear</span>
      <b class="tabular-nums">${items.length} <span class="muted small">item${items.length === 1 ? "" : "s"}</span></b>
      <span class="gear-kpi-sub">${containers.length ? `${containers.length} bag${containers.length === 1 ? "" : "s"}` : "Notes &amp; stowage"}</span>
    </button>
  </div>`;

  // Segmented workspace tabs
  const tabsBar = `<div class="gear-tabs" role="tablist">
    <button type="button" role="tab" aria-selected="${tab === "market"}" class="gear-tab${tab === "market" ? " active" : ""}" data-act="shopTab" data-arg="market">${ico("market")} Market <span class="gear-tab-cnt">${matches.length}</span></button>
    <button type="button" role="tab" aria-selected="${tab === "owned"}" class="gear-tab${tab === "owned" ? " active" : ""}" data-act="shopTab" data-arg="owned">${ico("gear")} My Gear <span class="gear-tab-cnt">${items.length}</span></button>
    <button type="button" role="tab" aria-selected="${tab === "purse"}" class="gear-tab${tab === "purse" ? " active" : ""}" data-act="shopTab" data-arg="purse">${ico("purse")} Purse &amp; Log</button>
  </div>`;

  let panel = "";
  if (tab === "market") {
    const pageLimit = isMobile() ? 25 : 45;
    const capped = !shopFilter.all && matches.length > pageLimit;
    const shown = capped ? matches.slice(0, pageLimit) : matches;
    const shopChips = `<div class="shop-chips">
      ${SHOP_CATS.map((cat) => `<button type="button" class="chip-btn${shopFilter.cat === cat ? " active" : ""}" data-act="shopCat" data-arg="${esc(cat)}">${esc(cat)}</button>`).join("")}
    </div>`;
    const listHtml = shown.length ? shown.map((g) => {
      const gi = gearIndex().indexOf(g);
      const owned = ownedCounts.get(g.name.toLowerCase()) || 0;
      const canBuy = g.price != null && g.price <= money;
      const stats = [];
      if (g.damage) stats.push(`<span class="shop-stat hi">Dmg ${esc(g.damage)}</span>`);
      if (g.ap) stats.push(`<span class="shop-stat hi">AP ${esc(g.ap)}</span>`);
      if (g.reach) stats.push(`<span class="shop-stat">Reach ${esc(g.reach)}</span>`);
      if (g.range) stats.push(`<span class="shop-stat">Range ${esc(g.range)}</span>`);
      if (g.locations) stats.push(`<span class="shop-stat">${esc(g.locations)}</span>`);
      if (g.carries) stats.push(`<span class="shop-stat">Carries ${esc(g.carries)}</span>`);
      stats.push(`<span class="shop-stat">Enc ${esc(g.enc)}</span>`);
      if (g.avail && g.avail !== "–") stats.push(`<span class="shop-stat muted">${esc(g.avail)}</span>`);
      const extraText = [g.penalty && g.penalty !== "–" ? g.penalty : "", g.qualities && g.qualities !== "–" ? g.qualities : ""].filter(Boolean).join(" · ");
      return `<div class="shop-item">
        <div class="shop-item-main">
          <div class="shop-item-title">
            <b>${esc(g.name)}</b>
            ${g.twoHanded ? `<span class="tag">2H</span>` : ""}
            ${g.group ? `<span class="tag">${esc(g.group)}</span>` : ""}
            ${owned ? `<span class="tag owned">Owned ×${owned}</span>` : ""}
          </div>
          <div class="shop-stats">${stats.join("")}</div>
          ${extraText ? `<div class="shop-item-quals small muted">${esc(extraText)}</div>` : ""}
        </div>
        <div class="shop-item-buy">
          <div class="shop-item-price tabular-nums">${esc(g.priceText)}</div>
          <div class="shop-act-grp">
            ${g.price != null ? btn("buyItem", "Buy", String(gi), canBuy ? "sm primary" : "sm", !canBuy) : ""}
            ${btn("lootItem", "Loot", String(gi), "sm")}
          </div>
        </div>
      </div>`;
    }).join("") : `<div class="box"><p class="small muted">No items match these filters.${shopFilter.affordable ? " Try turning off <b>✓ Affordable</b>." : ""}</p></div>`;
    panel = `<div class="box gear-toolbar">
      <div class="shop-controls">
        <input type="search" placeholder="Search gear, group, quality…" value="${esc(shopFilter.q)}" data-shop="q" aria-label="Search gear market">
        <select data-shop="table" aria-label="Filter by rulebook table">${opt("", "All tables")}${tables.map((t) => opt(t, t, shopFilter.table === t)).join("")}</select>
      </div>
      ${shopChips}
      <div class="gear-market-meta small muted">
        <span>Showing <b>${shown.length}</b> of <b>${matches.length}</b> · <b>Buy</b> uses purse · <b>Loot</b> is free</span>
        <button type="button" class="chip-btn gear-aff-chip${shopFilter.affordable ? " active" : ""}" data-act="shopAffordable">✓ Affordable only</button>
      </div>
    </div>
    <div class="shop-list">${listHtml}</div>
    ${capped ? `<div class="gear-show-more">${btn("shopShowAll", `Show all ${matches.length} items`, "", "sm")}</div>` : ""}`;
  } else if (tab === "owned") {
    const customCat = S._customCat || "trap";
    const weaponGroups = [...new Set(gearIndex().filter((g) => /WEAPON|AMMUNITION/i.test(g.table) && g.group).map((g) => g.group))].sort();
    const armourLocPresets = [...new Set(gearIndex().filter((g) => g.table === "ARMOUR" && g.locations).map((g) => g.locations))].sort();
    const customWeaponFields = customCat === "weapon" ? `<div class="row custom-gear-stats">
      <label>Group <select data-bind="_customWeaponGroup">${opt("", "—")}${weaponGroups.map((g) => opt(g, g, S._customWeaponGroup === g)).join("")}</select></label>
      <label>Reach <input data-bind="_customReach" value="${esc(S._customReach || "")}" placeholder="e.g. Average" size="10"></label>
      <label>Range <input data-bind="_customRange" value="${esc(S._customRange || "")}" placeholder="e.g. 24" size="5"></label>
      <label>Damage <input data-bind="_customDamage" value="${esc(S._customDamage || "")}" placeholder="e.g. SB+4" size="8"></label>
      <label class="grow">Qualities <input data-bind="_customQualities" value="${esc(S._customQualities || "")}" placeholder="e.g. Pistol"></label>
    </div>` : "";
    const customArmourFields = customCat === "armour" ? `<div class="row custom-gear-stats">
      <label>Locations <input data-bind="_customLocations" list="dl-armour-locs" value="${esc(S._customLocations || "")}" placeholder="e.g. Body, Arms"></label>
      <datalist id="dl-armour-locs">${armourLocPresets.map((l) => `<option value="${esc(l)}">`).join("")}</datalist>
      <label>AP <input type="number" inputmode="numeric" pattern="[0-9]*" data-bind="_customAp" data-num min="0" max="20" value="${esc(S._customAp ?? "")}" size="3"></label>
      <label>Penalty <input data-bind="_customPenalty" value="${esc(S._customPenalty || "")}" placeholder="e.g. –10 Agi" size="10"></label>
      <label class="grow">Qualities <input data-bind="_customQualities" value="${esc(S._customQualities || "")}" placeholder="e.g. Durable"></label>
    </div>` : "";
    const customDrawer = shopFilter.customOpen ? `<div class="box gear-custom-drawer">
      <div class="gear-subhead"><h3>Add Custom Item</h3><span class="small muted">Homebrew, gifts, or unique trappings</span></div>
      <div class="row add-custom">
        <label class="grow">Name <input data-bind="_customName" value="${esc(S._customName || "")}" placeholder="e.g. Silvered dagger, Lucky charm"></label>
        <label>Enc <input type="number" inputmode="decimal" data-bind="_customEnc" data-num min="0" max="99" value="${esc(S._customEnc ?? "")}" size="3"></label>
        <label>Type <select data-bind="_customCat" data-rerender>${opt("trap", "Trapping", customCat === "trap")}${opt("weapon", "Weapon", customCat === "weapon")}${opt("armour", "Armour", customCat === "armour")}</select></label>
        <label class="grow">Note <input data-bind="_customNote" value="${esc(S._customNote || "")}" placeholder="Optional note…"></label>
      </div>
      ${customWeaponFields}${customArmourFields}
      <div class="row" style="margin-top:8px">
        ${btn("addCustomItem", "+ Add to My Gear", "", "sm primary")}
        ${btn("shopToggleCustom", "Cancel", "", "sm")}
      </div>
    </div>` : "";
    const discardLog = discardedGearPanel();
    const hasGmRemoved = (S.discardedLog || []).some((e) => e && e.removedByGm);
    const gearWorkspace = items.length
      ? trappingsSheetBlock(S, items, total, D.enc, containers, { readonly: false, mode: "gear" })
      : `<div class="box"><p class="small muted">No gear yet. Switch to <b>${ico("market")} Market</b> to buy or loot equipment, or add a custom item.</p></div>`;
    panel = `<div class="gear-owned-head">
      <span class="small muted">Organized just like your Character Sheet: <b>Worn</b> (−1 Enc), <b>Carried</b>, and <b>Containers</b> · tap <b>✎</b> to add a note.</span>
      ${btn("shopToggleCustom", shopFilter.customOpen ? "× Close Custom" : "+ Custom Item", "", shopFilter.customOpen ? "sm" : "sm primary")}
    </div>
    ${customDrawer}
    <div class="gear-sheet-mirror">${gearWorkspace}</div>
    ${discardLog ? `<details class="box gear-discard-box"${hasGmRemoved ? " open" : ""}><summary class="small"><b>Discarded gear log</b> (${S.discardedLog.length})${hasGmRemoved ? ` <span class="tag gm-gear-rem-tag">GM Removed</span>` : ""}</summary><div style="margin-top:8px">${discardLog}</div></details>` : ""}`;
  } else {
    const mode = shopFilter.cashMode === "loss" ? "loss" : "add";
    const cashIn = (S.moneyAdded || []).map((m, i) => `<li class="gear-cash-row"><span class="ok tabular-nums"><b>+ ${fmtMoney(m.pennies)}</b></span><span class="grow small">${m.note ? esc(m.note) : `<span class="muted">Cash added</span>`}</span>${btn("removeMoney", "×", String(i), "sm")}</li>`).join("");
    const cashOut = (S.moneyLost || []).map((m, i) => `<li class="gear-cash-row"><span class="warn tabular-nums"><b>− ${fmtMoney(m.pennies)}</b></span><span class="grow small">${m.note ? esc(m.note) : `<span class="muted">Cash lost</span>`}</span>${btn("removeMoneyLost", "×", String(i), "sm")}</li>`).join("");
    const shopPurchases = (S.inventory || []).filter((it) => it && !it.loot && (+it.price || 0) > 0)
      .map((it) => `<li class="gear-cash-row"><span class="warn tabular-nums"><b>− ${fmtMoney(it.price)}</b></span><span class="grow small">Bought ${esc(it.name)} <span class="tag">Shop</span></span></li>`).join("");
    const formHtml = mode === "add"
      ? `<div class="row add-money">
          <label>GC <input type="number" inputmode="numeric" pattern="[0-9]*" data-bind="_addGC" data-num min="0" max="999999" value="${esc(S._addGC ?? "")}" size="3"></label>
          <label>s <input type="number" inputmode="numeric" pattern="[0-9]*" data-bind="_addSS" data-num min="0" max="999999" value="${esc(S._addSS ?? "")}" size="3"></label>
          <label>d <input type="number" inputmode="numeric" pattern="[0-9]*" data-bind="_addDD" data-num min="0" max="999999" value="${esc(S._addDD ?? "")}" size="3"></label>
          <label class="grow">Note <input data-bind="_addMoneyNote" value="${esc(S._addMoneyNote || "")}" placeholder="e.g. bounty reward, looted coins"></label>
          ${btn("addMoney", "Add to Purse", "", "sm primary")}
        </div>`
      : `<div class="row add-money">
          <label>GC <input type="number" inputmode="numeric" pattern="[0-9]*" data-bind="_loseGC" data-num min="0" max="999999" value="${esc(S._loseGC ?? "")}" size="3"></label>
          <label>s <input type="number" inputmode="numeric" pattern="[0-9]*" data-bind="_loseSS" data-num min="0" max="999999" value="${esc(S._loseSS ?? "")}" size="3"></label>
          <label>d <input type="number" inputmode="numeric" pattern="[0-9]*" data-bind="_loseDD" data-num min="0" max="999999" value="${esc(S._loseDD ?? "")}" size="3"></label>
          <label class="grow">Note <input data-bind="_loseMoneyNote" value="${esc(S._loseMoneyNote || "")}" placeholder="e.g. tavern bill, bribe, stolen"></label>
          ${btn("loseMoney", "Deduct from Purse", "", "sm primary")}
        </div>`;
    panel = `<div class="box">
      <div class="gear-purse-head">
        <div>
          <span class="small muted">1 GC = 20 shillings (s) = 240 pennies (d)</span>
          ${S.wealth ? `<div class="small muted">Starting roll: <b>${fmtMoney(S.wealth.pennies)}</b> (${esc(S.wealth.text)})</div>` : `<div class="small warn">Roll starting wealth on step 6 (Talents &amp; Trappings), or add cash below.</div>`}
        </div>
        <div class="gear-cash-seg">
          <button type="button" class="chip-btn${mode === "add" ? " active" : ""}" data-act="shopCashMode" data-arg="add">+ Add Cash</button>
          <button type="button" class="chip-btn${mode === "loss" ? " active" : ""}" data-act="shopCashMode" data-arg="loss">− Record Loss</button>
        </div>
      </div>
      ${formHtml}
    </div>
    <div class="box">
      <h3>Cash Log</h3>
      ${cashIn || cashOut || shopPurchases ? `<ul class="gear-cash-log">${cashIn}${cashOut}${shopPurchases}</ul>` : `<p class="small muted">No cash additions, purchases, or losses logged yet.</p>`}
    </div>`;
  }

  return `<h1>Gear Shop ${pg(296)}</h1>${hud}${tabsBar}${panel}`;
}

/* ---------- step: background ---------- */
function viewBackground() {
  const lock = activeSetupLockState();
  return `<h1>7. Personality and Background ${pg(41)}</h1>
    ${section("bg.ambitions", "Ambitions", `<label class="wide">Name${lock.locked ? ` <span class="tag">${ico("lock")} Locked</span>` : ""} <input data-bind="name" value="${esc(S.name)}"${lock.locked ? " disabled" : ""}></label>
    <label class="wide">Long-term Ambition <input data-bind="ambition" value="${esc(S.ambition)}" placeholder="e.g. Owning your own coaching inn"></label>
    <p class="small">Real progress earns +50 XP per session; achieving it earns +250 XP.</p>
    <label class="wide">Party Ambition <input data-bind="partyAmbition" value="${esc(S.partyAmbition)}" placeholder="Agree this with your group and GM"></label>
    <p class="small">Completing the Party Ambition grants every Character +1 Fate.</p>`)}
    ${section("bg.questions", "Questions", BACKGROUND_QUESTIONS.map(([k, q]) => `<label class="wide">${esc(q)}
      <textarea rows="2" data-bind="bg.${k}">${esc(S.bg[k] || "")}</textarea></label>`).join(""),
      { count: `${BACKGROUND_QUESTIONS.filter(([k]) => S.bg[k]).length}/${BACKGROUND_QUESTIONS.length}` })}
    ${section("bg.notes", "Notes", `<label class="wide">Background notes <textarea rows="3" data-bind="notes" placeholder="Creation-time notes">${esc(S.notes)}</textarea></label>
    <label class="wide">Character notes <textarea rows="4" data-bind="characterNotes" placeholder="Ongoing campaign notes (edit under Modifiers & Notes)">${esc(S.characterNotes || "")}</textarea></label>`)}`;
}

/* ---------- other modifiers & notes ---------- */
function charOtherEditor() {
  const used = CHARS.filter((ch) => S.charOther?.[ch]);
  return section("mods.charOther", "Other characteristic modifiers", `
    <p class="small">Point changes from mutations, amputations, deformities, or GM rulings (negative whole numbers allowed).</p>
    ${charInputTiles((ch) => `<input type="number" step="1" min="-200" max="200" inputmode="numeric" class="num" data-bind="charOther.${ch}" value="${S.charOther?.[ch] ?? ""}" placeholder="0">`)}`,
    { count: used.length ? used.map((ch) => `${ch} ${S.charOther[ch] > 0 ? "+" : ""}${S.charOther[ch]}`).join(", ") : "", mobileOpen: used.length > 0 });
}
function fateEditor() {
  const D = derive(S);
  const rows = (S.fateLog || []).map((e, i) => `<tr><td>${e.stat === "fate" ? "Fate" : "Fortune"}</td>
    <td class="${e.delta < 0 ? "warn" : "ok"}">${e.delta > 0 ? "+" : ""}${e.delta}</td><td>${esc(e.note || "")}</td>
    <td>${btn("removeFateEntry", "×", String(i), "sm")}</td></tr>`).join("");
  return section("mods.fate", "Fate &amp; Fortune adjustments", `
    <p class="small">Current Fate <b>${D.fate ?? "–"}</b>, Fortune <b>${D.fortune ?? "–"}</b> (maximum points). Reduce for epic deeds, gain from rewards. Removing an entry reverts it.</p>
    ${rows ? `<table class="grid"><tr><th>Stat</th><th>Change</th><th>Reason</th><th></th></tr>${rows}</table>` : ""}
    <div class="row add-money">
      <label>Stat <select data-bind="_fateStat">${opt("fate", "Fate", (S._fateStat || "fate") === "fate")}${opt("fortune", "Fortune", S._fateStat === "fortune")}</select></label>
      <label>Change <input type="number" step="1" min="-10" max="10" inputmode="numeric" data-bind="_fateDelta" value="${esc(S._fateDelta ?? "")}" placeholder="-1 or +1" size="4"></label>
      <label class="grow">Reason <input data-bind="_fateNote" value="${esc(S._fateNote || "")}" placeholder="e.g. Traded Fate for epic quest"></label>
      ${btn("addFateEntry", "Add", "", "sm")}
    </div>`, { count: `Fate ${D.fate ?? "–"} · Fortune ${D.fortune ?? "–"}` });
}
function characterNotesEditor() {
  return section("mods.notes", "Character notes", `
    <p class="small">Ongoing notes for your character (campaign events, injuries, reminders). Included on the printed Character Sheet.</p>
    <label class="wide">Notes <textarea rows="8" data-bind="characterNotes" placeholder="Ongoing campaign notes">${esc(S.characterNotes || "")}</textarea></label>`);
}
function viewModifiers() {
  if (!baseChars(S)) return `<h1>Modifiers & Notes</h1><p class="warn">Finish character creation first.</p>`;
  return `<h1>Modifiers & Notes</h1>
    <p class="small">Track mutations, injuries, and other changes after creation. Values here update your Character Sheet automatically.</p>
    ${fateEditor()}
    ${charOtherEditor()}
    ${characterNotesEditor()}`;
}

/* ---------- character sheet ---------- */
function weaponSkillInfo(D, g) {
  if (!g || /AMMUNITION/i.test(g.table || "") || !g.group) return null;
  const prefix = /RANGED/i.test(g.table || "") ? "Ranged" : "Melee";
  const skDef = DATA.skills.find((s) => s.name === prefix);
  const grpLower = g.group.toLowerCase();
  const matchedSpec = skDef?.specs?.find((sp) => sp.toLowerCase() === grpLower);
  const spec = matchedSpec || g.group;
  const fullName = `${prefix} (${spec})`;
  const learned = D.skills.find((s) => s.name.toLowerCase() === fullName.toLowerCase());
  if (learned && learned.value != null) return { skill: learned.name, value: learned.value, trained: true };
  const ch = prefix === "Ranged" ? "BS" : "WS";
  const baseVal = D.chars[ch]?.current;
  return baseVal != null ? { skill: fullName, value: baseVal, trained: false } : null;
}
function weaponQualityTags(qualities) {
  if (!qualities || qualities === "–" || qualities === "-") return [];
  return String(qualities).split(/,\s*/).map((s) => s.trim()).filter(Boolean);
}
function sheetWeapons(D, st = S) {
  const sb = D.chars.S.bonus || 0;
  return inventoryItems(st).map((it) => {
    const g = gearForInventoryItem(st, it);
    if (!g || !/WEAPON|AMMUNITION/i.test(g.table)) return null;
    if (!g.damage && it.kind !== "custom") return null;
    const dmg = (g.damage || "").replace(/\+?SB/i, "").replace(/\s+/g, "");
    const total = g.damage && /SB/i.test(g.damage) ? sb + (parseInt(dmg, 10) || 0) : (g.damage || "—");
    return { g, total, skill: weaponSkillInfo(D, g), quals: weaponQualityTags(g.qualities), note: itemNoteOf(st, it.key).trim() };
  }).filter(Boolean);
}
function weaponRows(D) {
  return sheetWeapons(D).map(({ g, total, skill, quals, note }) => {
    const dmgCell = g.damage ? `${esc(g.damage)} (${esc(total)})` : "—";
    const skBadge = skill ? `<div class="small"><span class="tag${skill.trained ? " skill-tag" : ""}">${esc(skill.skill)}: ${skill.value}%</span></div>` : "";
    const noteHtml = note ? `<div class="item-note-text small muted">${esc(note)}</div>` : "";
    const qualHtml = quals.length ? quals.map((q) => `<span class="tag">${esc(q)}</span>`).join(" ") : esc(g.qualities || "");
    return `<tr><td><b>${esc(g.name)}</b>${skBadge}${noteHtml}</td><td>${esc(g.group || "")}</td><td>${esc(g.enc)}</td><td>${esc(g.reach || g.range || "")}</td>
      <td>${dmgCell}</td><td class="small">${qualHtml}</td></tr>`;
  }).join("");
}
function currentWoundsValue(D) {
  return S.curWounds == null ? D.wounds : Math.min(D.wounds, Math.max(0, S.curWounds));
}
function livePlayTrackerHtml(D) {
  const maxW = D.wounds || 0;
  const curW = currentWoundsValue(D);
  const wPct = maxW > 0 ? Math.min(100, Math.round((curW / maxW) * 100)) : 0;
  const wCls = curW <= Math.max(1, Math.floor(maxW * 0.3)) ? " over" : curW <= Math.floor(maxW * 0.6) ? " near" : " ok-fill";
  const maxF = D.fortune || 0;
  const availF = Math.max(0, maxF - (S.fortuneSpent || 0));
  const pips = Array.from({ length: maxF }, (_, i) => {
    const on = i < availF;
    return `<button type="button" class="fort-pip${on ? " on" : ""}" data-act="setFortunePip" data-arg="${i}" aria-label="Set Fortune to ${i + 1} of ${maxF}" aria-pressed="${on ? "true" : "false"}" title="${on ? "Available Fortune (click to spend)" : "Spent Fortune (click to restore)"}">${on ? "★" : "○"}</button>`;
  }).join("");
  const corr = Math.max(0, S.corruption || 0);
  const corrMax = bonus(D.chars.T.current || 0) + bonus(D.chars.WP.current || 0);
  const corrWarn = corrMax > 0 && corr >= corrMax;
  const condEntries = Object.entries(S.conditions || {}).filter(([, n]) => n > 0);
  const condChips = condEntries.map(([name, n]) => {
    const info = CONDITIONS.find((c) => c.name === name);
    const activeTip = liveUi.condTip === name;
    return `<span class="cond-pill${activeTip ? " tip-open" : ""}">
      <button type="button" class="cond-name" data-act="toggleCondTip" data-arg="${esc(name)}" title="${esc(info?.tip || "")}">${esc(name)}${n > 1 ? ` <b>×${n}</b>` : ""}</button>
      <button type="button" class="cond-step" data-act="adjCondition" data-arg="${esc(name)}|-1" aria-label="Decrease ${esc(name)}">−</button>
      <button type="button" class="cond-step" data-act="adjCondition" data-arg="${esc(name)}|1" aria-label="Increase ${esc(name)}">+</button>
    </span>`;
  }).join("");
  const activeTipObj = liveUi.condTip && (S.conditions || {})[liveUi.condTip] > 0
    ? CONDITIONS.find((c) => c.name === liveUi.condTip) : null;
  const crits = S.critWounds || [];
  const critChips = crits.map((c, i) => `<span class="crit-pill"><b>${esc(c.loc)}:</b> ${esc(c.text)} <button type="button" class="crit-del" data-act="removeCritWound" data-arg="${i}" aria-label="Remove critical wound">×</button></span>`).join("");
  const purseForm = liveUi.showPurseForm ? `<div class="live-subform live-purse-form">
    <div class="live-subform-row">
      <label class="small">GC <input type="number" class="num" min="0" max="999999" step="1" inputmode="numeric" pattern="[0-9]*" data-bind="_qGC" value="${esc(S._qGC ?? "")}" placeholder="0"></label>
      <label class="small">s <input type="number" class="num" min="0" max="999999" step="1" inputmode="numeric" pattern="[0-9]*" data-bind="_qSS" value="${esc(S._qSS ?? "")}" placeholder="0"></label>
      <label class="small">d <input type="number" class="num" min="0" max="999999" step="1" inputmode="numeric" pattern="[0-9]*" data-bind="_qDD" value="${esc(S._qDD ?? "")}" placeholder="0"></label>
      <label class="small grow">Note <input type="text" data-bind="_qNote" value="${esc(S._qNote ?? "")}" placeholder="Ale, bribe, loot…"></label>
      <div class="live-subform-btns">
        ${btn("quickPurse", "− Spend", "spend", "sm primary")}
        ${btn("quickPurse", "+ Gain", "add", "sm")}
      </div>
    </div>
  </div>` : "";
  const critForm = liveUi.showCritForm ? `<div class="live-subform live-crit-form">
    <div class="live-subform-row">
      <label class="small">Loc <select data-bind="_critLoc">${CRIT_LOCATIONS.map((l) => opt(l, l, (S._critLoc || "Body") === l)).join("")}</select></label>
      <label class="small grow">Injury / Effect <input type="text" data-bind="_critText" value="${esc(S._critText ?? "")}" placeholder="e.g. Torn Muscle (−10% WS)"></label>
      <div class="live-subform-btns">${btn("addCritWound", "+ Add Crit", "", "sm primary")}</div>
    </div>
  </div>` : "";
  return `<div class="live-play-bar no-print">
    <div class="live-play-top">
      <div class="live-wounds">
        <div class="live-head small"><b>Live Wounds</b> <span class="tabular-nums">${curW} / ${maxW}</span></div>
        <div class="live-wounds-ctl">
          <button type="button" class="btn sm live-pri-btn" data-act="adjWounds" data-arg="-1" aria-label="Decrease Wounds by 1"${curW <= 0 ? " disabled" : ""}>−1</button>
          <div class="trap-enc-bar live-w-bar"><div class="trap-enc-fill${wCls}" style="width:${wPct}%"></div></div>
          <button type="button" class="btn sm live-pri-btn" data-act="adjWounds" data-arg="1" aria-label="Increase Wounds by 1"${curW >= maxW ? " disabled" : ""}>+1</button>
          <button type="button" class="btn sm live-pri-btn" data-act="adjWounds" data-arg="full" aria-label="Restore Full Wounds"${curW >= maxW ? " disabled" : ""}>Full</button>
        </div>
      </div>
      <div class="live-fortune">
        <div class="live-head small"><b>Fortune</b> <span class="tabular-nums">${availF} / ${maxF}</span></div>
        <div class="live-pips">${pips || `<span class="small muted">—</span>`}</div>
      </div>
      <div class="live-counter">
        <div class="live-head small"><b>Corruption</b> <span class="tabular-nums${corrWarn ? " warn" : ""}">${corr} / ${corrMax}</span></div>
        <div class="live-ctl-row">
          <button type="button" class="btn sm live-pri-btn" data-act="adjCorruption" data-arg="-1" aria-label="Decrease Corruption"${corr <= 0 ? " disabled" : ""}>−</button>
          <b class="live-num tabular-nums${corrWarn ? " warn" : ""}">${corr}</b>
          <button type="button" class="btn sm live-pri-btn" data-act="adjCorruption" data-arg="1" aria-label="Increase Corruption">+</button>
        </div>
      </div>
      <div class="live-purse">
        <div class="live-head small"><b>Purse</b></div>
        <div class="live-ctl-row">
          <b class="live-purse-val tabular-nums">${fmtMoney(purse())}</b>
          ${btn("togglePurseForm", liveUi.showPurseForm ? "Close" : "± Coins", "", "sm")}
        </div>
      </div>
    </div>
    ${purseForm}
    <div class="live-cond-row">
      <div class="live-cond-controls">
        <select class="cond-select" data-act-change="addCondition" aria-label="Add Condition">
          <option value="">+ Condition…</option>
          ${CONDITIONS.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join("")}
        </select>
        ${btn("toggleCritForm", liveUi.showCritForm ? "Hide Crit" : `+ Crit${crits.length ? ` (${crits.length})` : ""}`, "", "sm")}
        ${condEntries.length ? btn("clearConditions", "Clear cond.", "", "sm") : ""}
      </div>
      ${condChips || critChips ? `<div class="live-cond-chips">${condChips}${critChips}</div>` : `<span class="small muted">No active conditions or critical wounds</span>`}
    </div>
    ${activeTipObj ? `<div class="cond-tip-box small"><b>${esc(activeTipObj.name)}:</b> ${esc(activeTipObj.tip)}</div>` : ""}
    ${critForm}
  </div>`;
}
function isShownInCombatTables(st, it) {
  const g = gearForInventoryItem(st, it);
  if (g && /WEAPON|AMMUNITION/i.test(g.table) && (g.damage || it.kind === "custom")) return true;
  const ag = gearForArmourSheet(st, it);
  return !!(ag && ((parseInt(ag.ap, 10) || 0) > 0 || it.kind === "custom") && armourVisibleOnSheet(st, it, ag));
}
function trappingMoveSelect(row, storageLocs, prefs) {
  if (!prefs.quickMove) return "";
  const opts = allowedStorageLocationsForItem(S, { name: row.name, key: row.keys[0], category: row.isWeapon ? "weapon" : "trap" }, storageLocs);
  const arg = row.keys.map(encodeURIComponent).join(",");
  return `<select class="no-print trap-move" data-act-change="moveTrappingStack" data-arg="${esc(arg)}" aria-label="Move ${esc(row.name)}">${opts.map((l) => opt(l, l, row.loc === l)).join("")}</select>`;
}
function trappingToolbarHtml(prefs, hiddenCount) {
  const chk = (key, label) => `<label class="chk small"><input type="checkbox" data-act="toggleTrappingsPref" data-arg="${key}"${prefs[key] ? " checked" : ""}> ${label}</label>`;
  return `<div class="trap-toolbar no-print">
    ${chk("stack", "Stack identical (×N)")}
    ${chk("hideCombat", "Hide Weapons &amp; Armour shown above")}
    ${chk("quickMove", "Quick-Move")}
    ${hiddenCount ? `<span class="tag">${hiddenCount} combat item${hiddenCount === 1 ? "" : "s"} shown above</span>` : ""}
  </div>`;
}
function trappingEncBarHtml(total, encMax) {
  const over = total > encMax;
  const near = !over && total === encMax && encMax > 0;
  const pct = encMax > 0 ? Math.min(100, Math.round((total / encMax) * 100)) : (total > 0 ? 100 : 0);
  const cls = over ? "over" : near ? "near" : "";
  return `<div class="trap-enc-wrap">
    <div class="trap-enc-head small">
      <span><b>Enc on person:</b> <span class="${over ? "warn" : ""}">${total} / ${encMax}</span> <span class="muted">(Worn −1 Enc)</span></span>
      <span><b>Wealth:</b> ${fmtMoney(purse())}</span>
    </div>
    <div class="trap-enc-bar" role="progressbar" aria-valuenow="${total}" aria-valuemin="0" aria-valuemax="${encMax}">
      <div class="trap-enc-fill ${cls}" style="width:${pct}%"></div>
    </div>
  </div>`;
}
function groupTrappingsByCategory(st, list, stack = true) {
  const byCat = {};
  list.forEach((it) => {
    const cat = trappingCategory(st, it);
    (byCat[cat] = byCat[cat] || []).push(it);
  });
  return TRAPPING_CAT_ORDER
    .filter((cat) => byCat[cat]?.length)
    .map((cat) => {
      const rows = stackTrappingItems(st, byCat[cat], stack);
      const enc = rows.reduce((s, r) => s + r.effectiveEnc, 0);
      return { cat, rows, enc, rawItems: byCat[cat] };
    });
}
function partitionSheetTrappings(st, items, containers, prefs) {
  const containerLabels = new Set(containers.map((c) => c.label));
  const onPersonAll = items.filter((it) => !containerLabels.has(itemStorageLoc(st, it.key)));
  const hiddenCount = prefs.hideCombat ? onPersonAll.filter((it) => isShownInCombatTables(st, it)).length : 0;
  const onPerson = prefs.hideCombat ? onPersonAll.filter((it) => !isShownInCombatTables(st, it)) : onPersonAll;
  const wornItems = onPerson.filter((it) => itemStorageLoc(st, it.key) === "Worn");
  const carriedItems = onPerson.filter((it) => itemStorageLoc(st, it.key) !== "Worn");
  const wornGroups = groupTrappingsByCategory(st, wornItems, prefs.stack);
  const carriedGroups = groupTrappingsByCategory(st, carriedItems, prefs.stack);
  const wornEnc = wornGroups.reduce((s, g) => s + g.enc, 0);
  const carriedEnc = carriedGroups.reduce((s, g) => s + g.enc, 0);
  const groups = groupTrappingsByCategory(st, onPerson, prefs.stack);
  return { groups, wornGroups, carriedGroups, wornEnc, carriedEnc, wornCount: wornItems.length, carriedCount: carriedItems.length, hiddenCount };
}
function personLocArtSvg(loc) {
  const isWorn = loc === "Worn";
  const shape = isWorn
    ? `<path class="container-stroke" d="M12 8 L18 11 L24 8 L30 13 L26 19 L24 17 V32 H12 V17 L10 19 L6 13 Z"/><path class="container-stroke" d="M15 9 Q18 13 21 9"/>`
    : `<path class="container-stroke" d="M7 18 H29 V24 H7 Z"/><rect class="container-stroke" x="15" y="16" width="6" height="10" rx="1.5"/><path class="container-stroke" d="M11 24 V32 M25 24 V30"/><circle class="container-stroke" cx="18" cy="21" r="1.2"/>`;
  return `<div class="container-art" aria-hidden="true">
    <svg viewBox="0 0 36 40" role="img" aria-label="${esc(loc)}"><title>${esc(loc)}</title>${shape}</svg>
  </div>`;
}
function gearManageItemRow(it, storageLocs, { showWornDiscount = false } = {}) {
  const note = itemNoteOf(S, it.key);
  const editingNote = shopFilter.noteKey === it.key;
  const loc = itemStorageLoc(S, it.key);
  const rawEnc = itemEnc(it);
  const effEnc = trappingEffectiveEnc(it, loc);
  const discTag = showWornDiscount && loc === "Worn" && rawEnc > 0 ? ` <span class="muted small">(−1)</span>` : "";
  const encTxt = showWornDiscount ? `${effEnc} Enc` : `${rawEnc} Enc`;
  return `<li class="trap-row trap-row-gear">
    <div class="trap-gear-top">
      <div class="trap-item-name">
        <b>${esc(it.name)}</b>${discTag}
        ${!editingNote && note ? `<button type="button" class="gear-note-preview" data-act="gearToggleNote" data-arg="${esc(it.key)}" title="Edit note">✎ ${esc(note)}</button>` : ""}
      </div>
      <div class="trap-item-right trap-gear-ctl">
        <span class="trap-enc-val">${encTxt}</span>
        ${storageSelect(it, storageLocs)}
        <button type="button" class="btn sm${editingNote || note ? " active" : ""}" data-act="gearToggleNote" data-arg="${esc(it.key)}" title="${note ? "Edit note" : "Add note"}">✎</button>
        ${gearItemActions(it)}
      </div>
    </div>
    ${editingNote ? `<div class="gear-note-edit">
      <input type="text" class="item-note-in" data-item-note="${esc(it.key)}" value="${esc(note)}" placeholder="Note (e.g. silvered, damaged, gifted)…">
      ${btn("gearToggleNote", "Done", it.key, "sm")}
    </div>` : ""}
  </li>`;
}
function containerFillSvg(used, capacity) {
  if (!capacity) return "";
  const h = Math.max(0, Math.min(22, Math.round((used / capacity) * 22)));
  if (!h) return "";
  return `<rect class="container-fill" x="10" y="${34 - h}" width="16" height="${h}" rx="2"/>`;
}
function containerArtSvg(c) {
  const label = c.label;
  const key = label.toLowerCase();
  let shape;
  if (key.includes("backpack")) {
    shape = `<path class="container-stroke" d="M12 16 V12 a6 6 0 0 1 12 0 v4"/><rect class="container-stroke" x="9" y="16" width="18" height="22" rx="3"/><line class="container-stroke" x1="9" y1="20" x2="5" y2="10"/><line class="container-stroke" x1="27" y1="20" x2="31" y2="10"/>`;
  } else if (key.includes("sling")) {
    shape = `<path class="container-stroke" d="M6 8 Q18 4 30 8 L26 18 Q18 14 10 18 Z"/><rect class="container-stroke" x="11" y="18" width="14" height="18" rx="4"/><line class="container-stroke" x1="6" y1="8" x2="11" y2="18"/><line class="container-stroke" x1="30" y1="8" x2="25" y2="18"/>`;
  } else if (key.includes("saddlebag")) {
    shape = `<rect class="container-stroke" x="4" y="22" width="12" height="14" rx="3"/><rect class="container-stroke" x="20" y="22" width="12" height="14" rx="3"/><path class="container-stroke" d="M10 22 V18 M26 22 V18"/>`;
  } else if (key.includes("horse") || key.includes("destrier") || key.includes("pony") || key.includes("mule")) {
    shape = `<path class="container-stroke" d="M7 28 V20 Q9 15 16 15 H23 L27 9 L31 11 L28 17 V28 M11 28 V22 H23 V28 M11 15 L7 18"/>`;
  } else if (key.includes("cart") || key.includes("wagon") || key.includes("coach")) {
    shape = `<rect class="container-stroke" x="5" y="13" width="24" height="11" rx="2"/><circle class="container-stroke" cx="11" cy="28" r="4"/><circle class="container-stroke" cx="24" cy="28" r="4"/><line class="container-stroke" x1="29" y1="20" x2="34" y2="18"/>`;
  } else if (key.includes("boat") || key.includes("barge") || key.includes("coracle")) {
    shape = `<path class="container-stroke" d="M4 22 H32 L27 30 H9 Z"/><line class="container-stroke" x1="18" y1="22" x2="18" y2="9"/><path class="container-stroke" d="M18 10 L27 18 H18 Z"/>`;
  } else if (key.includes("large") && key.includes("sack")) {
    shape = `<path class="container-stroke" d="M18 6 L22 14 H14 Z"/><path class="container-stroke" d="M8 14 h20 q6 8 4 24 q-2 6 -12 6 q-10 0 -12 -6 q-2 -16 4 -24 Z"/>`;
  } else if (key.includes("sack")) {
    shape = `<path class="container-stroke" d="M18 8 L21 14 H15 Z"/><path class="container-stroke" d="M10 14 h16 q4 6 3 18 q-1 5 -9 5 q-8 0 -9 -5 q-1 -12 3 -18 Z"/>`;
  } else if (key.includes("pouch")) {
    shape = `<path class="container-stroke" d="M12 12 h12 a8 8 0 0 1 0 16 h-12 a8 8 0 0 1 0 -16 Z"/><path class="container-stroke" d="M14 12 Q18 8 22 12"/><circle class="container-stroke" cx="18" cy="10" r="1.5"/>`;
  } else {
    shape = `<rect class="container-stroke" x="10" y="14" width="16" height="20" rx="2"/>`;
  }
  return `<div class="container-art" aria-hidden="true">
    <svg viewBox="0 0 36 40" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title>${shape}${containerFillSvg(c.used, c.capacity)}</svg>
  </div>`;
}
function containerCapBarHtml(c) {
  const over = c.used > c.capacity;
  const pct = c.capacity > 0 ? Math.min(100, Math.round((c.used / c.capacity) * 100)) : 0;
  return `<div class="container-cap-bar" role="progressbar" aria-valuenow="${c.used}" aria-valuemin="0" aria-valuemax="${c.capacity}"><div class="container-cap-fill${over ? " over" : ""}" style="width:${pct}%"></div></div>`;
}
function containerIconSvg(c, st, storageLocs, prefs, { mode = "sheet" } = {}) {
  const itemList = mode === "gear"
    ? (c.items.length
        ? `<ul class="container-items-list">${c.items.map((it) => gearManageItemRow(it, storageLocs, { showWornDiscount: false })).join("")}</ul>`
        : `<p class="container-items-empty small muted">Empty</p>`)
    : (() => {
        const rows = stackTrappingItems(st, c.items, prefs.stack);
        return rows.length
          ? `<ul class="container-items-list">${rows.map((r) => `<li class="container-item-row">
              <span class="trap-item-name">${esc(r.name)}${r.qty > 1 ? ` <span class="trap-qty">×${r.qty}</span>` : ""}${r.note ? `<div class="item-note-text small muted">${esc(r.note)}</div>` : ""}</span>
              <span class="trap-item-right"><span class="muted">${r.rawEnc} Enc</span>${trappingMoveSelect(r, storageLocs, prefs)}</span>
            </li>`).join("")}</ul>`
          : `<p class="container-items-empty small muted">Empty</p>`;
      })();
  const over = c.used > c.capacity;
  const ownEff = c.mountedOn ? 0 : Math.max(0, c.ownEnc - (c.loc === "Worn" ? 1 : 0));
  const locLine = c.mountedOn
    ? `On <b>${esc(c.mountedOn)}</b> · ${c.ownEnc} + ${c.used} Enc on mount`
    : c.isMount
      ? `Mount / Vehicle · Carries up to ${c.capacity} Enc`
      : `${esc(c.loc)} · Own Enc: ${ownEff}`;
  return `<figure class="container-card${over ? " container-over" : ""}">
    ${containerArtSvg(c)}
    <figcaption class="container-caption">
      <div class="container-head"><b>${esc(c.label)}</b> <span class="container-cap ${over ? "warn" : ""}">${c.used}/${c.capacity} Enc</span></div>
      <div class="muted small">${locLine}</div>
      ${containerCapBarHtml(c)}
      ${itemList}
    </figcaption></figure>`;
}
function trappingsContainerArt(containers, st, storageLocs, prefs, { mode = "sheet" } = {}) {
  if (!containers.length) return "";
  return `<div class="trappings-containers-art" aria-label="Containers in use">
    <div class="trap-panel-head"><b>Containers &amp; Mounts</b><span class="small muted">Stowed items use container/mount capacity</span></div>
    ${containers.map((c) => containerIconSvg(c, st, storageLocs, prefs, { mode })).join("")}
  </div>`;
}
function renderPersonLocContainerCard(loc, groups, locEnc, storageLocs, prefs, { mode = "sheet" } = {}) {
  const isWorn = loc === "Worn";
  const sub = isWorn ? "Armour, clothing &amp; worn bags (−1 Enc each)" : "Weapons, belt &amp; handheld gear";
  const emptyMsg = isWorn ? "Nothing worn (set armour, clothing, or bags to Worn for −1 Enc)." : "Nothing carried loose.";
  const bodyHtml = groups.length
    ? groups.map((g) => `<div class="trap-cat-group">
        <div class="trap-cat-head"><span>${esc(g.cat)}</span><span class="muted">${g.enc} Enc</span></div>
        <ul class="trap-list">${mode === "gear"
          ? g.rawItems.map((it) => gearManageItemRow(it, storageLocs, { showWornDiscount: isWorn })).join("")
          : g.rows.map((r) => `<li class="trap-row">
              <span class="trap-item-name">${esc(r.name)}${r.qty > 1 ? ` <span class="trap-qty">×${r.qty}</span>` : ""}${isWorn && r.rawEnc > 0 ? ` <span class="muted">(−1)</span>` : ""}${r.note ? `<div class="item-note-text small muted">${esc(r.note)}</div>` : ""}</span>
              <span class="trap-item-right"><span class="trap-enc-val">${r.effectiveEnc} Enc</span>${trappingMoveSelect(r, storageLocs, prefs)}</span>
            </li>`).join("")
        }</ul>
      </div>`).join("")
    : `<p class="container-items-empty small muted">${emptyMsg}</p>`;
  return `<figure class="container-card loc-card ${isWorn ? "loc-worn" : "loc-carried"}">
    ${personLocArtSvg(loc)}
    <figcaption class="container-caption">
      <div class="container-head"><b>${esc(loc)}</b> <span class="container-cap">${locEnc} Enc</span></div>
      <div class="muted small">${sub}</div>
      ${bodyHtml}
    </figcaption>
  </figure>`;
}
function gmRemovedSheetNotice(st, readonly) {
  if (readonly) return "";
  const gmRem = (st.discardedLog || []).filter((e) => e && e.removedByGm);
  if (!gmRem.length) return "";
  const pending = gmRem.filter((e) => e.restoreRequest?.status === "pending").length;
  const listTxt = gmRem.map((e) => `<b>${esc(e.name)}</b>${e.gmReason ? ` <span class="muted">(${esc(e.gmReason)})</span>` : ""}`).join(", ");
  return `<div class="sheet-gm-rem-notice small">
    <div class="sheet-gm-rem-info">
      <span class="tag gm-gear-rem-tag">GM Removed (${gmRem.length})</span>
      ${pending ? `<span class="tag slb-req-tag">⏳ ${pending} Restore Req</span>` : ""}
      <span>${listTxt}</span>
    </div>
    ${btn("openMyGear", "Request Restore →", "", "sm")}
  </div>`;
}
function trappingsSheetBlock(st, items, total, encMax, containers, { readonly = false, mode = "sheet" } = {}) {
  const prefs = mode === "gear"
    ? { stack: false, hideCombat: false, quickMove: true }
    : Object.assign({}, trappingsPrefs(), readonly ? { quickMove: false } : {});
  const storageLocs = ownedStorageLocations(st);
  const { wornGroups, carriedGroups, wornEnc, carriedEnc, hiddenCount } = partitionSheetTrappings(st, items, containers, prefs);
  const wornCard = renderPersonLocContainerCard("Worn", wornGroups, wornEnc, storageLocs, prefs, { mode });
  const carriedCard = renderPersonLocContainerCard("Carried", carriedGroups, carriedEnc, storageLocs, prefs, { mode });
  const headingHtml = mode === "gear" ? "" : `<h3>Trappings</h3>${trappingEncBarHtml(total, encMax)}${readonly ? "" : trappingToolbarHtml(prefs, hiddenCount)}`;
  const gmNotice = mode === "sheet" ? gmRemovedSheetNotice(st, readonly) : "";
  return `${headingHtml}
    <div class="trappings-hybrid${containers.length ? "" : " no-containers"}">
      <div class="trap-person-panel trap-loc-stack">
        ${wornCard}
        ${carriedCard}
      </div>
      ${trappingsContainerArt(containers, st, storageLocs, prefs, { mode })}
    </div>${gmNotice}`;
}
function armourLocationsLabel(g) {
  if (isShieldGear(g)) return "Shield";
  const loc = String(g.locations || "").trim();
  if (!loc || loc === "–" || loc === "-") return "—";
  return loc;
}
function armourByLocation(st = S) {
  const locs = { Head: 0, Arms: 0, Body: 0, Legs: 0 };
  const rows = [];
  let shieldAp = 0;
  inventoryItems(st).forEach((it) => {
    const g = gearForArmourSheet(st, it);
    if (!g) return;
    const ap = parseInt(g.ap, 10) || 0;
    if (!ap && it.kind !== "custom") return;
    if (!armourVisibleOnSheet(st, it, g)) return;
    const note = itemNoteOf(st, it.key).trim();
    const row = Object.assign({}, g, { name: it.name || g.name });
    if (note) row.note = note;
    rows.push(row);
    if (isShieldGear(g)) shieldAp = Math.max(shieldAp, ap);
    else if (ap) (g.locations || "").split(/,\s*/).forEach((l) => { if (locs[l] != null) locs[l] += ap; });
  });
  return { locs, rows, shieldAp };
}
function armourSilhouette(locs, shieldAp) {
  const ap = (k) => locs[k] || 0;
  const lbl = (k) => (ap(k) > 0 ? ap(k) : "—");
  const worn = (k) => (ap(k) > 0 ? " armoured" : "");
  const shLbl = shieldAp > 0 ? shieldAp : "—";
  const shWorn = shieldAp > 0 ? " armoured" : "";
  return `<figure class="armour-figure-wrap" aria-label="Armour points by hit location">
    <svg class="armour-figure" viewBox="0 0 120 200" role="img">
      <title>Armour: Head ${lbl("Head")}, Arms ${lbl("Arms")}, Body ${lbl("Body")}, Legs ${lbl("Legs")}, Shield ${shLbl}</title>
      <ellipse class="zone head${worn("Head")}" cx="60" cy="22" rx="17" ry="19"/>
      <text class="ap-label" x="60" y="26">${lbl("Head")}</text>
      <rect class="zone body${worn("Body")}" x="38" y="44" width="44" height="54" rx="7"/>
      <text class="ap-label" x="60" y="76">${lbl("Body")}</text>
      <rect class="zone arms${worn("Arms")}" x="10" y="48" width="22" height="48" rx="6"/>
      <rect class="zone arms${worn("Arms")}" x="88" y="48" width="22" height="48" rx="6"/>
      <text class="ap-label" x="21" y="74">${lbl("Arms")}</text>
      <text class="ap-label" x="99" y="74">${lbl("Arms")}</text>
      <rect class="zone legs${worn("Legs")}" x="40" y="102" width="17" height="68" rx="5"/>
      <rect class="zone legs${worn("Legs")}" x="63" y="102" width="17" height="68" rx="5"/>
      <text class="ap-label" x="48" y="138">${lbl("Legs")}</text>
      <text class="ap-label" x="71" y="138">${lbl("Legs")}</text>
      <path class="zone shield${shWorn}" d="M 4 78 L 4 134 Q 4 154 22 158 L 28 102 Q 22 84 4 78 Z"/>
      <text class="ap-label shield-ap" x="14" y="116">${shLbl}</text>
    </svg>
  </figure>`;
}
function skillTableCompact(list) {
  if (!list.length) return "";
  return `<table class="grid sk sk-compact"><thead><tr><th>Skill</th><th>C</th><th>A</th><th class="sk-roll">#</th></tr></thead><tbody>${list.map((s) =>
    `<tr class="${s.career ? "career-sk" : ""}"><td>${esc(s.name)}${s.grouped && !skillSpec(s.name) ? " <span class='muted small'>(any)</span>" : ""}${s.career ? ` <span class="sk-star" title="Career skill">★</span>` : ""}</td><td>${s.char}</td><td>${s.advPoints ? `+${s.advPoints}` : ""}</td><td class="sk-roll"><b>${s.value ?? ""}</b></td></tr>`).join("")}</tbody></table>`;
}
function skillColumns(list, ncol) {
  if (!list.length) return [];
  const per = Math.ceil(list.length / ncol);
  return Array.from({ length: ncol }, (_, i) => list.slice(i * per, (i + 1) * per)).filter((col) => col.length);
}
function talentsSheetBlock(talents) {
  const grouped = groupTalentsByName(talents);
  if (!grouped.length) return `<p class="small muted">—</p>`;
  return `<div class="sheet-talents-desc">${grouped.map((t) => {
    const info = findTalent(t.name);
    const desc = talentDisplayDesc(t.name, S);
    const rank = t.count > 1 ? ` <span class="tag tal-rank-tag">×${t.count}</span>` : "";
    return `<div class="talent-card"><div class="talent-head"><b>${esc(t.name)}</b>${rank}${info?.page ? `<span class="talent-pg">${info.page}</span>` : ""}</div>
      ${desc ? `<p class="talent-desc small">${esc(desc)}</p>` : ""}</div>`;
  }).join("")}</div>`;
}
function readonlyLivePlaySummary(D) {
  const maxW = D.wounds || 0;
  const curW = currentWoundsValue(D);
  const maxF = D.fortune || 0;
  const availF = Math.max(0, maxF - (S.fortuneSpent || 0));
  const corr = Math.max(0, S.corruption || 0);
  const corrMax = bonus(D.chars.T.current || 0) + bonus(D.chars.WP.current || 0);
  const conds = Object.entries(S.conditions || {}).filter(([, n]) => n > 0)
    .map(([n, c]) => `<span class="tag gm-cond-tag">${esc(n)}${c > 1 ? ` ×${c}` : ""}</span>`).join(" ");
  const crits = (S.critWounds || [])
    .map((c) => `<span class="crit-pill"><b>${esc(c.loc)}:</b> ${esc(c.text)}</span>`).join(" ");
  return `<div class="live-play-bar no-print">
    <div class="live-play-top small">
      <span><b>Live Wounds:</b> <span class="tabular-nums">${curW} / ${maxW}</span></span>
      <span><b>Fortune:</b> <span class="tabular-nums">${availF} / ${maxF}</span></span>
      <span><b>Corruption:</b> <span class="tabular-nums${corrMax > 0 && corr >= corrMax ? " warn" : ""}">${corr} / ${corrMax}</span></span>
      <span><b>Purse:</b> <span class="tabular-nums">${fmtMoney(purse())}</span></span>
    </div>
    ${conds || crits ? `<div class="live-cond-chips">${conds}${crits}</div>` : ""}
  </div>`;
}
function sheetPartyBtnHtml(readonly) {
  if (readonly || !isSignedIn()) return "";
  const cid = rosterActiveId();
  const joined = loadPlayerJoinedCampaigns();
  const myCmp = joined.find((j) => (j.charIds || []).includes(cid)) || (joined.length === 1 ? joined[0] : null);
  if (!myCmp) return "";
  const cnt = (myCmp.partyCards || []).length;
  return btn("openPartyModal", `${ico("users")} Party${cnt ? ` (${cnt})` : ""}`, myCmp.campaignId, "sm m-party-btn no-print");
}

/** Phone layout of the sheet; the desktop `.sheet` stays the print source. */
function sheetMobile(D, { readonly = false } = {}) {
  const c = D.career;
  const lv = D.level;
  const sec = (key, title, body, extra = "") => uiDetails(`sheet.${key}`, `<span>${title}</span>${extra ? `<span class="m-cnt">${extra}</span>` : ""}`,
    `<div class="m-sec-body">${body}</div>`, { cls: "m-sec" });
  const mobileHeadActions = readonly ? "" : `<div class="m-head-actions no-print">
      ${sheetPartyBtnHtml(readonly)}
      <button type="button" class="btn sm m-share-btn no-print${S.shareId ? " is-shared" : ""}" data-act="openSharePlayer" title="${S.shareId ? "Manage live share link" : "Share read-only sheet"}">${ico("share")} Share</button>
    </div>`;
  const head = `<div class="m-head">
    <div class="w m-head-id">
      ${renderPortraitThumb(S, "sheet-m", { editable: !readonly })}
      <div class="m-head-name"><span class="lbl">Name</span><b class="m-name">${esc(S.name || "—")}</b></div>
      ${mobileHeadActions}
    </div>
    <div><span class="lbl">Species</span>${esc(D.sp.name)}</div>
    <div><span class="lbl">Class</span>${esc(c.class)}</div>
    <div><span class="lbl">Career</span>${esc(c.name)} (${esc(lv.title)})</div>
    <div><span class="lbl">Status</span>${esc(D.status)}${D.statusMod && D.baseStatus && D.status !== D.baseStatus ? ` <span class="small muted">(base ${esc(D.baseStatus)})</span>` : ""}</div>
    ${[S.appearance.age && `Age ${S.appearance.age}`, S.appearance.height, S.appearance.eyes && `${S.appearance.eyes} eyes`, S.appearance.hair && `${S.appearance.hair} hair`, S.appearance.desc].some(Boolean)
      ? `<div class="w"><span class="lbl">Appearance</span>${esc([S.appearance.age && `Age ${S.appearance.age}`, S.appearance.height, S.appearance.eyes && `${S.appearance.eyes} eyes`, S.appearance.hair && `${S.appearance.hair} hair`, S.appearance.desc].filter(Boolean).join(", "))}</div>` : ""}
  </div>`;
  const chars = `<div class="m-chars">${CHARS.map((ch) => {
    const x = D.chars[ch];
    const sch = c.advance_scheme[ch];
    const parts = [x.initial ?? "", x.advPoints ? `+${x.advPoints}` : "", x.other ? (x.other > 0 ? `+${x.other}` : x.other) : ""].filter((v) => v !== "").join(" ");
    return `<div class="m-ch${sch && sch <= S.careerLevel ? " car" : ""}" title="${esc(CHAR_NAMES[ch])}"><span>${ch}</span><b>${x.current ?? "–"}</b><small>${parts}</small></div>`;
  }).join("")}</div>
  <p class="m-legend small muted">Big number is current; small is initial + advances (+ other). Gold border = career characteristic at this level.</p>`;
  const { total, items, containers } = encTotals();
  const stats = `<div class="m-stats">
    <div><span class="lbl">Wounds</span><b>${D.wounds}</b></div>
    <div><span class="lbl">Fate</span><b>${D.fate}</b></div>
    <div><span class="lbl">Fortune</span><b>${D.fortune}</b></div>
    <div><span class="lbl">Move</span><b>${D.move}</b><small>Walk ${D.walk} · Run ${D.run}</small></div>
    <div><span class="lbl">Enc</span><b class="${total > D.enc ? "warn" : ""}">${total}/${D.enc}</b></div>
    <div><span class="lbl">XP</span><b class="${S.xp.total - xpSpent(S) < 0 ? "xp-neg" : ""}">${S.xp.total - xpSpent(S)}</b><small>${xpSpent(S)} spent · ${S.xp.total} total</small></div>
  </div>`;
  const filterSkillsList = (arr) => {
    const q = (sheetUi.skillQ || "").trim().toLowerCase();
    return arr.filter((s) => {
      if (sheetUi.trainedOnly && !s.career && !(s.advPoints > 0)) return false;
      if (q && !s.name.toLowerCase().includes(q) && !String(s.char || "").toLowerCase().includes(q)) return false;
      return true;
    });
  };
  const skRow = (s) => `<div class="m-sk${s.career ? " car" : ""}"><span>${esc(s.name)}${s.grouped && !skillSpec(s.name) ? " <span class='muted small'>(any)</span>" : ""}</span><span class="n">${s.char}</span><span class="n">${s.advPoints ? `+${s.advPoints}` : ""}</span><span class="t">${s.value ?? ""}</span></div>`;
  const basic = filterSkillsList(D.skills.filter((s) => !s.advanced));
  const advanced = filterSkillsList(D.skills.filter((s) => s.advanced && (s.advPoints > 0 || s.career)));
  const skillFilterBar = `<div class="sheet-sk-filter">
    <input type="search" class="sheet-sk-in" data-sheet-sk="q" value="${esc(sheetUi.skillQ)}" placeholder="Filter skills…" aria-label="Filter skills">
    <button type="button" class="chip-btn${sheetUi.trainedOnly ? " active" : ""}" data-act="sheetSkillTrained">${sheetUi.trainedOnly ? "★ Trained / Career" : "All Skills"}</button>
  </div>`;
  const skills = `${skillFilterBar}<div class="m-sk m-sk-head"><span>Skill</span><span class="n">Char</span><span class="n">Adv</span><span class="t">Total</span></div>
    ${basic.map(skRow).join("")}${advanced.length ? `<div class="m-sub">Advanced</div>${advanced.map(skRow).join("")}` : ""}${!basic.length && !advanced.length ? `<p class="small muted" style="padding:8px 4px;margin:0">No skills match "${esc(sheetUi.skillQ)}".</p>` : ""}`;
  const groupedTalents = groupTalentsByName(D.talents);
  const talents = groupedTalents.length ? groupedTalents.map((t) => {
    const info = findTalent(t.name);
    const desc = talentDisplayDesc(t.name, S);
    const rank = t.count > 1 ? ` <span class="tag tal-rank-tag">×${t.count}</span>` : "";
    return `<details class="m-tal"><summary><b>${esc(t.name)}</b>${rank}${pg(info?.page)}</summary>${desc ? `<p class="small">${esc(desc)}</p>` : ""}</details>`;
  }).join("") : `<p class="small muted">No talents yet.</p>`;
  const weapons = sheetWeapons(D);
  const weaponHtml = weapons.length ? weapons.map(({ g, total: t, skill, quals, note }) => `<div class="m-card"><div class="m-card-top"><b>${esc(g.name)}</b><span class="m-dmg">${g.damage ? `${esc(g.damage)} · ${esc(t)}` : "—"}</span></div>
    ${skill ? `<div class="m-sk-badge"><span class="tag${skill.trained ? " skill-tag" : ""}">${esc(skill.skill)}: ${skill.value}%</span></div>` : ""}
    ${note ? `<div class="item-note-text small muted">${esc(note)}</div>` : ""}
    <div class="small muted">${esc([g.group, g.reach || g.range, g.enc !== "" && g.enc != null ? `Enc ${g.enc}` : ""].filter(Boolean).join(" · "))}${quals.length ? ` <span class="m-q-tags">${quals.map((q) => `<span class="tag">${esc(q)}</span>`).join(" ")}</span>` : ""}</div></div>`).join("")
    : `<p class="small muted">No weapons. Buy or add one in the Gear Shop.</p>`;
  const { locs, rows: armour, shieldAp } = armourByLocation();
  const armourHtml = `<div class="m-arm">${armourSilhouette(locs, shieldAp)}<div class="m-arm-list">${armour.length
    ? armour.map((a) => `<div class="m-card"><div class="m-card-top"><b>${esc(a.name)}</b><span class="m-dmg">AP ${esc(a.ap)}</span></div>${a.note ? `<div class="item-note-text small muted">${esc(a.note)}</div>` : ""}<div class="small muted">${esc([armourLocationsLabel(a), a.qualities && a.qualities !== "–" ? a.qualities : ""].filter(Boolean).join(" · "))}</div></div>`).join("")
    : `<p class="small muted">No armour worn.</p>`}</div></div>`;
  const tPrefs = Object.assign({}, trappingsPrefs(), readonly ? { quickMove: false } : {});
  const storageLocs = ownedStorageLocations(S);
  const { wornGroups, carriedGroups, wornEnc, carriedEnc, hiddenCount } = partitionSheetTrappings(S, items, containers, tPrefs);
  const renderMobileLocBag = (loc, locGroups, locEnc) => {
    const isWorn = loc === "Worn";
    const sub = isWorn ? "−1 Enc per worn item" : "In hand, at belt, or loose";
    return `<div class="m-bag loc-card ${isWorn ? "loc-worn" : "loc-carried"}">
      <div class="m-bag-cap">
        ${personLocArtSvg(loc)}
        <div class="m-bag-meta">
          <div class="m-bag-h"><span>${esc(loc)}</span><span class="muted">${locEnc} Enc</span></div>
          <div class="small muted">${sub}</div>
        </div>
      </div>
      ${locGroups.length ? locGroups.map((g) => `<div class="m-sub">${esc(g.cat)} <span class="muted">(${g.enc} Enc)</span></div>
        <ul>${g.rows.map((r) => `<li>
          <span>${esc(r.name)}${r.qty > 1 ? ` <span class="trap-qty">×${r.qty}</span>` : ""}${isWorn && r.rawEnc > 0 ? ` <span class="muted small">(−1)</span>` : ""}${r.note ? `<div class="item-note-text small muted">${esc(r.note)}</div>` : ""}</span>
          <span class="trap-item-right"><span class="muted small">${r.effectiveEnc}</span>${trappingMoveSelect(r, storageLocs, tPrefs)}</span>
        </li>`).join("")}</ul>`).join("") : `<p class="container-items-empty small muted">${isWorn ? "Nothing worn." : "Nothing carried loose."}</p>`}
    </div>`;
  };
  const mPersonHtml = `${renderMobileLocBag("Worn", wornGroups, wornEnc)}${renderMobileLocBag("Carried", carriedGroups, carriedEnc)}`;
  const mContainersHtml = containers.map((ct) => {
    const rows = stackTrappingItems(S, ct.items, tPrefs.stack);
    const over = ct.used > ct.capacity;
    return `<div class="m-bag${over ? " container-over" : ""}">
      <div class="m-bag-cap">
        ${containerArtSvg(ct)}
        <div class="m-bag-meta">
          <div class="m-bag-h"><span>${esc(ct.label)} <span class="muted small">(${esc(ct.mountedOn ? `on ${ct.mountedOn}` : ct.loc)})</span></span><span class="${over ? "warn" : "muted"}">${ct.used} / ${ct.capacity}</span></div>
          ${containerCapBarHtml(ct)}
        </div>
      </div>
      <ul>${rows.length ? rows.map((r) => `<li>
        <span>${esc(r.name)}${r.qty > 1 ? ` <span class="trap-qty">×${r.qty}</span>` : ""}${r.note ? `<div class="item-note-text small muted">${esc(r.note)}</div>` : ""}</span>
        <span class="trap-item-right"><span class="muted small">${r.rawEnc}</span>${trappingMoveSelect(r, storageLocs, tPrefs)}</span>
      </li>`).join("") : `<li class="muted small">Empty</li>`}</ul>
    </div>`;
  }).join("");
  const trappings = `${trappingEncBarHtml(total, D.enc)}
    ${readonly ? "" : trappingToolbarHtml(tPrefs, hiddenCount)}
    ${mPersonHtml}${mContainersHtml}${gmRemovedSheetNotice(S, readonly)}`;
  const M = magicProfile(S, D);
  const spells = S.spells.map(findSpell).filter(Boolean);
  const blessings = M.hasBless && M.deity ? BLESSINGS_BY_CULT[M.deity] : [];
  const miracles = S.miracles.map(findMiracle).filter(Boolean);
  const magicCard = (name, sub, meta, desc) => `<details class="m-tal"><summary><b>${esc(name)}</b>${sub ? `<span class="muted small">${esc(sub)}</span>` : ""}</summary>
    <p class="small muted">${esc(meta.filter(Boolean).join(" · "))}</p>${desc ? `<p class="small">${esc(desc)}</p>` : ""}</details>`;
  const magic = [
    ...spells.map((s) => magicCard(s.name, s.lore, [s.cn && `CN ${s.cn}`, s.range && `Range ${s.range}`, s.target && `Target ${s.target}`, s.duration && `Duration ${s.duration}`], s.desc)),
    ...blessings.map((b) => { const bl = DATA.blessings.find((x) => x.name === `Blessing of ${b}`) || {}; return magicCard(`Blessing of ${b}`, "", [bl.range && `Range ${bl.range}`, bl.target && `Target ${bl.target}`, bl.duration && `Duration ${bl.duration}`], bl.desc); }),
    ...miracles.map((m) => magicCard(m.name, m.god, [m.range && `Range ${m.range}`, m.target && `Target ${m.target}`, m.duration && `Duration ${m.duration}`], m.desc)),
  ].join("");
  const need = ticksNeeded(S);
  const path = `<ol class="m-path">${c.levels.map((l, i) => `<li class="${i + 1 === S.careerLevel ? "cur" : ""}"><span class="m-dot"></span>${esc(l.title)}<span class="muted small">${esc(`${l.status} ${l.standing}`)}</span></li>`).join("")}</ol>
    <p class="small muted">Advancement ticks: ${S.ticks}${need ? ` / ${need}` : ""}${S.careerHistory.length ? ` · Previous careers: ${S.careerHistory.map(esc).join(", ")}` : ""}</p>`;
  const amb = `<p><b>Long-term:</b> ${esc(S.ambition) || "<span class='muted'>—</span>"}</p>
    <p><b>Party:</b> ${esc(S.partyAmbition) || "<span class='muted'>—</span>"}</p>
    ${S.dooming?.text ? `<p><b>Dooming:</b> <i>${esc(S.dooming.text)}</i></p>` : ""}`;
  const bg = S.bg && Object.values(S.bg).some(Boolean)
    ? BACKGROUND_QUESTIONS.filter(([k]) => S.bg[k]).map(([k, q]) => `<p class="small"><b>${esc(q)}</b> ${esc(S.bg[k])}</p>`).join("") : "";
  const mTab = readonly ? "all" : (sheetUi.mobileTab || "combat");
  const showSec = (group) => mTab === "all" || mTab === group;
  const mTabBar = readonly ? "" : `<div class="m-sheet-tabs" role="tablist" aria-label="Sheet sections">
    ${[
      ["combat", `${ico("combat")} Combat`],
      ["skills", `${ico("skills")} Skills`],
      ["talents", `${ico("talents")} Talents`],
      ["gear", `${ico("gear")} Gear`],
      ["story", `${ico("story")} Story`],
      ["all", `${ico("all")} All`],
    ].map(([id, lbl]) => `<button type="button" role="tab" aria-selected="${mTab === id ? "true" : "false"}" class="m-stab${mTab === id ? " active" : ""}" data-act="sheetTab" data-arg="${id}">${lbl}</button>`).join("")}
  </div>`;
  const mSecForce = (id, title, body, count = "") => {
    if (mTab !== "all") return `<section class="m-panel"><div class="m-panel-head"><h3>${title}</h3>${count ? `<span class="m-cnt">${count}</span>` : ""}</div><div class="m-panel-body">${body}</div></section>`;
    return sec(id, title, body, count);
  };
  const storyNotesHtml = readonly
    ? (S.characterNotes ? mSecForce("notes", "Character Notes", `<p class="small sheet-notes">${esc(S.characterNotes)}</p>`) : "")
    : mSecForce("notes", "Character Notes", `<div class="sheet-notes-editor">
        <div class="sheet-notes-bar"><span class="small muted">Autosaves as you type</span>${btn("quickAppendNote", "+ Note", "", "sm")}</div>
        <textarea class="sheet-notes-ta" rows="4" data-bind="characterNotes" placeholder="Session notes, clues, NPCs, reminders…">${esc(S.characterNotes || "")}</textarea>
      </div>`, S.characterNotes ? "Saved" : "");
  return `<div class="sheet-mobile">
    ${head}${chars}${stats}${readonly ? readonlyLivePlaySummary(D) : livePlayTrackerHtml(D)}
    ${mTabBar}
    ${showSec("combat") ? `${mSecForce("weapons", "Weapons", weaponHtml, String(weapons.length))}${mSecForce("armour", "Armour", armourHtml)}${magic ? mSecForce("magic", "Spells & Prayers", magic) : ""}` : ""}
    ${showSec("skills") ? mSecForce("skills", "Skills", skills, "bold = career") : ""}
    ${showSec("talents") ? mSecForce("talents", "Talents", talents, String(groupedTalents.length)) : ""}
    ${showSec("gear") ? mSecForce("trappings", "Trappings & Encumbrance", trappings, `${total}/${D.enc} Enc`) : ""}
    ${showSec("story") ? `${storyNotesHtml}${mSecForce("ambitions", "Ambitions", amb)}${mSecForce("career", "Career Path", path)}${bg ? mSecForce("background", "Background", bg) : ""}${S.notes ? mSecForce("bgnotes", "Background Notes", `<p class="small">${esc(S.notes)}</p>`) : ""}` : ""}
  </div>`;
}
function viewSheet({ readonly = false } = {}) {
  const D = derive(S);
  const c = D.career;
  if (!D.sp || !c || !baseChars(S)) return `<h1>Character Sheet</h1><p class="warn">Complete Species, Career and Characteristics first.</p>`;
  const lv = D.level;
  const skFilterFn = (arr) => {
    const q = (sheetUi.skillQ || "").trim().toLowerCase();
    return arr.filter((s) => {
      if (sheetUi.trainedOnly && !s.career && !(s.advPoints > 0)) return false;
      if (q && !s.name.toLowerCase().includes(q) && !String(s.char || "").toLowerCase().includes(q)) return false;
      return true;
    });
  };
  const basicSkills = skFilterFn(D.skills.filter((s) => !s.advanced));
  const advancedSkills = skFilterFn(D.skills.filter((s) => s.advanced && (s.advPoints > 0 || s.career)));
  const basicColCount = (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(max-width: 1100px)").matches) ? 1 : 3;
  const basicCols = skillColumns(basicSkills, basicColCount);
  const advancedCols = skillColumns(advancedSkills, basicColCount);
  const { locs, rows: armour, shieldAp } = armourByLocation();
  const { items, total, containers } = encTotals();
  const M = magicProfile(S, D);
  const spells = S.spells.map(findSpell).filter(Boolean);
  const blessings = M.hasBless && M.deity ? BLESSINGS_BY_CULT[M.deity] : [];
  const miracles = S.miracles.map(findMiracle).filter(Boolean);
  const need = ticksNeeded(S);
  const charTilesHtml = `<div class="sheet-chars-tiles">${CHARS.map((ch) => {
    const x = D.chars[ch];
    const sch = c.advance_scheme[ch];
    const inScheme = sch && sch <= S.careerLevel;
    const parts = [x.initial ?? "", x.advPoints ? `+${x.advPoints}` : "", x.other ? (x.other > 0 ? `+${x.other}` : x.other) : ""].filter((v) => v !== "").join(" ");
    const schLbl = sch ? (sch === 1 ? "★" : `L${sch}`) : "";
    return `<div class="sheet-ch${inScheme ? " car" : ""}" title="${esc(CHAR_NAMES[ch])}">
      <div class="sheet-ch-top"><span>${ch}</span>${schLbl ? `<em class="lv${sch}">${schLbl}</em>` : ""}</div>
      <b>${x.current ?? "–"}</b>
      <small>${parts || "—"}</small>
    </div>`;
  }).join("")}</div>`;
  const tickPct = need ? Math.min(100, Math.round((S.ticks / need) * 100)) : 100;
  const careerStepperHtml = `<div class="sheet-career-stepper">
      ${c.levels.map((l, i) => {
        const cur = i + 1 === S.careerLevel;
        const done = i + 1 < S.careerLevel;
        return `<div class="sc-step${cur ? " cur" : ""}${done ? " done" : ""}">
          <div class="sc-head"><span class="sc-num">${i + 1}</span><b>${esc(l.title)}</b></div>
          <div class="small muted">${esc(`${l.status} ${l.standing}`)}</div>
        </div>`;
      }).join("")}
    </div>
    <div class="sheet-ticks-row small">
      <div class="sheet-ticks-meta">
        <span>Advancement ticks: <b>${S.ticks}${need ? ` / ${need}` : " (top tier)"}</b>${S.careerHistory.length ? ` · Previous: ${S.careerHistory.map(esc).join(", ")}` : ""}</span>
      </div>
      ${need ? `<div class="trap-enc-bar"><div class="trap-enc-fill" style="width:${tickPct}%"></div></div>` : ""}
    </div>`;
  const desktopHeadActions = readonly ? "" : `<div class="sheet-head-actions no-print">
      ${sheetPartyBtnHtml(readonly)}
      ${btn("openSharePlayer", `${ico("share")} ${S.shareId ? "Share (Live)" : "Share View"}`, "", S.shareId ? "sm is-shared" : "sm")}
    </div>`;
  return `<div class="sheet">
    <section class="sheet-page sheet-page-1">
    <div class="sheet-head${S.portrait || !readonly ? " has-portrait" : ""}">
      ${renderPortraitThumb(S, "sheet-d", { editable: !readonly })}
      <div class="sheet-head-name-cell"><div class="sheet-head-name-top"><div><span class="lbl">Name</span><b class="big">${esc(S.name || "—")}</b></div>${desktopHeadActions}</div></div>
      <div><span class="lbl">Species</span>${esc(D.sp.name)}</div>
      <div><span class="lbl">Class</span>${esc(c.class)}</div>
      <div><span class="lbl">Career</span>${esc(c.name)} (${esc(lv.title)})</div>
      <div><span class="lbl">Status</span>${esc(D.status)}${D.statusMod && D.baseStatus && D.status !== D.baseStatus ? ` <span class="small muted">(base ${esc(D.baseStatus)})</span>` : ""}</div>
      ${[S.appearance.age && `Age ${S.appearance.age}`, S.appearance.height, S.appearance.eyes && `${S.appearance.eyes} eyes`, S.appearance.hair && `${S.appearance.hair} hair`, S.appearance.desc].some(Boolean)
        ? `<div class="wide"><span class="lbl">Appearance</span>${esc([S.appearance.age && `Age ${S.appearance.age}`, S.appearance.height, S.appearance.eyes && `${S.appearance.eyes} eyes`, S.appearance.hair && `${S.appearance.hair} hair`, S.appearance.desc].filter(Boolean).join(", "))}</div>` : ""}
    </div>
    ${charTilesHtml}
    <div class="sheet-stats">
      <div><span class="lbl">Wounds</span><b class="big">${D.wounds}</b></div>
      <div><span class="lbl">Fate</span><b class="big">${D.fate}</b></div>
      <div><span class="lbl">Fortune</span><b class="big">${D.fortune}</b></div>
      <div><span class="lbl">Move</span><b class="big">${D.move}</b><span class="small">Walk ${D.walk} · Run ${D.run}</span></div>
      <div><span class="lbl">Enc</span><b class="big ${total > D.enc ? "warn" : ""}">${total}/${D.enc}</b></div>
      <div><span class="lbl">XP</span><span class="xp-line"><span class="${S.xp.total - xpSpent(S) < 0 ? "xp-neg" : ""}">${S.xp.total - xpSpent(S)} avail</span> · ${xpSpent(S)} spent · ${S.xp.total} total</span></div>
    </div>
    ${readonly ? readonlyLivePlaySummary(D) : livePlayTrackerHtml(D)}
    <div class="sheet-sec-head">
      <h3>Skills <span class="sheet-hint small muted">(★ bold = career)</span></h3>
      ${readonly ? "" : `<div class="sheet-sk-filter no-print">
        <input type="search" class="sheet-sk-in" data-sheet-sk="q" value="${esc(sheetUi.skillQ)}" placeholder="Filter skills…" aria-label="Filter skills">
        <button type="button" class="chip-btn${sheetUi.trainedOnly ? " active" : ""}" data-act="sheetSkillTrained">${sheetUi.trainedOnly ? "★ Trained / Career" : "All Skills"}</button>
      </div>`}
    </div>
    ${basicSkills.length ? `<h4 class="sheet-skills-sub">Basic</h4>
    <div class="sheet-skills-cols sheet-skills-basic">${basicCols.map(skillTableCompact).join("")}</div>` : (!advancedSkills.length ? `<p class="small muted">No skills match "${esc(sheetUi.skillQ)}".</p>` : "")}
    ${advancedSkills.length ? `<h4 class="sheet-skills-sub">Advanced</h4>
    <div class="sheet-skills-cols sheet-skills-advanced">${advancedCols.map(skillTableCompact).join("")}</div>` : ""}
    <h3>Talents</h3>
    ${talentsSheetBlock(D.talents)}
    </section>
    <section class="sheet-page sheet-page-2">
    <div class="cols tight sheet-combat-cols">
      <div><h3>Weapons</h3><table class="grid"><tr><th>Name</th><th>Group</th><th>Enc</th><th>Reach/Range</th><th>Damage</th><th>Qualities</th></tr>${weaponRows(D)}</table></div>
      <div><h3>Armour</h3><div class="armour-panel">${armourSilhouette(locs, shieldAp)}
        <div class="armour-detail"><table class="grid"><tr><th>Name</th><th>Locations</th><th>AP</th><th>Qualities</th></tr>${armour.map((a) =>
        `<tr><td>${esc(a.name)}${a.note ? `<div class="item-note-text small muted">${esc(a.note)}</div>` : ""}</td><td>${esc(armourLocationsLabel(a))}</td><td>${esc(a.ap)}</td><td class="small">${esc(a.qualities || "")}</td></tr>`).join("")}</table>
        <p class="small sheet-hint">Body armour <b>Worn</b>; shields <b>Carried</b>. Hit locations: Head 01–09, Arms 10–44, Body 45–79, Legs 80–00.</p></div></div></div>
    </div>
    <div class="sheet-full-block">${trappingsSheetBlock(S, items, total, D.enc, containers, { readonly })}</div>
    <div class="sheet-full-block sheet-ambitions"><h3>Ambitions</h3>
      <p><b>Long-term:</b> ${esc(S.ambition) || "<span class='muted'>—</span>"}</p>
      <p><b>Party:</b> ${esc(S.partyAmbition) || "<span class='muted'>—</span>"}</p>
      ${S.dooming?.text ? `<p><b>Dooming:</b> <i>${esc(S.dooming.text)}</i>${S.dooming.custom ? " <span class='muted small'>(custom)</span>" : ""}${S.dooming.roll != null ? ` <span class="muted small">(rolled ${esc(S.dooming.roll)})</span>` : ""}</p>` : ""}
    </div>
    ${spells.length || blessings.length || miracles.length ? `<h3>Spells and Prayers</h3><table class="grid sheet-spells"><tr><th>Name</th><th>CN</th><th>Range</th><th>Target</th><th>Duration</th><th>Effect</th></tr>
      ${spells.map((s) => `<tr><td><b>${esc(s.name)}</b> <span class="muted small">${esc(s.lore)}</span></td><td>${esc(s.cn)}</td><td>${esc(s.range)}</td><td>${esc(s.target)}</td><td>${esc(s.duration)}</td><td class="small">${esc(s.desc)}</td></tr>`).join("")}
      ${blessings.map((b) => { const bl = DATA.blessings.find((x) => x.name === `Blessing of ${b}`) || {}; return `<tr><td><b>Blessing of ${esc(b)}</b></td><td>–</td><td>${esc(bl.range)}</td><td>${esc(bl.target)}</td><td>${esc(bl.duration)}</td><td class="small">${esc(bl.desc)}</td></tr>`; }).join("")}
      ${miracles.map((m) => `<tr><td><b>${esc(m.name)}</b> <span class="muted small">${esc(m.god)}</span></td><td>–</td><td>${esc(m.range)}</td><td>${esc(m.target)}</td><td>${esc(m.duration)}</td><td class="small">${esc(m.desc)}</td></tr>`).join("")}</table>` : ""}
    <h3>Career Path</h3>
    ${careerStepperHtml}
    ${S.bg && Object.values(S.bg).some(Boolean) ? `<h3>Background</h3>${BACKGROUND_QUESTIONS.filter(([k]) => S.bg[k]).map(([k, q]) => `<p class="small"><b>${esc(q)}</b> ${esc(S.bg[k])}</p>`).join("")}` : ""}
    ${readonly
      ? (S.characterNotes ? `<h3>Character notes</h3><p class="small sheet-notes">${esc(S.characterNotes)}</p>` : "")
      : `<div class="sheet-notes-desktop no-print"><div class="sheet-notes-bar"><h3 style="margin:0">Character notes</h3>${btn("quickAppendNote", "+ Note", "", "sm")}</div><textarea class="sheet-notes-ta" rows="4" data-bind="characterNotes" placeholder="Session notes, clues, NPCs, reminders…">${esc(S.characterNotes || "")}</textarea></div>`}
    ${S.notes ? `<h3>Background notes</h3><p class="small">${esc(S.notes)}</p>` : ""}
    </section>
  </div>
  ${sheetMobile(D, { readonly })}
  ${renderPrintBookSheet(D, { locs, armour, shieldAp, items, total, containers, spells, blessings, miracles })}`;
}
function renderPrintBookSheet(D, { locs, armour, shieldAp, items, total, containers, spells, blessings, miracles }) {
  const c = D.career;
  const lv = D.level;
  const spent = xpSpent(S);
  const avail = S.xp.total - spent;
  const maxF = D.fortune ?? 0;
  const curF = Math.max(0, maxF - (S.fortuneSpent || 0));
  const curW = S.curWounds != null ? S.curWounds : D.wounds;
  const sb = bonus(D.chars.S.current || 0);
  const tb = bonus(D.chars.T.current || 0);
  const wpb = bonus(D.chars.WP.current || 0);
  const corrMax = tb + wpb;
  const basicAll = D.skills.filter((s) => !s.advanced);
  const half = Math.ceil(basicAll.length / 2);
  const basicLeft = basicAll.slice(0, half);
  const basicRight = basicAll.slice(half);
  const advTrained = D.skills.filter((s) => s.advanced && (s.advPoints > 0 || s.career));
  const pbSkillRows = (list) => list.map((s) => {
    const chVal = D.chars[s.char]?.current ?? "";
    return `<tr class="${s.career ? "pb-car" : ""}">
      <td>${esc(s.name)}${s.career ? " ★" : ""}</td>
      <td class="c">${s.char}</td>
      <td class="c">${chVal}</td>
      <td class="c">${s.advPoints ? `+${s.advPoints}` : ""}</td>
      <td class="c pb-tot">${s.value ?? ""}</td>
    </tr>`;
  }).join("");
  const blankRows = (n, cols) => Array.from({ length: n }, () => `<tr class="pb-blank">${"<td>&nbsp;</td>".repeat(cols)}</tr>`).join("");
  const groupedTals = groupTalentsByName(D.talents);
  const weapons = sheetWeapons(D);
  const pursePennies = purseTotal(S);
  const gc = Math.floor(pursePennies / 240);
  const ss = Math.floor((pursePennies % 240) / 12);
  const dd = pursePennies % 12;
  const portraitSrc = isSafePortraitDataUrl(S.portrait) ? S.portrait : "";
  const condStr = Object.entries(S.conditions || {}).filter(([, v]) => v > 0).map(([k, v]) => `${k}${v > 1 ? ` ×${v}` : ""}`).join(", ");
  const crits = (S.criticals || []).filter(Boolean);
  const containerLabels = new Set(containers.map((ct) => ct.label));
  const personItems = stackTrappingItems(S, items.filter((it) => !containerLabels.has(itemStorageLoc(S, it.key))), true);
  const hitRows = [
    ["Head", "01–09", locs.Head || 0],
    ["Left Arm", "10–24", locs.Arms || 0],
    ["Right Arm", "25–44", locs.Arms || 0],
    ["Body", "45–79", locs.Body || 0],
    ["Left Leg", "80–89", locs.Legs || 0],
    ["Right Leg", "90–00", locs.Legs || 0],
  ];
  return `<div class="print-book-sheet" aria-hidden="true">
    <section class="pb-page pb-page-1">
      <div class="pb-banner">
        <div class="pb-banner-title">CHARACTER SHEET</div>
        <div class="pb-banner-sub">${esc(D.sp.name)} · ${esc(c.class)} · ${esc(c.name)} (${esc(lv.title)})</div>
      </div>
      <div class="pb-id-wrap${portraitSrc ? " has-portrait" : ""}">
        <div class="pb-id-grid">
          <div class="pb-field pb-span-2"><span>Name</span><b>${esc(S.name || "")}</b></div>
          <div class="pb-field"><span>Species</span><b>${esc(D.sp.name)}</b></div>
          <div class="pb-field"><span>Class</span><b>${esc(c.class)}</b></div>
          <div class="pb-field pb-span-2"><span>Career</span><b>${esc(c.name)} — ${esc(lv.title)} (Tier ${S.careerLevel})</b></div>
          <div class="pb-field"><span>Status</span><b>${esc(D.status)}</b></div>
          <div class="pb-field"><span>Age / Height</span><b>${esc([S.appearance.age, S.appearance.height].filter(Boolean).join(" / "))}</b></div>
          <div class="pb-field"><span>Hair / Eyes</span><b>${esc([S.appearance.hair, S.appearance.eyes].filter(Boolean).join(" / "))}</b></div>
          <div class="pb-field pb-span-3"><span>Appearance</span><b>${esc(S.appearance.desc || "")}</b></div>
        </div>
        ${portraitSrc ? `<div class="pb-portrait-box"><img src="${esc(portraitSrc)}" alt=""></div>` : ""}
      </div>

      <div class="pb-sec-title">CHARACTERISTICS</div>
      <table class="pb-char-tbl">
        <thead>
          <tr><th></th>${CHARS.map((ch) => {
            const sch = c.advance_scheme[ch];
            const inSch = sch && sch <= S.careerLevel;
            return `<th class="${inSch ? "pb-car" : ""}">${ch}${sch ? ` <em>${sch === 1 ? "★" : `L${sch}`}</em>` : ""}</th>`;
          }).join("")}</tr>
        </thead>
        <tbody>
          <tr><th>Initial</th>${CHARS.map((ch) => `<td>${D.chars[ch].initial ?? ""}</td>`).join("")}</tr>
          <tr><th>Advances</th>${CHARS.map((ch) => `<td>${D.chars[ch].advPoints ? `+${D.chars[ch].advPoints}` : ""}</td>`).join("")}</tr>
          <tr><th>Other</th>${CHARS.map((ch) => `<td>${D.chars[ch].other || ""}</td>`).join("")}</tr>
          <tr class="pb-char-cur"><th>Current</th>${CHARS.map((ch) => `<td>${D.chars[ch].current ?? ""}</td>`).join("")}</tr>
        </tbody>
      </table>

      <div class="pb-stat-panels">
        <div class="pb-panel">
          <div class="pb-panel-h">FATE &amp; FORTUNE</div>
          <div class="pb-mini-grid">
            <div><span>Fate</span><b>${D.fate}</b></div>
            <div><span>Fortune</span><b>${curF} / ${maxF}</b></div>
          </div>
        </div>
        <div class="pb-panel">
          <div class="pb-panel-h">MOVEMENT</div>
          <div class="pb-mini-grid pb-mini-3">
            <div><span>Move</span><b>${D.move}</b></div>
            <div><span>Walk</span><b>${D.walk}</b></div>
            <div><span>Run</span><b>${D.run}</b></div>
          </div>
        </div>
        <div class="pb-panel">
          <div class="pb-panel-h">EXPERIENCE (XP)</div>
          <div class="pb-mini-grid pb-mini-3">
            <div><span>Current</span><b>${avail}</b></div>
            <div><span>Spent</span><b>${spent}</b></div>
            <div><span>Total</span><b>${S.xp.total}</b></div>
          </div>
        </div>
      </div>

      <div class="pb-sec-title">BASIC SKILLS <span class="pb-sub-hint">(★ = Career Skill)</span></div>
      <div class="pb-two-col">
        <table class="pb-tbl"><thead><tr><th>Name</th><th class="c">Ch</th><th class="c">Init</th><th class="c">Adv</th><th class="c">Skill</th></tr></thead><tbody>${pbSkillRows(basicLeft)}</tbody></table>
        <table class="pb-tbl"><thead><tr><th>Name</th><th class="c">Ch</th><th class="c">Init</th><th class="c">Adv</th><th class="c">Skill</th></tr></thead><tbody>${pbSkillRows(basicRight)}</tbody></table>
      </div>

      <div class="pb-two-col pb-lower-1">
        <div>
          <div class="pb-sec-title">GROUPED &amp; ADVANCED SKILLS</div>
          <table class="pb-tbl"><thead><tr><th>Name</th><th class="c">Ch</th><th class="c">Init</th><th class="c">Adv</th><th class="c">Skill</th></tr></thead>
            <tbody>${pbSkillRows(advTrained)}${blankRows(Math.max(2, 6 - advTrained.length), 5)}</tbody>
          </table>
        </div>
        <div>
          <div class="pb-sec-title">AMBITIONS &amp; DOOMING</div>
          <div class="pb-box">
            <div class="pb-line"><b>Long-term:</b> ${esc(S.ambition || "")}</div>
            <div class="pb-line"><b>Party:</b> ${esc(S.partyAmbition || "")}</div>
            <div class="pb-line"><b>Dooming:</b> <i>${esc(S.dooming?.text || "")}</i></div>
          </div>
          <div class="pb-sec-title" style="margin-top:4px">CAREER PATH</div>
          <div class="pb-career-row">${c.levels.map((l, i) => `<div class="pb-car-step${i + 1 === S.careerLevel ? " is-cur" : ""}"><b>${i + 1}. ${esc(l.title)}</b><span>${esc(`${l.status} ${l.standing}`)}</span></div>`).join("")}</div>
          <div class="pb-ticks-note">Advancement Ticks: <b>${S.ticks}</b>${ticksNeeded(S) ? ` / ${ticksNeeded(S)}` : " (top tier)"}${S.careerHistory.length ? ` · Previous: ${S.careerHistory.map(esc).join(", ")}` : ""}</div>
        </div>
      </div>
    </section>

    <section class="pb-page pb-page-2">
      <div class="pb-banner pb-banner-sm">
        <div class="pb-banner-title">${esc(S.name || "CHARACTER SHEET")} — COMBAT, TALENTS &amp; TRAPPINGS</div>
        <div class="pb-banner-sub">${esc(c.name)} (${esc(lv.title)})</div>
      </div>

      <div class="pb-two-col pb-combat-top">
        <div>
          <div class="pb-sec-title">WOUNDS &amp; CRITICALS</div>
          <div class="pb-wounds-grid">
            <div class="pb-w-cell"><span>SB</span><b>${sb}</b></div>
            <div class="pb-w-cell"><span>2×TB</span><b>${2 * tb}</b></div>
            <div class="pb-w-cell"><span>WPB</span><b>${wpb}</b></div>
            <div class="pb-w-cell pb-w-max"><span>Max Wounds</span><b>${D.wounds}</b></div>
            <div class="pb-w-cell pb-w-cur"><span>Current</span><b>${curW}</b></div>
          </div>
          <div class="pb-box pb-crits-box">
            <div class="pb-line"><b>Conditions:</b> ${esc(condStr || "None")}</div>
            <div class="pb-line"><b>Corruption:</b> ${S.corruption || 0} / ${corrMax} (TB+WPB)</div>
            <div class="pb-line"><b>Critical Wounds:</b> ${crits.length ? crits.map(esc).join("; ") : ""}</div>
          </div>
        </div>
        <div>
          <div class="pb-sec-title">ARMOUR &amp; HIT LOCATIONS${shieldAp > 0 ? ` (Shield +${shieldAp})` : ""}</div>
          <div class="pb-armour-split">
            <table class="pb-tbl">
              <thead><tr><th>Location</th><th class="c">Roll</th><th class="c">AP</th></tr></thead>
              <tbody>${hitRows.map(([loc, roll, ap]) => `<tr><td>${loc}</td><td class="c">${roll}</td><td class="c pb-tot">${ap}</td></tr>`).join("")}</tbody>
            </table>
            <table class="pb-tbl">
              <thead><tr><th>Armour Worn</th><th class="c">AP</th><th>Loc / Qualities</th></tr></thead>
              <tbody>${armour.length ? armour.map((a) => `<tr><td>${esc(a.name)}</td><td class="c">${esc(a.ap)}</td><td>${esc([armourLocationsLabel(a), a.qualities && a.qualities !== "–" ? a.qualities : ""].filter(Boolean).join(" · "))}</td></tr>`).join("") : blankRows(3, 3)}</tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="pb-sec-title">WEAPONS</div>
      <table class="pb-tbl">
        <thead><tr><th>Name</th><th>Group</th><th class="c">Enc</th><th>Range / Reach</th><th>Damage</th><th>Qualities</th></tr></thead>
        <tbody>${weapons.map(({ g, total: dmgTot, quals, note }) => `<tr>
          <td><b>${esc(g.name)}</b>${note ? ` <i>(${esc(note)})</i>` : ""}</td>
          <td>${esc(g.group || "")}</td>
          <td class="c">${esc(g.enc ?? "")}</td>
          <td>${esc(g.reach || g.range || "")}</td>
          <td>${g.damage ? `${esc(g.damage)} (${esc(dmgTot)})` : "—"}</td>
          <td>${esc(quals.join(", "))}</td>
        </tr>`).join("")}${blankRows(Math.max(1, 3 - weapons.length), 6)}</tbody>
      </table>

      <div class="pb-sec-title">TALENTS (${groupedTals.length})</div>
      <table class="pb-tbl">
        <thead><tr><th style="width:22%">Talent</th><th class="c" style="width:7%">Rank</th><th>Description / Effect</th></tr></thead>
        <tbody>${groupedTals.length ? groupedTals.map((t) => `<tr><td><b>${esc(t.name)}</b></td><td class="c">${t.count}</td><td>${esc(talentDisplayDesc(t.name, S) || "")}</td></tr>`).join("") : blankRows(2, 3)}</tbody>
      </table>

      <div class="pb-two-col pb-trappings-split">
        <div>
          <div class="pb-sec-title">TRAPPINGS &amp; ENCUMBRANCE (${total} / ${D.enc} Enc on person)</div>
          <table class="pb-tbl">
            <thead><tr><th>Item</th><th class="c">Loc</th><th class="c">Enc</th></tr></thead>
            <tbody>${personItems.map((r) => `<tr><td>${esc(r.name)}${r.qty > 1 ? ` ×${r.qty}` : ""}${r.note ? ` <i>(${esc(r.note)})</i>` : ""}</td><td class="c">${esc(r.loc)}</td><td class="c">${r.effectiveEnc}</td></tr>`).join("")}${blankRows(Math.max(1, 4 - personItems.length), 3)}</tbody>
          </table>
        </div>
        <div>
          <div class="pb-sec-title">WEALTH &amp; CONTAINERS / MOUNTS</div>
          <div class="pb-wealth-grid">
            <div><span>Gold Crowns (GC)</span><b>${gc}</b></div>
            <div><span>Silver Shillings (s)</span><b>${ss}</b></div>
            <div><span>Brass Pennies (d)</span><b>${dd}</b></div>
          </div>
          ${containers.length ? containers.map((ct) => `<div class="pb-cont-box">
            <div class="pb-cont-h"><b>${esc(ct.label)}</b>${ct.mountedOn ? ` (on ${esc(ct.mountedOn)})` : ` (${esc(ct.loc)})`} <span>${ct.used}/${ct.capacity} Enc</span></div>
            <div class="pb-cont-items">${ct.items.length ? ct.items.map((i) => `${esc(i.name)}${i._mountedContainerUsed != null ? ` [${itemEnc(i) + i._mountedContainerUsed}]` : ""}`).join(", ") : "Empty"}</div>
          </div>`).join("") : `<div class="pb-box"><div class="pb-line muted">No containers or mounts.</div></div>`}
        </div>
      </div>

      ${spells.length || blessings.length || miracles.length ? `<div class="pb-sec-title">SPELLS &amp; PRAYERS</div>
      <table class="pb-tbl">
        <thead><tr><th>Name</th><th class="c">CN</th><th>Range</th><th>Target</th><th>Duration</th><th>Effect</th></tr></thead>
        <tbody>
          ${spells.map((s) => `<tr><td><b>${esc(s.name)}</b> (${esc(s.lore)})</td><td class="c">${esc(s.cn)}</td><td>${esc(s.range)}</td><td>${esc(s.target)}</td><td>${esc(s.duration)}</td><td>${esc(s.desc)}</td></tr>`).join("")}
          ${blessings.map((b) => { const bl = DATA.blessings.find((x) => x.name === `Blessing of ${b}`) || {}; return `<tr><td><b>Blessing of ${esc(b)}</b></td><td class="c">–</td><td>${esc(bl.range)}</td><td>${esc(bl.target)}</td><td>${esc(bl.duration)}</td><td>${esc(bl.desc)}</td></tr>`; }).join("")}
          ${miracles.map((m) => `<tr><td><b>${esc(m.name)}</b> (${esc(m.god)})</td><td class="c">–</td><td>${esc(m.range)}</td><td>${esc(m.target)}</td><td>${esc(m.duration)}</td><td>${esc(m.desc)}</td></tr>`).join("")}
        </tbody>
      </table>` : ""}

      <div class="pb-sec-title">NOTES &amp; BACKGROUND</div>
      <div class="pb-box pb-notes-box">
        ${S.characterNotes ? `<div class="pb-notes-txt">${esc(S.characterNotes)}</div>` : ""}
        ${S.notes ? `<div class="pb-notes-txt">${esc(S.notes)}</div>` : ""}
        ${!S.characterNotes && !S.notes ? `<div class="pb-blank-lines"><div></div><div></div><div></div></div>` : ""}
      </div>
    </section>
  </div>`;
}

/* ---------- advancement ---------- */
function viewAdvance() {
  const D = derive(S);
  const c = D.career;
  if (!c || !baseChars(S)) return `<h1>Advancement</h1><p class="warn">Finish character creation first.</p>`;
  const spent = xpSpent(S);
  const avail = S.xp.total - spent;
  const policy = activeIndividualAdvPolicy();
  const partials = partialAdvances(S);
  const canReturn5 = partials.length === 0;
  const mode = policy.allowed ? (S.advMode === "1" ? "1" : "5") : "5";
  const stepFor = (pts) => (mode === "1" || pts > 0 ? 1 : 5);
  const fmtAdvPtsCell = (totalPts, pts) => {
    if (!totalPts) return "";
    const rem = 5 - pts;
    return `+${totalPts}${pts ? `<span class="adv-part-dot" title="${rem} more +1 to reach +${totalPts + rem} (next multiple of 5)">•</span>` : ""}`;
  };
  const charRows = CHARS.map((ch) => {
    const career = charAvailable(S, ch);
    const pts = S.advPts?.chars?.[ch] || 0;
    const totalPts = charAdvPoints(S, ch);
    const step = stepFor(pts);
    const cost = nextCharAdvCost(S, ch, step, career);
    const can = (career || S.allowNonCareer) && cost <= avail;
    const shortXp = cost > avail;
    const finHint = !policy.allowed && pts > 0 ? ` title="Finish to next multiple of 5 (+${totalPts + (5 - pts)})"` : "";
    return `<tr class="${career ? "hl" : ""}"><th>${ch}</th><td class="adv-val-cell"><span class="adv-val-pill">${D.chars[ch].current}</span></td><td class="adv-pts-cell"${finHint}>${fmtAdvPtsCell(totalPts, pts)}</td><td class="adv-cost-cell${shortXp ? " adv-cost-short" : ""}">${cost}<span class="adv-xp-unit"> XP</span>${career ? "" : ` <span class="adv-x2-tag">×2</span>`}</td>
      <td class="adv-act-cell">${btn("buyChar", `+${step}`, ch, "sm", !can)}</td></tr>`;
  }).join("");
  const careerEntries = careerLevelSkills(c, S.careerLevel);
  const seen = new Set();
  const skillRows = careerEntries.map((e) => {
    const ch = parseChoice(e.entry);
    const key = `${e.level}.${e.index}`;
    const chosen = getPath(S, `_advChoice.${key}`);
    let name = ch.fixed || (e.level === 1 ? resolvedCareerSkills(S)[e.index]?.name : null) || chosen;
    if (seen.has(e.entry + e.level)) return "";
    seen.add(e.entry + e.level);
    const resolved = !!(name && isResolved(name));
    const totalPts = resolved ? skillAdvPoints(S, name) : 0;
    const pts = resolved ? (S.advPts?.skills?.[name] || 0) : 0;
    const step = stepFor(pts);
    const cost = nextSkillAdvCost(S, resolved ? name : "", step, true);
    const shortXp = cost > avail;
    const ctrl = ch.fixed || (e.level === 1 && name) ? esc(name) : choiceWidget(e.entry, `_advChoice.${key}`);
    const val = resolved ? (D.skills.find((s) => s.name === name)?.value ?? (D.chars[(findSkill(name) || {}).char || "Int"].current)) : "";
    return `<tr><td class="adv-lvl-cell">${e.level}</td><td>${ctrl}</td><td class="adv-val-cell">${val !== "" ? `<span class="adv-val-pill">${val}</span>` : ""}</td><td class="adv-pts-cell">${fmtAdvPtsCell(totalPts, pts)}</td><td class="adv-cost-cell${shortXp ? " adv-cost-short" : ""}">${cost}<span class="adv-xp-unit"> XP</span></td>
      <td class="adv-act-cell">${btn("buySkill", `+${step}`, name || "", "sm", !resolved || cost > avail)}</td></tr>`;
  }).join("");
  const talentSkillRows = talentAdvanceCareerSkills(S).filter((n) => !careerListsSkill(S, n)).map((name) => {
    const totalPts = skillAdvPoints(S, name);
    const pts = S.advPts?.skills?.[name] || 0;
    const step = stepFor(pts);
    const cost = nextSkillAdvCost(S, name, step, true);
    const shortXp = cost > avail;
    const val = D.skills.find((s) => s.name === name)?.value ?? "";
    return `<tr class="hl"><td class="adv-lvl-cell">★</td><td>${esc(name)} <span class="muted small">(Artistic)</span></td><td class="adv-val-cell">${val !== "" ? `<span class="adv-val-pill">${val}</span>` : ""}</td><td class="adv-pts-cell">${fmtAdvPtsCell(totalPts, pts)}</td><td class="adv-cost-cell${shortXp ? " adv-cost-short" : ""}">${cost}<span class="adv-xp-unit"> XP</span></td>
      <td class="adv-act-cell">${btn("buySkill", `+${step}`, name, "sm", cost > avail)}</td></tr>`;
  }).join("");
  const ncTyped = (S._ncSkill || "").replace(/\s*\(\)\s*$/, "").trim();
  const ncPts = ncTyped ? (S.advPts?.skills?.[ncTyped] || 0) : 0;
  const ncStep = stepFor(ncPts);
  const nonCareer = S.allowNonCareer ? `<p>Non-career Skill: <input list="dl-allskills" data-bind="_ncSkill" value="${esc(S._ncSkill || "")}" placeholder="e.g. Swim, Lore (Law)">
    <datalist id="dl-allskills">${DATA.skills.map((s) => opt(s.grouped ? `${s.name} ()` : s.name)).join("")}</datalist>
    ${btn("buyNonCareerSkill", `Buy +${ncStep} (×2 cost)`, "", "sm")}</p>
    <p>Non-career Talent: <input list="dl-alltalents" data-bind="_ncTalent" value="${esc(S._ncTalent || "")}">
    <datalist id="dl-alltalents">${DATA.talents.map((t) => opt(t.name)).join("")}</datalist> ${btn("buyNonCareerTalent", `Buy (${TALENT_XP})`, "", "sm")}</p>` : "";
  const talentCards = careerTalentEntries(S).map((e, i) => {
    const ch = parseChoice(e.entry);
    const key = `t${i}`;
    const name = ch.fixed || getPath(S, `_advChoice.${key}`);
    const count = name ? talentCount(S, skillBase(name)) : 0;
    const info = findTalent(name || e.entry);
    const blocked = name && talentCount(S, skillBase(name)) >= talentStackLimit(name);
    const titleEl = ch.fixed ? `<b>${esc(e.entry)}</b>` : choiceWidget(e.entry, `_advChoice.${key}`);
    return `<li class="tal-card-li adv-tal-card">
      <div class="adv-tal-head">
        <div class="adv-tal-title">
          <span class="tag">L${e.level}</span>
          ${titleEl}
          ${count ? `<span class="tag owned">Owned ×${count}</span>` : ""}
          ${info?.page ? pg(info.page) : ""}
        </div>
        ${btn("buyTalent", `Buy (${TALENT_XP})`, name || "", "sm", !name || !isResolved(name) || blocked || TALENT_XP > avail)}
      </div>
      ${info?.desc ? `<div class="tal-card-desc small muted">${esc(info.desc)}</div>` : ""}
    </li>`;
  }).join("");
  const M = magicProfile(S, D);
  let magic = "";
  if (M.isCaster || M.hasInvoke) {
    const petty = S.spells.filter((n) => (findSpell(n) || {}).lore === "Petty").length;
    const lore = S.spells.length - petty;
    const pc = spellCost(PETTY_XP, petty), lc = spellCost(SPELL_XP, lore), mc = spellCost(SPELL_XP, S.miracles.length);
    const learnable = [];
    if (hasTalent(S, "Petty Magic")) spellsOfLore("Petty").forEach((s) => learnable.push([s, pc]));
    if (M.arcane && M.lore) spellsOfLore(M.lore).concat(skillBase(M.arcane.name) === "Arcane Magic" ? spellsOfLore("Arcane") : []).forEach((s) => learnable.push([s, lc]));
    magic = section("adv.magic", "Spells &amp; Miracles", `
      <p class="small">Petty spells known ${petty} (next ${pc} XP) · Lore spells known ${lore} (next ${lc} XP) · Miracles known ${S.miracles.length} (next ${mc} XP)</p>
      <select data-bind="_newSpell">${opt("", "— learn a spell —")}${learnable.filter(([s]) => !S.spells.includes(s.name)).map(([s, cost]) => opt(s.name, `${s.name} (${s.lore}, ${cost} XP)`, S._newSpell === s.name)).join("")}</select>
      ${btn("buySpell", "Learn", "", "sm")}
      ${M.hasInvoke && M.deity ? `<select data-bind="_newMiracle">${opt("", "— learn a miracle —")}${DATA.miracles.filter((m) => m.god === M.deity && !S.miracles.includes(m.name)).map((m) => opt(m.name, `${m.name} (${mc} XP)`, S._newMiracle === m.name)).join("")}</select> ${btn("buyMiracle", "Learn", "", "sm")}` : ""}`,
      { count: `${S.spells.length + S.miracles.length} known`, mobileOpen: false });
  }
  const need = ticksNeeded(S);
  const sameClass = DATA.careers.filter((x) => x.species.includes(D.sp.short) && x.name !== c.name);
  const xpPct = S.xp.total > 0 ? Math.min(100, Math.round((spent / S.xp.total) * 100)) : 0;
  const advTickPct = need ? Math.min(100, Math.round((S.ticks / need) * 100)) : 100;
  const partialSummary = partials.map((p) => `${esc(p.name)} (+${p.totalPts}, needs +${p.remaining})`).join(", ");
  const partialCountLbl = `${partials.length} partial`;
  const soloIndChk = !policy.inCampaign ? `<label class="chk small"><input type="checkbox" data-bind="allowIndividualAdv" data-bool data-rerender ${S.allowIndividualAdv ? "checked" : ""}>
      Allow +1 Individual Advances (Appendix II — GM permission optional rule)</label>` : "";
  const advModeNoteHtml = mode === "1"
    ? (canReturn5
      ? `Buying <b>+1</b> at 1/5 XP cost · Career tick awarded on each multiple of 5.`
      : `Buying <b>+1</b> at 1/5 XP · Career tick every 5 · <span class="warn" title="${partialSummary}">${partialCountLbl} — finish to a multiple of 5 to return to +5</span>`)
    : `Standard <b>+5</b> increments (p. 191) · Switch to +1 Individual to buy single points.`;
  const advModeBar = policy.allowed ? `<div class="box adv-mode-bar">
      <div class="adv-mode-top">
        <div class="adv-mode-head">
          <b>Advancement Increment</b>
          <span class="small muted">${policy.inCampaign ? `GM enabled in ${esc(policy.campaignName)} (Appendix II)` : "Appendix II optional rule"}</span>
        </div>
        <div class="adv-mode-seg" role="group" aria-label="Advancement increment">
          <button type="button" class="chip-btn${mode === "5" ? " active" : ""}" data-act="setAdvMode" data-arg="5"${!canReturn5 && mode === "1" ? " disabled" : ""} title="${!canReturn5 && mode === "1" ? `Finish to a multiple of 5 first: ${partialSummary}` : "Standard +5 advances (p. 191)"}">+5 Standard</button>
          <button type="button" class="chip-btn${mode === "1" ? " active" : ""}" data-act="setAdvMode" data-arg="1" title="Individual +1 advances (Appendix II, 1/5 XP cost, career tick on each multiple of 5)">+1 Individual</button>
        </div>
      </div>
      <p class="small muted adv-mode-note">${advModeNoteHtml}</p>
    </div>` : `${policy.inCampaign ? `<p class="small muted adv-policy-note">Advancement increment: <b>+5 Standard</b> (your GM can enable Appendix II +1 Individual Advances in Campaign Settings).</p>` : ""}${!canReturn5 ? `<div class="box adv-mode-bar adv-partial-warn"><p class="small warn adv-mode-note" style="margin:0" title="${partialSummary}">Individual +1 mode is off · <b>${partialCountLbl}</b> can still be rounded up to the next multiple of 5 with +1.</p></div>` : ""}`;
  const partialListBox = !canReturn5 ? `<div class="box adv-partial-list-box">
      <div class="adv-partial-list-head small"><b class="warn">Unfinished +1 Advances (${partials.length})</b> <span class="muted">Reach a multiple of 5 before returning to +5 mode:</span></div>
      <div class="adv-partial-chips">${partials.map((p) => `<span class="tag adv-partial-chip"><b>${esc(p.name)}</b> +${p.totalPts} <span class="muted">(+${p.remaining} to +${p.totalPts + p.remaining})</span></span>`).join("")}</div>
    </div>` : "";
  return `<h1>Advancement (XP) ${pg(191)}</h1>
    <div class="box xpbar">
      <div class="xp-now-wrap">
        <span class="xp-now"><b>XP:</b> current <b class="big${avail < 0 ? " xp-neg" : ""}">${avail}</b> · spent ${spent} · total ${S.xp.total}</span>
        <div class="trap-enc-bar xp-bar"><div class="trap-enc-fill${avail < 0 ? " over" : ""}" style="width:${xpPct}%"></div></div>
      </div>
      <span class="right"><input type="number" class="num" id="xpAdd" min="1" max="100000" step="5" inputmode="numeric" pattern="[0-9]*" placeholder="XP"> <input id="xpNote" placeholder="reason"> ${btn("addXp", "Award XP", "", "primary")}</span>
    </div>
    ${section("adv.career", `Career: ${esc(c.name)} — level ${S.careerLevel}: ${esc(D.level.title)} (${esc(D.status)})`, `
      <p>Advancement ticks: <b>${S.ticks}</b>${need ? ` / ${need} needed for level ${S.careerLevel + 1}` : " (top level)"}
      ${btn("tick", "+1 tick: acquired next-level Trapping", "", "sm", !need)}
      ${need ? btn("advanceCareer", `Advance to ${esc(c.levels[S.careerLevel].title)} (${ADVANCE_CAREER_XP} XP)`, "", "primary", S.ticks < need || avail < ADVANCE_CAREER_XP) : ""}</p>
      ${need ? `<div class="trap-enc-bar adv-tick-bar"><div class="trap-enc-fill" style="width:${advTickPct}%"></div></div>` : ""}
      <p>Change Career (${CHANGE_CAREER_XP.same} XP same Class / ${CHANGE_CAREER_XP.other} XP other Class, GM permitting):
      <select data-bind="_newCareer">${opt("", "— choose —")}${sameClass.map((x) => opt(x.name, `${x.name} (${x.class}, ${x.class === c.class ? CHANGE_CAREER_XP.same : CHANGE_CAREER_XP.other} XP)`, S._newCareer === x.name)).join("")}</select>
      ${btn("changeCareer", "Change", "", "sm")}</p>
      <label class="chk small"><input type="checkbox" data-bind="allowNonCareer" data-bool data-rerender ${S.allowNonCareer ? "checked" : ""}>
      Allow non-career purchases (double cost for Characteristics/Skills; normally via Training / Unusual Learning Endeavours)</label>
      ${soloIndChk}`,
      { count: need ? `${S.ticks}/${need} ticks` : "top level" })}
    ${advModeBar}
    <div class="cols">
      ${section("adv.chars", "Characteristics", `<div class="tbl-scroll"><table class="grid adv-table"><tr><th></th><th class="adv-val-th">Value</th><th class="adv-pts-th">Adv</th><th class="adv-cost-th">Cost</th><th></th></tr>${charRows}</table></div>`, { mobileOpen: false })}
      ${section("adv.skills", `Career Skills (levels 1–${S.careerLevel})`, `<div class="tbl-scroll"><table class="grid adv-table adv-skills"><tr><th>Lvl</th><th>Skill</th><th class="adv-val-th">Value</th><th class="adv-pts-th">Adv</th><th class="adv-cost-th">Cost</th><th></th></tr>${skillRows}${talentSkillRows}</table></div>${nonCareer}`, { mobileOpen: false })}
    </div>
    ${partialListBox}
    <div class="cols">
      ${section("adv.talents", "Career Talents", `<ul class="tal-card-list adv-tal-list">${talentCards}</ul>`, { count: `${careerTalentEntries(S).length} available`, mobileOpen: false })}
      ${magic}
    </div>
    ${section("adv.log", "XP log", `<p>${btn("undo", "Undo last", "", "sm", !undoStack.length)}</p>${xpLogTables()}`, { count: `${S.xp.log.length} entries`, mobileOpen: false })}`;
}

function xpLogTables() {
  const indexed = (S.xp.log || []).map((e, idx) => ({ e, idx })).reverse();
  const awarded = indexed.filter(({ e }) => (e.award || 0) > 0);
  const used = indexed.filter(({ e }) => (e.award || 0) <= 0);
  const row = (cells) => `<tr>${cells}</tr>`;
  const empty3 = `<tr><td colspan="3" class="muted small">—</td></tr>`;
  const empty2 = `<tr><td colspan="2" class="muted small">—</td></tr>`;
  const awardedRows = awarded.length
    ? awarded.map(({ e, idx }) => {
      if (advEditXp && advEditXp.idx === idx) {
        return `<tr><td colspan="3"><div class="xp-edit-row">
          <input type="text" data-adv-xp="label" value="${esc(advEditXp.label)}" placeholder="Reason">
          <input type="number" class="num" min="1" max="100000" step="1" inputmode="numeric" pattern="[0-9]*" data-adv-xp="amt" value="${esc(advEditXp.amt)}" placeholder="XP">
          ${btn("editPlayerXpSave", "Save", "", "sm primary")}
          ${btn("editPlayerXpCancel", "Cancel", "", "sm")}
        </div></td></tr>`;
      }
      const isGm = e.source === "gm";
      const dispLabel = isGm ? String(e.label || "").replace(/^GM:\s*/i, "") : (e.label || "");
      const ctl = isGm
        ? `<span class="tag gm-src-tag">GM</span>`
        : `<span class="xp-row-ctl">${btn("editPlayerXpStart", "✎", String(idx), "sm")} ${btn("deletePlayerXpAward", "×", String(idx), "sm")}</span>`;
      return row(`<td>${esc(dispLabel)}</td><td class="xp-gain tabular-nums">+${esc(Math.trunc(+e.award || 0))}</td><td class="xp-act-cell">${ctl}</td>`);
    }).join("")
    : empty3;
  const usedRows = used.length
    ? used.map(({ e }) => {
      const cVal = Math.trunc(+e.cost || 0);
      return row(`<td>${e.type === "setup" ? `<span class="tag gm-src-tag">GM</span> ` : ""}${esc(e.label)}</td><td class="${e.type === "setup" ? "muted" : "xp-spend"} tabular-nums">${e.type === "setup" ? "🔒" : (cVal > 0 ? `−${esc(cVal)}` : "—")}</td>`);
    }).join("")
    : empty2;
  return `<div class="cols tight xp-log-cols">
    <div><h4>Awarded</h4><table class="grid small"><tr><th>Note</th><th>XP</th><th></th></tr>${awardedRows}</table></div>
    <div><h4>Spent / used</h4><table class="grid small"><tr><th>Note</th><th>XP</th></tr>${usedRows}</table></div>
  </div>`;
}

/* ---------- Role Picker, GM Password Gate & Standalone Multi-Vault GM View ---------- */
function topSkillsForDerived(D, limit = 4) {
  return (D.skills || [])
    .filter((s) => s.value != null && skillBase(s.name) !== "Language")
    .slice()
    .sort((a, b) => (b.value - a.value) || a.name.localeCompare(b.name))
    .slice(0, limit);
}
function spokenLanguagesForDerived(D) {
  return (D.skills || [])
    .filter((s) => skillBase(s.name) === "Language" && s.advPoints > 0)
    .slice()
    .sort((a, b) => ((b.value ?? -1) - (a.value ?? -1)) || a.name.localeCompare(b.name))
    .map((s) => ({ label: skillSpec(s.name) || s.name, value: s.value }));
}
function groupedTalentsForDerived(D) {
  const counts = new Map();
  (D.talents || []).forEach((t) => {
    const n = String(t.name || "").trim();
    if (n) counts.set(n, (counts.get(n) || 0) + 1);
  });
  return [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, count]) => ({ name, count }));
}
function renderAuthCard({ compact = false, note = "" } = {}) {
  const googleOk = canUseWebGoogleSignIn();
  const isUp = authUi.mode === "signup";
  const googleHint = isLegacyAndroidWebView()
    ? `<p class="small muted" style="margin:4px 0 0">Update your Android app (APK) to enable Google Sign-In, or use Email &amp; Password below.</p>`
    : !googleOk
      ? `<p class="small muted" style="margin:4px 0 0">Google Sign-In requires https:// or http://localhost (use Email &amp; Password on local file://).</p>`
      : "";
  return `<div class="auth-card${compact ? " compact" : ""}">
    ${note ? `<p class="small muted" style="margin:0 0 8px">${note}</p>` : ""}
    ${authUi.error ? `<p class="warn small" style="margin:0 0 8px">${esc(authUi.error)}</p>` : ""}
    <button type="button" class="btn google-btn" data-act="authGoogle" ${authUi.busy || !googleOk ? "disabled" : ""}>
      <svg class="g-svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M12 5.04c1.94 0 3.51.68 4.75 1.81l3.48-3.48C18.14 1.44 15.34 0 12 0 7.31 0 3.25 2.69 1.28 6.6l4.06 3.15C6.3 6.86 8.92 5.04 12 5.04z"/><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.72 2.89c2.18-2.01 3.7-4.96 3.7-8.71z"/><path fill="#FBBC05" d="M5.34 14.25c-.24-.71-.38-1.47-.38-2.25s.14-1.54.38-2.25L1.28 6.6C.46 8.24 0 10.06 0 12s.46 3.76 1.28 5.4l4.06-3.15z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.72-2.89c-1.08.72-2.45 1.16-4.21 1.16-3.08 0-5.7-1.82-6.66-4.41L1.28 17.4C3.25 21.31 7.31 24 12 24z"/></svg>
      <span>${authUi.busy ? "Signing in…" : "Continue with Google"}</span>
    </button>
    ${googleHint}
    <div class="auth-sep"><span>or with Email &amp; Password</span></div>
    <div class="auth-tabs" role="tablist">
      <button type="button" class="auth-tab-btn${!isUp ? " active" : ""}" data-act="authMode" data-arg="signin">Sign In</button>
      <button type="button" class="auth-tab-btn${isUp ? " active" : ""}" data-act="authMode" data-arg="signup">Create Account</button>
    </div>
    <div class="gm-lock-fields" style="margin:8px 0">
      ${isUp ? `<label>Display Name <input type="text" data-auth="displayName" value="${esc(authUi.displayName)}" placeholder="e.g. Mateusz" autocomplete="name"></label>` : ""}
      <label>Email <input type="email" data-auth="email" data-gm-enter="${isUp ? "authSignUp" : "authSignIn"}" value="${esc(authUi.email)}" placeholder="you@example.com" autocomplete="email"></label>
      <label>Password <input type="password" data-auth="password" data-gm-enter="${isUp ? "authSignUp" : "authSignIn"}" value="${esc(authUi.password)}" placeholder="${isUp ? "Min 6 characters" : "Your password"}" autocomplete="${isUp ? "new-password" : "current-password"}"></label>
    </div>
    <div class="auth-actions">
      ${isUp
        ? btn("authSignUp", authUi.busy ? "Creating…" : "Create Account", "", "primary", authUi.busy)
        : `${btn("authSignIn", authUi.busy ? "Signing in…" : "Sign In", "", "primary", authUi.busy)} ${btn("authResetPass", "Forgot password?", "", "sm", authUi.busy)}`}
    </div>
  </div>`;
}
function viewRolePicker() {
  const user = getAuthUser();
  const roster = rosterEntries();
  const activeChar = roster.find((c) => c.id === rosterActiveId()) || roster[0] || null;
  const hasStartedChar = !!(S && (S.name || S.species || S.career));
  const continueLabel = hasStartedChar
    ? `Continue: ${S.name || activeChar?.name || "Current Character"}${S.career ? ` (${S.career})` : ""}`
    : "";
  const quickResumeBar = hasStartedChar
    ? `<div class="box role-resume-bar">
        <div class="role-resume-info">
          <div class="small muted">Active character ready</div>
          <b>${esc(S.name || "Unnamed Adventurer")}${S.career ? ` <span class="small muted">· ${esc(S.career)}</span>` : ""}</b>
        </div>
        <div class="role-resume-ctl">
          ${btn("pickContinue", "← Back to Character", "", "primary")}
          ${btn("pickNewChar", "+ New Character", "", "")}
        </div>
      </div>`
    : `<div class="box role-resume-bar role-first-run">
        <div class="role-resume-info">
          <b>Welcome to WFRP 5e Companion</b>
          <div class="small muted">Start building a new character right away, or sign in to sync across PC &amp; Android.</div>
        </div>
        <div class="role-resume-ctl">
          ${btn("pickNewChar", "+ Create New Character", "", "primary")}
        </div>
      </div>`;
  const acctBanner = user
    ? `<div class="box auth-signed-bar">
        <div>
          <b>${esc(user.displayName || "Signed In")}</b>
          ${user.email ? ` <span class="small muted">(${esc(user.email)})</span>` : ""}
        </div>
        ${btn("authSignOut", "Sign Out", "", "sm")}
      </div>`
    : `<div class="box auth-gate-box">
        <div class="auth-gate-head"><b>Sign in to sync characters &amp; GM campaigns</b></div>
        ${renderAuthCard({ compact: true })}
      </div>`;
  return `<section class="role-gate">
    <div class="role-gate-head">
      <div class="role-sigil">☩</div>
      <h1>Choose Your Role</h1>
      <p class="muted">Play a character or run your campaign as Game Master.</p>
    </div>
    ${quickResumeBar}
    <div class="role-cards">
      <button type="button" class="role-card" data-act="setRole" data-arg="player">
        <span class="role-icon">${ico("dice", "xl")}</span>
        <b>Player</b>
        <span class="small muted">${continueLabel ? `${esc(continueLabel)} — or manage your roster and join a GM campaign.` : `Create & manage characters, sync across devices, and join a GM campaign via Invite Code.${!user ? " Works offline too." : ""}`}</span>
      </button>
      <button type="button" class="role-card role-card-gm" data-act="setRole" data-arg="gm">
        <span class="role-icon">${ico("shield", "xl")}</span>
        <b>Game Master (GM)</b>
        <span class="small muted">Private campaigns tied to your account. Share an Invite Code, award XP, and track secret combat HP &amp; corruption.</span>
      </button>
    </div>
    ${acctBanner}
    <div class="role-dev-foot">
      <button type="button" class="btn sm dev-entry-btn" data-act="setRole" data-arg="dev">⚙ Developer View</button>
    </div>
  </section>`;
}
function viewDevLock() {
  return `<section class="gm-lock-wrap">
    <div class="gm-lock-card">
      <div class="role-sigil">⚙</div>
      <h1>Developer View Locked</h1>
      <p class="small muted">Restricted to the app owner. Enter the Developer password to open diagnostics, storage inspector, and admin tools.</p>
      ${devUi.lockError ? `<p class="warn small">${esc(devUi.lockError)}</p>` : ""}
      <div class="gm-lock-fields">
        <label>Developer Password
          <input type="password" data-dev="lockPass" data-gm-enter="devUnlock" value="${esc(devUi.lockPass)}" placeholder="Enter secret password…" autocomplete="current-password">
        </label>
      </div>
      <div class="gm-lock-actions">
        ${btn("devUnlock", "Unlock Developer View", "", "primary")}
        ${btn("switchRole", "← Back to Role Selection", "")}
      </div>
    </div>
  </section>`;
}
function viewDevApp() {
  const storageOk = devCheckLocalStorageWritable();
  const webCryptoOk = typeof crypto !== "undefined" && !!crypto.subtle;
  const androidOk = !!(typeof window !== "undefined" && window.AndroidBridge);
  const onlineOk = typeof navigator === "undefined" || navigator.onLine !== false;
  const user = getAuthUser();
  const roster = rosterEntries();
  const campaigns = loadGmCampaigns();
  const storageRows = listAppStorageEntries();
  const totalBytes = storageRows.reduce((a, r) => a + r.bytes, 0);
  const dataCounts = `Careers: ${(DATA.careers || []).length} · Skills: ${(DATA.skills || []).length} · Talents: ${(DATA.talents || []).length} · Spells: ${(DATA.spells || []).length} · Miracles: ${(DATA.miracles || []).length} · Gear: ${gearIndex().length}`;
  const cmpRows = campaigns.length
    ? campaigns.map((c) => `<tr>
        <td><b>${esc(c.name)}</b>${c.gmName ? ` <span class="muted">(${esc(c.gmName)})</span>` : ""}</td>
        <td><code>${esc(c.inviteCode || "—")}</code></td>
        <td>${(c.memberUids || []).length} player(s)</td>
        <td>${btn("gmDeleteCampaign", "Delete", c.id, "sm")}</td>
      </tr>`).join("")
    : `<tr><td colspan="4" class="muted">No GM campaigns loaded for this account.</td></tr>`;
  const storeHtml = storageRows.length
    ? storageRows.map((r) => `<details class="dev-store-item">
        <summary><code>${esc(r.key)}</code> <span class="small muted">${(r.bytes / 1024).toFixed(2)} KB</span></summary>
        <div class="dev-store-body">
          <div class="dev-store-actions">${btn("devCopyKey", "Copy", r.key, "sm")} ${btn("devDeleteKey", "Delete Key", r.key, "sm")}</div>
          <pre class="dev-pre">${esc(r.val.length > 4000 ? `${r.val.slice(0, 4000)}\n… (${r.val.length} chars total)` : r.val)}</pre>
        </div>
      </details>`).join("")
    : `<p class="small muted">No app keys stored.</p>`;
  const fb = devUi.feedback;
  const fbOpenCnt = fb.items.filter((x) => x.status === "open").length;
  const fbDoneCnt = fb.items.filter((x) => x.status !== "open").length;
  const fbShown = fb.filter === "open"
    ? fb.items.filter((x) => x.status === "open")
    : fb.filter === "done"
      ? fb.items.filter((x) => x.status !== "open")
      : fb.items;
  const fbRows = fb.loading
    ? `<p class="small muted">Loading feedback from Firestore…</p>`
    : fb.error
      ? `<p class="small warn">${esc(fb.error)}</p>`
      : !fb.loaded
        ? `<p class="small muted">Click <b>↻ Load Reports</b> to fetch player bug reports and improvement ideas.</p>`
        : fbShown.length
          ? fbShown.map((r) => `<div class="dev-fb-item${r.status !== "open" ? " is-done" : ""}">
              <div class="dev-fb-top">
                <div class="dev-fb-title">
                  <span class="tag ${r.kind === "bug" ? "fb-bug-tag" : "fb-idea-tag"}">${r.kind === "bug" ? `${ico("bug")} Bug` : `${ico("idea")} Idea`}</span>
                  <b>${esc(r.title)}</b>
                  <span class="tag">${esc(r.status)}</span>
                </div>
                <div class="dev-fb-ctl">
                  ${r.status === "open"
                    ? `${btn("devMarkFeedback", "✓ Done", `${r.id}|done`, "sm primary")} ${btn("devMarkFeedback", "✕ Deny", `${r.id}|wontfix`, "sm")}`
                    : btn("devMarkFeedback", "↺ Reopen", `${r.id}|open`, "sm")}
                  ${btn("devDeleteFeedback", "×", r.id, "sm")}
                </div>
              </div>
              <div class="small muted dev-fb-meta">${r.authorLabel ? `By <b>${esc(r.authorLabel)}</b> · ` : ""}<code>${esc(r.screen || "—")}</code> · ${esc(r.platform || "—")} · ${esc(fmtShortTime(r.createdAt))}</div>
              <p class="small dev-fb-details">${esc(r.details)}</p>
              ${r.resolution ? `<div class="small ok">Resolution: ${esc(r.resolution)}</div>` : ""}
            </div>`).join("")
          : `<p class="small muted">No ${fb.filter === "all" ? "" : `${fb.filter} `}reports right now.</p>`;
  const elg = devUi.errorLogs || { items: [], filter: "open", loading: false, loaded: false, error: "" };
  const errOpenCnt = elg.items.filter((x) => x.status === "open").length;
  const errDoneCnt = elg.items.filter((x) => x.status !== "open").length;
  const errShown = elg.filter === "all"
    ? elg.items
    : elg.filter === "done"
      ? elg.items.filter((x) => x.status !== "open")
      : elg.items.filter((x) => x.status === "open");
  const errRows = elg.loading
    ? `<p class="small muted">Loading automatic error logs from Firebase…</p>`
    : elg.error
      ? `<p class="small warn">${esc(elg.error)}</p>`
      : !elg.loaded
        ? `<p class="small muted">Click <b>↻ Load Error Logs</b> to fetch automatic client error reports from <code>/errorLogs</code>.</p>`
        : errShown.length
          ? errShown.map((r) => `<div class="dev-fb-item${r.status !== "open" ? " is-done" : ""}">
              <div class="dev-fb-top">
                <div class="dev-fb-title">
                  <span class="tag fb-bug-tag">${esc(r.source)}</span>
                  <b>${esc(r.message)}</b>
                  <span class="tag">${esc(r.status)}</span>
                </div>
                <div class="dev-fb-ctl">
                  ${r.status === "open"
                    ? `${btn("devMarkErrorLog", "✓ Resolved", `${r.id}|resolved`, "sm primary")} ${btn("devMarkErrorLog", "Ignore", `${r.id}|ignored`, "sm")}`
                    : btn("devMarkErrorLog", "↺ Reopen", `${r.id}|open`, "sm")}
                  ${btn("devDeleteErrorLog", "×", r.id, "sm")}
                </div>
              </div>
              <div class="small muted dev-fb-meta">v${esc(r.appVersion || "?")} · <code>${esc(r.screen || "—")}</code> · ${esc(r.platform || "—")} · ${esc(fmtShortTime(r.createdAt))}</div>
              ${r.stack ? `<pre class="small dev-fb-details" style="overflow-x:auto;margin-top:5px">${esc(r.stack)}</pre>` : ""}
            </div>`).join("")
          : `<p class="small muted">No ${elg.filter === "all" ? "" : `${elg.filter} `}automatic error logs right now.</p>`;
  const rawVal = devUi.rawJson || JSON.stringify(S, null, 2);
  return `<h1>⚙ Developer View</h1>
    <div class="box">
      <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px">
        <h3 style="margin:0">${ico("bug")} Automatic App Error Logs (${errOpenCnt} open)</h3>
        ${btn("devLoadErrorLogs", elg.loading ? "Loading…" : "↻ Load Error Logs", "", "sm primary", elg.loading)}
      </div>
      <div class="row" style="gap:6px;margin-bottom:10px">
        <button type="button" class="chip-btn${elg.filter === "open" ? " active" : ""}" data-act="devErrorLogFilter" data-arg="open">Open (${errOpenCnt})</button>
        <button type="button" class="chip-btn${elg.filter === "done" ? " active" : ""}" data-act="devErrorLogFilter" data-arg="done">Resolved (${errDoneCnt})</button>
        <button type="button" class="chip-btn${elg.filter === "all" ? " active" : ""}" data-act="devErrorLogFilter" data-arg="all">All (${elg.items.length})</button>
      </div>
      <div class="dev-fb-list">${errRows}</div>
    </div>
    <div class="box">
      <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px">
        <h3 style="margin:0">${ico("feedback")} Bug Reports &amp; Improvement Ideas (${fbOpenCnt} open)</h3>
        ${btn("devLoadFeedback", fb.loading ? "Loading…" : "↻ Load Reports", "", "sm primary", fb.loading)}
      </div>
      <div class="row" style="gap:6px;margin-bottom:10px">
        <button type="button" class="chip-btn${fb.filter === "open" ? " active" : ""}" data-act="devFeedbackFilter" data-arg="open">Open (${fbOpenCnt})</button>
        <button type="button" class="chip-btn${fb.filter === "done" ? " active" : ""}" data-act="devFeedbackFilter" data-arg="done">Resolved (${fbDoneCnt})</button>
        <button type="button" class="chip-btn${fb.filter === "all" ? " active" : ""}" data-act="devFeedbackFilter" data-arg="all">All (${fb.items.length})</button>
      </div>
      <div class="dev-fb-list">${fbRows}</div>
    </div>
    <div class="box">
      <h3>Environment &amp; Diagnostics</h3>
      <div class="dev-diag-grid small">
        <div class="gm-stat-box"><span class="lbl">localStorage</span><b class="${storageOk ? "ok" : "warn"}">${storageOk ? "Persistent" : "In-Memory Fallback"}</b></div>
        <div class="gm-stat-box"><span class="lbl">Web Crypto</span><b class="${webCryptoOk ? "ok" : "muted"}">${webCryptoOk ? "Native Subtle" : "JS PBKDF2 Fallback"}</b></div>
        <div class="gm-stat-box"><span class="lbl">Android Bridge</span><b>${androidOk ? (hasNativeGoogleSignIn() ? "Connected (+Google)" : "Connected") : "Web Browser"}</b></div>
        <div class="gm-stat-box"><span class="lbl">Network</span><b class="${onlineOk ? "ok" : "warn"}">${onlineOk ? "Online" : "Offline"}</b></div>
        <div class="gm-stat-box"><span class="lbl">Player Roster</span><b>${roster.length} char(s)</b></div>
        <div class="gm-stat-box"><span class="lbl">Storage Used</span><b>${(totalBytes / 1024).toFixed(1)} KB</b></div>
      </div>
      <p class="small muted" style="margin:8px 0 0">${dataCounts}</p>
      <p class="small muted" style="margin:4px 0 0">Firebase Account: ${user ? `<b>${esc(user.email || user.displayName)}</b> (<code>${esc(user.uid)}</code> · ${esc(syncState.status)})` : "Not signed in"}</p>
    </div>
    <div class="box">
      <h3>Quick Test &amp; Debug Actions</h3>
      <div class="row">
        ${btn("devSeedHero", "+ Seed Sample Hero", "", "sm primary")}
        ${btn("devExportDebug", "Export Debug Snapshot (.json)", "", "sm")}
        ${btn("devWipeAll", "Wipe All Local Data", "", "sm")}
      </div>
    </div>
    <div class="box">
      <h3>Your GM Campaigns (${campaigns.length})</h3>
      <p class="small muted">Account-scoped Firestore query (<code>gmUids array-contains uid</code> · ${esc(gmHubState.status)}) ${user ? btn("gmRefreshCampaigns", "↻ Refresh", "", "sm") : ""}</p>
      <div class="tbl-scroll"><table class="grid small"><tr><th>Campaign</th><th>Invite</th><th>Players</th><th>Actions</th></tr>${cmpRows}</table></div>
    </div>
    <div class="box">
      <h3>Active Player Character Raw JSON (${esc(S.name || "Unnamed")})</h3>
      <textarea rows="8" class="dev-json-area" data-dev="rawJson">${esc(rawVal)}</textarea>
      <div class="row">
        ${btn("devApplyRawJson", "Validate &amp; Apply JSON", "", "sm primary")}
        ${btn("devReloadRawJson", "Reset Editor from Current State", "", "sm")}
      </div>
    </div>
    <div class="box">
      <h3>Storage Inspector (${storageRows.length} keys)</h3>
      <div class="dev-store-list">${storeHtml}</div>
    </div>
    <div class="box">
      <h3>Developer Session</h3>
      <div class="row">
        ${btn("devLock", `${ico("lock")} Lock Dev View`, "", "sm")}
      </div>
    </div>`;
}
function viewGmLock() {
  const user = getAuthUser();
  if (!user) {
    return `<section class="gm-lock-wrap">
      <div class="gm-lock-card">
        <div class="role-sigil">${ico("shield", "xl")}</div>
        <h1>GM Sign In</h1>
        <p class="small muted">Sign in with your Google or Email account. Only campaigns created by your account are visible here.</p>
        <div class="box" style="text-align:left">${renderAuthCard()}</div>
        <div class="gm-lock-actions" style="margin-top:14px">${btn("switchRole", "← Back to Role Selection", "")}</div>
      </div>
    </section>`;
  }
  const campaigns = loadGmCampaigns();
  const activeId = getActiveGmCampaignId();
  const showCreate = !campaigns.length || gmUi.showNewCampaign;
  const listHtml = campaigns.length ? `<div class="gm-cmp-list">
    ${campaigns.map((c) => {
      const isCur = c.id === activeId;
      const playerCount = (c.memberUids || []).length;
      const charCount = Array.isArray(c.party) ? c.party.filter((s) => s && (s.charId || (Array.isArray(s.chars) && s.chars.length > 0))).length : 0;
      const countLbl = `${charCount} character${charCount === 1 ? "" : "s"} · ${playerCount} player${playerCount === 1 ? "" : "s"}`;
      return `<button type="button" class="gm-cmp-card${isCur ? " active" : ""}" data-act="gmOpenCampaign" data-arg="${esc(c.id)}">
        <div class="gm-cmp-top"><b title="${esc(c.name)}">${esc(c.name)}</b><span class="tag">${countLbl}</span></div>
        <div class="small muted">Invite: <code>${esc(c.inviteCode || "—")}</code></div>
      </button>`;
    }).join("")}
  </div>` : "";
  const createBox = showCreate ? `<div class="box gm-cmp-create">
    <h3>${campaigns.length ? "Create New GM Campaign" : "Create Your First GM Campaign"}</h3>
    <p class="small muted">Your campaign is private to your account (<b>${esc(user.email || user.displayName)}</b>). You'll get a short Invite Code to share with your players.</p>
    ${gmUi.newCmpError ? `<p class="warn small">${esc(gmUi.newCmpError)}</p>` : ""}
    <div class="gm-lock-fields">
      <label>Campaign Name
        <input type="text" data-gm="newCmpName" data-gm-enter="gmCreateCampaign" value="${esc(gmUi.newCmpName)}" placeholder="e.g. The Enemy Within">
      </label>
      <label>GM Display Name (shown to invited players)
        <input type="text" data-gm="newCmpGm" data-gm-enter="gmCreateCampaign" value="${esc(gmUi.newCmpGm || user.displayName || "")}" placeholder="e.g. Mateusz">
      </label>
    </div>
    <div class="gm-lock-actions">
      ${btn("gmCreateCampaign", "Create & Open Campaign", "", "primary")}
      ${campaigns.length ? btn("gmToggleNewCampaign", "Cancel", "") : ""}
    </div>
  </div>` : `<div class="gm-lock-actions">${btn("gmToggleNewCampaign", "+ New Campaign", "", "primary")}</div>`;
  return `<section class="gm-lock-wrap">
    <div class="gm-lock-card gm-cmp-gate">
      <div class="role-sigil">${ico("shield", "xl")}</div>
      <h1>Your GM Campaigns</h1>
      <p class="small muted">Signed in as <b>${esc(user.displayName || user.email)}</b> · ${gmHubState.status === "syncing" ? "syncing…" : gmHubState.status === "error" ? `error: ${esc(gmHubState.error)}` : gmHubState.lastSync ? `synced ${esc(fmtShortTime(gmHubState.lastSync))}` : "private to your account"}</p>
      <div class="gm-lock-actions" style="margin-bottom:10px">
        ${btn("gmRefreshCampaigns", "↻ Refresh", "", "sm")}
        ${btn("authSignOut", "Sign Out", "", "sm")}
      </div>
      ${listHtml}
      ${createBox}
      <div class="gm-lock-actions" style="margin-top:14px">${btn("switchRole", "← Back to Role Selection", "")}</div>
    </div>
  </section>`;
}
function parseGmSlotCharState(entry) {
  if (!entry || !entry.data) return null;
  try {
    const st = Object.assign(newState(), JSON.parse(entry.data));
    migrateState(st);
    return st;
  } catch { return null; }
}
function gmPartyRows() {
  return loadGmParty().map((slot) => {
    const chars = Array.isArray(slot.chars) ? slot.chars : [];
    const selected = chars.find((c) => c.id === slot.selectedCharId) || chars[0] || null;
    const st = selected ? parseGmSlotCharState(selected) : null;
    if (!selected || !st) {
      return { slotId: slot.slotId, slot, charId: null, selected: null, st: null, D: null };
    }
    const D = derive(st);
    const maxW = D.wounds || 0;
    const curW = st.curWounds == null ? maxW : Math.min(maxW, Math.max(0, st.curWounds));
    const secretKey = `${slot.uid || slot.slotId}:${selected.id}`;
    const secretDmg = getGmSecretDamage(secretKey);
    const secretW = Math.max(0, Math.min(maxW, curW - secretDmg));
    const init = D.chars?.I?.current ?? null;
    const tb = D.chars?.T?.bonus ?? null;
    const armour = armourByLocation(st);
    const totalXp = st.xp?.total || 0;
    const spentXp = xpSpent(st);
    const availXp = totalXp - spentXp;
    const loggedAwards = (st.xp?.log || []).reduce((a, e) => a + (e.award || 0), 0);
    const xpMismatch = totalXp !== loggedAwards && totalXp > 0 && (st.xp?.log || []).length > 0;
    return {
      slotId: slot.slotId, slot, charId: selected.id, secretKey, selected, st, D,
      maxW, curW, secretDmg, secretW, init, tb, armour,
      totalXp, spentXp, availXp, xpMismatch,
      topSkills: topSkillsForDerived(D, 4),
      languages: spokenLanguagesForDerived(D),
      talents: groupedTalentsForDerived(D),
    };
  });
}
async function awardXpToGmSlots(slotIds, amount, note) {
  const parsed = parseAmount(amount, { min: 1, max: 100000, integer: true, label: "XP amount" });
  if (!parsed.ok) { showToast(parsed.error, "error"); return 0; }
  const amt = parsed.value;
  if (amt > 1000 && !confirm(`Award +${amt} XP? That is a large amount — continue?`)) return 0;
  const cleanNote = String(note || "").trim();
  const label = cleanNote || "GM Award";
  const ts = Date.now();
  const rows = gmPartyRows().filter((r) => slotIds.includes(r.slotId) && r.st && r.charId);
  gmUi.xpBusy = true;
  let updated = 0;
  let failed = 0;
  try {
    for (const r of rows) {
      const st = Object.assign(newState(), JSON.parse(JSON.stringify(r.st)));
      migrateState(st);
      st.xp = st.xp || { total: 0, log: [] };
      st.xp.log = st.xp.log || [];
      st.xp.total = (st.xp.total || 0) + amt;
      st.xp.log.push({ label, cost: 0, award: amt, source: "gm", ts });
      try {
        await gmSaveSlotCharacter(r.slotId, r.charId, st);
        updated++;
      } catch {
        failed++;
      }
    }
  } finally {
    gmUi.xpBusy = false;
  }
  if (failed > 0) showToast(`Awarded XP to ${updated}, failed to sync ${failed} vault(s).`, "error");
  else if (updated > 0) showToast(`Awarded +${amt} XP to ${updated} player character${updated === 1 ? "" : "s"}.`, "ok");
  render();
  return updated;
}
function renderGmInviteBanner() {
  const cmp = getActiveGmCampaign();
  if (!cmp) return "";
  return `<div class="box gm-add-vault-box">
    <div class="gm-xp-award-head"><b>Campaign Invite Code</b> <span class="small muted">Share this code with your players. They enter it in their <b>☁ Account</b> drawer to send a join request for <b>${esc(cmp.name)}</b> — you approve every player before they join (your own GM account joins immediately when testing).</span></div>
    <div class="vault-code-row" style="margin-top:8px">
      <code class="vault-code-val invite-code-big">${esc(cmp.inviteCode || "—")}</code>
      ${btn("gmCopyInvite", "Copy Invite Code", "", "sm primary")}
      ${btn("gmRegenInvite", "↻ New Code", cmp.id, "sm")}
    </div>
  </div>`;
}
function gmArchiveMeta(arc, cmp) {
  const now = Date.now();
  const isDeleted = arc.reason === "deleted";
  const msLeft = isDeleted ? Math.max(0, (arc.restoreUntil || 0) - now) : 0;
  const daysLeft = msLeft > 0 ? Math.ceil(msLeft / (24 * 60 * 60 * 1000)) : 0;
  const ownerStillMember = !!(cmp && Array.isArray(cmp.memberUids) && cmp.memberUids.includes(arc.ownerUid));
  const canRestore = isDeleted && msLeft > 0 && ownerStillMember;
  let pillHtml = `<span class="tag gm-lock-pill locked">Left campaign</span>`;
  let reasonText = "Left campaign";
  if (arc.reason === "removed") {
    pillHtml = `<span class="tag gm-lock-pill locked">Removed by GM</span>`;
    reasonText = "Removed by GM";
  } else if (isDeleted) {
    reasonText = "Deleted by player";
    if (canRestore) pillHtml = `<span class="tag gm-lock-pill req">Deleted · ${daysLeft}d left to restore</span>`;
    else if (msLeft > 0) pillHtml = `<span class="tag gm-gear-rem-tag">Deleted (player left)</span>`;
    else pillHtml = `<span class="tag gm-lock-pill locked">Deleted · Archive</span>`;
  }
  return { isDeleted, daysLeft, canRestore, pillHtml, reasonText };
}
function renderGmInspectArchiveSheet(arc, cmp) {
  let st = newState();
  try { st = migrateState(Object.assign(newState(), JSON.parse(arc.data || "{}"))); } catch { /* ignore */ }
  const prevS = S;
  let fullSheetHtml = "";
  try {
    S = st;
    fullSheetHtml = viewSheet({ readonly: true });
  } finally {
    S = prevS;
  }
  const meta = gmArchiveMeta(arc, cmp);
  const when = fmtShortTime(arc.archivedAt);
  return `<div class="gm-inspect-wrap">
    <div class="box gm-inspect-banner gm-archive-banner">
      <div>
        <span class="tag gm-lock-pill locked">Archived Snapshot</span>
        <b>${esc(st.name || arc.name || "Unnamed")}</b>${arc.playerLabel ? ` <span class="tag">${esc(arc.playerLabel)}</span>` : ""}
        <div class="small muted">${esc(meta.reasonText)}${when ? ` · ${esc(when)}` : ""} · Permanent read-only snapshot at time of departure</div>
      </div>
      <div class="row" style="gap:6px">
        ${meta.canRestore ? btn("gmRestoreArchive", `↺ Restore to Player (${meta.daysLeft}d)`, arc.charId, "sm primary") : ""}
        ${btn("gmExportArchiveJson", "Save JSON", arc.charId, "sm")}
        ${btn("gmCloseInspect", "← Back to Campaign", "", "sm")}
      </div>
    </div>
    ${fullSheetHtml}
  </div>`;
}
function gmBoxOpenAttr(key, defaultOpen = false) {
  const map = gmUi.openBoxes || (gmUi.openBoxes = {});
  const isOpen = Object.prototype.hasOwnProperty.call(map, key) ? !!map[key] : !!defaultOpen;
  return ` data-gm-box="${esc(key)}"${isOpen ? " open" : ""}`;
}
function renderGmArchivesSection(archives, cmp, { collapsible = false } = {}) {
  if (!archives || !archives.length) return "";
  const restorableCount = archives.filter((a) => gmArchiveMeta(a, cmp).canRestore).length;
  const rowsHtml = archives.map((arc) => {
    let st = null;
    try { st = migrateState(Object.assign(newState(), JSON.parse(arc.data || "{}"))); } catch { /* ignore */ }
    const meta = gmArchiveMeta(arc, cmp);
    const info = [arc.species, arc.career].filter(Boolean).join(" · ") || "Character";
    const when = fmtShortTime(arc.archivedAt);
    return `<div class="gm-vault-row gm-archive-row">
      <div class="gm-vault-meta">
        ${st ? renderPortraitThumb(st, "xs") : ""}
        <b>${esc(arc.name || st?.name || "Unnamed")}</b>
        ${arc.playerLabel ? `<span class="tag">${esc(arc.playerLabel)}</span>` : ""}
        ${meta.pillHtml}
        ${when ? `<span class="small muted">${esc(when)}</span>` : ""}
      </div>
      <div class="gm-vault-ctl">
        <div class="grow small muted">${esc(info)}</div>
        ${meta.canRestore ? btn("gmRestoreArchive", `↺ Restore (${meta.daysLeft}d)`, arc.charId, "sm primary") : ""}
        ${btn("gmInspectArchive", "View Sheet", arc.charId, "sm")}
        ${btn("gmExportArchiveJson", "JSON", arc.charId, "sm")}
        ${btn("gmDeleteArchive", "Delete", arc.charId, "sm")}
      </div>
    </div>`;
  }).join("");
  if (collapsible) {
    return `<details class="box gm-archive-box"${gmBoxOpenAttr(`archive:${cmp?.id || "cmp"}`, !!restorableCount)}>
      <summary class="small"><b>Archived &amp; Departed Characters (${archives.length})</b>${restorableCount ? ` <span class="tag gm-lock-pill req">${restorableCount} restorable</span>` : ""} <span class="muted">— Permanent snapshots for campaign planning</span></summary>
      <div class="gm-vault-list" style="margin-top:10px">${rowsHtml}</div>
    </details>`;
  }
  return `<div class="box gm-archive-box">
    <h3 style="margin-top:0">Archived &amp; Departed Characters (${archives.length})</h3>
    <p class="small muted">Permanent read-only snapshots of characters who left or were deleted. Deleted characters can be restored directly to their player's account for <b>14 days</b> (while the player remains in the campaign).</p>
    <div class="gm-vault-list">${rowsHtml}</div>
  </div>`;
}
function renderGmInspectSheet(p) {
  const { st, slot } = p;
  const prevS = S;
  let fullSheetHtml = "";
  try {
    S = st;
    fullSheetHtml = viewSheet({ readonly: true });
  } finally {
    S = prevS;
  }
  return `<div class="gm-inspect-wrap">
    <div class="box gm-inspect-banner">
      <div>
        <b>${esc(st.name || "Unnamed")}</b>${slot.playerLabel ? ` <span class="tag">${esc(slot.playerLabel)}</span>` : ""}
        <span class="small muted">· Read-only GM view of player's full Character Sheet</span>
      </div>
      <div class="row" style="gap:6px">
        ${btn("openShareGm", `${ico("share")} Share View`, p.slotId, "sm")}
        ${btn("gmCloseInspect", "← Back to GM Party", "", "sm primary")}
      </div>
    </div>
    <div class="gm-readonly-sheet">${fullSheetHtml}</div>
  </div>`;
}
function gmCharCardWrap(tab, slotId, extraCls, { portrait = "", titleHtml = "", subHtml = "", actionsHtml = "" }, bodyHtml) {
  const key = `${tab}:${slotId}`;
  const isOpen = !gmUi.collapsedCards[key];
  return `<article class="gm-char-card ${extraCls}${isOpen ? " is-open" : ""}" data-gm-card="${esc(key)}">
    <div class="gm-card-head gm-char-summary">
      <div class="gm-head-id">
        ${portrait}
        <button type="button" class="gm-card-title gm-title-btn" data-act="gmToggleCard" data-arg="${esc(key)}" aria-expanded="${isOpen ? "true" : "false"}">
          <span class="gm-card-caret" aria-hidden="true">${isOpen ? "▾" : "▸"}</span>
          <span class="gm-title-stack">
            <span class="gm-title-name">${titleHtml}</span>
            ${subHtml ? `<span class="gm-title-sub small muted">${subHtml}</span>` : ""}
          </span>
        </button>
      </div>
      ${actionsHtml}
    </div>
    ${isOpen ? `<div class="gm-char-body">${bodyHtml}</div>` : ""}
  </article>`;
}
function gmSlotLockState(p) {
  const cmp = getActiveGmCampaign();
  return effectiveSetupLock(p.st, {
    campaignId: cmp?.id || "cmp",
    campaignName: cmp?.name || "Campaign",
    gmName: cmp?.gmName || "GM",
    setupLock: p.slot?.setupLock || null,
    unlockRequest: p.slot?.unlockRequest || null,
  });
}
function renderGmLockPill(lock) {
  if (lock.unlockRequest?.status === "pending") return `<span class="tag gm-lock-pill req">⏳ Unlock Req</span>`;
  if (lock.locked) return `<span class="tag gm-lock-pill locked">${ico("lock")} Locked</span>`;
  if (lock.mode === "gm-unlocked") return `<span class="tag gm-lock-pill unlocked">${ico("unlock")} Unlocked</span>`;
  return `<span class="tag gm-lock-pill draft">Draft</span>`;
}
function renderGmOverviewCard(p) {
  const { slotId, slot, secretKey, st, D, topSkills, languages, talents, totalXp, availXp } = p;
  if (!st || !D) {
    return `<article class="gm-card">
      <div class="gm-card-head">
        <div class="gm-card-title">
          <h3>${esc(slot.playerLabel || "Joined Player")}</h3>
          <div class="small muted">${slot.error ? esc(slot.error) : "No character linked yet"}</div>
        </div>
      </div>
      <p class="small muted">Ask this player to pick a character for this campaign in their <b>☁ Account</b> drawer, then click <b>↻ Sync Party</b>.</p>
    </article>`;
  }
  const spShort = D.sp ? D.sp.short : (st.species || "—");
  const carTitle = D.career ? `${D.career.name}${D.level ? ` (${D.level.title})` : ""}` : "No career yet";
  const longAmb = st.ambition ? esc(st.ambition) : `<span class="muted">—</span>`;
  const partyAmb = st.partyAmbition ? esc(st.partyAmbition) : `<span class="muted">—</span>`;
  const skillsHtml = topSkills.length
    ? `<div class="gm-skills-grid">${topSkills.map((s) => `<div class="gm-skill-pill"><span>${esc(s.name)}</span><b class="tabular-nums">${s.value}%</b></div>`).join("")}</div>`
    : `<p class="small muted">Characteristics not set yet.</p>`;
  const langsHtml = languages.length
    ? `<div class="gm-lang-list">${languages.map((l) => `<span class="gm-lang-pill"><span>${esc(l.label)}</span>${l.value != null ? ` <b class="tabular-nums">${l.value}%</b>` : ""}</span>`).join("")}</div>`
    : `<span class="small muted">None</span>`;
  const hiddenSet = new Set(getGmHiddenTalents(secretKey));
  const visibleTals = talents.filter((t) => !hiddenSet.has(t.name));
  const hiddenTals = talents.filter((t) => hiddenSet.has(t.name));
  const renderTalItem = (t, isHidden) => {
    const info = findTalent(t.name);
    const desc = talentDisplayDesc(t.name, st);
    const rank = t.count > 1 ? ` <b>×${t.count}</b>` : "";
    const arg = `${encodeURIComponent(secretKey)}|${encodeURIComponent(t.name)}`;
    const togBtn = `<button type="button" class="btn sm gm-tal-hide-btn" data-act="gmToggleHideTalent" data-arg="${arg}" title="${isHidden ? "Restore to GM summary list" : "Mute from GM summary list"}" aria-label="${isHidden ? "Unmute" : "Mute"} ${esc(t.name)}">${isHidden ? "Unmute" : "Mute"}</button>`;
    if (!desc) return `<div class="gm-tal-row"><div class="gm-tal-item gm-tal-plain"><span class="gm-tal-name">${esc(t.name)}${rank}</span></div>${togBtn}</div>`;
    return `<div class="gm-tal-row"><details class="gm-tal-item"${gmBoxOpenAttr(`tal:${secretKey}:${t.name}`, false)}>
      <summary><span class="gm-tal-name">${esc(t.name)}${rank}</span>${info?.page ? `<span class="gm-tal-pg">p.${info.page}</span>` : ""}</summary>
      <p class="gm-tal-desc small muted">${esc(desc)}</p>
    </details>${togBtn}</div>`;
  };
  const talItems = visibleTals.map((t) => renderTalItem(t, false)).join("");
  const talentsHtml = !visibleTals.length
    ? `<span class="small muted">${talents.length ? "All talents are muted below." : "No talents yet."}</span>`
    : visibleTals.length > 6
      ? `<details class="gm-tal-details"${gmBoxOpenAttr(`talsAll:${secretKey}`, false)}><summary class="small">Show all ${visibleTals.length} talents</summary><div class="gm-tal-list">${talItems}</div></details>`
      : `<div class="gm-tal-list">${talItems}</div>`;
  const hiddenTalentsHtml = hiddenTals.length
    ? `<details class="gm-tal-hidden-box"${gmBoxOpenAttr(`talsMuted:${secretKey}`, false)}><summary class="small">Talents (Muted) (${hiddenTals.length})</summary><div class="gm-tal-list">${hiddenTals.map((t) => renderTalItem(t, true)).join("")}</div></details>`
    : "";
  const multiCharPick = (slot.chars || []).length > 1
    ? `<div class="gm-vault-pick small"><span class="muted">Vault char:</span> <select data-act-change="gmPickVaultChar" data-arg="${esc(slotId)}">${slot.chars.map((c) => opt(c.id, `${c.name || "(Unnamed)"}${c.career ? ` — ${c.career}` : ""}`, c.id === p.charId)).join("")}</select></div>`
    : "";
  const maxF = D.fortune ?? 0;
  const availF = Math.max(0, maxF - (st.fortuneSpent || 0));
  const lock = gmSlotLockState(p);
  const lockPill = renderGmLockPill(lock);
  const unlockReqHtml = lock.unlockRequest?.status === "pending"
    ? `<div class="gm-unlock-req-box">
        <div class="small"><b>⏳ Unlock Requested:</b> “${esc(lock.unlockRequest.reason || "")}”</div>
        <div class="gm-unlock-req-ctl">
          ${btn("gmApproveUnlock", "✓ Approve & Unlock", slotId, "sm primary")}
          ${btn("gmDenyUnlock", "✕ Deny", slotId, "sm")}
        </div>
      </div>`
    : "";
  const lockBarHtml = `<div class="gm-lock-row">
      <span class="small muted">Setup: <b>${lock.locked ? (lock.mode === "auto" ? "Auto-locked" : "Locked by GM") : (lock.mode === "gm-unlocked" ? "Unlocked by GM" : "Draft (incomplete)")}</b></span>
      ${lock.locked ? btn("gmUnlockSetup", `${ico("unlock")} Unlock Setup`, slotId, "sm") : btn("gmLockSetup", `${ico("lock")} Lock Setup`, slotId, "sm")}
    </div>`;
  return gmCharCardWrap(
    "overview",
    slotId,
    "gm-card",
    {
      portrait: renderPortraitThumb(st, "gm", { placeholder: true }),
      titleHtml: `${esc(st.name || "Unnamed")}${slot.playerLabel ? ` <span class="tag">${esc(slot.playerLabel)}</span>` : ""} ${lockPill}`,
      subHtml: `${esc(spShort)} · ${esc(carTitle)}`,
      actionsHtml: `<div class="gm-card-actions">
        <button type="button" class="btn sm${st.shareId ? " is-shared" : ""}" data-act="openShareGm" data-arg="${esc(slotId)}" title="${st.shareId ? "Manage live share link" : "Share read-only sheet"}" aria-label="Share read-only sheet">${ico("share")}</button>
        ${btn("gmInspectSlot", "View Sheet", slotId, "sm")}
      </div>`,
    },
    `${multiCharPick}${unlockReqHtml}${lockBarHtml}
    <div class="gm-stat-strip gm-stat-strip-4">
      <div class="gm-stat-box"><span class="lbl">Initiative</span><b class="tabular-nums">${p.init ?? "–"}</b></div>
      <div class="gm-stat-box gm-status-box">
        <span class="lbl">Status</span>
        <div class="gm-status-ctl">
          ${btn("gmAdjStatus", "−", `${slotId}|-1`, "sm", !D.baseStatus || D.status === "Brass 0")}
          <b>${esc(D.status || "—")}</b>
          ${btn("gmAdjStatus", "+", `${slotId}|1`, "sm", !D.baseStatus || D.status === "Gold 10")}
        </div>
        ${D.statusMod && D.baseStatus && D.status !== D.baseStatus ? `<div class="gm-status-base small muted">Base: ${esc(D.baseStatus)} ${btn("gmAdjStatus", "↺", `${slotId}|0`, "sm")}</div>` : ""}
      </div>
      <div class="gm-stat-box"><span class="lbl">Fate / Fortune</span><b class="tabular-nums">${D.fate ?? "–"} / ${availF}<span class="muted small">/${maxF}</span></b></div>
      <div class="gm-stat-box"><span class="lbl">XP (Avail / Total)</span><b class="tabular-nums"><span class="${availXp < 0 ? "xp-neg" : ""}">${availXp}</span> / ${totalXp}</b></div>
    </div>
    <div class="gm-section">
      <div class="gm-sec-lbl">Ambitions</div>
      <div class="gm-amb-line small"><span class="muted">Long-term:</span> ${longAmb}</div>
      <div class="gm-amb-line small"><span class="muted">Party:</span> ${partyAmb}</div>
    </div>
    <div class="gm-section">
      <div class="gm-sec-lbl">Top 4 Skills</div>
      ${skillsHtml}
    </div>
    <div class="gm-section">
      <div class="gm-sec-lbl">Spoken Languages (${languages.length})</div>
      ${langsHtml}
    </div>
    <div class="gm-section">
      <div class="gm-sec-lbl">Talents (${visibleTals.length})</div>
      ${talentsHtml}
      ${hiddenTalentsHtml}
    </div>`
  );
}
function gmPartySkillStats(activeParty) {
  const bySkill = new Map();
  const byAdv = new Map();
  activeParty.forEach((p) => {
    const charName = p.st.name || "Unnamed";
    (p.D.skills || []).forEach((s) => {
      if (s.value == null) return;
      if (s.advanced && s.advPoints > 0 && (skillBase(s.name) !== "Language" || s.name === "Language (Magick)")) {
        let arec = byAdv.get(s.name);
        if (!arec) {
          arec = { name: s.name, holders: [] };
          byAdv.set(s.name, arec);
        }
        arec.holders.push({ name: charName, value: s.value, adv: s.advPoints });
      }
      if (skillBase(s.name) === "Language") return;
      let rec = bySkill.get(s.name);
      if (!rec) {
        rec = { name: s.name, advanced: !!s.advanced, entries: [] };
        bySkill.set(s.name, rec);
      }
      rec.entries.push({ name: charName, value: s.value, adv: s.advPoints || 0 });
    });
  });
  const stats = [...bySkill.values()].map((rec) => {
    rec.entries.sort((a, b) => (b.value - a.value) || a.name.localeCompare(b.name));
    const best = rec.entries[0];
    const worst = rec.entries[rec.entries.length - 1];
    const avg = Math.round(rec.entries.reduce((a, e) => a + e.value, 0) / rec.entries.length);
    return { name: rec.name, advanced: rec.advanced, best, worst, avg, count: rec.entries.length };
  });
  const top10 = stats
    .slice()
    .sort((a, b) => (b.best.value - a.best.value) || (b.avg - a.avg) || a.name.localeCompare(b.name))
    .slice(0, 10);
  const basicPool = stats.filter((s) => !s.advanced);
  const lowest10 = (basicPool.length ? basicPool : stats)
    .slice()
    .sort((a, b) => (a.best.value - b.best.value) || (a.avg - b.avg) || a.name.localeCompare(b.name))
    .slice(0, 10);
  const advancedSkills = [...byAdv.values()]
    .map((rec) => {
      rec.holders.sort((a, b) => (b.value - a.value) || a.name.localeCompare(b.name));
      return { name: rec.name, holders: rec.holders, best: rec.holders[0] };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  return { top10, lowest10, advancedSkills };
}
function renderGmPartyOverviewTab(activeParty) {
  const partyAmbMap = new Map();
  activeParty.forEach((p) => {
    const pa = String(p.st?.partyAmbition || "").trim();
    if (!pa) return;
    if (!partyAmbMap.has(pa)) partyAmbMap.set(pa, []);
    partyAmbMap.get(pa).push(p.st?.name || "Unnamed");
  });
  const partyAmbRows = [...partyAmbMap.entries()].map(([txt, names]) =>
    `<div class="gm-party-amb-item"><b>${esc(txt)}</b> <span class="small muted">(${names.map(esc).join(", ")})</span></div>`
  ).join("") || `<p class="small muted" style="margin:0">No shared Party Ambition set yet.</p>`;
  const charAmbRows = activeParty.map((p) => {
    const amb = String(p.st?.ambition || "").trim();
    return `<div class="gm-char-amb-row">
      ${renderPortraitThumb(p.st, "xs", { placeholder: true })}
      <div class="gm-char-amb-text">
        <b>${esc(p.st?.name || "Unnamed")}</b> <span class="small muted">${esc(p.D?.career?.name || "")}</span>
        <div class="small${amb ? "" : " muted"}">${amb ? esc(amb) : "No long-term ambition set"}</div>
      </div>
    </div>`;
  }).join("");
  const ambitionsBox = activeParty.length ? `<div class="box gm-party-amb-box" style="margin-bottom:12px">
    <h3>Party &amp; Character Ambitions</h3>
    <div class="gm-party-amb-shared">
      <div class="gm-sec-lbl">Party Ambition</div>
      ${partyAmbRows}
    </div>
    <div class="gm-sec-lbl" style="margin-top:10px">Long-Term Ambitions (${activeParty.length})</div>
    <div class="gm-char-amb-grid">${charAmbRows}</div>
  </div>` : "";
  const { top10, lowest10, advancedSkills } = gmPartySkillStats(activeParty);
  if (!top10.length) {
    return `${ambitionsBox}<div class="box"><p class="muted">No character characteristics/skills available yet. Ensure players have completed Characteristics and click <b>↻ Sync All Vaults</b>.</p></div>`;
  }
  const renderRows = (list, showWorst) => list.map((s, i) => `<tr>
    <td class="muted tabular-nums gm-num-cell gm-rank-col">${i + 1}</td>
    <td class="gm-skill-cell"><span class="gm-ov-rank-mob muted tabular-nums">#${i + 1} </span><b>${esc(s.name)}</b>${s.advanced ? ` <span class="tag">adv</span>` : ""}</td>
    <td class="tabular-nums gm-pct-cell">
      <div class="gm-ov-val-line"><b class="${showWorst ? "warn" : "ok"} gm-num-nowrap">${s.best.value}%</b><span class="small muted gm-ov-sub" title="${esc(s.best.name)}">${esc(s.best.name)}</span></div>
      ${showWorst ? `<div class="gm-ov-low-mob small"><span class="muted">Low</span> <span class="gm-num-nowrap">${s.worst.value}%</span> <span class="muted gm-ov-sub" title="${esc(s.worst.name)}">${esc(s.worst.name)}</span></div>` : ""}
    </td>
    ${showWorst ? `<td class="tabular-nums gm-pct-cell gm-low-col"><span class="gm-num-nowrap">${s.worst.value}%</span><div class="small muted gm-ov-sub" title="${esc(s.worst.name)}">${esc(s.worst.name)}</div></td>` : ""}
    <td class="tabular-nums muted gm-num-cell">${s.avg}%</td>
  </tr>`).join("");
  const advRows = advancedSkills.length
    ? advancedSkills.map((s) => `<tr>
        <td class="gm-skill-cell"><b>${esc(s.name)}</b></td>
        <td><div class="gm-adv-holders">${s.holders.map((h) => `<span class="gm-lang-pill"><span class="gm-ov-name" title="${esc(h.name)}">${esc(h.name)}</span> <b class="tabular-nums gm-num-nowrap">${h.value}%</b></span>`).join("")}</div></td>
        <td class="tabular-nums gm-num-cell"><b class="ok">${s.best.value}%</b></td>
      </tr>`).join("")
    : `<tr><td colspan="3" class="muted">No players have advances in Advanced skills yet.</td></tr>`;
  return `${ambitionsBox}<div class="cols gm-party-ov-cols">
    <div class="box">
      <h3>Top 10 Skills Overall</h3>
      <p class="small muted">Strongest party skills ranked by highest member score (excluding Languages).</p>
      <div class="tbl-scroll"><table class="grid compact gm-party-tbl">
        <tr><th class="gm-num-cell gm-rank-col">#</th><th>Skill</th><th class="gm-num-cell">Best</th><th class="gm-num-cell">Avg</th></tr>
        ${renderRows(top10, false)}
      </table></div>
    </div>
    <div class="box">
      <h3>Lowest 10 Skills Overall</h3>
      <p class="small muted">Party weak spots — Basic skills with the lowest best-in-party score.</p>
      <div class="tbl-scroll"><table class="grid compact gm-party-tbl gm-party-low-tbl">
        <tr><th class="gm-num-cell gm-rank-col">#</th><th>Skill</th><th class="gm-num-cell">Best<span class="gm-ov-low-hdr"> / Low</span></th><th class="gm-num-cell gm-low-col">Low</th><th class="gm-num-cell">Avg</th></tr>
        ${renderRows(lowest10, true)}
      </table></div>
    </div>
  </div>
  <div class="box" style="margin-top:12px">
    <h3>Advanced Skills Possessed by Party (${advancedSkills.length})</h3>
    <p class="small muted">All Advanced skills trained by at least one party member (alphabetical, excluding spoken Languages).</p>
    <div class="tbl-scroll"><table class="grid compact gm-party-tbl gm-party-adv-tbl">
      <tr><th class="gm-adv-skill-th">Skill</th><th>Possessed By</th><th class="gm-num-cell">Best</th></tr>
      ${advRows}
    </table></div>
  </div>`;
}
function renderGmXpCard(p) {
  const { slotId, slot, st, D, totalXp, availXp, spentXp, xpMismatch } = p;
  const logIndexed = (st.xp?.log || []).map((e, idx) => ({ e, idx })).reverse();
  const isEditingCard = gmUi.editXp && gmUi.editXp.slotId === slotId;
  const logRows = logIndexed.length
    ? logIndexed.map(({ e, idx }) => {
      const awardNum = Math.trunc(+e.award || 0);
      const costNum = Math.trunc(+e.cost || 0);
      const isAward = awardNum > 0;
      if (isAward && isEditingCard && gmUi.editXp.idx === idx) {
        return `<tr><td colspan="3"><div class="xp-edit-row">
          <input type="text" data-gm-edit-xp="label" value="${esc(gmUi.editXp.label)}" placeholder="Reason">
          <input type="number" class="num" min="1" max="100000" step="1" inputmode="numeric" pattern="[0-9]*" data-gm-edit-xp="amt" value="${esc(gmUi.editXp.amt)}" placeholder="XP">
          ${btn("gmEditXpSave", "Save", "", "sm primary")}
          ${btn("gmEditXpCancel", "Cancel", "", "sm")}
        </div></td></tr>`;
      }
      const srcTag = e.source === "gm" ? `<span class="tag gm-src-tag">GM</span> ` : "";
      const dispLabel = e.source === "gm" ? String(e.label || "").replace(/^GM:\s*/i, "") : (e.label || "");
      const when = e.ts ? ` <span class="muted">${esc(fmtShortTime(e.ts))}</span>` : "";
      const act = isAward
        ? `<span class="xp-row-ctl">${btn("gmEditXpStart", "✎", `${slotId}|${idx}`, "sm")} ${btn("gmDeleteXpAward", "×", `${slotId}|${idx}`, "sm")}</span>`
        : "";
      const valCls = e.type === "setup" ? "muted" : (isAward ? "xp-gain" : "xp-spend");
      const valTxt = e.type === "setup" ? "🔒" : (isAward ? `+${esc(awardNum)}` : `−${esc(costNum)}`);
      return `<tr><td>${srcTag}${esc(dispLabel)}${when}</td><td class="${valCls} tabular-nums gm-num-cell">${valTxt}</td><td class="xp-act-cell">${act}</td></tr>`;
    }).join("")
    : `<tr><td colspan="3" class="muted">No XP activity yet.</td></tr>`;
  const single = gmUi.singleXpInputs[slotId] || { amt: "", note: "" };
  const fateNote = gmUi.fateNotes[slotId] || "";
  const maxF = D.fortune ?? 0;
  const availF = Math.max(0, maxF - (st.fortuneSpent || 0));
  return gmCharCardWrap(
    "xp",
    slotId,
    "gm-card",
    {
      portrait: renderPortraitThumb(st, "gm", { placeholder: true }),
      titleHtml: `${esc(st.name || "Unnamed")}${slot.playerLabel ? ` <span class="tag">${esc(slot.playerLabel)}</span>` : ""}`,
      subHtml: `${esc(D.career ? D.career.name : "No career")}${xpMismatch ? ` · <span class="warn">unlogged XP edit</span>` : ""}`,
      actionsHtml: `<div class="gm-combat-badges">
        <span class="gm-tb-pill">XP <b class="${availXp < 0 ? "xp-neg" : ""}">${availXp}</b>/${totalXp}</span>
      </div>`,
    },
    `<div class="gm-stat-strip">
      <div class="gm-stat-box"><span class="lbl">Unspent XP</span><b class="tabular-nums${availXp < 0 ? " xp-neg" : ""}">${availXp}</b></div>
      <div class="gm-stat-box"><span class="lbl">Spent XP</span><b class="tabular-nums">${spentXp}</b></div>
      <div class="gm-stat-box"><span class="lbl">Total XP</span><b class="tabular-nums">${totalXp}</b></div>
    </div>
    <div class="gm-section">
      <div class="gm-sec-lbl">Fate &amp; Fortune <span class="muted">(syncs to player · reason required)</span></div>
      <div class="gm-fate-ctl-grid">
        <div class="gm-fate-box">
          <span class="small muted">Fate</span>
          <div class="gm-status-ctl">
            ${btn("gmAdjFate", "−1", `${slotId}|fate|-1`, "sm", (D.fate ?? 0) <= 0)}
            <b class="tabular-nums">${D.fate ?? "–"}</b>
            ${btn("gmAdjFate", "+1", `${slotId}|fate|1`, "sm")}
          </div>
        </div>
        <div class="gm-fate-box">
          <span class="small muted">Fortune (${availF}/${maxF})</span>
          <div class="gm-status-ctl">
            ${btn("gmAdjFate", "−1", `${slotId}|fortune|-1`, "sm", maxF <= 0)}
            <b class="tabular-nums">${maxF}</b>
            ${btn("gmAdjFate", "+1", `${slotId}|fortune|1`, "sm")}
            ${(st.fortuneSpent || 0) > 0 ? btn("gmRestoreFortune", "Refill", slotId, "sm") : ""}
          </div>
        </div>
      </div>
      <div class="gm-fate-note-row">
        <input type="text" data-gm-fate-note="${esc(slotId)}" value="${esc(fateNote)}" placeholder="Reason for Fate/Fortune change (required)">
      </div>
    </div>
    <div class="gm-section">
      <div class="gm-sec-lbl">Quick Award</div>
      <div class="gm-inline-xp">
        <input type="number" class="num" min="1" max="100000" step="5" inputmode="numeric" pattern="[0-9]*" data-gm-xp-amt="${esc(slotId)}" value="${esc(single.amt)}" placeholder="XP">
        <input type="text" data-gm-xp-note="${esc(slotId)}" value="${esc(single.note)}" placeholder="Reason (optional)">
        ${btn("gmAwardSingleXp", gmUi.xpBusy ? "Saving…" : "+ Give", slotId, "sm primary", gmUi.xpBusy)}
      </div>
    </div>
    <div class="gm-section">
      <div class="gm-sec-lbl">XP Audit Log (${logIndexed.length})</div>
      <div class="gm-xp-log-wrap"><table class="grid small"><tr><th>Event</th><th>XP</th><th></th></tr>${logRows}</table></div>
    </div>`
  );
}
function renderGmCombatCard(p) {
  const { slotId, slot, secretKey, st, D, maxW, curW, secretDmg, secretW, init, tb, armour } = p;
  const visPct = maxW > 0 ? Math.min(100, Math.round((curW / maxW) * 100)) : 0;
  const visCls = curW <= Math.max(1, Math.floor(maxW * 0.3)) ? " over" : curW <= Math.floor(maxW * 0.6) ? " near" : " ok-fill";
  const secPct = maxW > 0 ? Math.min(100, Math.round((secretW / maxW) * 100)) : 0;
  const secCls = secretW <= Math.max(1, Math.floor(maxW * 0.3)) ? " over" : secretW <= Math.floor(maxW * 0.6) ? " near" : " ok-fill";
  const deltaTxt = secretDmg > 0 ? `−${secretDmg}` : secretDmg < 0 ? `+${Math.abs(secretDmg)}` : "0";
  const locs = armour.locs || { Head: 0, Body: 0, Arms: 0, Legs: 0 };
  const activeCondMap = st.conditions || {};
  const crits = (st.critWounds || [])
    .map((c) => `<span class="crit-pill"><b>${esc(c.loc)}:</b> ${esc(c.text)}</span>`).join(" ");
  const condQuickBar = `<div class="gm-cond-quick-wrap">
    <div class="gm-sec-lbl">Conditions <span class="muted">(click to toggle · syncs to player)</span></div>
    <div class="gm-cond-quick-bar">${GM_QUICK_CONDS.map((cn) => {
      const cnt = activeCondMap[cn] || 0;
      const encC = encodeURIComponent(cn);
      if (cnt > 0) {
        return `<span class="cond-pill gm-cond-pill-on">
          <button type="button" class="cond-name" data-act="gmCombatCond" data-arg="${esc(slotId)}|${encC}|-1" title="Remove 1 ${esc(cn)}">${esc(cn)}${cnt > 1 ? ` ×${cnt}` : ""}</button>
          <button type="button" class="cond-step" data-act="gmCombatCond" data-arg="${esc(slotId)}|${encC}|1" title="Add stack of ${esc(cn)}">+</button>
        </span>`;
      }
      return `<button type="button" class="chip-btn sm gm-cond-chip" data-act="gmCombatCond" data-arg="${esc(slotId)}|${encC}" title="Apply ${esc(cn)}">${esc(cn)}</button>`;
    }).join("")}</div>
    ${crits ? `<div class="gm-combat-flags" style="margin-top:6px">${crits}</div>` : ""}
  </div>`;
  const weapons = sheetWeapons(D, st);
  const weaponsHtml = weapons.length
    ? `<div class="gm-weapon-list">${weapons.map(({ g, total: t, skill, quals, note }) => `<div class="gm-weapon-row">
        <div class="gm-weapon-top">
          <b>${esc(g.name)}</b>
          <span class="m-dmg tabular-nums">${g.damage ? `${esc(g.damage)} (${esc(t)})` : "—"}</span>
        </div>
        <div class="gm-weapon-meta small">
          ${skill ? `<span class="tag${skill.trained ? " skill-tag" : ""}">${esc(skill.skill)}: ${skill.value}%</span>` : ""}
          ${g.group || g.reach || g.range ? `<span class="muted">${esc([g.group, g.reach || g.range].filter(Boolean).join(" · "))}</span>` : ""}
          ${quals.map((q) => `<span class="tag">${esc(q)}</span>`).join(" ")}
        </div>
        ${note ? `<div class="item-note-text small muted">${esc(note)}</div>` : ""}
      </div>`).join("")}</div>`
    : `<p class="small muted" style="margin:2px 0">No weapons.</p>`;
  const secVal = gmUi.secretInputs[slotId] ?? "";
  return gmCharCardWrap(
    "combat",
    slotId,
    `gm-combat-card${secretDmg !== 0 ? " has-secret" : ""}`,
    {
      portrait: renderPortraitThumb(st, "gm", { placeholder: true }),
      titleHtml: `${esc(st.name || "Unnamed")}${slot.playerLabel ? ` <span class="tag">${esc(slot.playerLabel)}</span>` : ""}`,
      subHtml: esc(D.career ? D.career.name : "No career"),
      actionsHtml: `<div class="gm-combat-badges">
        <span class="gm-tb-pill${secretDmg !== 0 ? " is-secret" : ""}">HP <b>${secretW}/${maxW}</b>${secretDmg !== 0 ? ` (${deltaTxt})` : ""}</span>
        <span class="gm-tb-pill">TB <b>${tb ?? "–"}</b></span>
        <span class="gm-init-pill">I <b>${init ?? "–"}</b></span>
      </div>`,
    },
    `<div class="gm-combat-hp">
      <div class="gm-hp-row">
        <span class="small"><b>Visible HP:</b> <span class="tabular-nums">${curW} / ${maxW}</span></span>
        ${secretDmg !== 0 ? `<span class="gm-secret-badge tabular-nums">Secret HP: <b>${secretW}/${maxW}</b> (${deltaTxt})</span>` : `<span class="small muted">No hidden damage</span>`}
      </div>
      <div class="trap-enc-bar"><div class="trap-enc-fill${visCls}" style="width:${visPct}%"></div></div>
      ${secretDmg !== 0 ? `<div class="trap-enc-bar gm-secret-bar" title="True GM HP"><div class="trap-enc-fill${secCls}" style="width:${secPct}%"></div></div>` : ""}
    </div>
    <div class="gm-armour-strip small">
      <span class="gm-ap-pill">Head <b>${locs.Head || 0}</b></span>
      <span class="gm-ap-pill">Body <b>${locs.Body || 0}</b></span>
      <span class="gm-ap-pill">Arms <b>${locs.Arms || 0}</b></span>
      <span class="gm-ap-pill">Legs <b>${locs.Legs || 0}</b></span>
      ${armour.shieldAp > 0 ? `<span class="gm-ap-pill shield">Shield <b>${armour.shieldAp}</b></span>` : ""}
    </div>
    ${condQuickBar}
    <div class="gm-secret-ctl">
      <div class="gm-secret-quick">
        <span class="small muted">Secret:</span>
        ${btn("gmSecretAdj", "−1", `${encodeURIComponent(secretKey)}|1`, "sm")}
        ${btn("gmSecretAdj", "−5", `${encodeURIComponent(secretKey)}|5`, "sm")}
        ${btn("gmSecretAdj", "+1", `${encodeURIComponent(secretKey)}|-1`, "sm")}
        ${btn("gmSecretAdj", "+5", `${encodeURIComponent(secretKey)}|-5`, "sm")}
        ${btn("gmSecretHealMax", "Heal to Max", slotId, "sm", secretW >= maxW)}
        <input type="number" class="num" min="1" max="999" step="1" inputmode="numeric" pattern="[0-9]*" data-gm-sec="${esc(slotId)}" value="${esc(secVal)}" placeholder="Amount">
        ${btn("gmSecretApply", "Secret Dmg", `${slotId}|dmg`, "sm")}
        ${btn("gmSecretApply", "Secret Heal", `${slotId}|heal`, "sm")}
      </div>
      <div class="gm-secret-reveal">
        ${btn("gmRevealSecret", "Reveal / Sync to Player", slotId, "sm primary", secretDmg === 0)}
        ${secretDmg !== 0 ? btn("gmClearSecret", "Discard", encodeURIComponent(secretKey), "sm") : ""}
      </div>
    </div>
    <div class="gm-section">
      <div class="gm-sec-lbl">Weapons (${weapons.length})</div>
      ${weaponsHtml}
    </div>`
  );
}
function gmCombatTurnOrder(activeParty) {
  const party = Array.isArray(activeParty) ? activeParty : gmPartyRows().filter((p) => p.st && p.D);
  const tracker = getGmCombatTracker();
  const entries = [];
  party.forEach((p) => {
    entries.push({
      kind: "pc",
      key: p.slotId,
      name: p.st.name || "Unnamed",
      init: p.init ?? 0,
      ag: p.D?.chars?.Ag?.current ?? 0,
      st: p.st,
    });
  });
  tracker.npcs.forEach((npc) => {
    entries.push({
      kind: "npc",
      key: npc.id,
      name: npc.name,
      init: npc.init ?? 0,
      ag: 0,
      npc,
    });
  });
  entries.sort((a, b) =>
    (b.init - a.init)
    || (b.ag - a.ag)
    || a.name.localeCompare(b.name)
  );
  return entries;
}
function renderGmNpcCard(npc, isActiveTurn) {
  const pct = npc.maxW > 0 ? Math.min(100, Math.round((npc.curW / npc.maxW) * 100)) : 0;
  const barCls = npc.curW <= 0 ? " over" : npc.curW <= Math.max(1, Math.floor(npc.maxW * 0.35)) ? " near" : " ok-fill";
  const npcConds = ["Bleeding", "Prone", "Stunned", "Fatigued", "Poisoned", "Ablaze"];
  return `<article class="gm-combat-card gm-npc-card${npc.curW <= 0 ? " is-dead" : ""}${isActiveTurn ? " is-active-turn" : ""}">
    <div class="gm-card-head">
      <div class="gm-card-title">
        <h3>${esc(npc.name)} <span class="tag gm-npc-tag">NPC</span>${npc.curW <= 0 ? ` <span class="tag gm-gear-rem-tag">Defeated</span>` : ""}</h3>
        ${npc.note ? `<div class="small muted">${esc(npc.note)}</div>` : ""}
      </div>
      <div class="gm-combat-badges">
        <span class="gm-tb-pill">HP <b class="tabular-nums">${npc.curW}/${npc.maxW}</b></span>
        <span class="gm-tb-pill">TB <b>${npc.tb}</b></span>
        <span class="gm-init-pill">I <b>${npc.init}</b></span>
      </div>
    </div>
    <div class="trap-enc-bar"><div class="trap-enc-fill${barCls}" style="width:${pct}%"></div></div>
    <div class="gm-secret-quick">
      <span class="small muted">HP:</span>
      ${btn("gmNpcHp", "−1", `${npc.id}|-1`, "sm", npc.curW <= 0)}
      ${btn("gmNpcHp", "−5", `${npc.id}|-5`, "sm", npc.curW <= 0)}
      ${btn("gmNpcHp", "+1", `${npc.id}|1`, "sm", npc.curW >= npc.maxW)}
      ${btn("gmNpcHp", "+5", `${npc.id}|5`, "sm", npc.curW >= npc.maxW)}
      ${btn("gmNpcHp", "Full", `${npc.id}|max`, "sm", npc.curW >= npc.maxW)}
      ${btn("gmNpcRemove", "Remove", npc.id, "sm")}
    </div>
    <div class="gm-cond-quick-bar">${npcConds.map((cn) => {
      const on = (npc.conds?.[cn] || 0) > 0;
      return `<button type="button" class="chip-btn sm gm-cond-chip${on ? " active" : ""}" data-act="gmNpcCond" data-arg="${esc(npc.id)}|${encodeURIComponent(cn)}">${esc(cn)}</button>`;
    }).join("")}</div>
  </article>`;
}
function renderGmCombatTab(activeParty, topBar) {
  const tracker = getGmCombatTracker();
  const order = gmCombatTurnOrder(activeParty);
  const safeIdx = order.length ? (tracker.turnIdx % order.length) : 0;
  const activeTurn = order[safeIdx] || null;
  const deadCount = tracker.npcs.filter((n) => n.curW <= 0).length;
  const sortByInit = gmUi.combatSortByInit !== false;
  const sortedParty = sortByInit
    ? activeParty.slice().sort((a, b) =>
      ((b.init ?? 0) - (a.init ?? 0))
      || ((b.D?.chars?.Ag?.current ?? 0) - (a.D?.chars?.Ag?.current ?? 0))
      || (a.st?.name || "").localeCompare(b.st?.name || ""))
    : activeParty;
  const stickyTurnBar = order.length ? `<div class="gm-combat-sticky-bar no-print" role="region" aria-label="Active combat turn">
    <div class="gm-sticky-turn-meta">
      <span class="tag active-tag gm-round-pill">Round ${tracker.round}</span>
      <span class="gm-sticky-turn-name"><b>${esc(activeTurn.name)}</b>${activeTurn.kind === "npc" ? ` <span class="tag gm-npc-tag">NPC</span>` : ""}</span>
    </div>
    <div class="gm-sticky-turn-ctl">
      ${btn("gmCombatTurn", "◀ Prev", "-1", "sm live-pri-btn")}
      ${btn("gmCombatTurn", "Next ▶", "1", "sm primary live-pri-btn")}
    </div>
  </div>` : "";
  const initBar = `<div class="box gm-init-order">
    <div class="gm-round-bar">
      <div class="gm-round-meta">
        <span class="tag active-tag gm-round-pill">Round ${tracker.round}</span>
        ${activeTurn ? `<span class="small">Active Turn: <b>${esc(activeTurn.name)}</b>${activeTurn.kind === "npc" ? ` <span class="tag gm-npc-tag">NPC</span>` : ""}</span>` : `<span class="small muted">Add characters or enemies to track turns</span>`}
      </div>
      <div class="gm-round-ctl">
        <button type="button" class="chip-btn sm${sortByInit ? " active" : ""}" data-act="gmToggleCombatSort" aria-pressed="${sortByInit ? "true" : "false"}">${sortByInit ? "✓ Sort by Initiative" : "Sort by Initiative"}</button>
        ${btn("gmCombatTurn", "◀ Prev", "-1", "sm live-pri-btn", !order.length)}
        ${btn("gmCombatTurn", "Next Turn ▶", "1", "sm primary live-pri-btn", !order.length)}
        ${btn("gmCombatReset", "Reset", "", "sm", tracker.round === 1 && safeIdx === 0)}
      </div>
    </div>
    ${order.length ? `<div class="gm-init-seq" style="margin-top:8px">${order.map((entry, idx) =>
      `<span class="gm-init-chip${idx === safeIdx ? " is-active-turn" : ""}${entry.kind === "npc" ? " is-npc" : ""}"><span class="gm-init-rank">#${idx + 1}</span>${entry.kind === "pc" ? renderPortraitThumb(entry.st, "xs", { interactive: false }) : `<span class="tag gm-npc-tag">NPC</span>`}<span class="gm-init-name" title="${esc(entry.name)}">${esc(entry.name)}</span><b class="gm-init-val tabular-nums">I ${entry.init}</b></span>`
    ).join("")}</div>` : ""}
  </div>`;
  const npcForm = `<details class="box gm-collapse-box gm-npc-add-box"${gmBoxOpenAttr(`npcForm:${getActiveGmCampaignId() || "cmp"}`, tracker.npcs.length > 0 || !activeParty.length)}>
    <summary class="gm-collapse-summary"><b>Enemies &amp; NPCs (${tracker.npcs.length})</b> <span class="small muted">— Add monsters or NPCs to initiative order (GM-only)</span></summary>
    <div class="gm-collapse-body">
      <div class="gm-npc-add-form">
        <input type="text" class="gm-npc-name-in" data-gm-npc="name" value="${esc(gmUi.npcDraft.name)}" placeholder="Enemy / NPC name (e.g. Chaos Cultist)">
        <label class="gm-coin-field">Init <input type="number" class="num" min="0" max="200" step="1" inputmode="numeric" pattern="[0-9]*" data-gm-npc="init" value="${esc(gmUi.npcDraft.init)}"></label>
        <label class="gm-coin-field">Wounds <input type="number" class="num" min="1" max="999" step="1" inputmode="numeric" pattern="[0-9]*" data-gm-npc="wounds" value="${esc(gmUi.npcDraft.wounds)}"></label>
        <label class="gm-coin-field">TB <input type="number" class="num" min="0" max="50" step="1" inputmode="numeric" pattern="[0-9]*" data-gm-npc="tb" value="${esc(gmUi.npcDraft.tb)}"></label>
        <input type="text" class="gm-npc-note-in" data-gm-npc="note" value="${esc(gmUi.npcDraft.note)}" placeholder="Notes / weapon (optional)">
        ${btn("gmNpcAdd", "+ Add NPC", "", "sm primary")}
        ${deadCount ? btn("gmNpcClearDead", `Clear Defeated (${deadCount})`, "", "sm") : ""}
      </div>
      ${tracker.npcs.length ? `<div class="gm-combat-grid" style="margin-top:10px">${tracker.npcs.map((n) => renderGmNpcCard(n, activeTurn?.key === n.id)).join("")}</div>` : ""}
    </div>
  </details>`;
  return `<h1>GM View — Combat</h1>${topBar}${stickyTurnBar}${initBar}${npcForm}
    <p class="small muted">Secret damage is stored in your GM-only collection — players cannot read it until you click <b>Reveal / Sync to Player</b>. Condition toggles sync directly to the player's sheet.</p>
    ${sortedParty.length ? `<div class="gm-combat-grid">${sortedParty.map(renderGmCombatCard).join("")}</div>` : `<div class="box"><p class="muted" style="margin:0">No player characters joined yet — you can prep Enemies &amp; NPCs above now, or share your campaign invite code in <b>Players &amp; Invite</b>.</p></div>`}`;
}
function renderGmCorruptionCard(p) {
  const { slotId, slot, secretKey, st, D } = p;
  const curC = Math.max(0, st.corruption || 0);
  const corrMax = bonus(D.chars?.T?.current || 0) + bonus(D.chars?.WP?.current || 0);
  const rec = getGmCorruptionRecord(secretKey);
  const secretOff = rec.secretOffset || 0;
  const secretC = Math.max(0, curC + secretOff);
  const visPct = corrMax > 0 ? Math.min(100, Math.round((curC / corrMax) * 100)) : (curC > 0 ? 100 : 0);
  const secPct = corrMax > 0 ? Math.min(100, Math.round((secretC / corrMax) * 100)) : (secretC > 0 ? 100 : 0);
  const visCls = corrMax > 0 && curC >= corrMax ? " over" : corrMax > 0 && curC >= Math.ceil(corrMax * 0.6) ? " near" : "";
  const secCls = corrMax > 0 && secretC >= corrMax ? " over" : corrMax > 0 && secretC >= Math.ceil(corrMax * 0.6) ? " near" : "";
  const overThresh = corrMax > 0 && secretC >= corrMax;
  const deltaTxt = secretOff > 0 ? `+${secretOff}` : secretOff < 0 ? `−${Math.abs(secretOff)}` : "0";
  const inp = gmUi.corrInputs[slotId] || { amt: "", note: "", mutType: "Physical", mutName: "", mutEffect: "" };
  const mutRows = rec.mutations.length
    ? rec.mutations.map((m, i) => `<div class="gm-mut-row">
        <div class="gm-mut-info">
          <span class="tag ${m.type === "Mental" ? "gm-mut-mental" : "gm-mut-phys"}">${esc(m.type || "Physical")}</span>
          <b>${esc(m.name)}</b>${m.revealed ? ` <span class="tag gm-src-tag">Revealed</span>` : ""}
          ${m.effect ? `<div class="small muted">${esc(m.effect)}</div>` : ""}
        </div>
        <div class="gm-mut-ctl">
          ${m.revealed ? "" : btn("gmRevealMutation", "Reveal", `${slotId}|${i}`, "sm")}
          ${btn("gmRemoveMutation", "×", `${encodeURIComponent(secretKey)}|${i}`, "sm")}
        </div>
      </div>`).join("")
    : `<p class="small muted" style="margin:2px 0">No mutations recorded.</p>`;
  const logIndexed = rec.log.map((e, idx) => ({ e, idx })).reverse();
  const logRows = logIndexed.length
    ? logIndexed.map(({ e, idx }) => `<tr>
        <td class="${e.delta > 0 ? "warn" : e.delta < 0 ? "ok" : "muted"} tabular-nums" style="white-space:nowrap">${e.delta > 0 ? `+${e.delta}` : e.delta < 0 ? `−${Math.abs(e.delta)}` : "Note"}</td>
        <td>${esc(e.source || "—")}${e.ts ? ` <span class="muted">${esc(fmtShortTime(e.ts))}</span>` : ""}</td>
        <td class="xp-act-cell">${btn("gmDeleteCorrLog", "×", `${encodeURIComponent(secretKey)}|${idx}`, "sm")}</td>
      </tr>`).join("")
    : `<tr><td colspan="3" class="muted">No corruption sources logged yet.</td></tr>`;
  return gmCharCardWrap(
    "corruption",
    slotId,
    `gm-combat-card gm-corr-card${secretOff !== 0 || overThresh ? " has-secret" : ""}`,
    {
      portrait: renderPortraitThumb(st, "gm", { placeholder: true }),
      titleHtml: `${esc(st.name || "Unnamed")}${slot.playerLabel ? ` <span class="tag">${esc(slot.playerLabel)}</span>` : ""}`,
      subHtml: `${esc(D.career ? D.career.name : "No career")} · Threshold (TB+WPB): <b>${corrMax}</b>`,
      actionsHtml: `<div class="gm-combat-badges">
        ${overThresh ? `<span class="crit-pill"><b>Mutation Test!</b></span>` : ""}
        <span class="gm-tb-pill${secretOff !== 0 ? " is-secret" : ""}">Corr <b>${secretC}/${corrMax}</b>${secretOff !== 0 ? ` (${deltaTxt})` : ""}</span>
      </div>`,
    },
    `<div class="gm-combat-hp">
      <div class="gm-hp-row">
        <span class="small"><b>Visible Corruption:</b> <span class="tabular-nums">${curC} / ${corrMax}</span></span>
        ${secretOff !== 0 ? `<span class="gm-secret-badge tabular-nums">Secret Corr: <b>${secretC}/${corrMax}</b> (${deltaTxt})</span>` : `<span class="small muted">No hidden corruption</span>`}
      </div>
      <div class="trap-enc-bar"><div class="trap-enc-fill${visCls}" style="width:${visPct}%"></div></div>
      ${secretOff !== 0 ? `<div class="trap-enc-bar gm-secret-bar" title="True GM Corruption"><div class="trap-enc-fill${secCls}" style="width:${secPct}%"></div></div>` : ""}
    </div>
    <div class="gm-secret-ctl">
      <div class="gm-secret-quick">
        <span class="small muted">Secret:</span>
        ${btn("gmCorrQuick", "+1", `${slotId}|1`, "sm")}
        ${btn("gmCorrQuick", "+2", `${slotId}|2`, "sm")}
        ${btn("gmCorrQuick", "−1", `${slotId}|-1`, "sm")}
        <input type="number" class="num" min="1" max="999" step="1" inputmode="numeric" pattern="[0-9]*" data-gm-corr-f="${esc(slotId)}|amt" value="${esc(inp.amt)}" placeholder="Amount">
        ${btn("gmCorrApply", "+ Corr", `${slotId}|add`, "sm")}
        ${btn("gmCorrApply", "− Corr", `${slotId}|sub`, "sm")}
      </div>
      <div class="gm-corr-source-row">
        <input type="text" data-gm-corr-f="${esc(slotId)}|note" value="${esc(inp.note)}" placeholder="Where corruption came from (e.g. Warpstone idol, Dark ritual)…">
        ${btn("gmCorrLogOnly", "+ Log Note", slotId, "sm")}
      </div>
      <div class="gm-secret-reveal">
        ${btn("gmRevealCorr", "Reveal / Sync to Player", slotId, "sm primary", secretOff === 0)}
        ${secretOff !== 0 ? btn("gmClearCorr", "Discard", encodeURIComponent(secretKey), "sm") : ""}
      </div>
    </div>
    <div class="gm-section">
      <div class="gm-sec-lbl">Mutations (${rec.mutations.length})</div>
      <div class="gm-mut-list">${mutRows}</div>
      <div class="gm-mut-add">
        <select data-gm-corr-f="${esc(slotId)}|mutType">${opt("Physical", "Physical", (inp.mutType || "Physical") === "Physical")}${opt("Mental", "Mental", inp.mutType === "Mental")}</select>
        <input type="text" data-gm-corr-f="${esc(slotId)}|mutName" value="${esc(inp.mutName)}" placeholder="Mutation name">
        <input type="text" data-gm-corr-f="${esc(slotId)}|mutEffect" value="${esc(inp.mutEffect)}" placeholder="Effect / notes">
        ${btn("gmAddMutation", "+ Add", slotId, "sm")}
      </div>
    </div>
    <div class="gm-section">
      <details class="gm-xp-log"${gmBoxOpenAttr(`corrLog:${secretKey}`, rec.log.length > 0 && rec.log.length <= 3)}>
        <summary class="small">Corruption Sources &amp; Notes (${rec.log.length})</summary>
        <div class="gm-xp-log-wrap"><table class="grid small"><tr><th>Δ</th><th>Source / Note</th><th></th></tr>${logRows}</table></div>
      </details>
    </div>`
  );
}
function renderGmGearCard(p) {
  const { slotId, slot, secretKey, st, D } = p;
  const enc = computeEncumbrance(st);
  const { items, personTotal, containers } = enc;
  const storageLocs = ownedStorageLocations(st);
  const rec = getGmGearRecord(secretKey);
  const removedByKey = new Map(rec.removals.map((r) => [r.key, r]));
  const addCount = rec.adds.length;
  const remCount = rec.removals.length;
  const coinCount = rec.coins.length;
  const secretCoinDelta = rec.coins.reduce((s, c) => s + (Math.trunc(+c.deltaPennies || 0)), 0);
  const totalPending = addCount + remCount + coinCount;
  const hasPending = totalPending > 0;
  const pendingSummary = [
    addCount ? `+${addCount}` : "",
    remCount ? `−${remCount}` : "",
    secretCoinDelta !== 0 ? `${secretCoinDelta > 0 ? "+" : "−"}${fmtMoney(Math.abs(secretCoinDelta))}` : (coinCount ? `${coinCount} coin` : ""),
  ].filter(Boolean).join(" · ");
  const inp = gmUi.gearInputs[slotId] || { name: "", enc: "", loc: "Carried", note: "", removeReason: "", coinGC: "", coinSS: "", coinDD: "", coinNote: "" };
  const activeLoc = storageLocs.includes(inp.loc) ? inp.loc : "Carried";
  const visPurse = purseTotal(st);
  const truePurse = visPurse + secretCoinDelta;
  const purseTxt = fmtMoney(visPurse);
  const truePurseTxt = fmtMoney(truePurse);
  const encOver = personTotal > D.enc;
  const encNear = !encOver && personTotal === D.enc && D.enc > 0;
  const encPct = D.enc > 0 ? Math.min(100, Math.round((personTotal / D.enc) * 100)) : (personTotal > 0 ? 100 : 0);

  const { wornGroups, carriedGroups, wornEnc, carriedEnc } = partitionSheetTrappings(st, items, containers, { stack: false, hideCombat: false });

  const renderGmItemRow = (it, { showWornDisc = false } = {}) => {
    const staged = removedByKey.get(it.key);
    const note = itemNoteOf(st, it.key).trim();
    const rawEnc = itemEnc(it);
    const effEnc = showWornDisc ? trappingEffectiveEnc(it, "Worn") : rawEnc;
    const arg = `${slotId}|${encodeURIComponent(it.key)}`;
    return `<li class="trap-row gm-trap-row${staged ? " is-secret-removed" : ""}">
      <span class="trap-item-name">
        <b class="gm-gear-item-name">${esc(it.name)}</b>${showWornDisc && rawEnc > 0 ? ` <span class="muted">(−1)</span>` : ""}
        ${staged ? ` <span class="tag gm-secret-tag">Secret Remove${staged.reason ? `: ${esc(staged.reason)}` : ""}</span>` : ""}
        ${note ? `<div class="item-note-text small muted">${esc(note)}</div>` : ""}
      </span>
      <span class="trap-item-right">
        <span class="trap-enc-val tabular-nums">${effEnc} Enc</span>
        ${staged ? btn("gmGearToggleRemove", "↺ Undo", arg, "sm") : btn("gmGearToggleRemove", "− Secret", arg, "sm")}
      </span>
    </li>`;
  };

  const renderGmLocCard = (loc, groups, locEnc) => {
    const isWorn = loc === "Worn";
    const sub = isWorn ? "Armour, clothing &amp; worn bags (−1 Enc each)" : "Weapons, belt &amp; handheld gear";
    const emptyMsg = isWorn ? "Nothing worn." : "Nothing carried loose.";
    const bodyHtml = groups.length
      ? groups.map((g) => `<div class="trap-cat-group">
          <div class="trap-cat-head"><span>${esc(g.cat)}</span><span class="muted">${g.enc} Enc</span></div>
          <ul class="trap-list">${g.rawItems.map((it) => renderGmItemRow(it, { showWornDisc: isWorn })).join("")}</ul>
        </div>`).join("")
      : `<p class="container-items-empty small muted">${emptyMsg}</p>`;
    return `<figure class="container-card loc-card ${isWorn ? "loc-worn" : "loc-carried"}">
      ${personLocArtSvg(loc)}
      <figcaption class="container-caption">
        <div class="container-head"><b>${esc(loc)}</b> <span class="container-cap">${locEnc} Enc</span></div>
        <div class="muted small">${sub}</div>
        ${bodyHtml}
      </figcaption>
    </figure>`;
  };

  const renderGmContainerCard = (c) => {
    const over = c.used > c.capacity;
    const ownEff = Math.max(0, c.ownEnc - (c.loc === "Worn" ? 1 : 0));
    const listHtml = c.items.length
      ? `<ul class="trap-list gm-bag-list">${c.items.map((it) => renderGmItemRow(it, { showWornDisc: false })).join("")}</ul>`
      : `<p class="container-items-empty small muted">Empty</p>`;
    return `<figure class="container-card${over ? " container-over" : ""}">
      ${containerArtSvg(c)}
      <figcaption class="container-caption">
        <div class="container-head"><b>${esc(c.label)}</b> <span class="container-cap ${over ? "warn" : ""}">${c.used}/${c.capacity} Enc</span></div>
        <div class="muted small">${esc(c.loc)} · Own Enc: ${ownEff}</div>
        ${containerCapBarHtml(c)}
        ${listHtml}
      </figcaption>
    </figure>`;
  };

  const containersPanel = containers.length
    ? `<div class="trappings-containers-art" aria-label="Containers in use">
        <div class="trap-panel-head"><b>Containers &amp; Bags</b><span class="small muted">Stowed items use bag capacity</span></div>
        ${containers.map(renderGmContainerCard).join("")}
      </div>`
    : "";

  const pendingAddsHtml = rec.adds.map((a, idx) => `<div class="gm-gear-pending-row is-add">
    <div class="gm-gear-pending-info small">
      <span class="tag gm-gear-add-tag">+ Add</span>
      <b>${esc(a.name)}</b>
      <span class="muted">· ${esc(a.enc)} Enc · ${esc(a.loc || "Carried")}</span>
      ${a.note ? `<span class="muted"> — ${esc(a.note)}</span>` : ""}
    </div>
    ${btn("gmGearRemovePendingAdd", "×", `${encodeURIComponent(secretKey)}|${idx}`, "sm")}
  </div>`).join("");

  const pendingRemsHtml = rec.removals.map((r) => `<div class="gm-gear-pending-row is-rem">
    <div class="gm-gear-pending-info small">
      <span class="tag gm-gear-rem-tag">− Remove</span>
      <b>${esc(r.name)}</b>
      ${r.reason ? `<span class="muted"> — ${esc(r.reason)}</span>` : ""}
    </div>
    ${btn("gmGearToggleRemove", "↺", `${slotId}|${encodeURIComponent(r.key)}`, "sm")}
  </div>`).join("");

  const pendingCoinsHtml = rec.coins.map((c, idx) => {
    const dp = Math.trunc(+c.deltaPennies || 0);
    const isAdd = dp >= 0;
    return `<div class="gm-gear-pending-row ${isAdd ? "is-add" : "is-rem"}">
      <div class="gm-gear-pending-info small">
        <span class="tag ${isAdd ? "gm-gear-add-tag" : "gm-gear-rem-tag"}">${isAdd ? "+ Coins" : "− Coins"}</span>
        <b class="tabular-nums">${isAdd ? "+" : "−"}${esc(fmtMoney(Math.abs(dp)))}</b>
        ${c.note ? `<span class="muted"> — ${esc(c.note)}</span>` : ""}
      </div>
      ${btn("gmGearRemovePendingCoin", "×", `${encodeURIComponent(secretKey)}|${idx}`, "sm")}
    </div>`;
  }).join("");

  const gmRemovedEntries = (st.discardedLog || [])
    .map((e, idx) => ({ e, idx }))
    .filter(({ e }) => e && e.removedByGm);
  const hasPendingRestore = gmRemovedEntries.some(({ e }) => e.restoreRequest?.status === "pending");
  const showCardMulti = gmRemovedEntries.length >= 2;
  const cardSelEntries = showCardMulti ? gmRemovedEntries.filter(({ idx }) => !!gmUi.gmCardRestoreSel?.[`${slotId}|${idx}`]) : [];
  const cardSelIdxs = cardSelEntries.map(({ idx }) => idx);
  const cardSelPendingIdxs = cardSelEntries.filter(({ e }) => e.restoreRequest?.status === "pending").map(({ idx }) => idx);
  const cardAllSel = showCardMulti && cardSelIdxs.length === gmRemovedEntries.length;
  const gmRemovedBatchBar = showCardMulti ? `<div class="gm-removed-batch-bar">
    <button type="button" class="chip-btn sm${cardAllSel ? " active" : ""}" data-act="gmSelectAllCardRestore" data-arg="${esc(slotId)}">${cardAllSel ? `✓ All selected (${gmRemovedEntries.length})` : `Select all (${gmRemovedEntries.length})`}</button>
    ${cardSelIdxs.length ? `<div class="gm-unlock-req-ctl">
      ${btn("gmApproveRestoreBatch", `↺ Restore Selected (${cardSelIdxs.length})`, `${slotId}|${cardSelIdxs.join(",")}`, "sm primary")}
      ${cardSelPendingIdxs.length ? btn("gmDenyRestoreBatch", `✕ Deny Selected (${cardSelPendingIdxs.length})`, `${slotId}|${cardSelPendingIdxs.join(",")}`, "sm") : ""}
    </div>` : ""}
  </div>` : "";
  const gmRemovedHtml = gmRemovedEntries.length ? `<details class="gm-removed-log-box"${gmBoxOpenAttr(`remLog:${slotId}`, hasPendingRestore)}>
    <summary class="small"><b>GM-Removed Items (${gmRemovedEntries.length})</b>${hasPendingRestore ? ` <span class="tag slb-req-tag">⏳ Restore Requested</span>` : ""}</summary>
    ${gmRemovedBatchBar}
    <div class="gm-removed-list">${gmRemovedEntries.map(({ e, idx }) => {
      const req = e.restoreRequest;
      const isPending = req?.status === "pending";
      const arg = `${slotId}|${idx}`;
      const isChecked = showCardMulti && !!gmUi.gmCardRestoreSel?.[arg];
      const infoInner = `<div class="gm-removed-info small">
          <b>${esc(e.name)}</b>${e.storageLoc ? ` <span class="muted">(${esc(e.storageLoc)})</span>` : ""}
          ${e.gmReason ? `<div class="muted">Removed: ${esc(e.gmReason)}</div>` : ""}
          ${isPending ? `<div class="gm-removed-req-line"><b>⏳ Player requested restore:</b> “${esc(req.reason || "")}”</div>` : ""}
        </div>`;
      return `<div class="gm-removed-row${isPending ? " has-req" : ""}${isChecked ? " is-selected" : ""}">
        ${showCardMulti ? `<label class="gm-removed-check"><input type="checkbox" data-act="gmToggleCardRestoreItem" data-arg="${esc(arg)}"${isChecked ? " checked" : ""}>${infoInner}</label>` : infoInner}
        <div class="gm-unlock-req-ctl">
          ${btn("gmApproveRestoreGear", isPending ? "✓ Approve & Restore" : "↺ Restore", arg, isPending ? "sm primary" : "sm")}
          ${isPending ? btn("gmDenyRestoreGear", "✕ Deny", arg, "sm") : ""}
        </div>
      </div>`;
    }).join("")}</div>
  </details>` : "";

  return gmCharCardWrap(
    "gear",
    slotId,
    `gm-combat-card gm-gear-card${hasPending ? " has-secret" : ""}`,
    {
      portrait: renderPortraitThumb(st, "gm", { placeholder: true }),
      titleHtml: `${esc(st.name || "Unnamed")}${slot.playerLabel ? ` <span class="tag">${esc(slot.playerLabel)}</span>` : ""}`,
      subHtml: esc(D.career ? D.career.name : "No career"),
      actionsHtml: `<div class="gm-combat-badges">
        ${hasPendingRestore ? `<span class="tag gm-lock-pill req">⏳ Restore Req</span>` : ""}
        ${hasPending ? `<span class="gm-tb-pill is-secret">${esc(pendingSummary)} secret</span>` : ""}
        <span class="gm-tb-pill${secretCoinDelta !== 0 ? " is-secret" : ""}">Purse <b>${esc(secretCoinDelta !== 0 ? truePurseTxt : purseTxt)}</b></span>
        <span class="gm-tb-pill">Enc <b class="${encOver ? "warn" : ""}">${personTotal}/${D.enc}</b></span>
        <span class="gm-tb-pill"><b>${items.length}</b> items</span>
      </div>`,
    },
    `<div class="trap-enc-wrap" style="margin:0">
      <div class="trap-enc-head small">
        <span><b>Enc on person:</b> <span class="${encOver ? "warn" : ""}">${personTotal} / ${D.enc}</span> <span class="muted">(Worn −1 Enc)</span></span>
        <span><b>Visible Purse:</b> ${esc(purseTxt)}${secretCoinDelta !== 0 ? ` · <span class="gm-secret-badge tabular-nums">Secret Purse: <b>${esc(truePurseTxt)}</b></span>` : ""}</span>
      </div>
      <div class="trap-enc-bar" role="progressbar" aria-valuenow="${personTotal}" aria-valuemin="0" aria-valuemax="${D.enc}">
        <div class="trap-enc-fill ${encOver ? "over" : encNear ? "near" : ""}" style="width:${encPct}%"></div>
      </div>
    </div>
    ${hasPending ? `<div class="gm-secret-gear-box">
      <div class="gm-gear-pending-head">
        <span class="gm-sec-lbl" style="margin:0">Pending Secret Changes (${totalPending})</span>
        <div class="gm-secret-reveal">
          ${btn("gmRevealGear", "Reveal / Sync to Player", slotId, "sm primary")}
          ${btn("gmClearGear", "Discard All", encodeURIComponent(secretKey), "sm")}
        </div>
      </div>
      <div class="gm-gear-pending-list">${pendingAddsHtml}${pendingRemsHtml}${pendingCoinsHtml}</div>
    </div>` : ""}
    <div class="gm-gear-toolbar">
      <div class="gm-gear-add-bar">
        <input type="text" class="gm-gear-name-in" list="dl-gm-gear-catalog" data-gm-gear-f="${esc(slotId)}|name" value="${esc(inp.name)}" placeholder="Add secret item (catalog or custom)…">
        <input type="number" class="num" min="0" max="99" step="any" inputmode="decimal" data-gm-gear-f="${esc(slotId)}|enc" value="${esc(inp.enc)}" placeholder="Enc">
        <select data-gm-gear-f="${esc(slotId)}|loc" aria-label="Storage location">${storageLocs.map((l) => opt(l, l, activeLoc === l)).join("")}</select>
        <input type="text" class="gm-gear-note-in" data-gm-gear-f="${esc(slotId)}|note" value="${esc(inp.note)}" placeholder="Secret note (optional)…">
        ${btn("gmGearAddSecret", "+ Add Secret", slotId, "sm primary")}
      </div>
      <div class="gm-gear-coin-bar">
        <span class="small muted gm-coin-lbl">${ico("purse")} Coins:</span>
        <label class="gm-coin-field"><span>GC</span><input type="number" step="1" inputmode="numeric" pattern="[0-9]*" class="num" min="0" max="999999" data-gm-gear-f="${esc(slotId)}|coinGC" value="${esc(inp.coinGC)}" placeholder="0"></label>
        <label class="gm-coin-field"><span>s</span><input type="number" step="1" inputmode="numeric" pattern="[0-9]*" class="num" min="0" max="999999" data-gm-gear-f="${esc(slotId)}|coinSS" value="${esc(inp.coinSS)}" placeholder="0"></label>
        <label class="gm-coin-field"><span>d</span><input type="number" step="1" inputmode="numeric" pattern="[0-9]*" class="num" min="0" max="999999" data-gm-gear-f="${esc(slotId)}|coinDD" value="${esc(inp.coinDD)}" placeholder="0"></label>
        <input type="text" class="gm-gear-coin-note" data-gm-gear-f="${esc(slotId)}|coinNote" value="${esc(inp.coinNote)}" placeholder="Coin note (e.g. pickpocketed, bounty)…">
        <label class="chk small gm-debt-chk" title="Allow deducting more coins than the character currently holds"><input type="checkbox" data-gm-gear-f="${esc(slotId)}|allowDebt"${inp.allowDebt ? " checked" : ""}> Allow debt</label>
        <div class="gm-coin-btns">
          ${btn("gmGearCoinSecret", "+ Coins", `${slotId}|add`, "sm")}
          ${btn("gmGearCoinSecret", "− Coins", `${slotId}|sub`, "sm")}
        </div>
      </div>
      <div class="gm-gear-rem-bar">
        <span class="small muted">Removal reason <span class="warn">(required)</span> <span class="muted">· shown to player on reveal:</span></span>
        <input type="text" class="gm-gear-rem-reason" data-gm-gear-f="${esc(slotId)}|removeReason" value="${esc(inp.removeReason)}" placeholder="Reason for removing item (required, e.g. Pickpocketed in market)…">
      </div>
    </div>
    <div class="trappings-hybrid${containers.length ? "" : " no-containers"}">
      <div class="trap-person-panel trap-loc-stack">
        ${renderGmLocCard("Worn", wornGroups, wornEnc)}
        ${renderGmLocCard("Carried", carriedGroups, carriedEnc)}
      </div>
      ${containersPanel}
    </div>
    ${gmRemovedHtml}`
  );
}
function renderGmHouseRulesBox(cmp, { compact = false } = {}) {
  if (!cmp) return "";
  const on = !!cmp.allowIndividualAdv;
  if (compact) {
    return `<div class="box gm-house-rule-strip">
      <div class="gm-house-rule-info">
        <b>Appendix II — +1 Individual Advances</b>
        <span class="tag${on ? " owned" : ""}">${on ? "Enabled" : "Standard +5"}</span>
        <span class="small muted">Allows players to buy +1 Characteristics &amp; Skills (1/5 XP cost, tick every 5).</span>
      </div>
      ${btn("gmToggleIndividualAdv", gmUi.ruleBusy ? "Saving…" : (on ? "Disable (+5 only)" : "Enable +1 Mode"), cmp.id, on ? "sm" : "sm primary", gmUi.ruleBusy)}
    </div>`;
  }
  return `<div class="box">
    <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:6px">
      <h3 style="margin:0">Campaign House Rules</h3>
      <span class="tag${on ? " owned" : ""}">${on ? "+1 Individual Enabled" : "Standard +5 Only"}</span>
    </div>
    <div class="gm-house-rule-row">
      <div class="grow">
        <b>Allow +1 Individual Advances (Appendix II)</b>
        <p class="small muted" style="margin:3px 0 0">Lets players buy +1 Characteristic and Skill advances at 1/5 XP cost (Career tick awarded every 5 points). Per Appendix II, players must finish partial advances to a multiple of 5 before switching back to +5 mode.</p>
      </div>
      ${btn("gmToggleIndividualAdv", gmUi.ruleBusy ? "Saving…" : (on ? "Disable (+5 only)" : "Enable +1 Mode"), cmp.id, on ? "sm" : "sm primary", gmUi.ruleBusy)}
    </div>
  </div>`;
}
function renderGmVaultsManager(party) {
  const rows = party.length
    ? party.map((p, idx) => {
      const { slot, st, D } = p;
      const lock = st ? gmSlotLockState(p) : null;
      const charInfo = st
        ? `<span class="small"><b>${esc(st.name || "Unnamed")}</b> · ${esc(D?.career ? D.career.name : "No career")} ${renderGmLockPill(lock)}</span>`
        : `<span class="small muted">${slot.error ? esc(slot.error) : "No character linked yet"}</span>`;
      const stat = slot.status === "error"
        ? `<span class="warn small">${esc(slot.error)}</span>`
        : `<span class="ok small">Synced${slot.lastSync ? ` (${esc(fmtShortTime(slot.lastSync))})` : ""}</span>`;
      const lockBtn = st
        ? (lock.locked ? btn("gmUnlockSetup", `${ico("unlock")} Unlock`, slot.slotId, "sm") : btn("gmLockSetup", `${ico("lock")} Lock`, slot.slotId, "sm"))
        : "";
      return `<div class="gm-vault-row">
        <div class="gm-vault-meta">
          <span class="tag">#${idx + 1}</span>
          <b>${esc(slot.playerLabel || "Player")}</b>
          ${stat}
        </div>
        <div class="gm-vault-ctl">
          <div class="grow">${charInfo}</div>
          ${lockBtn}
          ${btn("gmMoveVault", "↑", `${slot.slotId}|-1`, "sm", idx === 0)}
          ${btn("gmMoveVault", "↓", `${slot.slotId}|1`, "sm", idx === party.length - 1)}
          ${btn("gmRemoveVault", "Remove", slot.slotId, "sm")}
        </div>
      </div>`;
    }).join("")
    : `<p class="small muted">No players have joined this campaign yet. Share the Invite Code above with your players.</p>`;
  const cmp = getActiveGmCampaign();
  const user = getAuthUser();
  const hasActiveChars = party.some((p) => p.st);
  const allJoinReqs = Array.isArray(cmp?.joinRequests) ? cmp.joinRequests : [];
  const deniedJoins = allJoinReqs.filter((r) => r.status === "denied");
  const archives = Array.isArray(cmp?.archives) ? cmp.archives : [];
  const deniedJoinsBox = deniedJoins.length ? `<details class="box gm-denied-joins-box"${gmBoxOpenAttr(`deniedJoins:${cmp?.id || "cmp"}`, false)}>
    <summary class="small muted"><b>Declined Join Requests (${deniedJoins.length})</b> — Blocked from re-requesting until cleared</summary>
    <div class="gm-vault-list" style="margin-top:8px">
      ${deniedJoins.map((r) => `<div class="gm-vault-row">
        <div class="gm-vault-ctl">
          <div class="grow small"><b>${esc(r.playerLabel || "Player")}</b> · ${esc(r.charName || "Unnamed")}${r.deniedReason ? ` <span class="muted">— “${esc(r.deniedReason)}”</span>` : ""}</div>
          ${btn("gmClearJoinReq", "Allow Retry", r.uid, "sm")}
        </div>
      </div>`).join("")}
    </div>
  </details>` : "";
  return `${renderGmInviteBanner()}
    <div class="box">
      <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:6px">
        <h3 style="margin:0">Joined Players (${party.length})</h3>
        ${hasActiveChars ? `<div class="row" style="gap:6px">${btn("gmLockAllSetup", `${ico("lock")} Lock All Setup`, "", "sm")}${btn("gmUnlockAllSetup", `${ico("unlock")} Unlock All`, "", "sm")}</div>` : ""}
      </div>
      <p class="small muted">Completed characters auto-lock setup on join. Use <b>↑</b> / <b>↓</b> to set display order across GM tabs.</p>
      <div class="gm-vault-list">${rows}</div>
    </div>
    ${renderGmArchivesSection(archives, cmp)}
    ${deniedJoinsBox}
    ${renderGmHouseRulesBox(cmp)}
    <div class="box">
      <h3>Campaign &amp; Account${cmp ? ` — ${esc(cmp.name)}` : ""}</h3>
      <p class="small muted">Private to <b>${esc(user?.email || user?.displayName || "your account")}</b>. Deleting a campaign never deletes players' own characters.</p>
      <div class="row">
        ${btn("gmOpenSwitcher", "⇄ Switch / Create Campaign", "", "sm")}
      </div>
      <details class="danger-zone"${gmBoxOpenAttr(`dangerZone:${cmp?.id || "cmp"}`, false)}>
        <summary class="danger-zone-summary">⚠ Danger Zone (Delete Campaign &amp; Sign Out)</summary>
        <div class="danger-zone-body">
          <p class="small muted" style="margin:0 0 8px">Irreversible campaign removal or signing out of your GM session.</p>
          <div class="row" style="gap:8px">
            ${cmp ? btn("gmDeleteCampaign", "Delete Campaign", cmp.id, "sm danger-btn") : ""}
            ${btn("authSignOut", "Sign Out", "", "sm danger-btn")}
          </div>
        </div>
      </details>
    </div>`;
}
function viewGmApp() {
  const cmp = getActiveGmCampaign();
  const party = gmPartyRows();
  const activeParty = party.filter((p) => p.st && p.D);
  const inspecting = !!(gmUi.inspectSlotId || gmUi.inspectArchiveCharId);
  const hasCardGrid = ["overview", "xp", "combat", "corruption", "gear"].includes(gmUi.tab) && activeParty.length > 0 && !inspecting;
  const allMin = hasCardGrid && activeParty.every((p) => !!gmUi.collapsedCards[`${gmUi.tab}:${p.slotId}`]);
  const pendingUnlocks = activeParty.filter((p) => p.slot?.unlockRequest?.status === "pending");
  const pendingJoins = (cmp?.joinRequests || []).filter((r) => r.status === "pending");
  const archives = Array.isArray(cmp?.archives) ? cmp.archives : [];
  const pendingRestoreReqs = [];
  activeParty.forEach((p) => {
    (p.st.discardedLog || []).forEach((e, idx) => {
      if (e && e.removedByGm && e.restoreRequest?.status === "pending") {
        pendingRestoreReqs.push({ p, idx, entry: e });
      }
    });
  });
  const pendingSecretGearCount = activeParty.reduce((sum, p) => {
    const r = getGmGearRecord(p.secretKey);
    return sum + r.adds.length + r.removals.length + r.coins.length;
  }, 0) + pendingRestoreReqs.length;
  const joinAlertBar = pendingJoins.length && !inspecting ? `<div class="box gm-unlock-alert">
    <div class="gm-unlock-alert-head"><b>⏳ Campaign Join Requests (${pendingJoins.length})</b></div>
    ${pendingJoins.map((r) => {
      const cMeta = [r.charSpecies, r.charCareer].filter(Boolean).join(" ");
      return `<div class="gm-unlock-alert-row">
        <div class="grow small"><b>${esc(r.playerLabel || "Player")}</b> · <b>${esc(r.charName || "Unnamed")}</b>${cMeta ? ` <span class="muted">(${esc(cMeta)})</span>` : ""}${r.note ? ` — “${esc(r.note)}”` : ""}</div>
        <div class="gm-unlock-req-ctl">
          ${btn("gmApproveJoinReq", "✓ Approve", r.uid, "sm primary")}
          ${btn("gmDenyJoinReq", "✕ Decline", r.uid, "sm")}
        </div>
      </div>`;
    }).join("")}
  </div>` : "";
  const unlockAlertBar = pendingUnlocks.length && !inspecting ? `<div class="box gm-unlock-alert">
    <div class="gm-unlock-alert-head"><b>⏳ Setup Unlock Requests (${pendingUnlocks.length})</b></div>
    ${pendingUnlocks.map((p) => `<div class="gm-unlock-alert-row">
      <div class="grow small"><b>${esc(p.st.name || "Unnamed")}</b>${p.slot.playerLabel ? ` <span class="muted">(${esc(p.slot.playerLabel)})</span>` : ""}: “${esc(p.slot.unlockRequest.reason || "")}”</div>
      <div class="gm-unlock-req-ctl">
        ${btn("gmApproveUnlock", "✓ Approve & Unlock", p.slotId, "sm primary")}
        ${btn("gmDenyUnlock", "✕ Deny", p.slotId, "sm")}
      </div>
    </div>`).join("")}
  </div>` : "";
  const restoreReqGroups = [];
  const restoreReqGroupMap = new Map();
  pendingRestoreReqs.forEach(({ p, idx, entry }) => {
    const reason = String(entry.restoreRequest?.reason || "").trim();
    const gKey = `${p.slotId}||${reason}`;
    let grp = restoreReqGroupMap.get(gKey);
    if (!grp) {
      grp = { key: gKey, p, reason, items: [] };
      restoreReqGroupMap.set(gKey, grp);
      restoreReqGroups.push(grp);
    }
    grp.items.push({ idx, entry });
  });
  const restoreAlertBar = pendingRestoreReqs.length && !inspecting ? `<div class="box gm-unlock-alert">
    <div class="gm-unlock-alert-head"><b>⏳ Item Restore Requests (${pendingRestoreReqs.length})</b></div>
    ${restoreReqGroups.map((grp) => {
      const { p, reason, items } = grp;
      if (items.length === 1) {
        const { idx, entry } = items[0];
        return `<div class="gm-unlock-alert-row">
          <div class="grow small"><b>${esc(p.st.name || "Unnamed")}</b>${p.slot.playerLabel ? ` <span class="muted">(${esc(p.slot.playerLabel)})</span>` : ""} · <b>${esc(entry.name)}</b>: “${esc(reason)}”</div>
          <div class="gm-unlock-req-ctl">
            ${btn("gmApproveRestoreGear", "✓ Approve & Restore", `${p.slotId}|${idx}`, "sm primary")}
            ${btn("gmDenyRestoreGear", "✕ Deny", `${p.slotId}|${idx}`, "sm")}
          </div>
        </div>`;
      }
      const selIdxs = items.filter(({ idx }) => !gmUi.gmRestoreExclude?.[`${p.slotId}|${idx}`]).map(({ idx }) => idx);
      const batchArg = `${p.slotId}|${selIdxs.join(",")}`;
      const pillsHtml = items.map(({ idx, entry }) => {
        const k = `${p.slotId}|${idx}`;
        const on = !gmUi.gmRestoreExclude?.[k];
        const tip = entry.gmReason ? `Removed: ${entry.gmReason}` : entry.name;
        return `<label class="gm-restore-pill${on ? " on" : ""}" title="${esc(tip)}">
          <input type="checkbox" data-act="gmToggleRestoreReqItem" data-arg="${esc(k)}"${on ? " checked" : ""}>
          <span>${esc(entry.name)}</span>
        </label>`;
      }).join("");
      return `<div class="gm-unlock-alert-row is-batch">
        <div class="gm-restore-batch-head small"><b>${esc(p.st.name || "Unnamed")}</b>${p.slot.playerLabel ? ` <span class="muted">(${esc(p.slot.playerLabel)})</span>` : ""} · “${esc(reason)}”</div>
        <div class="gm-restore-batch-body">
          <div class="gm-restore-pills">${pillsHtml}</div>
          <div class="gm-unlock-req-ctl">
            ${btn("gmApproveRestoreBatch", `✓ Approve Selected (${selIdxs.length})`, batchArg, "sm primary", selIdxs.length === 0)}
            ${btn("gmDenyRestoreBatch", "✕ Deny Selected", batchArg, "sm", selIdxs.length === 0)}
          </div>
        </div>
      </div>`;
    }).join("")}
  </div>` : "";
  const topBar = `<div class="gm-topbar box">
    <div class="gm-subtabs">
      <button type="button" class="chip-btn${gmUi.tab === "overview" ? " active" : ""}" data-act="gmTab" data-arg="overview">${ico("party")} Characters (${activeParty.length})${pendingUnlocks.length ? ` <span class="badge">${pendingUnlocks.length}</span>` : ""}</button>
      <button type="button" class="chip-btn${gmUi.tab === "party" ? " active" : ""}" data-act="gmTab" data-arg="party">${ico("stats")} Party Overview</button>
      <button type="button" class="chip-btn${gmUi.tab === "xp" ? " active" : ""}" data-act="gmTab" data-arg="xp">${ico("xp")} XP &amp; Audit</button>
      <button type="button" class="chip-btn${gmUi.tab === "combat" ? " active" : ""}" data-act="gmTab" data-arg="combat">${ico("combat")} Combat &amp; Secret HP</button>
      <button type="button" class="chip-btn${gmUi.tab === "corruption" ? " active" : ""}" data-act="gmTab" data-arg="corruption">${ico("corruption")} Corruption</button>
      <button type="button" class="chip-btn${gmUi.tab === "gear" ? " active" : ""}" data-act="gmTab" data-arg="gear">${ico("gear")} Gear${pendingSecretGearCount ? ` <span class="badge">${pendingSecretGearCount}</span>` : ""}</button>
      <button type="button" class="chip-btn${gmUi.tab === "vaults" ? " active" : ""}" data-act="gmTab" data-arg="vaults">${ico("invite")} Players &amp; Invite (${party.length})${pendingJoins.length ? ` <span class="badge">${pendingJoins.length}</span>` : ""}</button>
    </div>
    <div class="gm-sync-row">
      ${gmUi.tab === "overview" && !inspecting ? btn("gmOpenSwitcher", "← Campaigns", "", "sm gm-back-cmp-btn") : ""}
      ${hasCardGrid ? btn("gmToggleAllCards", allMin ? "▾ Expand All" : "▸ Minimize All", gmUi.tab, "sm") : ""}
      ${btn("gmSyncNow", "↻ Sync Party", "", "sm primary")}
    </div>
  </div>${joinAlertBar}${unlockAlertBar}${restoreAlertBar}`;
  if (gmUi.inspectArchiveCharId) {
    const arc = archives.find((a) => a.charId === gmUi.inspectArchiveCharId);
    if (arc) return `<h1>GM View — Archived Sheet</h1>${topBar}${renderGmInspectArchiveSheet(arc, cmp)}`;
    gmUi.inspectArchiveCharId = null;
  }
  if (gmUi.inspectSlotId) {
    const target = activeParty.find((p) => p.slotId === gmUi.inspectSlotId);
    if (target) return `<h1>GM View — Character Sheet</h1>${topBar}${renderGmInspectSheet(target)}`;
    gmUi.inspectSlotId = null;
  }
  if (gmUi.tab === "vaults") {
    return `<h1>GM View — Players &amp; Invite</h1>${topBar}${renderGmVaultsManager(party)}`;
  }
  if (!party.length) {
    if (gmUi.tab === "combat") {
      return renderGmCombatTab([], topBar);
    }
    const emptyTitles = {
      overview: "GM View — Characters",
      party: "GM View — Party Overview",
      xp: "GM View — XP &amp; Audit",
      combat: "GM View — Combat",
      corruption: "GM View — Corruption &amp; Mutations",
      gear: "GM View — Gear &amp; Secret Items",
      vaults: "GM View — Players &amp; Invite",
    };
    const emptyCopy = {
      overview: "No player characters have joined yet — share the invite code so players can link their sheets here.",
      party: "Party skill rankings and shared ambitions will appear here once players join with their characters.",
      xp: "Award session XP and inspect every player's advancement audit log once characters join your campaign.",
      corruption: "Track secret Corruption points, sources, and Mutations privately once players join the campaign.",
      gear: "Inspect party gear, stage secret loot or pickpocketing, and split coins once characters join the campaign.",
    };
    const heading = emptyTitles[gmUi.tab] || "GM View";
    return `<h1>${heading}</h1>${topBar}
      <div class="box gm-empty-state">
        <p style="margin-top:0"><b>No characters yet</b> — ${emptyCopy[gmUi.tab] || "share the campaign invite code with your players to start building the party."}</p>
        <div class="row" style="gap:8px;margin-bottom:0">
          ${btn("gmTab", "Open Players & Invite →", "vaults", "primary")}
          ${btn("gmCopyInvite", "Copy Invite Code", "", "sm")}
        </div>
      </div>
      ${renderGmArchivesSection(archives, cmp, { collapsible: true })}`;
  }
  if (gmUi.tab === "party") {
    return `<h1>GM View — Party Overview</h1>${topBar}${renderGmPartyOverviewTab(activeParty)}`;
  }
  if (gmUi.tab === "combat") {
    return renderGmCombatTab(activeParty, topBar);
  }
  if (gmUi.tab === "corruption") {
    return `<h1>GM View — Corruption &amp; Mutations</h1>${topBar}
      <p class="small muted">Track hidden Corruption points, sources, and Mutations privately in GM mode. Players' sheets remain unchanged until you click <b>Reveal / Sync to Player</b>.</p>
      ${activeParty.length ? `<div class="gm-combat-grid">${activeParty.map(renderGmCorruptionCard).join("")}</div>` : `<div class="box"><p class="muted">No characters loaded from joined players yet. Click <b>↻ Sync Party</b>.</p></div>`}`;
  }
  if (gmUi.tab === "gear") {
    const catalogOpts = [...new Set(gearIndex().map((g) => g.name))].sort().map((n) => `<option value="${esc(n)}">`).join("");
    const pl = gmUi.partyLoot || { gc: "", ss: "", dd: "", note: "", splitEqually: true };
    const totalPendingPartyGear = activeParty.reduce((sum, p) => {
      const r = getGmGearRecord(p.secretKey);
      return sum + r.adds.length + r.removals.length + r.coins.length;
    }, 0);
    const partyLootBar = activeParty.length ? `<details class="box gm-collapse-box gm-party-loot-bar" data-gm-card="box:party-loot"${!gmUi.collapsedCards["box:party-loot"] ? " open" : ""}>
      <summary class="gm-collapse-summary"><span class="gm-xp-award-head"><b>${ico("purse")} Award Party Coins / Split Loot</b> <span class="small muted">Stage coins for all ${activeParty.length} character${activeParty.length === 1 ? "" : "s"} &amp; reveal in one tap.</span></span></summary>
      <div class="gm-collapse-body gm-party-loot-form">
        <div class="gm-gear-coin-bar" style="border-top:0;padding-top:0">
          <label class="gm-coin-field"><span>GC</span><input type="number" step="1" inputmode="numeric" pattern="[0-9]*" class="num" min="0" max="999999" data-gm-loot="gc" value="${esc(pl.gc)}" placeholder="0"></label>
          <label class="gm-coin-field"><span>s</span><input type="number" step="1" inputmode="numeric" pattern="[0-9]*" class="num" min="0" max="999999" data-gm-loot="ss" value="${esc(pl.ss)}" placeholder="0"></label>
          <label class="gm-coin-field"><span>d</span><input type="number" step="1" inputmode="numeric" pattern="[0-9]*" class="num" min="0" max="999999" data-gm-loot="dd" value="${esc(pl.dd)}" placeholder="0"></label>
          <input type="text" class="gm-gear-coin-note" data-gm-loot="note" value="${esc(pl.note)}" placeholder="Loot / reward note (e.g. Bandit chest)…">
        </div>
        <div class="gm-party-loot-actions">
          <label class="chk small" style="margin:0"><input type="checkbox" data-gm-loot="splitEqually"${pl.splitEqually !== false ? " checked" : ""}> Split equally across ${activeParty.length} PC${activeParty.length === 1 ? "" : "s"}</label>
          <div class="row" style="gap:6px">
            ${btn("gmGearStagePartyCoins", "+ Stage Coins", "", "sm")}
            ${btn("gmGearRevealAll", totalPendingPartyGear ? `Reveal All Pending (${totalPendingPartyGear})` : "Reveal All Pending", "", "sm primary", !totalPendingPartyGear)}
          </div>
        </div>
        <div class="gm-gear-add-bar gm-party-item-bar">
          <input type="text" class="gm-gear-name-in" list="dl-gm-gear-catalog" data-gm-loot="itemName" value="${esc(pl.itemName || "")}" placeholder="Give item to all ${activeParty.length} PCs (catalog or custom)…">
          <input type="number" class="num" min="0" max="99" step="any" inputmode="decimal" data-gm-loot="itemEnc" value="${esc(pl.itemEnc || "")}" placeholder="Enc">
          <input type="text" class="gm-gear-note-in" data-gm-loot="itemNote" value="${esc(pl.itemNote || "")}" placeholder="Item note (optional)…">
          ${btn("gmGearStagePartyItem", "+ Stage Item for Party", "", "sm")}
        </div>
      </div>
    </details>` : "";
    return `<h1>GM View — Gear &amp; Secret Items</h1>${topBar}
      <datalist id="dl-gm-gear-catalog">${catalogOpts}</datalist>
      ${partyLootBar}
      <p class="small muted">Inspect every character's Worn, Carried, and stowed items. Secretly add or remove items (e.g. pickpocketing, planted clues, hidden loot) — players cannot see changes until you click <b>Reveal / Sync to Player</b>.</p>
      ${activeParty.length ? `<div class="gm-gear-stack">${activeParty.map(renderGmGearCard).join("")}</div>` : `<div class="box"><p class="muted">No characters loaded from joined players yet. Click <b>↻ Sync Party</b>.</p></div>`}`;
  }
  if (gmUi.tab === "xp") {
    const targetOpts = `<option value="all"${gmUi.xpTarget === "all" ? " selected" : ""}>All Party (${activeParty.length})</option>`
      + activeParty.map((p) => `<option value="${esc(p.slotId)}"${gmUi.xpTarget === p.slotId ? " selected" : ""}>${esc(p.st.name || "Unnamed")}${p.slot.playerLabel ? ` (${esc(p.slot.playerLabel)})` : ""}</option>`).join("");
    const xpAwardOpen = !gmUi.collapsedCards["box:xp-award"];
    const xpAwardBar = activeParty.length ? `<details class="box gm-xp-award-bar gm-collapse-box" data-gm-card="box:xp-award"${xpAwardOpen ? " open" : ""}>
      <summary class="gm-collapse-summary"><span class="gm-xp-award-head"><b>Award Experience Points (XP)</b> <span class="small muted">Immediately pushes to each player's account &amp; audit log.</span></span></summary>
      <div class="row gm-collapse-body gm-xp-award-fields">
        <label class="gm-xp-recip-lbl">Recipient <select data-gm="xpTarget">${targetOpts}</select></label>
        <label class="gm-xp-amt-lbl">XP <input type="number" class="num" min="1" max="100000" step="5" inputmode="numeric" pattern="[0-9]*" data-gm="xpAmount" value="${esc(gmUi.xpAmount)}"></label>
        <label class="grow">Reason / Note <input type="text" data-gm="xpNote" value="${esc(gmUi.xpNote)}" placeholder="e.g. Session 4 — Jungle Ambush"></label>
        ${btn("gmAwardXp", gmUi.xpBusy ? "Awarding…" : "+ Award XP", "", "primary", gmUi.xpBusy)}
      </div>
    </details>` : "";
    return `<h1>GM View — XP &amp; Audit</h1>${topBar}${xpAwardBar}${renderGmHouseRulesBox(cmp, { compact: true })}
      ${activeParty.length ? `<div class="gm-grid">${activeParty.map(renderGmXpCard).join("")}</div>` : `<div class="box"><p class="muted">No characters loaded from joined players yet. Click <b>↻ Sync Party</b>.</p></div>`}`;
  }
  return `<h1>GM View — Characters</h1>${topBar}
    <div class="gm-grid">${party.map(renderGmOverviewCard).join("")}</div>
    ${renderGmArchivesSection(archives, cmp, { collapsible: true })}`;
}

/* ---------- render ---------- */
const VIEWS = { species: viewSpecies, appearance: viewAppearance, career: viewCareer, chars: viewChars, skills: viewSkills, talents: viewTalents,
  magic: viewMagic, gear: viewGear, background: viewBackground, sheet: viewSheet, advance: viewAdvance, modifiers: viewModifiers };
function magicStepOptional(st) {
  const M = magicProfile(st, derive(st));
  return !M.isCaster && !M.isPriest;
}
/* ---------- characters roster & cloud sync vault ---------- */
function fmtShortTime(ts) {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch { return ""; }
}
function maskVaultCode(code) {
  if (!code) return "";
  if (code.length <= 8) return "••••••••";
  return `${code.slice(0, 4)}••••${code.slice(-4)}`;
}
function vaultBadgeLabel() {
  const count = rosterEntries().length;
  const c = ico("cloud");
  if (!isSignedIn()) return `${c}<span class="vault-hdr-lbl"> Sign In</span> (${count})`;
  if (syncState.status === "syncing") return `${c}<span class="vault-hdr-lbl"> Syncing…</span> (${count})`;
  if (syncState.status === "conflict") return `${c}<span class="vault-hdr-lbl"> Conflict!</span> (${count})`;
  if (syncState.status === "offline") return `${c}<span class="vault-hdr-lbl"> Offline</span> (${count})`;
  if (syncState.status === "error") return `${c}<span class="vault-hdr-lbl"> Sync!</span> (${count})`;
  return `${c}<span class="vault-hdr-lbl"> Synced</span> (${count})`;
}
function renderVaultDrawer() {
  if (!syncState.drawerOpen) return "";
  const rawList = rosterEntries();
  if (!Array.isArray(syncState.frozenOrder)) {
    syncState.frozenOrder = rawList.map((c) => c.id);
  }
  const byId = new Map(rawList.map((c) => [c.id, c]));
  const frozenSet = new Set(syncState.frozenOrder);
  const newOnes = rawList.filter((c) => !frozenSet.has(c.id));
  const kept = syncState.frozenOrder.map((id) => byId.get(id)).filter(Boolean);
  const list = [...newOnes, ...kept];
  const atLimit = list.length >= MAX_CHARS_PER_ACCOUNT;
  const activeId = rosterActiveId();
  const user = getAuthUser();
  const joined = user ? loadPlayerJoinedCampaigns() : [];
  const pendingJoins = user ? loadPlayerPendingJoins() : [];
  const joinedByCmp = new Map(joined.map((j) => [j.campaignId, j]));
  const rowsHtml = list.map((c) => {
    const isCur = c.id === activeId;
    const meta = [c.species, c.career].filter(Boolean).join(" · ") || "New character";
    const time = fmtShortTime(c.updatedAt);
    const linkedCmp = c.campaignId ? joinedByCmp.get(c.campaignId) : null;
    return `<div class="vault-char-row${isCur ? " active" : ""}">
      <div class="vault-char-info">
        <div class="vault-char-name"><b title="${esc(c.name || "(Unnamed)")}">${esc(c.name || "(Unnamed)")}</b>${isCur ? ` <span class="tag active-tag">Active</span>` : ""}${linkedCmp ? ` <span class="tag gm-src-tag">🛡 ${esc(linkedCmp.name)}</span>` : ""}${c.dirty && user ? ` <span class="tag">Pending sync</span>` : ""}</div>
        <div class="small muted">${esc(meta)}${time ? ` · ${esc(time)}` : ""}</div>
      </div>
      <div class="vault-char-ctl">
        ${isCur ? "" : btn("rosterOpen", "Open", c.id, "sm primary")}
        ${btn("rosterDup", "Copy", c.id, "sm", atLimit)}
        ${btn("rosterDel", "Delete", c.id, "sm")}
      </div>
    </div>`;
  }).join("");
  const statusLine = syncState.status === "syncing"
    ? `<span class="small muted">Syncing with Firebase…</span>`
    : syncState.status === "conflict"
      ? `<span class="small warn">⚠ ${esc(syncState.message || "Sync conflict stashed — review above")}</span>`
      : syncState.status === "error"
      ? `<span class="small warn">${esc(syncState.message)}</span>`
      : syncState.status === "offline"
        ? `<span class="small warn">Offline — edits saved locally and will sync when back online.</span>`
        : user
          ? `<span class="small ok">Synced${syncState.lastSync ? ` (${esc(fmtShortTime(syncState.lastSync))})` : ""}</span>`
          : `<span class="small muted">Offline local mode — sign in to sync across devices &amp; join GM campaigns.</span>`;
  const joinedHtml = joined.length
    ? joined.map((j) => {
      const linkedSet = new Set(Array.isArray(j.charIds) ? j.charIds : (j.charId ? [j.charId] : []));
      const charChecks = list.map((c) => {
        const isIn = linkedSet.has(c.id);
        const busyKey = `${j.campaignId}|${c.id}`;
        const isBusy = syncState.busyCmpChar === busyKey;
        const otherCmp = !isIn && c.campaignId && c.campaignId !== j.campaignId ? joinedByCmp.get(c.campaignId) : null;
        return `<label class="chk small joined-char-chk">
          <input type="checkbox" data-act-change="playerToggleCmpChar" data-arg="${esc(busyKey)}" ${isIn ? "checked" : ""} ${isBusy ? "disabled" : ""}>
          <span><b>${esc(c.name || "(Unnamed)")}</b>${c.career ? ` <span class="muted">· ${esc(c.career)}</span>` : ""}${otherCmp ? ` <span class="tag">in ${esc(otherCmp.name)}</span>` : ""}${isBusy ? ` <span class="tag">Saving…</span>` : ""}</span>
        </label>`;
      }).join("");
      const partyCnt = Array.isArray(j.partyCards) ? j.partyCards.length : 0;
      return `<div class="joined-cmp-row">
        <div class="joined-cmp-head">
          <div><b>${esc(j.name)}</b>${j.gmName ? ` <span class="small muted">GM: ${esc(j.gmName)}</span>` : ""}</div>
          <div class="row" style="gap:5px">
            ${btn("openPartyModal", `${ico("users")} Party${partyCnt ? ` (${partyCnt})` : ""}`, j.campaignId, "sm")}
            ${btn("playerLeaveCmp", "Leave", j.campaignId, "sm")}
          </div>
        </div>
        <div class="small muted">Characters in this campaign (select one or more):</div>
        <div class="joined-char-list">${charChecks}</div>
      </div>`;
    }).join("")
    : `<p class="small muted" style="margin:4px 0">Not in any GM campaigns yet. Enter an Invite Code from your GM below.</p>`;
  const pendingJoinsHtml = pendingJoins.length ? `<div class="pending-joins-wrap">
    <div class="gm-sec-lbl" style="margin-top:8px">Join Requests (${pendingJoins.length})</div>
    ${pendingJoins.map((pj) => {
      const denied = pj.status === "denied";
      return `<div class="joined-cmp-row pending-join-row${denied ? " is-denied" : ""}">
        <div class="joined-cmp-head">
          <div>
            <b>${esc(pj.campaignName || "Campaign")}</b>${pj.gmName ? ` <span class="small muted">GM: ${esc(pj.gmName)}</span>` : ""}
            <span class="tag ${denied ? "gm-gear-rem-tag" : "slb-req-tag"}">${denied ? "Declined" : "⏳ Waiting for GM"}</span>
          </div>
          ${denied ? btn("playerDismissJoinReq", "Dismiss", pj.campaignId, "sm") : btn("playerCancelJoinReq", "Cancel", pj.campaignId, "sm")}
        </div>
        <div class="small muted">Character: <b>${esc(pj.charName || "Unnamed")}</b>${denied && pj.deniedReason ? ` · <span class="warn">“${esc(pj.deniedReason)}”</span>` : ""}</div>
      </div>`;
    }).join("")}
  </div>` : "";
  const cloudHtml = user
    ? `<div class="vault-code-box">
        <div class="auth-signed-mini">
          <div><b>${esc(user.displayName || "Signed In")}</b>${user.email ? `<div class="small muted">${esc(user.email)}</div>` : ""}</div>
          <div class="vault-cloud-actions" style="margin-top:0">
            ${btn("vaultSync", "↻ Sync", "", "sm primary", syncState.status === "syncing")}
            ${btn("authSignOut", "Sign Out", "", "sm")}
          </div>
        </div>
      </div>
      <div class="vault-code-box">
        <div class="gm-sec-lbl">Joined Campaigns (${joined.length})</div>
        ${joinedHtml}
        ${pendingJoinsHtml}
        <div class="vault-connect-stack" style="margin-top:8px">
          ${list.length ? `<label class="small muted" style="margin:0">Character to join with:
            <select data-vault="joinChar" style="width:100%;margin-top:3px">${list.map((c) => {
              const selId = (syncState.joinCharId && list.some((x) => x.id === syncState.joinCharId)) ? syncState.joinCharId : activeId;
              const lCmp = c.campaignId ? joinedByCmp.get(c.campaignId) : null;
              const lbl = `${c.name || "(Unnamed)"}${c.career ? ` — ${c.career}` : ""}${lCmp ? ` (in ${lCmp.name})` : ""}`;
              return opt(c.id, lbl, c.id === selId);
            }).join("")}</select>
          </label>` : ""}
          <div class="vault-connect-row">
            <input type="text" class="vault-code-input" data-vault="invite" value="${esc(syncState.inviteInput)}" placeholder="Invite Code (e.g. WFRP-4K9M-2X7P)" autocomplete="off">
            ${btn("playerJoinCmp", "Request Join", "", "sm primary", syncState.status === "syncing")}
          </div>
          <input type="text" class="vault-join-note" data-vault="joinNote" value="${esc(syncState.joinNote || "")}" placeholder="Optional note to GM (e.g. Joining with my Soldier)…" autocomplete="off">
        </div>
      </div>
      <details class="legacy-import-box">
        <summary class="small warn">Account Danger Zone…</summary>
        <p class="small muted" style="margin:4px 0">Permanently delete your Firebase account and cloud characters.</p>
        ${btn("authDeleteAcct", "Delete My Account & Cloud Data", "", "sm")}
      </details>`
    : renderAuthCard({ compact: true, note: "Sign in to sync characters across PC & Android and join GM campaigns." });
  const conflicts = loadSyncConflicts();
  const conflictStashHtml = conflicts.length ? `<div class="vault-conflict-stash">
    <div class="vault-col-head"><span>⚠ Sync Conflict Stash (${conflicts.length})</span></div>
    <p class="small muted" style="margin:0 0 8px">Saved automatically so switching browsers never overwrites or overloads your cloud characters.</p>
    <div class="vault-conflict-list">${conflicts.map((c) => `<div class="vault-conflict-row">
      <div class="vault-char-info">
        <div class="vault-char-name"><b>${esc(c.name || "(Unnamed)")}</b> <span class="small muted">${esc([c.species, c.career].filter(Boolean).join(" · "))}</span></div>
        <div class="small muted">${esc(c.reason)} · ${esc(fmtShortTime(c.stashedAt))}</div>
      </div>
      <div class="vault-char-ctl">
        ${btn("conflictRestoreCopy", "Restore Copy", c.id, "sm primary", atLimit)}
        ${c.charId && list.some((x) => x.id === c.charId) ? btn("conflictRestoreOverwrite", "Overwrite", c.id, "sm") : ""}
        ${btn("conflictDismiss", "Dismiss", c.id, "sm")}
      </div>
    </div>`).join("")}</div>
  </div>` : "";
  const dupInfo = findRosterDuplicates();
  const dupBannerHtml = dupInfo.duplicates.length ? `<div class="vault-conflict-stash" style="margin-bottom:8px">
    <div class="vault-col-head" style="margin-bottom:4px">
      <span>⚠ ${dupInfo.duplicates.length} Duplicate Character${dupInfo.duplicates.length === 1 ? "" : "s"} Detected</span>
      ${btn("rosterDedupe", `Clean Up (${dupInfo.duplicates.length})`, "", "sm primary")}
    </div>
    <p class="small muted" style="margin:0">Keeps your newest / campaign-linked copy and removes stale clones from both this device and Firebase.</p>
  </div>` : "";
  return `<div class="vault-modal-backdrop" data-backdrop-close="vault" role="dialog" aria-modal="true" aria-label="Characters and Firebase Account">
    <div class="vault-drawer-wrap">
      <div class="vault-panel">
        <div class="vault-panel-head">
          <b>Characters &amp; Firebase Account</b>
          ${btn("toggleVault", "Close ×", "", "sm")}
        </div>
        ${conflictStashHtml}
        <div class="vault-cols">
          <div class="vault-col">
            <div class="vault-col-head"><span>Your Characters (${list.length} / ${MAX_CHARS_PER_ACCOUNT})</span>${btn("rosterNew", "+ New Character", "", "sm primary", atLimit)}</div>
            ${dupBannerHtml}
            ${atLimit ? `<div class="small muted" style="margin-bottom:6px">Maximum ${MAX_CHARS_PER_ACCOUNT} characters per account reached. Delete an unused character to create another.</div>` : ""}
            <div class="vault-char-list">${rowsHtml}</div>
          </div>
          <div class="vault-col vault-cloud-col">
            <div class="vault-col-head"><span>Firebase Account &amp; Campaigns</span></div>
            ${cloudHtml}
            <div class="vault-status">${statusLine}</div>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}
function renderVaultDrawerIntoDom() {
  const btnEl = document.getElementById("vaultToggleBtn");
  if (btnEl) {
    btnEl.innerHTML = vaultBadgeLabel();
    btnEl.classList.toggle("connected", isSignedIn() && syncState.status !== "conflict");
    btnEl.classList.toggle("sync-err", syncState.status === "error" || syncState.status === "offline" || syncState.status === "conflict");
  }
  const el = document.getElementById("vaultDrawer");
  if (el) {
    // S0-3: Never clobber focused input/select inside open Account modal during background sync!
    const active = typeof document !== "undefined" ? document.activeElement : null;
    if (syncState.drawerOpen && active && el.contains(active) && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName)) {
      return;
    }
    el.innerHTML = renderVaultDrawer();
  }
}

/* ---------- global skills & talents lookup ---------- */
const LOOKUP_LIMIT = 24;
function lookupTermRe(term, flags = "i") {
  const safe = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!/^[A-Za-z0-9]/.test(term)) return new RegExp(safe, flags);
  return new RegExp(term.length <= 3 ? `\\b${safe}\\b` : `\\b${safe}`, flags);
}
function lookupHighlight(text, terms) {
  let out = esc(text);
  terms.forEach((term) => {
    if (!term) return;
    const re = lookupTermRe(term, "gi");
    out = out.replace(re, (m) => `<mark class="lookup-hl">${m}</mark>`);
  });
  return out;
}
function lookupDetectTalentRefs(t, D) {
  const desc = String(t.desc || "");
  const chars = [];
  const seenChar = new Set();
  const addChar = (ch) => {
    if (ch && !seenChar.has(ch) && CHAR_NAMES[ch]) {
      seenChar.add(ch);
      chars.push({ code: ch, name: CHAR_NAMES[ch], val: D.chars[ch]?.current ?? null });
    }
  };
  if (t.bonus) addChar(t.bonus);
  Object.entries(CHAR_NAMES).forEach(([code, full]) => {
    if (new RegExp(`\\b${full}\\b`).test(desc)) addChar(code);
  });
  const linkedSkills = [];
  const seenSk = new Set();
  const coveredBase = new Set();
  const blockedInDesc = (name) => {
    const safe = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`may not (?:learn|use|take)[^.]*\\b${safe}\\b`, "i").test(desc);
  };
  const addSkill = (skName, val) => {
    if (seenSk.has(skName) || blockedInDesc(skName)) return;
    seenSk.add(skName);
    coveredBase.add(skillBase(skName));
    linkedSkills.push({ name: skName, val });
  };
  (D.skills || []).forEach((s) => {
    const safe = s.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${safe}\\b`).test(desc)) addSkill(s.name, s.value);
  });
  DATA.skills.forEach((sk) => {
    if (sk.grouped) {
      const specRe = new RegExp(`\\b${sk.name}\\s*\\(([^)]+)\\)`, "g");
      let m;
      while ((m = specRe.exec(desc)) !== null) {
        const full = `${sk.name} (${m[1].trim()})`;
        const learned = (D.skills || []).find((s) => s.name.toLowerCase() === full.toLowerCase());
        addSkill(full, learned ? learned.value : (sk.advanced ? null : (D.chars[sk.char]?.current ?? null)));
      }
    }
  });
  DATA.skills.forEach((sk) => {
    if (seenSk.has(sk.name) || coveredBase.has(sk.name)) return;
    const safe = sk.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hit = sk.name === "Lore"
      ? /\bLore\s*(?:\(|Tests?|Skill)\b/.test(desc)
      : sk.grouped
        ? new RegExp(`\\b${safe}\\s+(?:Tests?|Skill|Checks?|Attacks?)\\b`).test(desc)
        : new RegExp(`\\b${safe}\\b`).test(desc);
    if (hit) {
      const charVal = D.chars[sk.char]?.current ?? null;
      addSkill(sk.name, sk.advanced ? null : charVal);
    }
  });
  return { chars, linkedSkills };
}
function buildLookupEntries(D) {
  const entries = [];
  const coveredBase = new Set();
  (D.skills || []).forEach((s) => {
    const info = findSkill(s.name);
    coveredBase.add(s.name);
    if (info) coveredBase.add(info.name);
    entries.push({
      kind: "skill", name: s.name, char: s.char, charName: CHAR_NAMES[s.char] || s.char,
      charVal: D.chars[s.char]?.current ?? null, adv: s.advPoints || 0, val: s.value,
      career: !!s.career, advanced: !!s.advanced, trained: s.advPoints > 0 || !s.advanced || !!s.career,
      desc: info?.desc || "", page: info?.page || null,
    });
  });
  DATA.skills.forEach((sk) => {
    if (coveredBase.has(sk.name)) return;
    const charVal = D.chars[sk.char]?.current ?? null;
    const specTxt = sk.grouped && sk.specs?.length ? `Specialisations: ${sk.specs.map((s) => s.replace(/\*$/, "")).join(", ")}. ` : "";
    entries.push({
      kind: "skill", name: sk.grouped ? `${sk.name} (Any)` : sk.name, char: sk.char,
      charName: CHAR_NAMES[sk.char] || sk.char, charVal, adv: 0,
      val: sk.advanced ? null : charVal, career: false, advanced: !!sk.advanced, trained: false,
      desc: `${specTxt}${sk.desc || ""}`, page: sk.page || null,
    });
  });
  const ownedByBase = new Map();
  (D.talents || []).forEach((t) => {
    const b = skillBase(t.name);
    const list = ownedByBase.get(b) || [];
    list.push(t.name);
    ownedByBase.set(b, list);
  });
  DATA.talents.forEach((t) => {
    const ownedNames = ownedByBase.get(t.base) || [];
    const ownedCount = talentCount(S, t.base);
    const refs = lookupDetectTalentRefs(t, D);
    entries.push({
      kind: "talent", name: ownedNames[0] || t.name, base: t.base,
      owned: ownedCount, ownedNames, desc: t.desc || "", page: t.page || null,
      chars: refs.chars, linkedSkills: refs.linkedSkills,
    });
  });
  return entries;
}
function matchLookupEntry(item, terms) {
  if (!terms.length) return { matched: true, where: [], score: 0 };
  const where = new Set();
  let score = 0;
  const charText = item.kind === "skill"
    ? `${item.char} ${item.charName}`
    : item.chars.map((c) => `${c.code} ${c.name}`).join(" ");
  const linkedText = item.kind === "talent" ? item.linkedSkills.map((s) => s.name).join(" ") : "";
  const fullQ = terms.join(" ").toLowerCase();
  if (item.name.toLowerCase() === fullQ || skillBase(item.name).toLowerCase() === fullQ) score += 100;
  const ok = terms.every((term) => {
    const re = lookupTermRe(term);
    let hit = false;
    if (re.test(item.name)) { where.add("Name"); score += 40; hit = true; }
    if (re.test(charText)) {
      where.add(item.kind === "skill" ? `Char: ${item.char}` : "Char");
      score += 20;
      hit = true;
    }
    if (re.test(linkedText)) { where.add("Linked Skill"); score += 15; hit = true; }
    if (item.kind === "skill" && item.career && re.test("career")) { where.add("Career"); score += 10; hit = true; }
    if (re.test(item.desc)) { where.add("Description"); score += 5; hit = true; }
    return hit;
  });
  return { matched: ok, where: [...where], score };
}
function renderLookupSkillCard(sk, terms, where) {
  const valTxt = sk.val != null ? `${sk.val}%` : (sk.advanced ? "Untrained" : "–");
  const charValTxt = sk.charVal != null ? sk.charVal : "–";
  const advTxt = sk.adv ? `+${sk.adv}` : "0";
  return `<div class="lookup-card">
    <div class="lookup-card-top">
      <div class="lookup-title">
        <b>${lookupHighlight(sk.name, terms)}</b>
        ${sk.career ? `<span class="tag skill-tag">★ Career</span>` : ""}
        <span class="tag">${sk.advanced ? "Adv" : "Basic"}</span>
        ${sk.page ? pg(sk.page) : ""}
      </div>
      <div class="lookup-roll"><span class="small muted">Skill</span><b>${esc(valTxt)}</b></div>
    </div>
    <div class="lookup-stats-strip">
      <span>${lookupHighlight(sk.char, terms)} (${lookupHighlight(sk.charName, terms)}): <b>${charValTxt}</b></span>
      <span>Adv: <b>${advTxt}</b></span>
      <span>Roll: <b class="lookup-roll-num">${esc(valTxt)}</b></span>
    </div>
    ${sk.desc ? `<p class="small muted lookup-desc">${lookupHighlight(sk.desc, terms)}</p>` : ""}
    ${where.length ? `<div class="lookup-matched small"><span class="muted">Matched:</span> ${where.map((w) => `<span class="tag">${esc(w)}</span>`).join(" ")}</div>` : ""}
  </div>`;
}
function renderLookupTalentCard(tal, terms, where) {
  const refPills = [
    ...tal.chars.map((c) => `<span class="lookup-ref-pill">${lookupHighlight(c.code, terms)} (${lookupHighlight(c.name, terms)}): <b>${c.val != null ? c.val : "–"}</b></span>`),
    ...tal.linkedSkills.map((s) => `<span class="lookup-ref-pill skill">${lookupHighlight(s.name, terms)}: <b>${s.val != null ? `${s.val}%` : "Untrained"}</b></span>`),
  ].join("");
  return `<div class="lookup-card${tal.owned ? "" : " unowned"}">
    <div class="lookup-card-top">
      <div class="lookup-title">
        <b>${lookupHighlight(tal.name, terms)}</b>
        ${tal.owned ? `<span class="tag active-tag">Owned ×${tal.owned}</span>` : `<span class="tag">Not owned</span>`}
        ${tal.page ? pg(tal.page) : ""}
      </div>
    </div>
    ${refPills ? `<div class="lookup-refs">${refPills}</div>` : ""}
    ${tal.desc ? `<p class="small muted lookup-desc">${lookupHighlight(tal.desc, terms)}</p>` : ""}
    ${where.length ? `<div class="lookup-matched small"><span class="muted">Matched:</span> ${where.map((w) => `<span class="tag">${esc(w)}</span>`).join(" ")}</div>` : ""}
  </div>`;
}
function renderGlobalLookup() {
  const q = lookupFilter.q || "";
  const active = lookupFilter.open || q.trim().length > 0;
  const D = derive(S);
  const typeChips = [["all", "All"], ["skills", "Skills"], ["talents", "Talents"]].map(([k, lbl]) =>
    `<button type="button" class="chip-btn${lookupFilter.type === k ? " active" : ""}" data-act="lookupType" data-arg="${k}">${lbl}</button>`).join("");
  let body = "";
  if (active) {
    const terms = q.trim().split(/\s+/).filter(Boolean);
    const pool = buildLookupEntries(D).filter((item) => {
      if (lookupFilter.type === "skills" && item.kind !== "skill") return false;
      if (lookupFilter.type === "talents" && item.kind !== "talent") return false;
      if (lookupFilter.ownedOnly) {
        if (item.kind === "talent" && !item.owned) return false;
        if (item.kind === "skill" && !item.trained) return false;
      }
      return true;
    });
    const matched = [];
    pool.forEach((item) => {
      const m = matchLookupEntry(item, terms);
      if (m.matched) matched.push({ item, where: m.where, score: m.score });
    });
    matched.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const ao = (a.item.kind === "talent" ? a.item.owned > 0 : a.item.career || a.item.adv > 0) ? 0 : 1;
      const bo = (b.item.kind === "talent" ? b.item.owned > 0 : b.item.career || b.item.adv > 0) ? 0 : 1;
      return ao - bo || a.item.name.localeCompare(b.item.name);
    });
    const shown = matched.slice(0, LOOKUP_LIMIT);
    const skCount = matched.filter((m) => m.item.kind === "skill").length;
    const talCount = matched.filter((m) => m.item.kind === "talent").length;
    body = `<div class="lookup-panel">
      <div class="lookup-filters">
        <div class="shop-chips">${typeChips}</div>
        <label class="chk small"><input type="checkbox" data-act="lookupOwned"${lookupFilter.ownedOnly ? " checked" : ""}> Owned / Trained only</label>
        <span class="small muted lookup-count">${matched.length} match${matched.length === 1 ? "" : "es"} (${skCount} skills, ${talCount} talents)${!baseChars(S) ? " · Complete Characteristics for live values" : ""}</span>
      </div>
      <div class="lookup-grid">${shown.length
        ? shown.map(({ item, where }) => (item.kind === "skill" ? renderLookupSkillCard(item, terms, where) : renderLookupTalentCard(item, terms, where))).join("")
        : `<p class="small muted lookup-empty">No skills or talents matched "${esc(q)}".</p>`}</div>
      ${matched.length > LOOKUP_LIMIT ? `<p class="small muted lookup-cap-note">Showing first ${LOOKUP_LIMIT} of ${matched.length} matches — add another keyword to narrow.</p>` : ""}
    </div>`;
  }
  const triggerBar = `<div class="global-lookup-wrap">
    <div class="global-lookup-bar">
      <input type="search" class="lookup-input" data-lookup="q" data-lookup-trigger="1" value="${esc(q)}" placeholder="Search skills &amp; talents…" aria-label="Search skills and talents">
      <button type="button" class="btn sm" data-act="lookupToggle">${active ? "Hide" : "Browse"}</button>
      ${q || lookupFilter.open ? `<button type="button" class="btn sm" data-act="lookupClear">Clear</button>` : ""}
    </div>
  </div>`;
  const overlaySheet = active ? `<div class="lookup-modal-backdrop" data-backdrop-close="lookup" role="dialog" aria-modal="true" aria-label="Search Skills and Talents">
    <div class="lookup-modal-sheet">
      <div class="global-lookup-bar lookup-modal-bar">
        <input type="search" class="lookup-input" data-lookup="q" value="${esc(q)}" placeholder="Search skills &amp; talents…" aria-label="Search skills and talents">
        ${q ? `<button type="button" class="btn sm" data-act="lookupClearInput">Clear</button>` : ""}
        <button type="button" class="btn sm primary" data-act="lookupClose" aria-label="Close search">Close ×</button>
      </div>
      ${body}
    </div>
  </div>` : "";
  return `${triggerBar}${overlaySheet}`;
}
function renderGlobalLookupIntoDom() {
  const el = document.getElementById("globalLookup");
  if (el) el.innerHTML = renderGlobalLookup();
  const active = !!(lookupFilter.open || (lookupFilter.q || "").trim().length > 0);
  document.body?.setAttribute?.("data-lookup-open", active ? "1" : "0");
  renderMobileBottomNavIntoDom();
  syncOverlayHistory();
}
function syncHeaderHeightVar() {
  if (typeof document === "undefined" || !document.documentElement?.style) return;
  const hdr = document.querySelector("header");
  const nav = document.getElementById("nav");
  if (hdr && hdr.offsetHeight > 0) {
    document.documentElement.style.setProperty("--header-h", `${hdr.offsetHeight}px`);
  }
  const navVisible = nav && nav.offsetHeight > 0 && document.body?.getAttribute("data-nav-mode") === "show";
  document.documentElement.style.setProperty("--steps-h", navVisible ? `${nav.offsetHeight}px` : "0px");
}

let renderIssuesCache = null;
function cachedIssues(st, k) {
  if (renderIssuesCache && st === S) {
    if (!Object.prototype.hasOwnProperty.call(renderIssuesCache, k)) renderIssuesCache[k] = issues(st, k);
    return renderIssuesCache[k];
  }
  return issues(st, k);
}
function stepNavMark(k) {
  if (["sheet", "advance", "gear", "modifiers"].includes(k)) return "";
  if (k === "magic" && magicStepOptional(S)) return "";
  const n = cachedIssues(S, k).length;
  if (n) return `<span class="badge">${n}</span>`;
  if (k === "species" && S.species) return `<span class="done">${esc(SPECIES[S.species].short)}</span>`;
  if (k === "career" && S.career) return `<span class="done">${esc(S.career)}</span>`;
  return "<span class='done'>✔</span>";
}
function isStepDoneCreation(k) {
  if (CREATION_STEPS.has(k)) return cachedIssues(S, k).length === 0;
  if (k === "magic") return !!S.career && magicStepOptional(S);
  return false;
}
function isPastCreation(st) {
  if (!st || !st.species || !st.career || !baseChars(st)) return false;
  if ((st.xp?.total || 0) > 0 || (st.xp?.log || []).length > 0) return true;
  return ["species", "career", "chars", "skills", "talents"].every((k) => cachedIssues(st, k).length === 0);
}
function defaultStepForCharacter(st) {
  if (isPastCreation(st)) return "sheet";
  const order = ["species", "appearance", "career", "chars", "skills", "talents", "background"];
  return order.find((k) => issues(st, k).length > 0) || "sheet";
}
function refreshGmHubFromCloud({ toastOnFinish = false } = {}) {
  if (!isSignedIn()) return Promise.resolve(false);
  gmHubState.verified = false;
  gmHubState.status = "syncing";
  if (appRole === "gm") render();
  return syncGmCampaignsFromCloud().then((ok) => {
    if (gmHubState.activeInvalidated) {
      const remaining = loadGmCampaigns();
      if (remaining.length !== 1) gmUi.showSwitcher = true;
      gmUi.inspectSlotId = null;
      gmUi.inspectArchiveCharId = null;
      showToast("The previously open campaign is no longer available.", "info");
    } else if (toastOnFinish) {
      showToast(gmHubState.status === "synced" ? "GM campaigns synced from Firebase." : (gmHubState.error || "Sync finished."), gmHubState.status === "synced" ? "ok" : "error");
    }
    if (appRole === "gm" || appRole === "dev") render();
    return ok;
  });
}

function applySyncedActiveCharacter(st) {
  S = st;
  if (!safeSessionGet(STEP_KEY) || (step === "species" && isPastCreation(S))) {
    step = defaultStepForCharacter(S);
  }
  render();
}
function renderMobileBottomNavIntoDom() {
  const el = document.getElementById("mobileBottomNav");
  if (!el) return;
  if (sharedView.shareId) {
    el.innerHTML = "";
    return;
  }
  if (appRole === "player") {
    const searchOn = !!lookupFilter.open;
    const inSetup = !searchOn && (CREATION_STEPS.has(step) || step === "magic");
    const setupLocked = activeSetupLockState().locked;
    const items = [
      { act: "go", arg: "sheet", icon: ico("sheet", "nav"), label: "Sheet", on: !searchOn && step === "sheet" },
      { act: "go", arg: "advance", icon: ico("xp", "nav"), label: "XP", on: !searchOn && step === "advance" },
      { act: "go", arg: "gear", icon: ico("gear", "nav"), label: "Gear", on: !searchOn && step === "gear" },
      { act: "mobileSetup", arg: "", icon: ico(setupLocked ? "lock" : "setup", "nav"), label: "Setup", on: inSetup },
      { act: "mobileSearch", arg: "", icon: ico("search", "nav"), label: "Search", on: searchOn },
    ];
    el.innerHTML = items.map((it) =>
      `<button type="button" class="mbn-btn${it.on ? " active" : ""}" data-act="${it.act}" data-arg="${it.arg}"><span class="mbn-ico" aria-hidden="true">${it.icon}</span><span class="mbn-lbl">${it.label}</span></button>`
    ).join("");
    return;
  }
  if (appRole === "gm" && isSignedIn() && getActiveGmCampaign() && !gmUi.showSwitcher) {
    const moreTabs = [
      { arg: "party", icon: ico("stats", "nav"), label: "Party Overview" },
      { arg: "corruption", icon: ico("corruption", "nav"), label: "Corruption" },
      { arg: "gear", icon: ico("gear", "nav"), label: "Gear & Coins" },
    ];
    const inMore = moreTabs.some((t) => t.arg === gmUi.tab);
    const cmp = getActiveGmCampaign();
    const hasGearBadge = Object.values(cmp?.gearData || {}).some((rec) =>
      (rec?.adds?.length || 0) + (rec?.removals?.length || 0) + (rec?.coins?.length || 0) > 0
    );
    const items = [
      { act: "gmTab", arg: "overview", icon: ico("party", "nav"), label: "Chars", on: gmUi.tab === "overview" && !gmUi.moreOpen },
      { act: "gmTab", arg: "combat", icon: ico("combat", "nav"), label: "Combat", on: gmUi.tab === "combat" && !gmUi.moreOpen },
      { act: "gmTab", arg: "xp", icon: ico("xp", "nav"), label: "XP", on: gmUi.tab === "xp" && !gmUi.moreOpen },
      { act: "gmTab", arg: "vaults", icon: ico("invite", "nav"), label: "Invite", on: gmUi.tab === "vaults" && !gmUi.moreOpen },
      { act: "gmToggleMore", arg: "", icon: `<span class="mbn-more-dots">⋯</span>`, label: "More", on: gmUi.moreOpen || inMore, dot: hasGearBadge },
    ];
    el.innerHTML = items.map((it) =>
      `<button type="button" class="mbn-btn${it.on ? " active" : ""}" data-act="${it.act}" data-arg="${it.arg}"${it.act === "gmToggleMore" ? ` aria-expanded="${gmUi.moreOpen ? "true" : "false"}"` : ""}><span class="mbn-ico" aria-hidden="true">${it.icon}${it.dot ? `<span class="mbn-dot"></span>` : ""}</span><span class="mbn-lbl">${it.label}</span></button>`
    ).join("");
    return;
  }
  el.innerHTML = "";
}
function copyTextHelper(text, okMsg = "Copied to clipboard.") {
  const s = String(text || "");
  if (!s) return;
  if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard.writeText(s).then(() => showToast(okMsg, "ok")).catch(() => {
      try {
        const ta = document.createElement("textarea");
        ta.value = s;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        showToast(okMsg, "ok");
      } catch {
        showToast("Copy failed — select and copy the URL manually.", "error");
      }
    });
  } else {
    showToast("Select and copy the URL manually.", "info");
  }
}
function loadSharedCharacterFromUrl() {
  if (!sharedView.shareId) return;
  sharedView.loading = true;
  sharedView.error = "";
  sharedView.record = null;
  render();
  fetchCharacterShare(sharedView.shareId).then((rec) => {
    sharedView.loading = false;
    sharedView.record = rec;
    sharedView.error = "";
    render();
  }).catch((err) => {
    sharedView.loading = false;
    sharedView.record = null;
    sharedView.error = err.message || "Could not load shared character.";
    render();
  });
}
function viewSharedCharacter() {
  if (sharedView.loading) {
    return `<div class="box shared-banner" style="max-width:560px;margin:24px auto;text-align:center">
      <h2>${ico("share")} Loading Shared Character…</h2>
      <p class="small muted">Fetching live read-only sheet.</p>
    </div>`;
  }
  if (sharedView.error || !sharedView.record?.state) {
    return `<div class="box shared-banner" style="max-width:560px;margin:24px auto;text-align:center">
      <h2>${ico("share")} Shared Character Unavailable</h2>
      <p class="warn small">${esc(sharedView.error || "This link may have been revoked.")}</p>
      <div class="row" style="justify-content:center;margin-top:12px">
        ${btn("sharedRetry", "↻ Retry", "", "sm")}
        ${btn("sharedOpenApp", "Open Full App", "", "sm primary")}
      </div>
    </div>`;
  }
  const rec = sharedView.record;
  const st = rec.state;
  const prevS = S;
  let fullSheetHtml = "";
  try {
    S = st;
    fullSheetHtml = viewSheet({ readonly: true });
  } finally {
    S = prevS;
  }
  const updatedTxt = rec.updatedAt ? ` · Updated ${esc(fmtShortTime(rec.updatedAt))}` : "";
  return `<div class="gm-inspect-wrap shared-view-wrap">
    <div class="box gm-inspect-banner shared-banner no-print">
      <div>
        <span class="tag gm-src-tag">${ico("share")} Shared View</span>
        <b>${esc(st.name || "Unnamed")}</b>
        <span class="small muted">· Read-only live sheet${updatedTxt}</span>
      </div>
      <div class="row" style="gap:6px">
        ${btn("sharedCopyLink", "Copy Link", "", "sm")}
        ${btn("sharedImportCopy", "Save Copy to My Vault", "", "sm primary")}
        ${btn("print", "Print", "", "sm")}
        ${btn("sharedOpenApp", "Open App", "", "sm")}
      </div>
    </div>
    <div class="gm-readonly-sheet">${fullSheetHtml}</div>
  </div>`;
}
function validateHeightInput(raw, allowFreeText = false) {
  const s = String(raw ?? "").trim();
  if (!s) return { ok: true, value: "" };
  if (/[<>]/.test(s)) return { ok: false, error: "Height cannot contain HTML tags." };
  if (allowFreeText) return { ok: true, value: s.slice(0, 40) };
  const imp = s.match(/^(\d{1,2})\s*['’′]\s*(\d{1,2})?\s*["”″]?$/);
  if (imp) {
    const ft = parseInt(imp[1], 10);
    const inc = imp[2] != null ? parseInt(imp[2], 10) : 0;
    if (ft >= 1 && ft <= 12 && inc >= 0 && inc <= 11) {
      return { ok: true, value: `${ft}'${inc}"` };
    }
    return { ok: false, error: "Imperial height must be between 1'0\" and 12'11\"." };
  }
  const cmMatch = s.match(/^(\d{1,4}(?:\.\d+)?)\s*cm$/i);
  if (cmMatch) {
    const cm = Number(cmMatch[1]);
    if (Number.isFinite(cm) && cm >= 30 && cm <= 300) return { ok: true, value: `${Math.round(cm)} cm` };
    return { ok: false, error: "Height in cm must be between 30 and 300 cm." };
  }
  const mMatch = s.match(/^(\d(?:\.\d{1,2})?)\s*m$/i);
  if (mMatch) {
    const m = Number(mMatch[1]);
    if (Number.isFinite(m) && m >= 0.3 && m <= 3.0) return { ok: true, value: `${m} m` };
    return { ok: false, error: "Height in metres must be between 0.3 and 3.0 m." };
  }
  if (/^\d{2,3}$/.test(s)) {
    const cm = parseInt(s, 10);
    if (cm >= 30 && cm <= 300) return { ok: true, value: `${cm} cm` };
  }
  return { ok: false, error: "Enter height as 5'10\" or 30–300 cm, or enable Free-text height." };
}
let suppressHashPush = false;
function currentRouteHash() {
  if (sharedView.shareId) return "";
  if (appRole === "player") return `#player/${step || "sheet"}`;
  if (appRole === "gm") {
    const seg = (!isSignedIn() || !getActiveGmCampaign() || gmUi.showSwitcher) ? "campaigns" : (gmUi.tab || "overview");
    return `#gm/${seg}`;
  }
  if (appRole === "dev") return "#dev";
  return "#pick";
}
function syncHashFromState({ push = false } = {}) {
  if (suppressHashPush || typeof window === "undefined" || !window.location || sharedView.shareId) return;
  const href = String(window.location.href || "");
  if (/[?#&](code|id_token|oauth_error|error)=/.test(href)) return;
  const nextHash = currentRouteHash();
  if (!nextHash) return;
  // If navigating while sitting on a synthetic overlay history entry, replace that entry with the new route
  const onOverlayState = !!(window.history?.state && window.history.state.__overlay);
  if (push && onOverlayState) {
    const openNow = OVERLAY_ORDER.filter(isOverlayCurrentlyOpen);
    overlayStack = overlayStack.filter((id) => openNow.includes(id));
    try {
      if (typeof window.history.replaceState === "function") {
        window.history.replaceState(null, "", nextHash);
      } else {
        window.location.hash = nextHash;
      }
    } catch { /* ignore */ }
    return;
  }
  if (!push && overlayStack.length > 0) return;
  if (window.location.hash === nextHash) return;
  try {
    if (push && window.history && typeof window.history.pushState === "function") {
      window.history.pushState(null, "", nextHash);
    } else if (window.history && typeof window.history.replaceState === "function") {
      window.history.replaceState(null, "", nextHash);
    } else {
      window.location.hash = nextHash;
    }
  } catch { /* ignore history restrictions on opaque origins */ }
}
function applyRouteFromHash(rawHash) {
  if (sharedView.shareId) return false;
  const clean = String(rawHash || "").replace(/^#\/?/, "").trim();
  if (!clean || clean.includes("=")) return false;
  const [roleSeg, subSeg] = clean.split("/");
  if (roleSeg === "pick") {
    if (appRole === null) return false;
    appRole = null;
    saveAppRole(null);
    gmUi.moreOpen = false;
    return true;
  }
  if (roleSeg === "dev") {
    if (appRole === "dev") return false;
    appRole = "dev";
    saveAppRole("dev");
    return true;
  }
  if (roleSeg === "gm") {
    const validGmTabs = ["overview", "party", "xp", "combat", "corruption", "gear", "vaults"];
    let changed = appRole !== "gm";
    appRole = "gm";
    saveAppRole("gm");
    gmUi.moreOpen = false;
    if (subSeg === "campaigns") {
      if (!gmUi.showSwitcher) changed = true;
      gmUi.showSwitcher = true;
    } else if (validGmTabs.includes(subSeg)) {
      if (gmUi.tab !== subSeg || gmUi.showSwitcher) changed = true;
      gmUi.tab = subSeg;
      gmUi.showSwitcher = false;
    }
    return changed;
  }
  if (roleSeg === "player") {
    let changed = appRole !== "player";
    appRole = "player";
    saveAppRole("player");
    if (subSeg && VIEWS[subSeg] && step !== subSeg) {
      step = subSeg;
      safeSessionSet(STEP_KEY, step);
      changed = true;
    }
    return changed;
  }
  return false;
}
function render() {
  if (typeof NATIVE_OAUTH_HANDOFF === "string" && NATIVE_OAUTH_HANDOFF) {
    document.body?.setAttribute?.("data-role", "pick");
    const m = document.getElementById("main");
    if (m) m.innerHTML = `<div class="box" style="max-width:420px;margin:24px auto;text-align:center"><h2>Signing you in…</h2><p class="small muted">Returning to WFRP Character Creator app.</p><p><a class="btn primary" href="${esc(NATIVE_OAUTH_HANDOFF)}">Return to App</a></p></div>`;
    return;
  }
  const brand = document.getElementById("brandTitle");
  if (sharedView.shareId) {
    document.body?.setAttribute?.("data-role", "share");
    document.body?.setAttribute?.("data-nav-mode", "hidden");
    const st = sharedView.record?.state;
    if (brand) {
      brand.innerHTML = st?.name
        ? `${esc(st.name)}${st.career ? ` <small>${esc(st.career)}</small>` : ""}`
        : `Shared <small>Character</small>`;
    }
    document.getElementById("nav").innerHTML = "";
    const vd = document.getElementById("vaultDrawer"); if (vd) vd.innerHTML = "";
    const gl = document.getElementById("globalLookup"); if (gl) gl.innerHTML = "";
    document.getElementById("main").innerHTML = viewSharedCharacter();
    renderMobileBottomNavIntoDom();
    renderModalIntoDom();
    renderToastIntoDom();
    updateGmPolling();
    return;
  }
  if (!appRole) {
    document.body?.setAttribute?.("data-role", "pick");
    document.body?.setAttribute?.("data-nav-mode", "hidden");
    if (brand) brand.innerHTML = `WFRP <small>Companion</small>`;
    document.getElementById("nav").innerHTML = "";
    const vd = document.getElementById("vaultDrawer"); if (vd) vd.innerHTML = "";
    const gl = document.getElementById("globalLookup"); if (gl) gl.innerHTML = "";
    document.getElementById("main").innerHTML = viewRolePicker();
    renderMobileBottomNavIntoDom();
    renderModalIntoDom();
    renderToastIntoDom();
    renderNotifBadgeIntoDom();
    updateWakeBtnDom();
    updateGmPolling();
    syncHeaderHeightVar();
    syncHashFromState({ push: false });
    syncOverlayHistory();
    return;
  }
  if (appRole === "dev") {
    const unlocked = isDevUnlocked();
    document.body?.setAttribute?.("data-role", unlocked ? "dev" : "dev-lock");
    document.body?.setAttribute?.("data-nav-mode", "hidden");
    if (brand) brand.innerHTML = `DEV <small>Console</small>`;
    document.getElementById("nav").innerHTML = "";
    const vd = document.getElementById("vaultDrawer"); if (vd) vd.innerHTML = "";
    const gl = document.getElementById("globalLookup"); if (gl) gl.innerHTML = "";
    document.getElementById("main").innerHTML = unlocked ? viewDevApp() : viewDevLock();
    renderMobileBottomNavIntoDom();
    renderModalIntoDom();
    renderToastIntoDom();
    updateGmPolling();
    syncHeaderHeightVar();
    syncHashFromState({ push: false });
    syncOverlayHistory();
    return;
  }
  if (appRole === "gm") {
    const signedIn = isSignedIn();
    const verifyingGm = signedIn && !gmHubState.verified && gmHubState.status === "syncing";
    const activeCmp = (signedIn && !verifyingGm) ? getActiveGmCampaign() : null;
    const inDashboard = signedIn && !verifyingGm && !!activeCmp && !gmUi.showSwitcher;
    document.body?.setAttribute?.("data-role", inDashboard ? "gm" : "gm-lock");
    document.body?.setAttribute?.("data-nav-mode", "hidden");
    if (brand) {
      brand.innerHTML = inDashboard ? `GM <span class="brand-cmp">· ${esc(activeCmp.name)}</span>` : `GM <small>Campaigns</small>`;
      brand.setAttribute("title", inDashboard ? `GM — ${activeCmp.name}` : "GM Campaigns");
    }
    document.getElementById("nav").innerHTML = "";
    const vd = document.getElementById("vaultDrawer"); if (vd) vd.innerHTML = "";
    const gl = document.getElementById("globalLookup"); if (gl) gl.innerHTML = "";
    document.getElementById("main").innerHTML = verifyingGm
      ? `<div class="box gm-lock-box"><h2>GM View</h2><p class="small muted">Verifying your campaigns from Firebase…</p></div>`
      : (inDashboard ? viewGmApp() : viewGmLock());
    renderMobileBottomNavIntoDom();
    renderModalIntoDom();
    renderToastIntoDom();
    renderNotifBadgeIntoDom();
    updateWakeBtnDom();
    updateGmPolling();
    syncHeaderHeightVar();
    syncHashFromState({ push: false });
    syncOverlayHistory();
    return;
  }
  document.body?.setAttribute?.("data-role", "player");
  renderIssuesCache = Object.create(null);
  try {
    if (!step || !VIEWS[step]) step = defaultStepForCharacter(S);
    const inCreationStep = CREATION_STEPS.has(step) || step === "magic";
    document.body?.setAttribute?.("data-step", step);
    document.body?.setAttribute?.("data-setup-pager", inCreationStep ? "1" : "0");
    document.body?.setAttribute?.("data-nav-mode", (inCreationStep || (navShowCompleted && step !== "sheet") || !isPastCreation(S)) ? "show" : "compact");
    if (brand) {
      brand.innerHTML = S.name
        ? `${esc(S.name)}${S.career ? ` <small>${esc(S.career)}</small>` : ""}`
        : `Character <small>Creator</small>`;
      brand.setAttribute("title", S.name ? `${S.name}${S.career ? ` — ${S.career}` : ""}` : "Character Creator");
    }
    const collapsible = STEPS.filter(([k]) => isStepDoneCreation(k) && k !== step);
    const isHidden = (k) => (k === "magic" && !S.career && magicStepOptional(S) && k !== step)
      || (!navShowCompleted && isStepDoneCreation(k) && k !== step);
    const toggleBtn = collapsible.length
      ? `<button type="button" class="step step-toggle" data-act="toggleNavDone"><span class="step-lbl">${navShowCompleted ? "▾ Hide done" : `✔ Creation (${collapsible.length}) ▸`}</span></button>`
      : "";
    const setupLock = activeSetupLockState();
    const landscapeSelect = `<select class="landscape-step-select" data-act-change="goStepSelect" aria-label="Select character step">${STEPS.filter(([k]) => !(k === "magic" && !S.career && magicStepOptional(S) && k !== step)).map(([k, l]) => opt(k, l, k === step)).join("")}</select>`;
    const nav = landscapeSelect + toggleBtn + STEPS.map(([k, l]) => {
      const mark = stepNavMark(k);
      const lockIco = setupLock.locked && LOCKABLE_SETUP_STEPS.has(k) ? `<span class="nav-lock" title="Locked by GM">${ico("lock")}</span>` : "";
      const sep = k === "sheet" ? `<div class="nav-sep" aria-hidden="true"><span>Play &amp; Sheet</span></div>` : "";
      const hiddenCls = isHidden(k) ? " step-hidden" : "";
      const sheetCls = k === "sheet" ? " step-sheet" : "";
      return `${sep}<button class="step ${k === step ? "active" : ""}${hiddenCls}${sheetCls}" data-act="go" data-arg="${k}"><span class="step-lbl">${l}</span> ${lockIco}${mark}</button>`;
    }).join("");
    const visibleSteps = STEPS.filter(([k]) => !isHidden(k));
    const idx = visibleSteps.findIndex(([k]) => k === step);
    const stepIssues = cachedIssues(S, step);
    const sheetBtn = document.getElementById("sheetJumpBtn");
    if (sheetBtn) sheetBtn.classList.toggle("active", step === "sheet");
    renderVaultDrawerIntoDom();
    renderGlobalLookupIntoDom();
    renderModalIntoDom();
    renderToastIntoDom();
    renderNotifBadgeIntoDom();
    updateWakeBtnDom();
    document.getElementById("nav").innerHTML = nav;
    let bodyHtml = VIEWS[step]();
    if (LOCKABLE_SETUP_STEPS.has(step) && step !== "appearance" && (setupLock.locked || setupLock.mode === "gm-unlocked")) {
      const banner = renderSetupLockBanner(setupLock);
      const m = bodyHtml.match(/^(\s*<h1[^>]*>[\s\S]*?<\/h1>)([\s\S]*)$/i);
      if (m) {
        bodyHtml = setupLock.locked
          ? `${m[1]}${banner}<div class="setup-locked-body" data-setup-locked="1">${m[2]}</div>`
          : `${m[1]}${banner}${m[2]}`;
      } else if (setupLock.locked) {
        bodyHtml = `${banner}<div class="setup-locked-body" data-setup-locked="1">${bodyHtml}</div>`;
      } else {
        bodyHtml = `${banner}${bodyHtml}`;
      }
    }
    const mainEl = document.getElementById("main");
    const setupOrder = STEPS.filter(([k]) => CREATION_STEPS.has(k) || (k === "magic" && !isHidden("magic")));
    const setupStepNum = inCreationStep ? (setupOrder.findIndex(([k]) => k === step) + 1) : 0;
    const pagerBack = idx > 0 ? btn("go", "← Back", visibleSteps[idx - 1][0]) : (inCreationStep ? `<span class="pager-spacer"></span>` : "");
    const pagerMid = inCreationStep && setupStepNum > 0
      ? `<span class="pager-step-ind small muted">Step ${setupStepNum} of ${setupOrder.length}</span>`
      : "";
    const pagerNext = idx >= 0 && idx < visibleSteps.length - 1 ? btn("nextStep", "Next →", visibleSteps[idx + 1][0], "primary") : (inCreationStep ? `<span class="pager-spacer"></span>` : "");
    mainEl.innerHTML = bodyHtml
      + (stepIssues.length ? `<div class="box issues">${stepIssues.map((i) => `<p class="warn">• ${esc(i)}</p>`).join("")}</div>` : "")
      + `<div class="pager no-print${inCreationStep ? " is-setup-pager" : ""}">${pagerBack}${pagerMid}${pagerNext}</div>`;
    if (mainEl && typeof mainEl.querySelectorAll === "function") {
      mainEl.querySelectorAll('[data-setup-locked="1"] button, [data-setup-locked="1"] input, [data-setup-locked="1"] select, [data-setup-locked="1"] textarea').forEach((n) => {
        n.disabled = true;
      });
    }
    centerActiveStep();
    updateGmPolling();
    syncHeaderHeightVar();
    syncHashFromState({ push: false });
    syncOverlayHistory();
    save();
  } finally {
    renderIssuesCache = null;
  }
}
function centerActiveStep() {
  if (!isMobile()) return;
  const nav = document.getElementById("nav");
  const a = nav.querySelector(".step.active");
  if (a) nav.scrollLeft = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;
}

/* ---------- actions ---------- */
function snapshot(label) {
  undoStack.push(JSON.stringify(S));
  if (undoStack.length > 50) undoStack.shift();
  saveUndoStackForActive();
  return label;
}
function spend(cost, label, careerTick) {
  const D = derive(S);
  if (S.xp.total - xpSpent(S) < cost) { alert("Not enough XP."); return false; }
  snapshot();
  S.xp.log.push({ label, cost, source: "player", ts: Date.now() });
  if (careerTick) S.ticks += 1;
  return !!D;
}
function resetCareerDependent(st = S) {
  Object.assign(st, { careerSkillChoice: {}, careerAdv: {}, careerTalent: null, careerTalentEntry: null, trappingChoice: {}, l2Trappings: [], wealth: null, charBonus: {} });
}
function resetSpeciesDependent(st = S) {
  Object.assign(st, { speciesSkills: [], speciesTalentChoice: {}, randomTalents: [], dooming: null, career: null, careerMode: null, careerRolls: [] });
  resetCareerDependent(st);
}
function applyWithMagicPrune(changeLabel, mutateFn) {
  const hasMagicToCheck = (S.spells && S.spells.length > 0) || (S.miracles && S.miracles.length > 0) || !!S.lore || !!S.deity;
  if (!hasMagicToCheck) {
    mutateFn(S);
    return true;
  }
  const preview = JSON.parse(JSON.stringify(S));
  mutateFn(preview);
  const inv = invalidMagicItems(preview);
  const dropped = [...inv.spells, ...inv.miracles];
  if (dropped.length) {
    const ok = confirm(`${changeLabel} will remove ${dropped.length} spell/prayer(s) your character can no longer cast:\n\n• ${dropped.join("\n• ")}\n\nContinue?`);
    if (!ok) return false;
  }
  mutateFn(S);
  const pruned = pruneInvalidMagic(S);
  const prunedCount = pruned.spells.length + pruned.miracles.length;
  if (prunedCount) {
    showToast(`Removed ${prunedCount} spell/prayer(s) no longer granted by your talents.`, "info");
  }
  return true;
}
async function revealGmGearForSlot(slotId, { quiet = false } = {}) {
  const row = gmPartyRows().find((r) => r.slotId === slotId);
  if (!row || !row.st || !row.charId || !row.secretKey) return false;
  const rec = getGmGearRecord(row.secretKey);
  if (!rec.adds.length && !rec.removals.length && !rec.coins.length) return false;
  const st = migrateState(Object.assign(newState(), JSON.parse(JSON.stringify(row.st))));

  const remRank = (k) => {
    if (k.startsWith("buy:")) return [1, -(+k.slice(4) || 0)];
    if (k.startsWith("custom:")) return [2, -(+k.slice(7) || 0)];
    return [0, 0];
  };
  const sortedRems = rec.removals.slice().sort((a, b) => {
    const [ga, ia] = remRank(a.key);
    const [gb, ib] = remRank(b.key);
    return (ga - gb) || (ia - ib);
  });
  let removedApplied = 0;
  sortedRems.forEach((rem) => {
    const liveItems = inventoryItems(st);
    let target = liveItems.find((it) => it.key === rem.key && it.name === rem.name);
    if (!target) target = liveItems.find((it) => it.name === rem.name);
    if (!target) return;
    const beforeLen = (st.discardedLog || []).length;
    discardGearByKey(st, target.key);
    removedApplied += 1;
    if ((st.discardedLog || []).length > beforeLen) {
      const entry = st.discardedLog[st.discardedLog.length - 1];
      entry.removedByGm = true;
      entry.gmReason = String(rem.reason || "Removed by GM").trim();
      delete entry.restoreRequest;
    }
  });

  let addedApplied = 0;
  rec.adds.forEach((a) => {
    const cleanName = String(a.name || "").trim();
    if (!cleanName) return;
    const catMatch = findGear(cleanName);
    const encVal = Number.isFinite(+a.enc) ? Math.max(0, Math.trunc(+a.enc)) : (catMatch ? encOf(catMatch.name) : 0);
    let newKey = "";
    if (catMatch) {
      st.inventory = st.inventory || [];
      st.inventory.push({ name: catMatch.name, price: 0, enc: encVal, loot: true });
      newKey = `buy:${st.inventory.length - 1}`;
    } else {
      st.customItems = st.customItems || [];
      st.customItems.push({ name: cleanName, enc: encVal, category: "trap" });
      newKey = `custom:${st.customItems.length - 1}`;
    }
    const validLocs = ownedStorageLocations(st);
    let loc = validLocs.includes(a.loc) ? a.loc : "Carried";
    if (loc === "Worn" && catMatch && /WEAPON|AMMUNITION/i.test(catMatch.table)) loc = "Carried";
    st.itemLoc = st.itemLoc || {};
    if (loc !== "Carried") st.itemLoc[newKey] = loc;
    if (a.note) {
      st.itemNotes = st.itemNotes || {};
      st.itemNotes[newKey] = String(a.note).trim();
    }
    addedApplied += 1;
  });

  let coinsDelta = 0;
  let coinsCount = 0;
  rec.coins.forEach((c) => {
    const dp = Math.trunc(+c.deltaPennies || 0);
    if (!dp) return;
    const noteTxt = c.note ? `GM: ${String(c.note).trim()}` : "GM adjustment";
    if (dp > 0) {
      st.moneyAdded = st.moneyAdded || [];
      st.moneyAdded.push({ pennies: dp, note: noteTxt });
    } else {
      st.moneyLost = st.moneyLost || [];
      st.moneyLost.push({ pennies: Math.abs(dp), note: noteTxt });
    }
    coinsDelta += dp;
    coinsCount += 1;
  });

  migrateState(st);
  try {
    await gmSaveSlotCharacter(slotId, row.charId, st);
    updateGmGearRecord(row.secretKey, (r) => { r.adds = []; r.removals = []; r.coins = []; });
    if (!quiet) {
      const parts = [];
      if (addedApplied) parts.push(`+${addedApplied} item${addedApplied === 1 ? "" : "s"}`);
      if (removedApplied) parts.push(`−${removedApplied} item${removedApplied === 1 ? "" : "s"}`);
      if (coinsCount) parts.push(`${coinsDelta >= 0 ? "+" : "−"}${fmtMoney(Math.abs(coinsDelta))}`);
      showToast(`Synced ${parts.join(", ") || "changes"} to ${st.name || "Character"}.`, "ok");
    }
    return true;
  } catch (err) {
    if (!quiet) showToast(`Failed to sync gear: ${err.message || err}`, "error");
    throw err;
  }
}
const ACTIONS = {
  go: (k) => {
    step = k;
    safeSessionSet(STEP_KEY, k);
    lookupFilter.open = false;
    lookupFilter.q = "";
    if (!CREATION_STEPS.has(k) && k !== "magic") navShowCompleted = false;
    syncHashFromState({ push: true });
    window.scrollTo(0, 0);
  },
  nextStep: (nextK) => {
    const curIssues = (CREATION_STEPS.has(step) || step === "magic") ? issues(S, step) : [];
    if (curIssues.length) {
      if ((step === "species" && !S.species) || (step === "career" && !S.career)) {
        showToast(`Complete this step first: ${curIssues[0]}`, "error");
        return;
      }
      showToast(`Reminder: ${curIssues[0]}`, "info");
    }
    ACTIONS.go(nextK);
  },
  goStepSelect: (_, el) => {
    if (el && el.value && VIEWS[el.value]) ACTIONS.go(el.value);
  },
  rollSpecies: () => { S.speciesRoll = d100(); },
  keepSpecies: () => {
    const id = speciesFromRoll(S.speciesRoll);
    if (S.species !== id) {
      applyWithMagicPrune("Changing species", (st) => { resetSpeciesDependent(st); st.species = id; st.speciesMode = "first"; });
    } else {
      S.species = id;
      S.speciesMode = "first";
    }
    setUiSectionOpen("species.list", false);
  },
  chooseSpecies: (id) => {
    if (S.species !== id) {
      applyWithMagicPrune("Changing species", (st) => { resetSpeciesDependent(st); st.species = id; st.speciesMode = "choose"; });
    } else {
      S.species = id;
      S.speciesMode = "choose";
    }
    setUiSectionOpen("species.list", false);
  },
  randomName: () => { const sp = SPECIES[S.species]; S.name = `${pick(sp.forenames)} ${pick(sp.surnames)}`; },
  rollAge: () => { const sp = SPECIES[S.species]; S.appearance.age = String(sp.age[0] + rollDice(sp.age[1], 10)); },
  rollHeight: () => {
    const sp = SPECIES[S.species]; const n = S.species === "human" ? 2 : 1;
    const inches = sp.height[0] + rollDice(n, 10);
    S.appearance.height = `${Math.floor(inches / 12)}'${inches % 12}"`;
  },
  rollEyes: () => { S.appearance.eyes = pick(SPECIES[S.species].eyes); },
  rollHair: () => { S.appearance.hair = pick(SPECIES[S.species].hair); },
  openPortraitModal: (_, el) => {
    const src = el?.dataset?.portraitSrc || "";
    if (!src || !isSafePortraitDataUrl(src)) return;
    portraitModal = {
      open: true,
      src,
      name: el.dataset.portraitName || "Character Portrait",
      sub: el.dataset.portraitSub || "",
      editable: el.dataset.portraitEdit === "1",
    };
  },
  closePortraitModal: () => { portraitModal.open = false; },
  closePortraitModalBackdrop: (_, el, ev) => {
    if (!ev || ev.target === el) portraitModal.open = false;
  },
  removePortraitFromModal: () => {
    S.portrait = "";
    portraitModal.open = false;
    showToast("Character portrait removed.", "info");
  },
  uploadPortrait: () => {
    if (typeof window !== "undefined" && window.AndroidBridge?.pickPortrait) {
      window.AndroidBridge.pickPortrait();
      return;
    }
    const inp = document.getElementById("portraitIn");
    if (inp) {
      inp.value = "";
      inp.click();
    }
  },
  removePortrait: () => {
    S.portrait = "";
    portraitModal.open = false;
    showToast("Character portrait removed.", "info");
  },
  toggleNotifs: () => {
    notifUi.open = !notifUi.open;
    if (notifUi.open) markAllNotifsRead();
  },
  closeNotifs: () => { notifUi.open = false; },
  closeNotifBackdrop: (_, el, ev) => {
    if (!ev || ev.target === el) notifUi.open = false;
  },
  clearNotifs: () => {
    clearPlayerNotifs();
    showToast("Notifications cleared.", "info");
  },
  openPartyModal: (campaignId) => {
    syncState.drawerOpen = false;
    syncState.frozenOrder = null;
    partyUi = { open: true, campaignId: campaignId || "" };
  },
  closePartyModal: () => { partyUi.open = false; },
  closePartyBackdrop: (_, el, ev) => {
    if (!ev || ev.target === el) partyUi.open = false;
  },
  toggleKeepAwake: () => {
    applyKeepAwake(!keepAwakeEnabled);
  },
  rollAllAppearance: () => {
    if (!SPECIES[S.species]) return;
    if (!(S.name || "").trim()) ACTIONS.randomName();
    ACTIONS.rollAge();
    ACTIONS.rollHeight();
    ACTIONS.rollEyes();
    ACTIONS.rollHair();
  },
  rollCareer: () => { if (!S.careerRolls.length) { S.careerRolls = [d100()]; } },
  keepCareer: () => {
    const n = careerFromRoll(S.species, S.careerRolls[0]);
    applyWithMagicPrune("Changing career", (st) => { resetCareerDependent(st); st.career = n; st.careerMode = "first"; st.ticks = 0; });
  },
  rollCareer2: () => {
    if (S.careerRolls.length !== 1) return;
    S.careerRolls.push(rollUniqueCareer(S.species, S.careerRolls));
    S.careerRolls.push(rollUniqueCareer(S.species, S.careerRolls));
  },
  pickCareerRoll: (i) => {
    const n = careerFromRoll(S.species, S.careerRolls[+i]);
    applyWithMagicPrune("Changing career", (st) => { resetCareerDependent(st); st.career = n; st.careerMode = "three"; st.ticks = 0; });
  },
  chooseCareer: (name) => {
    if (!name) return;
    applyWithMagicPrune("Changing career", (st) => { resetCareerDependent(st); st.career = name; st.careerMode = null; st.ticks = 0; if (!st.careerRolls.length) st.careerRolls = []; });
  },
  chooseCareerBtn: (name) => { ACTIONS.chooseCareer(name); },
  careerClass: (cls) => { careerFilter.cls = cls; },
  toggleL2: (t) => {
    const i = S.l2Trappings.indexOf(t);
    if (i >= 0) S.l2Trappings.splice(i, 1); else S.l2Trappings.push(t);
    S.ticks = S.l2Trappings.length;
  },
  rollChars: () => { S.manualChars = false; S.rollsA = CHARS.map(() => rollDice(2, 10)); prevAutoRollsA = S.rollsA.slice(); S.charMethod = "A"; S.charBonus = {}; charAssignUi = { pickIdx: null, swapCh: null }; },
  rollRemainingChars: (poolKey) => {
    const key = poolKey === "rollsC" ? "rollsC" : "rollsA";
    if (!Array.isArray(S[key])) S[key] = CHARS.map(() => null);
    S[key] = S[key].map((v) => (v == null || v === "" ? rollDice(2, 10) : v));
    if (key === "rollsA") prevAutoRollsA = S.rollsA.slice();
    if (!S.charMethod) S.charMethod = key === "rollsC" ? "C" : "A";
  },
  restorePrevRollsA: () => {
    if (!Array.isArray(prevAutoRollsA) || prevAutoRollsA.length !== CHARS.length) return;
    S.rollsA = prevAutoRollsA.slice();
    if (!S.charMethod) S.charMethod = "A";
  },
  confirmManualChars: () => {
    S.rollsA = S.rollsA || CHARS.map(() => null);
    if (!manualCharRollsValid({ ...S, charMethod: "A" })) {
      alert("Enter all ten 2d10 totals (each 2–20).");
      return;
    }
    S.charMethod = "A";
    S.charBonus = {};
    charAssignUi = { pickIdx: null, swapCh: null };
  },
  initManualRollsC: () => {
    S.rollsC = CHARS.map(() => null);
    S.assign = Object.fromEntries(CHARS.map((c, i) => [c, i]));
    charAssignUi = { pickIdx: null, swapCh: null };
  },
  charMethod: (m) => {
    S.charMethod = m; S.charBonus = {};
    charAssignUi = { pickIdx: null, swapCh: null };
    if (m === "B") S.assign = Object.fromEntries(CHARS.map((c, i) => [c, i]));
    if (m === "C") S.assign = S.rollsC ? Object.fromEntries(CHARS.map((c, i) => [c, i])) : null;
    if (m === "P" && !S.points) S.points = Object.fromEntries(CHARS.map((c) => [c, 10]));
  },
  rollCharsC: () => { S.manualChars = false; S.rollsC = CHARS.map(() => rollDice(2, 10)); S.assign = Object.fromEntries(CHARS.map((c, i) => [c, i])); charAssignUi = { pickIdx: null, swapCh: null }; },
  assignRoll: (ch, el) => {
    charAssignUi = { pickIdx: null, swapCh: null };
    if (el.value === "") {
      S.assign[ch] = null;
      return;
    }
    const idx = +el.value;
    const other = CHARS.find((c) => c !== ch && S.assign[c] === idx);
    if (other) S.assign[other] = S.assign[ch] ?? null;
    S.assign[ch] = idx;
  },
  clearCharAssign: () => {
    const rolls = S.charMethod === "C" ? S.rollsC : S.rollsA;
    S.assign = Object.fromEntries(CHARS.map((c) => [c, null]));
    const free = unassignedRollIndices(rolls, S.assign);
    charAssignUi = { pickIdx: free.length ? free[0] : null, swapCh: null };
  },
  resetCharAssign: () => {
    S.assign = Object.fromEntries(CHARS.map((c, i) => [c, i]));
    charAssignUi = { pickIdx: null, swapCh: null };
  },
  pickPoolRoll: (idxStr) => {
    const idx = +idxStr;
    charAssignUi.swapCh = null;
    charAssignUi.pickIdx = charAssignUi.pickIdx === idx ? null : idx;
  },
  placeRollFromPool: (ch) => {
    if (charAssignUi.pickIdx == null) return;
    const rolls = S.charMethod === "C" ? S.rollsC : S.rollsA;
    const idx = charAssignUi.pickIdx;
    const other = CHARS.find((c) => c !== ch && S.assign[c] === idx);
    if (other) S.assign[other] = null;
    S.assign[ch] = idx;
    const nextFree = unassignedRollIndices(rolls, S.assign);
    charAssignUi.pickIdx = nextFree.length ? nextFree[0] : null;
  },
  startCharSwap: (ch) => {
    charAssignUi.pickIdx = null;
    charAssignUi.swapCh = charAssignUi.swapCh === ch ? null : ch;
  },
  swapCharWith: (targetCh) => {
    const srcCh = charAssignUi.swapCh;
    if (!srcCh || srcCh === targetCh) { charAssignUi.swapCh = null; return; }
    const tmp = S.assign[srcCh] ?? null;
    S.assign[srcCh] = S.assign[targetCh] ?? null;
    S.assign[targetCh] = tmp;
    charAssignUi.swapCh = null;
  },
  charBonus: (arg) => {
    const [ch, d] = arg.split("|"); const v = (S.charBonus[ch] || 0) + +d;
    const used = Object.values(S.charBonus).reduce((a, b) => a + b, 0) + +d;
    if (v < 0 || used > charBonusLimit(S)) return;
    S.charBonus[ch] = v;
  },
  toggleSpeciesSkill: (i) => {
    const o = SPECIES[S.species].skills[+i];
    const idx = S.speciesSkills.findIndex((s) => s.opt === o);
    if (idx >= 0) S.speciesSkills.splice(idx, 1);
    else if (S.speciesSkills.length < 5) S.speciesSkills.push({ opt: o, name: parseChoice(o).fixed || null });
    clampCareerAdv();
    if (S.speciesSkills.length >= 5 && S.speciesSkills.every((s) => s.name && isResolved(s.name))) {
      setUiSectionOpen("skills.species", false);
    }
  },
  careerAdv: (arg) => {
    const [n, d] = arg.split("|");
    const v = (S.careerAdv[n] || 0) + +d;
    if (v <= 0) delete S.careerAdv[n]; else S.careerAdv[n] = v;
    const totalUsed = Object.values(S.careerAdv).reduce((a, b) => a + b, 0);
    if (totalUsed >= 8) setUiSectionOpen("skills.career", false);
  },
  setCareerAdv: (arg) => {
    const [n, pipStr] = arg.split("|");
    const pip = +pipStr;
    if (!n || !Number.isFinite(pip)) return;
    const cur = S.careerAdv[n] || 0;
    const next = cur === pip ? pip - 1 : pip;
    if (next <= 0) delete S.careerAdv[n]; else S.careerAdv[n] = next;
    const totalUsed = Object.values(S.careerAdv).reduce((a, b) => a + b, 0);
    if (totalUsed >= 8) setUiSectionOpen("skills.career", false);
  },
  quickAppendNote: () => {
    const stamp = fmtShortTime(Date.now()) || "Note";
    const prefix = (S.characterNotes || "").trim() ? `${S.characterNotes.replace(/\s+$/, "")}\n` : "";
    S.characterNotes = `${prefix}• [${stamp}] `;
    save();
    setTimeout(() => {
      const sel = isMobile() ? ".sheet-mobile .sheet-notes-ta" : ".sheet .sheet-notes-ta";
      const ta = document.querySelector(sel) || document.querySelector(".sheet-notes-ta");
      if (ta && typeof ta.focus === "function") {
        ta.focus();
        if (typeof ta.setSelectionRange === "function") ta.setSelectionRange(ta.value.length, ta.value.length);
      }
    }, 30);
  },
  adjWounds: (arg) => {
    const maxW = derive(S).wounds || 0;
    if (arg === "full") { S.curWounds = null; return; }
    const cur = currentWoundsValue({ wounds: maxW });
    const next = Math.max(0, Math.min(maxW, cur + (+arg || 0)));
    S.curWounds = next >= maxW ? null : next;
  },
  setFortunePip: (arg) => {
    const maxF = derive(S).fortune || 0;
    const idx = +arg;
    const avail = Math.max(0, maxF - (S.fortuneSpent || 0));
    const nextAvail = avail === idx + 1 ? idx : idx + 1;
    S.fortuneSpent = Math.max(0, maxF - nextAvail);
  },
  adjCorruption: (arg) => {
    S.corruption = Math.max(0, (S.corruption || 0) + (+arg || 0));
  },
  addCondition: (name) => {
    if (!name) return;
    S.conditions = S.conditions || {};
    S.conditions[name] = (S.conditions[name] || 0) + 1;
    liveUi.condTip = name;
  },
  adjCondition: (arg) => {
    const [name, delta] = arg.split("|");
    S.conditions = S.conditions || {};
    const next = (S.conditions[name] || 0) + (+delta || 0);
    if (next <= 0) {
      delete S.conditions[name];
      if (liveUi.condTip === name) liveUi.condTip = null;
    } else {
      S.conditions[name] = next;
    }
  },
  toggleCondTip: (name) => {
    liveUi.condTip = liveUi.condTip === name ? null : name;
  },
  clearConditions: () => {
    S.conditions = {};
    liveUi.condTip = null;
  },
  toggleCritForm: () => {
    liveUi.showCritForm = !liveUi.showCritForm;
  },
  addCritWound: () => {
    const text = (S._critText || "").trim();
    if (!text) { alert("Enter a Critical Wound description."); return; }
    S.critWounds = S.critWounds || [];
    S.critWounds.push({ loc: S._critLoc || "Body", text });
    S._critText = "";
    liveUi.showCritForm = false;
  },
  removeCritWound: (i) => {
    if (S.critWounds) S.critWounds.splice(+i, 1);
  },
  togglePurseForm: () => {
    liveUi.showPurseForm = !liveUi.showPurseForm;
  },
  quickPurse: (mode) => {
    const parsed = parseCoinsInput(S._qGC, S._qSS, S._qDD);
    if (!parsed.ok) { showToast(parsed.error, "error"); return; }
    const pennies = parsed.pennies;
    const note = (S._qNote || "").trim();
    if (mode === "add") {
      S.moneyAdded = S.moneyAdded || [];
      S.moneyAdded.push({ pennies, note: note || "Quick gain" });
      showToast(`Added ${fmtMoney(pennies)} to purse.`, "ok");
    } else {
      const avail = purse();
      if (pennies > avail) {
        showToast(`Not enough money (has ${fmtMoney(Math.max(0, avail))}).`, "error");
        return;
      }
      S.moneyLost = S.moneyLost || [];
      S.moneyLost.push({ pennies, note: note || "Quick spend" });
      showToast(`Spent ${fmtMoney(pennies)}.`, "info");
    }
    S._qGC = ""; S._qSS = ""; S._qDD = ""; S._qNote = "";
  },
  toggleTheme: () => {
    const next = loadTheme() === "dark" ? "light" : "dark";
    try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
    applyTheme(next);
  },
  speciesTalent: (arg) => {
    const [i, n] = arg.split("|");
    applyWithMagicPrune("Changing species talent", (st) => { st.speciesTalentChoice[i] = n; });
  },
  rollRandomTalent: (i) => {
    const slot = +i;
    let r, name, guard = 0;
    do {
      r = d100();
      name = randomTalentFromRoll(r);
      guard++;
    } while (!canAddCreationTalent(S, name, { skipRandomIndex: slot }) && guard < 200);
    applyWithMagicPrune("Changing random talent", (st) => {
      st.randomTalents = st.randomTalents || [];
      st.randomTalents[slot] = { roll: r, name, base: name };
    });
  },
  manualRandom: (i, el) => {
    if (!el.value) return;
    if (!canAddCreationTalent(S, el.value, { skipRandomIndex: +i })) {
      alert(`You cannot take ${el.value} again — only Talents marked as stackable (e.g. Strong Back) may be taken twice.`);
      return;
    }
    const chosen = el.value;
    applyWithMagicPrune("Changing random talent", (st) => {
      st.randomTalents = st.randomTalents || [];
      st.randomTalents[+i] = { roll: null, name: chosen, base: chosen };
    });
  },
  clearRandomTalent: (i) => {
    applyWithMagicPrune("Removing random talent", (st) => {
      st.randomTalents = st.randomTalents || [];
      st.randomTalents[+i] = null;
    });
  },
  rollDooming: () => {
    const r = d100();
    S.dooming = { roll: r, text: doomingFromRoll(r) };
  },
  manualDooming: (_, el) => { if (el.value) S.dooming = { roll: null, text: el.value, custom: false }; },
  setCustomDooming: () => {
    const text = (S._customDoomingText || "").trim();
    if (!text) { alert("Enter custom dooming text."); return; }
    S.dooming = { roll: null, text, custom: true };
  },
  clearDooming: () => { S.dooming = null; },
  careerTalent: (t) => {
    const ch = parseChoice(t);
    if (ch.fixed && !canAddCreationTalent(S, ch.fixed, { skipCareer: true })) {
      alert(`You already have ${ch.fixed} from Species or Random Talents — pick a different Career Talent.`);
      return;
    }
    applyWithMagicPrune("Changing career talent", (st) => {
      st.careerTalentEntry = t;
      st.careerTalent = ch.fixed || null;
    });
  },
  rollWealth: () => { const c = findCareer(S.career); S.wealth = rollWealth(c.levels[0]); },
  toggleSpell: (n) => { const i = S.spells.indexOf(n); if (i >= 0) S.spells.splice(i, 1); else S.spells.push(n); },
  toggleMiracle: (n) => { const i = S.miracles.indexOf(n); if (i >= 0) S.miracles.splice(i, 1); else S.miracles.push(n); },
  setItemStorage: (key, el) => {
    S.itemLoc = S.itemLoc || {};
    const row = inventoryItems(S).find((it) => it.key === key);
    const val = row && itemIsWeapon(S, row) && el.value === "Worn" ? "Carried" : el.value;
    S.itemLoc[key] = val;
    if (S.worn) delete S.worn[key];
  },
  moveTrappingStack: (arg, el) => {
    arg.split(",").map(decodeURIComponent).forEach((k) => ACTIONS.setItemStorage(k, el));
  },
  toggleTrappingsPref: (key) => {
    const p = trappingsPrefs();
    if (key in p) { p[key] = !p[key]; saveTrappingsPrefs(p); }
  },
  buyItem: (gi) => {
    const g = gearIndex()[+gi];
    if (!g) return;
    S.inventory.push({ name: g.name, price: g.price, enc: g.enc });
    showToast(`Bought ${g.name} (${g.priceText})`, "ok");
  },
  lootItem: (gi) => {
    const g = gearIndex()[+gi];
    if (!g) return;
    S.inventory.push({ name: g.name, price: 0, enc: g.enc, loot: true });
    showToast(`Looted ${g.name}`, "ok");
  },
  toggleNavDone: () => { navShowCompleted = !navShowCompleted; },
  toggleVault: () => {
    syncState.drawerOpen = !syncState.drawerOpen;
    syncState.frozenOrder = syncState.drawerOpen ? rosterEntries().map((c) => c.id) : null;
  },
  reloadActiveChar: () => {
    const id = rosterActiveId();
    const fresh = id ? rosterLoadStateById(id) : null;
    if (fresh) {
      S = fresh;
      toastState.msg = "";
      toastState.actionAct = "";
      toastState.actionLabel = "";
      toastState.actionArg = "";
      showToast("Reloaded latest character changes.", "ok");
    }
  },
  closeVaultBackdrop: (_, el, ev) => {
    if (!ev || ev.target === el) syncState.drawerOpen = false;
  },
  conflictRestoreCopy: (conflictId) => {
    const res = restoreSyncConflict(conflictId, "copy");
    if (!res.ok) { showToast(res.error || "Could not restore character.", "error"); return; }
    S = res.state;
    step = defaultStepForCharacter(S);
    safeSessionSet(STEP_KEY, step);
    loadUndoStackForChar(res.id);
    syncState.drawerOpen = false;
    showToast(`Restored "${S.name}" as a new copy.`, "ok");
  },
  conflictRestoreOverwrite: (conflictId) => {
    if (!confirm("Overwrite your current character with this stashed version?")) return;
    const res = restoreSyncConflict(conflictId, "overwrite");
    if (!res.ok) { showToast(res.error || "Could not restore character.", "error"); return; }
    S = res.state;
    step = defaultStepForCharacter(S);
    safeSessionSet(STEP_KEY, step);
    loadUndoStackForChar(res.id);
    syncState.drawerOpen = false;
    showToast(`Restored stashed version of "${S.name}".`, "ok");
  },
  conflictDismiss: (conflictId) => {
    dismissSyncConflict(conflictId);
    showToast("Removed stashed conflict.", "info");
  },
  rosterOpen: (id) => {
    const next = rosterLoadStateById(id);
    if (next) {
      S = next;
      step = defaultStepForCharacter(S);
      safeSessionSet(STEP_KEY, step);
      loadUndoStackForChar(id);
      syncState.drawerOpen = false;
      liveUi = { condTip: null, showCritForm: false, showPurseForm: false };
    }
  },
  rosterNew: () => {
    try {
      S = rosterCreateNew(newState());
    } catch (err) {
      showToast(err.message || String(err), "error");
      return;
    }
    undoStack.length = 0;
    saveUndoStackForActive();
    step = "species";
    safeSessionSet(STEP_KEY, "species");
    navShowCompleted = false;
    liveUi = { condTip: null, showCritForm: false, showPurseForm: false };
    syncState.drawerOpen = false;
    syncHashFromState({ push: true });
    window.scrollTo(0, 0);
  },
  rosterDup: (id) => {
    let copy;
    try {
      copy = rosterDuplicateById(id);
    } catch (err) {
      showToast(err.message || String(err), "error");
      return;
    }
    if (copy) {
      S = copy;
      undoStack.length = 0;
      saveUndoStackForActive();
    }
  },
  rosterDel: (id) => {
    if (!confirm("Delete this character from your roster (and cloud vault if connected)?")) return;
    const map = loadUndoMap();
    if (map[id]) { delete map[id]; try { safeLocalSet(UNDO_STORE_KEY, JSON.stringify(map)); } catch { /* ignore */ } }
    const next = rosterDeleteById(id);
    if (next) {
      S = next;
      step = defaultStepForCharacter(S);
      safeSessionSet(STEP_KEY, step);
      loadUndoStackForChar(rosterActiveId());
    }
  },
  rosterDedupe: () => {
    const { groups, duplicates } = findRosterDuplicates();
    if (!duplicates.length) { showToast("No duplicate characters found.", "info"); return; }
    const lines = groups.map((g) => {
      const rmNames = g.remove.map((r) => `"${r.name || "(Unnamed)"}"`).join(", ");
      return `• Remove ${rmNames} (keep "${g.keep?.name || "(Unnamed)"}")`;
    }).join("\n");
    if (!confirm(`Remove ${duplicates.length} duplicate character(s) from this device and Firebase?\n\n${lines}`)) return;
    deduplicateRosterAndCloud().then(({ removed, activeId }) => {
      if (activeId) {
        const next = rosterLoadStateById(activeId);
        if (next) { S = next; step = defaultStepForCharacter(S); }
      }
      showToast(`Removed ${removed} duplicate character${removed === 1 ? "" : "s"}.`, "ok");
      render();
    }).catch((err) => {
      showToast(err.message || String(err), "error");
      render();
    });
  },
  authMode: (m) => { authUi.mode = m === "signup" ? "signup" : "signin"; authUi.error = ""; },
  authGoogle: () => {
    if (authUi.busy) return;
    authUi.busy = true;
    authUi.error = "";
    authStartGoogleSignIn().then((sess) => {
      authUi.busy = false;
      if (!sess) return; // same-tab redirect in progress
      authUi.password = "";
      showToast(`Signed in as ${sess.displayName || sess.email}.`, "ok");
      render();
      if (appRole === "gm") {
        refreshGmHubFromCloud();
      } else {
        syncAccountNow({ onActiveUpdated: applySyncedActiveCharacter, onAnyUpdated: () => render() });
      }
    }).catch((err) => {
      authUi.busy = false;
      authUi.error = err.message || String(err);
      showToast(authUi.error, "error");
      render();
    });
  },
  authSignIn: () => {
    if (authUi.busy) return;
    authUi.busy = true;
    authUi.error = "";
    authSignInEmail(authUi.email, authUi.password).then((sess) => {
      authUi.busy = false;
      authUi.password = "";
      showToast(`Signed in as ${sess.displayName || sess.email}.`, "ok");
      render();
      if (appRole === "gm") {
        refreshGmHubFromCloud();
      } else {
        syncAccountNow({ onActiveUpdated: applySyncedActiveCharacter, onAnyUpdated: () => render() });
      }
    }).catch((err) => {
      authUi.busy = false;
      authUi.error = err.message || String(err);
      render();
    });
  },
  authSignUp: () => {
    if (authUi.busy) return;
    authUi.busy = true;
    authUi.error = "";
    authSignUpEmail(authUi.email, authUi.password, authUi.displayName).then((sess) => {
      authUi.busy = false;
      authUi.password = "";
      showToast(`Account created for ${sess.displayName || sess.email}.`, "ok");
      render();
      if (appRole === "gm") {
        refreshGmHubFromCloud();
      } else {
        syncAccountNow({ onActiveUpdated: applySyncedActiveCharacter, onAnyUpdated: () => render() });
      }
    }).catch((err) => {
      authUi.busy = false;
      authUi.error = err.message || String(err);
      render();
    });
  },
  authResetPass: () => {
    const email = (authUi.email || "").trim();
    if (!email) { authUi.error = "Enter your email address above first."; return; }
    authUi.busy = true;
    authUi.error = "";
    authSendPasswordReset(email).then(() => {
      authUi.busy = false;
      showToast(`Password reset email sent to ${email}.`, "ok");
      render();
    }).catch((err) => {
      authUi.busy = false;
      authUi.error = err.message || String(err);
      render();
    });
  },
  authSignOut: () => {
    if (!confirm("Sign out of your Firebase account? Cloud-synced characters stay safe in Firebase and will reload when you sign back in.")) return;
    authSignOut();
    S = rosterLoadStateById(rosterActiveId()) || newState();
    step = defaultStepForCharacter(S);
    safeSessionSet(STEP_KEY, step);
    gmUi.showSwitcher = false;
    gmUi.inspectSlotId = null;
    gmUi.inspectArchiveCharId = null;
    showToast("Signed out.", "info");
  },
  authDeleteAcct: () => {
    if (!confirm("PERMANENTLY delete your Firebase account and all cloud characters? Local copies on this device will stay, but cloud data cannot be recovered.")) return;
    authDeleteAccount().then(() => {
      gmUi.showSwitcher = false;
      gmUi.inspectSlotId = null;
      gmUi.inspectArchiveCharId = null;
      showToast("Account and cloud data deleted.", "info");
      render();
    }).catch((err) => {
      showToast(err.message || String(err), "error");
      render();
    });
  },
  vaultSync: () => {
    syncAccountNow({ onActiveUpdated: applySyncedActiveCharacter, onAnyUpdated: () => render() });
  },
  playerJoinCmp: () => {
    const code = (syncState.inviteInput || "").trim().toUpperCase();
    if (!code) { showToast("Enter a campaign Invite Code.", "error"); return; }
    const user = getAuthUser();
    const list = rosterEntries();
    const chosenCharId = (syncState.joinCharId && list.some((c) => c.id === syncState.joinCharId))
      ? syncState.joinCharId
      : rosterActiveId();
    const chosenEntry = list.find((c) => c.id === chosenCharId);
    if (chosenEntry?.campaignId) {
      const prevCmp = loadPlayerJoinedCampaigns().find((j) => j.campaignId === chosenEntry.campaignId);
      const prevName = prevCmp?.name || "another campaign";
      if (!confirm(`This will move "${chosenEntry.name || "Unnamed"}" out of "${prevName}" (a permanent snapshot will be archived for that GM). Continue?`)) return;
    }
    playerJoinCampaign(code, chosenCharId, user?.displayName || "", syncState.joinNote || "").then((inv) => {
      syncState.inviteInput = "";
      syncState.joinNote = "";
      const msg = inv.status === "pending"
        ? `Join request sent to the GM of "${inv.name}". Waiting for approval.`
        : `Joined "${inv.name}" with "${chosenEntry?.name || "your character"}"!`;
      showToast(msg, "ok");
      render();
    }).catch((err) => {
      showToast(err.message || String(err), "error");
      render();
    });
  },
  playerCancelJoinReq: (campaignId) => {
    playerCancelJoinRequest(campaignId).then(() => {
      showToast("Join request cancelled.", "info");
      render();
    }).catch((err) => {
      showToast(err.message || String(err), "error");
      render();
    });
  },
  playerDismissJoinReq: (campaignId) => {
    playerDismissPendingJoin(campaignId);
    render();
  },
  playerToggleCmpChar: (arg, el) => {
    const [campaignId, charId] = String(arg || "").split("|");
    if (!campaignId || !charId) return;
    const checked = !!el?.checked;
    if (checked) {
      const entry = rosterEntries().find((c) => c.id === charId);
      if (entry?.campaignId && entry.campaignId !== campaignId) {
        const prevCmp = loadPlayerJoinedCampaigns().find((j) => j.campaignId === entry.campaignId);
        const prevName = prevCmp?.name || "another campaign";
        if (!confirm(`This will move "${entry.name || "Unnamed"}" out of "${prevName}" (a permanent snapshot will be archived for that GM). Continue?`)) {
          if (el) el.checked = false;
          return;
        }
      }
    }
    syncState.busyCmpChar = `${campaignId}|${charId}`;
    playerToggleCampaignChar(campaignId, charId, checked).then(() => {
      syncState.busyCmpChar = "";
      showToast(checked ? "Character added to campaign." : "Character left campaign — full editing restored & snapshot archived for GM.", "ok");
      render();
    }).catch((err) => {
      syncState.busyCmpChar = "";
      showToast(err.message || String(err), "error");
      render();
    });
  },
  playerLeaveCmp: (campaignId) => {
    if (!confirm("Leave this GM campaign? Your characters stay in your account with full editing freedom (and a read-only snapshot is archived for your GM).")) return;
    playerLeaveCampaign(campaignId).then(() => {
      showToast("Left campaign — your characters now have full editing freedom.", "info");
      render();
    }).catch((err) => {
      showToast(err.message || String(err), "error");
      render();
    });
  },
  openSharePlayer: () => {
    const charId = rosterActiveId() || "";
    shareUi = {
      open: true,
      source: "player",
      slotId: "",
      charId,
      name: S.name || "Unnamed",
      shareId: S.shareId || "",
      shareOwnerUid: S.shareOwnerUid || "",
      busy: false,
      error: "",
    };
    renderModalIntoDom();
  },
  openShareGm: (slotId) => {
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st) return;
    shareUi = {
      open: true,
      source: "gm",
      slotId,
      charId: row.charId || "",
      name: row.st.name || "Unnamed",
      shareId: row.st.shareId || "",
      shareOwnerUid: row.st.shareOwnerUid || "",
      busy: false,
      error: "",
    };
    renderModalIntoDom();
  },
  closeShareModal: () => {
    shareUi.open = false;
    shareUi.error = "";
    renderModalIntoDom();
  },
  shareOpenSignIn: () => {
    shareUi.open = false;
    syncState.drawerOpen = true;
    renderModalIntoDom();
    renderVaultDrawerIntoDom();
  },
  sharePublish: () => {
    const isGmSrc = shareUi.source === "gm";
    const row = isGmSrc ? gmPartyRows().find((r) => r.slotId === shareUi.slotId) : null;
    const stateObj = isGmSrc ? row?.st : S;
    const charId = isGmSrc ? row?.charId : rosterActiveId();
    if (!stateObj) { shareUi.error = "Character data not available."; renderModalIntoDom(); return; }
    shareUi.busy = true;
    shareUi.error = "";
    renderModalIntoDom();
    const user = getAuthUser();
    const reuseId = shareUi.shareId && shareUi.shareOwnerUid === user?.uid ? shareUi.shareId : "";
    publishCharacterShare({ charId, stateObj, existingShareId: reuseId }).then(async (res) => {
      if (isGmSrc && row && row.st && row.charId) {
        const nextSt = migrateState(Object.assign(newState(), JSON.parse(JSON.stringify(row.st))));
        nextSt.shareId = res.shareId;
        nextSt.shareOwnerUid = res.ownerUid;
        await gmSaveSlotCharacter(row.slotId, row.charId, nextSt).catch(() => {});
      } else {
        S.shareId = res.shareId;
        S.shareOwnerUid = res.ownerUid;
        save();
      }
      shareUi.shareId = res.shareId;
      shareUi.shareOwnerUid = res.ownerUid;
      shareUi.busy = false;
      shareUi.error = "";
      renderModalIntoDom();
      render();
      showToast(reuseId ? "Live share link updated." : "Live share link created!", "ok");
    }).catch((err) => {
      shareUi.busy = false;
      shareUi.error = err.message || String(err);
      renderModalIntoDom();
    });
  },
  sharePublishNew: () => {
    shareUi.shareId = "";
    shareUi.shareOwnerUid = "";
    ACTIONS.sharePublish();
  },
  shareCopyUrl: () => {
    if (!shareUi.shareId) return;
    copyTextHelper(buildShareUrl(shareUi.shareId), "Share link copied to clipboard!");
  },
  shareNativeUrl: () => {
    if (!shareUi.shareId || typeof navigator === "undefined" || typeof navigator.share !== "function") return;
    navigator.share({
      title: `${shareUi.name || "Character"} — Character Sheet`,
      url: buildShareUrl(shareUi.shareId),
    }).catch(() => {});
  },
  shareRevoke: () => {
    if (!shareUi.shareId) return;
    if (!confirm("Revoke this share link? Anyone opening the old link will no longer be able to view this character.")) return;
    const sid = shareUi.shareId;
    const isGmSrc = shareUi.source === "gm";
    shareUi.busy = true;
    shareUi.error = "";
    renderModalIntoDom();
    revokeCharacterShare(sid).then(async () => {
      if (isGmSrc) {
        const row = gmPartyRows().find((r) => r.slotId === shareUi.slotId);
        if (row && row.st && row.charId) {
          const nextSt = migrateState(Object.assign(newState(), JSON.parse(JSON.stringify(row.st))));
          nextSt.shareId = "";
          nextSt.shareOwnerUid = "";
          await gmSaveSlotCharacter(row.slotId, row.charId, nextSt).catch(() => {});
        }
      } else {
        S.shareId = "";
        S.shareOwnerUid = "";
        save();
      }
      shareUi.shareId = "";
      shareUi.shareOwnerUid = "";
      shareUi.busy = false;
      renderModalIntoDom();
      render();
      showToast("Share link revoked.", "info");
    }).catch((err) => {
      shareUi.busy = false;
      shareUi.error = err.message || String(err);
      renderModalIntoDom();
    });
  },
  sharedCopyLink: () => {
    if (!sharedView.shareId) return;
    copyTextHelper(buildShareUrl(sharedView.shareId), "Share link copied!");
  },
  sharedImportCopy: () => {
    const st = sharedView.record?.state;
    if (!st) return;
    let out;
    try {
      out = rosterUpsertImported(st, { mode: "copy" });
    } catch (err) {
      showToast(err.message || String(err), "error");
      return;
    }
    S = out.state;
    undoStack.length = 0;
    sharedView = { shareId: "", loading: false, error: "", record: null };
    try {
      if (window.history && typeof window.history.replaceState === "function") {
        window.history.replaceState(null, "", `${window.location.origin}${window.location.pathname}`);
      }
    } catch { /* ignore */ }
    appRole = "player";
    saveAppRole("player");
    step = "sheet";
    safeSessionSet(STEP_KEY, step);
    showToast(`Saved "${S.name || "Character"}" to your vault.`, "ok");
    render();
  },
  sharedOpenApp: () => {
    sharedView = { shareId: "", loading: false, error: "", record: null };
    try {
      if (window.history && typeof window.history.replaceState === "function") {
        window.history.replaceState(null, "", `${window.location.origin}${window.location.pathname}`);
      }
    } catch { /* ignore */ }
    render();
  },
  sharedRetry: () => { loadSharedCharacterFromUrl(); },
  lookupType: (t) => { lookupFilter.type = t; lookupFilter.open = true; },
  lookupOwned: () => { lookupFilter.ownedOnly = !lookupFilter.ownedOnly; lookupFilter.open = true; },
  lookupToggle: () => {
    lookupFilter.open = !lookupFilter.open;
    if (!lookupFilter.open) lookupFilter.q = "";
    else {
      setTimeout(() => {
        const n = document.querySelector(`.lookup-modal-sheet [data-lookup="q"]`);
        if (n && n.focus) n.focus();
      }, 30);
    }
  },
  lookupClose: () => { lookupFilter.open = false; lookupFilter.q = ""; },
  lookupClearInput: () => {
    lookupFilter.q = "";
    lookupFilter.open = true;
    setTimeout(() => {
      const n = document.querySelector(`.lookup-modal-sheet [data-lookup="q"]`);
      if (n && n.focus) n.focus();
    }, 20);
  },
  lookupClear: () => { lookupFilter = { q: "", type: "all", ownedOnly: false, open: false }; },
  pickContinue: () => {
    ACTIONS.setRole("player");
  },
  pickNewChar: () => {
    appRole = "player";
    saveAppRole("player");
    const list = rosterEntries();
    const hasStarted = !!(S && (S.name || S.species || S.career));
    if (hasStarted && list.length < MAX_CHARS_PER_ACCOUNT) {
      try {
        S = rosterCreateNew(newState());
      } catch (err) {
        showToast(err.message || String(err), "error");
        return;
      }
      undoStack.length = 0;
    } else if (!hasStarted) {
      S = newState();
      undoStack.length = 0;
    }
    step = "species";
    safeSessionSet(STEP_KEY, step);
    navShowCompleted = false;
    liveUi = { condTip: null, showCritForm: false, showPurseForm: false };
    syncHashFromState({ push: true });
    window.scrollTo(0, 0);
  },
  sheetTab: (t) => {
    sheetUi.mobileTab = ["combat", "skills", "talents", "gear", "story", "all"].includes(t) ? t : "combat";
  },
  sheetSkillTrained: () => { sheetUi.trainedOnly = !sheetUi.trainedOnly; },
  mobileSetup: () => {
    lookupFilter.open = false;
    lookupFilter.q = "";
    const inSetup = CREATION_STEPS.has(step) || step === "magic";
    navShowCompleted = true;
    if (!inSetup) {
      const order = ["species", "appearance", "career", "chars", "skills", "talents", "background"];
      step = order.find((k) => issues(S, k).length > 0) || "species";
      safeSessionSet(STEP_KEY, step);
      window.scrollTo(0, 0);
    }
  },
  mobileSearch: () => {
    const isOpen = !!lookupFilter.open || (lookupFilter.q || "").trim().length > 0;
    lookupFilter.open = !isOpen;
    if (!lookupFilter.open) {
      lookupFilter.q = "";
    } else {
      setTimeout(() => {
        const n = document.querySelector(`.lookup-modal-sheet [data-lookup="q"]`) || document.querySelector(`[data-lookup="q"]`);
        if (n && n.focus) n.focus();
      }, 40);
    }
  },
  shopTab: (t) => { shopFilter.tab = ["market", "owned", "purse"].includes(t) ? t : "market"; },
  openMyGear: () => {
    step = "gear";
    safeSessionSet(STEP_KEY, "gear");
    shopFilter.tab = "owned";
    lookupFilter.open = false;
    lookupFilter.q = "";
  },
  shopCat: (cat) => { shopFilter.cat = cat; shopFilter.table = ""; shopFilter.all = false; },
  shopAffordable: () => { shopFilter.affordable = !shopFilter.affordable; shopFilter.all = false; },
  shopToggleCustom: () => { shopFilter.customOpen = !shopFilter.customOpen; },
  shopCashMode: (m) => { shopFilter.cashMode = m === "loss" ? "loss" : "add"; },
  gearToggleNote: (key) => {
    shopFilter.noteKey = shopFilter.noteKey === key ? "" : key;
    if (shopFilter.noteKey) {
      setTimeout(() => {
        const inp = document.querySelector(`.gear-note-edit input[data-item-note]`);
        if (inp && inp.focus) inp.focus();
      }, 20);
    }
  },
  shopShowAll: () => { shopFilter.all = true; },
  sellItem: (i) => { returnBuyItem(S, +i); },
  discardGear: (key) => {
    const msg = key.startsWith("buy:")
      ? "Discard this item? It moves to the discarded log (no shop refund until you restore it)."
      : "Discard this item? It moves to the discarded log below.";
    if (!confirm(msg)) return;
    discardGearByKey(S, key);
  },
  restoreDiscarded: (i) => {
    const entry = (S.discardedLog || [])[+i];
    if (!entry) return;
    if (entry.removedByGm) {
      showToast("GM-removed items require GM approval to restore.", "error");
      return;
    }
    restoreDiscardedGear(S, +i);
    shopFilter.restoreSel = {};
  },
  toggleDiscardRestoreSel: (i) => {
    const idx = +i;
    const eligible = eligibleGmDiscardIndices(S);
    if (!eligible.includes(idx)) return;
    shopFilter.restoreSel = shopFilter.restoreSel || {};
    shopFilter.restoreSel[idx] = !isDiscardRestoreSelected(idx, eligible);
  },
  selectAllDiscardRestore: () => {
    const eligible = eligibleGmDiscardIndices(S);
    if (!eligible.length) return;
    const allSel = eligible.every((idx) => isDiscardRestoreSelected(idx, eligible));
    shopFilter.restoreSel = {};
    eligible.forEach((idx) => { shopFilter.restoreSel[idx] = !allSel; });
  },
  selectDiscardRestoreGroup: (reason) => {
    const target = String(reason || "").trim();
    const eligible = eligibleGmDiscardIndices(S);
    const grp = eligible.filter((idx) => String(S.discardedLog?.[idx]?.gmReason || "").trim() === target);
    if (!grp.length) return;
    shopFilter.restoreSel = shopFilter.restoreSel || {};
    const allGrpSel = grp.every((idx) => isDiscardRestoreSelected(idx, eligible));
    grp.forEach((idx) => { shopFilter.restoreSel[idx] = !allGrpSel; });
  },
  requestDiscardedRestore: (optIdx) => {
    const log = S.discardedLog || [];
    const hasSingleArg = optIdx !== undefined && optIdx !== "" && Number.isFinite(+optIdx);
    const targets = hasSingleArg
      ? [+optIdx].filter((idx) => log[idx] && log[idx].removedByGm && log[idx].restoreRequest?.status !== "pending")
      : selectedDiscardRestoreIndices(S);
    if (!targets.length) {
      showToast("Tick at least one GM-removed item first.", "error");
      return;
    }
    const reason = String(shopFilter.restoreReason || "").trim().slice(0, 200);
    if (!reason) {
      showToast("Enter a short reason for your GM before requesting restore.", "error");
      setTimeout(() => {
        const el = document.querySelector(`[data-discard-req="batch"]`);
        if (el && el.focus) el.focus();
      }, 10);
      return;
    }
    const now = Date.now();
    targets.forEach((idx) => {
      log[idx].restoreRequest = { status: "pending", reason, at: now };
    });
    shopFilter.restoreSel = {};
    shopFilter.restoreReason = "";
    save();
    if (isSignedIn() && typeof pushSingleUserChar === "function") {
      const cid = rosterActiveId();
      if (cid) pushSingleUserChar(cid);
    }
    const msg = targets.length === 1
      ? `Restore request sent to your GM for "${log[targets[0]].name}".`
      : `Restore request sent to your GM for ${targets.length} items.`;
    showToast(msg, "ok");
  },
  cancelDiscardedRestore: (i) => {
    const idx = +i;
    const entry = (S.discardedLog || [])[idx];
    if (!entry || !entry.removedByGm) return;
    delete entry.restoreRequest;
    save();
    if (isSignedIn() && typeof pushSingleUserChar === "function") {
      const cid = rosterActiveId();
      if (cid) pushSingleUserChar(cid);
    }
    showToast("Restore request cancelled.", "info");
  },
  cancelAllDiscardedRestores: () => {
    let count = 0;
    (S.discardedLog || []).forEach((e) => {
      if (e && e.removedByGm && e.restoreRequest?.status === "pending") {
        delete e.restoreRequest;
        count += 1;
      }
    });
    if (!count) return;
    save();
    if (isSignedIn() && typeof pushSingleUserChar === "function") {
      const cid = rosterActiveId();
      if (cid) pushSingleUserChar(cid);
    }
    showToast(`Cancelled ${count} pending restore request${count === 1 ? "" : "s"}.`, "info");
  },
  deleteDiscardedPermanently: (i) => {
    const idx = +i;
    const log = S.discardedLog || [];
    const entry = log[idx];
    if (!entry) return;
    const msg = entry.removedByGm
      ? `Permanently delete GM-removed item "${entry.name}" from your discarded log? You won't be able to request its restore afterwards.`
      : `Permanently delete "${entry.name}" from your discarded log? This cannot be undone.`;
    if (!confirm(msg)) return;
    const name = entry.name || "item";
    log.splice(idx, 1);
    shopFilter.restoreSel = {};
    save();
    if (isSignedIn() && typeof pushSingleUserChar === "function") {
      const cid = rosterActiveId();
      if (cid) pushSingleUserChar(cid);
    }
    showToast(`Permanently deleted "${name}" from discarded log.`, "info");
  },
  deleteSelectedDiscarded: () => {
    const targets = selectedDiscardRestoreIndices(S);
    if (!targets.length) {
      showToast("Tick at least one item first.", "error");
      return;
    }
    if (!confirm(`Permanently delete ${targets.length} selected item${targets.length === 1 ? "" : "s"} from your discarded log? This cannot be undone.`)) return;
    const log = S.discardedLog || [];
    [...targets].sort((a, b) => b - a).forEach((idx) => { if (log[idx]) log.splice(idx, 1); });
    shopFilter.restoreSel = {};
    save();
    if (isSignedIn() && typeof pushSingleUserChar === "function") {
      const cid = rosterActiveId();
      if (cid) pushSingleUserChar(cid);
    }
    showToast(`Permanently deleted ${targets.length} item${targets.length === 1 ? "" : "s"} from discarded log.`, "info");
  },
  clearPlayerDiscarded: () => {
    const log = S.discardedLog || [];
    const count = log.filter((e) => e && !e.removedByGm).length;
    if (!count) return;
    if (!confirm(`Permanently clear all ${count} player-discarded items from your log? This cannot be undone.`)) return;
    S.discardedLog = log.filter((e) => e && e.removedByGm);
    shopFilter.restoreSel = {};
    save();
    if (isSignedIn() && typeof pushSingleUserChar === "function") {
      const cid = rosterActiveId();
      if (cid) pushSingleUserChar(cid);
    }
    showToast(`Cleared ${count} player-discarded item${count === 1 ? "" : "s"}.`, "info");
  },
  addCustomItem: () => {
    const name = (S._customName || "").trim();
    if (!name) { showToast("Enter a name for the custom item.", "error"); return; }
    const encRaw = String(S._customEnc ?? "").trim();
    let encVal = 0;
    if (encRaw !== "") {
      const pEnc = parseAmount(encRaw, { min: 0, max: 99, integer: true, label: "Encumbrance" });
      if (!pEnc.ok) { showToast(pEnc.error, "error"); return; }
      encVal = pEnc.value;
    }
    const category = S._customCat || "trap";
    const item = { name, enc: encVal, category };
    if (category === "weapon") {
      if (S._customWeaponGroup) item.group = S._customWeaponGroup;
      if ((S._customReach || "").trim()) item.reach = S._customReach.trim();
      if ((S._customRange || "").trim()) item.range = S._customRange.trim();
      if ((S._customDamage || "").trim()) item.damage = S._customDamage.trim();
      if ((S._customQualities || "").trim()) item.qualities = S._customQualities.trim();
    } else if (category === "armour") {
      if ((S._customLocations || "").trim()) item.locations = S._customLocations.trim();
      if (S._customAp != null && S._customAp !== "") item.ap = String(S._customAp);
      if ((S._customPenalty || "").trim()) item.penalty = S._customPenalty.trim();
      if ((S._customQualities || "").trim()) item.qualities = S._customQualities.trim();
    }
    S.customItems = S.customItems || [];
    S.customItems.push(item);
    const customNote = (S._customNote || "").trim();
    if (customNote) {
      S.itemNotes = S.itemNotes || {};
      S.itemNotes[`custom:${S.customItems.length - 1}`] = customNote;
    }
    S._customName = ""; S._customEnc = ""; S._customCat = "trap"; S._customNote = "";
    S._customWeaponGroup = ""; S._customReach = ""; S._customRange = "";
    S._customDamage = ""; S._customQualities = "";
    S._customLocations = ""; S._customAp = ""; S._customPenalty = "";
    shopFilter.customOpen = false;
    showToast(`Added custom item "${name}"`, "ok");
  },
  addMoney: () => {
    const parsed = parseCoinsInput(S._addGC, S._addSS, S._addDD);
    if (!parsed.ok) { showToast(parsed.error, "error"); return; }
    S.moneyAdded = S.moneyAdded || [];
    S.moneyAdded.push({ pennies: parsed.pennies, note: (S._addMoneyNote || "").trim() });
    S._addGC = ""; S._addSS = ""; S._addDD = ""; S._addMoneyNote = "";
  },
  removeMoney: (i) => { S.moneyAdded.splice(+i, 1); },
  addFateEntry: () => {
    const parsed = parseAmount(S._fateDelta, { min: -20, max: 20, integer: true, label: "Fate/Fortune change" });
    if (!parsed.ok || parsed.value === 0) { showToast("Enter a non-zero whole number (e.g. -1 or 1).", "error"); return; }
    S.fateLog = S.fateLog || [];
    S.fateLog.push({ stat: S._fateStat === "fortune" ? "fortune" : "fate", delta: parsed.value, note: (S._fateNote || "").trim() });
    S._fateDelta = ""; S._fateNote = "";
  },
  removeFateEntry: (i) => { S.fateLog.splice(+i, 1); },
  loseMoney: () => {
    const parsed = parseCoinsInput(S._loseGC, S._loseSS, S._loseDD);
    if (!parsed.ok) { showToast(parsed.error, "error"); return; }
    const avail = purse();
    if (parsed.pennies > avail) {
      showToast(`Not enough money (has ${fmtMoney(Math.max(0, avail))}).`, "error");
      return;
    }
    S.moneyLost = S.moneyLost || [];
    S.moneyLost.push({ pennies: parsed.pennies, note: (S._loseMoneyNote || "").trim() });
    S._loseGC = ""; S._loseSS = ""; S._loseDD = ""; S._loseMoneyNote = "";
  },
  removeMoneyLost: (i) => { S.moneyLost.splice(+i, 1); },
  print: () => {
    if (step !== "sheet") ACTIONS.go("sheet");
    render();
    setTimeout(() => {
      if (window.AndroidBridge?.printPage) window.AndroidBridge.printPage(`${S.name || "Character"} Sheet`);
      else window.print();
    }, 50);
  },
  addXp: () => {
    const raw = document.getElementById("xpAdd")?.value;
    const parsed = parseAmount(raw, { min: 1, max: 100000, integer: true, label: "XP amount" });
    if (!parsed.ok) { showToast(parsed.error, "error"); return; }
    const v = parsed.value;
    if (v > 1000 && !confirm(`Award +${v} XP? That is a large amount — continue?`)) return;
    snapshot();
    S.xp.total += v;
    S.xp.log.push({ label: `Awarded: ${document.getElementById("xpNote").value || "XP"}`, cost: 0, award: v, source: "player", ts: Date.now() });
  },
  editPlayerXpStart: (idxStr) => {
    const idx = +idxStr;
    const e = S.xp?.log?.[idx];
    if (!e || !(e.award > 0) || e.source === "gm") return;
    advEditXp = { idx, amt: String(e.award), label: e.label || "" };
  },
  editPlayerXpCancel: () => { advEditXp = null; },
  editPlayerXpSave: () => {
    if (!advEditXp) return;
    const { idx, amt, label } = advEditXp;
    const e = S.xp?.log?.[idx];
    if (!e || !(e.award > 0) || e.source === "gm") { advEditXp = null; return; }
    const parsed = parseAmount(amt, { min: 1, max: 100000, integer: true, label: "XP amount" });
    if (!parsed.ok) { showToast(parsed.error, "error"); return; }
    const nextAmt = parsed.value;
    if (nextAmt > 1000 && nextAmt !== e.award && !confirm(`Set XP award to +${nextAmt} XP? Continue?`)) return;
    snapshot();
    S.xp.total = Math.max(0, (S.xp.total || 0) + (nextAmt - e.award));
    e.award = nextAmt;
    e.label = String(label || "").trim() || "Awarded: XP";
    e.editedAt = Date.now();
    advEditXp = null;
    showToast("Awarded XP entry updated.", "ok");
  },
  deletePlayerXpAward: (idxStr) => {
    const idx = +idxStr;
    const e = S.xp?.log?.[idx];
    if (!e || !(e.award > 0) || e.source === "gm") return;
    if (!confirm(`Remove awarded XP entry (+${e.award} XP)?`)) return;
    snapshot();
    S.xp.total = Math.max(0, (S.xp.total || 0) - e.award);
    S.xp.log.splice(idx, 1);
    if (advEditXp && advEditXp.idx === idx) advEditXp = null;
    showToast(`Removed +${e.award} XP entry.`, "info");
  },
  setAdvMode: (m) => {
    const mode = m === "1" ? "1" : "5";
    if (mode === "1") {
      if (!activeIndividualAdvPolicy().allowed) {
        showToast("Individual +1 advances require GM permission (Appendix II).", "error");
        return;
      }
      S.advMode = "1";
      return;
    }
    const partials = partialAdvances(S);
    if (partials.length) {
      showToast(`Reach a multiple of 5 before returning to +5: ${partials.map((p) => `${p.name} (+${p.totalPts})`).join(", ")}.`, "error");
      return;
    }
    S.advMode = "5";
  },
  buyChar: (ch) => {
    const career = charAvailable(S, ch);
    const policy = activeIndividualAdvPolicy();
    const pts = S.advPts?.chars?.[ch] || 0;
    const step = (policy.allowed && S.advMode === "1") || pts > 0 ? 1 : 5;
    const cost = nextCharAdvCost(S, ch, step, career);
    const completes5 = step === 5 || pts + 1 >= 5;
    const afterPts = charAdvPoints(S, ch) + step;
    const label = step === 1
      ? `${ch} +1 → +${afterPts} (${cost} XP${career ? "" : ", non-career"})`
      : `${ch} +5 (${cost} XP${career ? "" : ", non-career"})`;
    if (spend(cost, label, career && completes5)) applyCharAdvance(S, ch, step);
  },
  buySkill: (name) => {
    const policy = activeIndividualAdvPolicy();
    const pts = S.advPts?.skills?.[name] || 0;
    const step = (policy.allowed && S.advMode === "1") || pts > 0 ? 1 : 5;
    const cost = nextSkillAdvCost(S, name, step, true);
    const completes5 = step === 5 || pts + 1 >= 5;
    const afterPts = skillAdvPoints(S, name) + step;
    const label = step === 1
      ? `${name} +1 → +${afterPts} (${cost} XP)`
      : `${name} +5 (${cost} XP)`;
    if (spend(cost, label, completes5)) applySkillAdvance(S, name, step);
  },
  buyNonCareerSkill: () => {
    const name = (S._ncSkill || "").replace(/\s*\(\)\s*$/, "").trim();
    if (!name || !findSkill(name)) { alert("Unknown skill."); return; }
    const career = isCareerSkill(S, name);
    const policy = activeIndividualAdvPolicy();
    const pts = S.advPts?.skills?.[name] || 0;
    const step = (policy.allowed && S.advMode === "1") || pts > 0 ? 1 : 5;
    const cost = nextSkillAdvCost(S, name, step, career);
    const completes5 = step === 5 || pts + 1 >= 5;
    const afterPts = skillAdvPoints(S, name) + step;
    const label = step === 1
      ? `${name} +1 → +${afterPts} (${cost} XP${career ? "" : ", non-career"})`
      : `${name} +5 (${cost} XP${career ? "" : ", non-career"})`;
    if (spend(cost, label, career && completes5)) applySkillAdvance(S, name, step);
  },
  buyTalent: (name) => { if (spend(TALENT_XP, `Talent: ${name} (${TALENT_XP} XP)`, true)) S.boughtTalents.push(name); },
  buyNonCareerTalent: () => {
    const name = (S._ncTalent || "").trim();
    if (!name || !findTalent(name)) { alert("Unknown talent."); return; }
    if (spend(TALENT_XP, `Talent: ${name} (${TALENT_XP} XP, non-career)`, false)) S.boughtTalents.push(name);
  },
  buySpell: () => {
    const sp = findSpell(S._newSpell);
    if (!sp) return;
    const petty = S.spells.filter((n) => (findSpell(n) || {}).lore === "Petty").length;
    const cost = sp.lore === "Petty" ? spellCost(PETTY_XP, petty) : spellCost(SPELL_XP, S.spells.length - petty);
    if (spend(cost, `Spell: ${sp.name} (${cost} XP)`, false)) { S.spells.push(sp.name); S._newSpell = ""; }
  },
  buyMiracle: () => {
    const m = findMiracle(S._newMiracle);
    if (!m) return;
    const cost = spellCost(SPELL_XP, S.miracles.length);
    if (spend(cost, `Miracle: ${m.name} (${cost} XP)`, false)) { S.miracles.push(m.name); S._newMiracle = ""; }
  },
  tick: () => { snapshot(); S.ticks += 1; S.xp.log.push({ label: "Acquired next-level Trapping (+1 tick)", cost: 0 }); },
  advanceCareer: () => {
    const c = findCareer(S.career);
    if (spend(ADVANCE_CAREER_XP, `Advanced to ${c.levels[S.careerLevel].title} (${ADVANCE_CAREER_XP} XP)`, false)) { S.careerLevel += 1; S.ticks = 0; }
  },
  changeCareer: () => {
    const nc = findCareer(S._newCareer); const c = findCareer(S.career);
    if (!nc) return;
    const cost = nc.class === c.class ? CHANGE_CAREER_XP.same : CHANGE_CAREER_XP.other;
    if (!confirm(`Change career to ${nc.name} for ${cost} XP?`)) return;
    if (spend(cost, `Changed career: ${c.name} → ${nc.name} (${cost} XP)`, false)) {
      S.careerHistory.push(`${c.name} (${c.levels[S.careerLevel - 1].title})`);
      S.career = nc.name; S.careerLevel = 1; S.ticks = 0; S._newCareer = "";
    }
  },
  undo: () => {
    const s = undoStack.pop();
    if (s) {
      S = Object.assign(newState(), JSON.parse(s));
      migrateState(S);
      saveUndoStackForActive();
    }
  },
  newChar: () => {
    if (!canCreateAnotherChar()) {
      showToast(rosterLimitError(), "error");
      return;
    }
    if (confirm("Start a new blank character? (Your current character stays saved in Characters.)")) {
      try {
        S = rosterCreateNew(newState());
      } catch (err) {
        showToast(err.message || String(err), "error");
        return;
      }
      undoStack.length = 0;
      step = "species";
      safeSessionSet(STEP_KEY, "species");
      navShowCompleted = false;
      liveUi = { condTip: null, showCritForm: false, showPurseForm: false };
      syncHashFromState({ push: true });
      window.scrollTo(0, 0);
    }
  },
  saveJson: () => {
    const exportObj = Object.assign({ _charId: rosterActiveId() }, S);
    const json = JSON.stringify(exportObj, null, 1);
    if (!json || json.length < 2) {
      showToast("Could not serialize character data.", "error");
      return;
    }
    const filename = `${(S.name || "character").replace(/[^\w-]+/g, "_")}.character.json`;
    if (window.AndroidBridge?.saveFile) {
      const encoded = utf8ToBase64(json);
      window.AndroidBridge.saveFile(filename, "application/json", encoded);
      return;
    }
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  },
  loadJson: () => document.getElementById("fileIn").click(),
  dismissToast: () => {
    if (toastState.timer) { clearTimeout(toastState.timer); toastState.timer = null; }
    toastState.msg = "";
    renderToastIntoDom();
  },
  importConfirmOverwrite: () => {
    if (!pendingImport) return;
    const { state, match } = pendingImport;
    pendingImport = null;
    const out = rosterUpsertImported(state, { mode: "overwrite", targetId: match.entry.id });
    S = out.state;
    undoStack.length = 0;
    step = "sheet";
    showToast(`Updated "${S.name || "Character"}" (other characters preserved).`, "ok");
  },
  importConfirmCopy: () => {
    if (!pendingImport) return;
    const { state } = pendingImport;
    let out;
    try {
      out = rosterUpsertImported(state, { mode: "copy" });
    } catch (err) {
      pendingImport = null;
      showToast(err.message || String(err), "error");
      return;
    }
    pendingImport = null;
    S = out.state;
    undoStack.length = 0;
    step = "sheet";
    showToast(`Imported "${S.name || "Character"}" as a new copy.`, "ok");
  },
  importCancel: () => {
    pendingImport = null;
    showToast("Import cancelled.", "info");
  },
  setRole: (role) => {
    if (role !== "player" && role !== "gm" && role !== "dev") return;
    appRole = role;
    saveAppRole(role);
    gmUi.lockError = "";
    gmUi.lockPass = "";
    gmUi.newCmpError = "";
    gmUi.showSwitcher = false;
    gmUi.moreOpen = false;
    authUi.error = "";
    devUi.lockError = "";
    devUi.lockPass = "";
    devUi.lockPass2 = "";
    if (role === "gm" && isSignedIn()) {
      refreshGmHubFromCloud();
    } else if (role === "player") {
      // Always reload active character from local roster so GM changes made in the same session are immediately visible
      const freshActive = rosterLoadStateById(rosterActiveId());
      if (freshActive) S = freshActive;
      if (!safeSessionGet(STEP_KEY) || (step === "species" && isPastCreation(S))) {
        step = defaultStepForCharacter(S);
      }
      if (isSignedIn()) {
        syncAccountNow({ onActiveUpdated: applySyncedActiveCharacter, onAnyUpdated: () => render() });
      }
    } else if (role === "dev" && isDevUnlocked() && isSignedIn()) {
      syncGmCampaignsFromCloud().then(() => { if (appRole === "dev") render(); });
    }
    syncHashFromState({ push: true });
  },
  gmRefreshCampaigns: () => {
    refreshGmHubFromCloud({ toastOnFinish: true });
  },
  switchRole: () => {
    appRole = null;
    saveAppRole(null);
    gmUi.showSwitcher = false;
    gmUi.moreOpen = false;
    gmUi.newCmpError = "";
    gmUi.inspectSlotId = null;
    gmUi.inspectArchiveCharId = null;
    authUi.error = "";
    devUi.lockError = "";
    devUi.lockPass = "";
    devUi.lockPass2 = "";
    syncHashFromState({ push: true });
  },
  devUnlock: () => {
    const pw = devUi.lockPass || "";
    if (!pw) { devUi.lockError = "Enter your Developer password."; return; }
    unlockDevView(pw).then((ok) => {
      if (!ok) { devUi.lockError = "Incorrect Developer password."; render(); return; }
      devUi.lockError = "";
      devUi.lockPass = "";
      devUi.rawJson = "";
      ACTIONS.devLoadFeedback();
      ACTIONS.devLoadErrorLogs();
      render();
    });
  },
  devLock: () => {
    lockDevView();
    devUi.lockPass = "";
    devUi.lockError = "";
    devUi.rawJson = "";
    showToast("Developer View locked.", "info");
  },
  devSeedHero: () => {
    const sample = Object.assign(newState(), {
      name: "Karl Franz-Test",
      species: "human",
      speciesMode: "first",
      career: "Soldier",
      careerMode: "first",
      charMethod: "A",
      rollsA: [16, 12, 14, 15, 13, 12, 11, 11, 13, 12],
      charBonus: { WS: 3, T: 3 },
      speciesSkills: [
        { opt: "Cool", name: "Cool" }, { opt: "Evaluate", name: "Evaluate" },
        { opt: "Gossip", name: "Gossip" }, { opt: "Leadership", name: "Leadership" },
        { opt: "Melee (Basic)", name: "Melee (Basic)" },
      ],
      careerAdv: { "Melee (Basic)": 2, Dodge: 2, Endurance: 2, Perception: 2 },
      ambition: "Earn a sergeant's stripes",
      partyAmbition: "Clear the road to Altdorf",
      wealth: { pennies: 1440, text: "6 GC" },
      inventory: [
        { name: "Backpack", price: 60, enc: 2 },
        { name: "Mail Shirt", price: 1200, enc: 2 },
        { name: "Hand Weapon", price: 240, enc: 1 },
        { name: "Rations (1 day)", price: 12, enc: 1 },
      ],
      itemLoc: { "buy:0": "Worn", "buy:1": "Worn", "buy:3": "Backpack" },
      xp: { total: 250, log: [{ label: "Dev Seed", cost: 0, award: 250, source: "gm", ts: Date.now() }] },
    });
    migrateState(sample);
    S = rosterCreateNew(sample);
    devUi.rawJson = "";
    showToast(`Seeded sample hero "${S.name}" into Player Roster.`, "ok");
  },
  devExportDebug: () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      storageWritable: devCheckLocalStorageWritable(),
      webCrypto: typeof crypto !== "undefined" && !!crypto.subtle,
      androidBridge: !!(typeof window !== "undefined" && window.AndroidBridge),
      storage: listAppStorageEntries(),
    };
    const json = JSON.stringify(payload, null, 2);
    const fn = `dkl_debug_${Date.now()}.json`;
    if (window.AndroidBridge?.saveFile) {
      window.AndroidBridge.saveFile(fn, "application/json", utf8ToBase64(json));
      showToast("Debug snapshot exported.", "ok");
      return;
    }
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fn;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast("Debug snapshot downloaded.", "ok");
  },
  devCopyKey: (key) => {
    const val = safeLocalGet(key) || "";
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(val).then(() => showToast(`Copied ${key}.`, "ok")).catch(() => showToast("Copy failed.", "error"));
    } else {
      showToast(`${key}: ${val.length} chars`, "info");
    }
  },
  devDeleteKey: (key) => {
    if (!confirm(`Delete storage key "${key}"?`)) return;
    devDeleteStorageKey(key);
    showToast(`Deleted "${key}".`, "info");
  },
  devWipeAll: () => {
    if (!confirm("Wipe ALL local app storage on this device (keeps Firebase cloud data untouched)?")) return;
    listAppStorageEntries().forEach((r) => devDeleteStorageKey(r.key));
    authSignOut();
    lockDevView();
    appRole = null;
    S = newState();
    showToast("All local storage cleared.", "info");
  },
  devApplyRawJson: () => {
    const res = validateCharacterJson(devUi.rawJson || JSON.stringify(S));
    if (!res.ok) { showToast(res.error, "error"); return; }
    S = res.state;
    safeLocalSet(STORE_KEY, JSON.stringify(S));
    rosterSaveActiveState(S);
    devUi.rawJson = JSON.stringify(S, null, 2);
    showToast("Active character updated from raw JSON.", "ok");
  },
  devReloadRawJson: () => { devUi.rawJson = JSON.stringify(S, null, 2); },
  gmOpenSwitcher: () => {
    gmUi.showSwitcher = true;
    gmUi.showNewCampaign = false;
    gmUi.inspectSlotId = null;
    gmUi.moreOpen = false;
    syncHashFromState({ push: true });
  },
  gmOpenCampaign: (id) => {
    setActiveGmCampaignId(id);
    gmUi.showSwitcher = false;
    gmUi.showNewCampaign = false;
    gmUi.inspectSlotId = null;
    gmUi.moreOpen = false;
    gmUi.tab = "overview";
    syncHashFromState({ push: true });
    gmSyncAllVaults().then(() => { if (appRole === "gm") render(); });
  },
  gmToggleNewCampaign: () => {
    gmUi.showNewCampaign = !gmUi.showNewCampaign;
    gmUi.newCmpError = "";
  },
  gmCreateCampaign: () => {
    const name = (gmUi.newCmpName || "").trim();
    const gmName = (gmUi.newCmpGm || getAuthUser()?.displayName || "").trim();
    if (!name) { gmUi.newCmpError = "Enter a campaign name."; return; }
    gmUi.newCmpError = "";
    createGmCampaign(name, gmName).then((cmp) => {
      gmUi.showSwitcher = false;
      gmUi.showNewCampaign = false;
      gmUi.newCmpName = "";
      gmUi.newCmpGm = "";
      gmUi.tab = "vaults";
      gmUi.inspectSlotId = null;
      showToast(`Campaign "${cmp.name}" created! Invite code: ${cmp.inviteCode}`, "ok");
      render();
    }).catch((err) => {
      gmUi.newCmpError = err.message || String(err);
      render();
    });
  },
  gmCopyInvite: () => {
    const cmp = getActiveGmCampaign();
    if (!cmp || !cmp.inviteCode) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(cmp.inviteCode)
        .then(() => showToast(`Copied Invite Code: ${cmp.inviteCode}`, "ok"))
        .catch(() => alert(`Campaign Invite Code:\n${cmp.inviteCode}`));
    } else {
      alert(`Campaign Invite Code:\n${cmp.inviteCode}`);
    }
  },
  gmRegenInvite: (id) => {
    if (!confirm("Generate a new Invite Code? The old Invite Code will stop working for new players (existing players stay in the campaign).")) return;
    regenerateGmInviteCode(id).then((code) => {
      showToast(`New Invite Code: ${code}`, "ok");
      render();
    }).catch((err) => showToast(err.message || String(err), "error"));
  },
  gmToggleIndividualAdv: (id) => {
    const cmp = loadGmCampaigns().find((c) => c.id === id);
    if (!cmp || gmUi.ruleBusy) return;
    const nextVal = !cmp.allowIndividualAdv;
    gmUi.ruleBusy = true;
    render();
    setGmCampaignIndividualAdv(id, nextVal).then((saved) => {
      gmUi.ruleBusy = false;
      showToast(saved
        ? `Enabled +1 Individual Advances (Appendix II) for "${cmp.name}".`
        : `Switched "${cmp.name}" back to standard +5 advances.`, "ok");
      render();
    }).catch((err) => {
      gmUi.ruleBusy = false;
      showToast(err.message || String(err), "error");
      render();
    });
  },
  gmDeleteCampaign: (id) => {
    const cmp = loadGmCampaigns().find((c) => c.id === id);
    if (!cmp) return;
    if (!confirm(`Delete campaign "${cmp.name}"? (Players' own characters are NOT deleted.)`)) return;
    deleteGmCampaign(id).then(() => {
      gmUi.inspectSlotId = null;
      gmUi.showSwitcher = !getActiveGmCampaign();
      showToast(`Deleted campaign "${cmp.name}".`, "info");
      render();
    }).catch((err) => showToast(err.message || String(err), "error"));
  },
  gmTab: (tab) => {
    gmUi.tab = ["overview", "party", "xp", "combat", "corruption", "gear", "vaults"].includes(tab) ? tab : "overview";
    gmUi.inspectSlotId = null;
    gmUi.inspectArchiveCharId = null;
    gmUi.moreOpen = false;
    syncHashFromState({ push: true });
  },
  gmToggleMore: () => {
    gmUi.moreOpen = !gmUi.moreOpen;
  },
  gmCloseMore: () => {
    gmUi.moreOpen = false;
  },
  gmToggleCombatSort: () => {
    gmUi.combatSortByInit = gmUi.combatSortByInit === false;
  },
  gmGearStagePartyCoins: () => {
    const active = gmPartyRows().filter((p) => p.st && p.D && p.secretKey);
    if (!active.length) { showToast("No active characters to award coins to.", "error"); return; }
    const pl = gmUi.partyLoot || { gc: "", ss: "", dd: "", note: "", splitEqually: true };
    const parsed = parseCoinsInput(pl.gc, pl.ss, pl.dd);
    if (!parsed.ok) { showToast(parsed.error, "error"); return; }
    const totalPennies = parsed.pennies;
    const note = String(pl.note || "").trim().slice(0, 160) || (pl.splitEqually !== false ? "Party loot split" : "Party coin reward");
    const split = pl.splitEqually !== false;
    const n = active.length;
    const baseShare = split ? Math.floor(totalPennies / n) : totalPennies;
    const rem = split ? (totalPennies % n) : 0;
    if (split && baseShare === 0 && rem === 0) { showToast("Enter at least 1 penny to split.", "error"); return; }
    let stagedCount = 0;
    active.forEach((p, idx) => {
      const share = baseShare + (idx < rem ? 1 : 0);
      if (share <= 0) return;
      updateGmGearRecord(p.secretKey, (rec) => {
        rec.coins.push({ deltaPennies: share, note, ts: Date.now() });
      });
      stagedCount += 1;
    });
    gmUi.partyLoot = Object.assign({}, pl, { gc: "", ss: "", dd: "", note: "" });
    showToast(split
      ? `Staged ${fmtMoney(totalPennies)} split across ${stagedCount} PC${stagedCount === 1 ? "" : "s"} (click Reveal All Pending to sync).`
      : `Staged ${fmtMoney(totalPennies)} each for ${stagedCount} PC${stagedCount === 1 ? "" : "s"} (click Reveal All Pending to sync).`, "ok");
  },
  gmGearStagePartyItem: () => {
    const active = gmPartyRows().filter((p) => p.st && p.D && p.secretKey);
    if (!active.length) { showToast("No active characters to give items to.", "error"); return; }
    const pl = gmUi.partyLoot || {};
    const name = String(pl.itemName || "").trim().slice(0, 120);
    if (!name) { showToast("Enter an item name to give to the party.", "error"); return; }
    const catMatch = findGear(name);
    const encRaw = String(pl.itemEnc ?? "").trim();
    let encVal = catMatch ? encOf(catMatch.name) : 0;
    if (encRaw !== "") {
      const pEnc = parseAmount(encRaw, { min: 0, max: 99, integer: true, label: "Encumbrance" });
      if (!pEnc.ok) { showToast(pEnc.error, "error"); return; }
      encVal = pEnc.value;
    }
    const note = String(pl.itemNote || "").trim().slice(0, 200);
    const finalName = catMatch ? catMatch.name : name;
    active.forEach((p) => {
      updateGmGearRecord(p.secretKey, (rec) => {
        rec.adds.push({ name: finalName, enc: encVal, loc: "Carried", note, catalog: !!catMatch, ts: Date.now() });
      });
    });
    gmUi.partyLoot = Object.assign({}, pl, { itemName: "", itemEnc: "", itemNote: "" });
    showToast(`Staged "${finalName}" for all ${active.length} PC${active.length === 1 ? "" : "s"} (click Reveal All Pending to sync).`, "ok");
  },
  gmGearRevealAll: () => {
    const active = gmPartyRows().filter((p) => {
      if (!p.st || !p.D || !p.secretKey) return false;
      const r = getGmGearRecord(p.secretKey);
      return (r.adds.length + r.removals.length + r.coins.length) > 0;
    });
    if (!active.length) return;
    (async () => {
      let okCount = 0;
      let errMsg = "";
      for (const p of active) {
        try {
          const done = await revealGmGearForSlot(p.slotId, { quiet: true });
          if (done) okCount += 1;
        } catch (err) {
          errMsg = err?.message || String(err);
        }
      }
      if (errMsg) showToast(`Synced ${okCount}/${active.length} characters (error: ${errMsg}).`, "error");
      else if (okCount) showToast(`Synced pending secret gear & coins to ${okCount} character${okCount === 1 ? "" : "s"}.`, "ok");
      render();
    })();
  },
  gmCombatTurn: (dirStr) => {
    const dir = parseInt(dirStr, 10) || 1;
    const total = gmCombatTurnOrder().length;
    if (!total) return;
    updateGmCombatTracker((tr) => {
      let next = (tr.turnIdx % total) + dir;
      if (next >= total) {
        tr.round += 1;
        tr.turnIdx = 0;
      } else if (next < 0) {
        if (tr.round > 1) {
          tr.round -= 1;
          tr.turnIdx = total - 1;
        } else {
          tr.turnIdx = 0;
        }
      } else {
        tr.turnIdx = next;
      }
    });
  },
  gmCombatReset: () => {
    updateGmCombatTracker((tr) => { tr.round = 1; tr.turnIdx = 0; });
    showToast("Combat tracker reset to Round 1.", "info");
  },
  gmNpcAdd: () => {
    const d = gmUi.npcDraft || {};
    const name = String(d.name || "").trim();
    if (!name) { showToast("Enter an enemy or NPC name.", "error"); return; }
    const pInit = parseAmount(d.init, { min: 0, max: 200, integer: true, label: "Initiative" });
    if (!pInit.ok) { showToast(pInit.error, "error"); return; }
    const pW = parseAmount(d.wounds, { min: 1, max: 999, integer: true, label: "Wounds" });
    if (!pW.ok) { showToast(pW.error, "error"); return; }
    const pTb = parseAmount(d.tb === "" ? "0" : d.tb, { min: 0, max: 50, integer: true, label: "TB" });
    if (!pTb.ok) { showToast(pTb.error, "error"); return; }
    updateGmCombatTracker((tr) => {
      tr.npcs.push({
        id: randomId("npc_", 8),
        name: name.slice(0, 80),
        init: pInit.value,
        maxW: pW.value,
        curW: pW.value,
        tb: pTb.value,
        note: String(d.note || "").trim().slice(0, 140),
        conds: {},
      });
    });
    gmUi.npcDraft.name = "";
    gmUi.npcDraft.note = "";
    showToast(`Added "${name}" to combat initiative.`, "ok");
  },
  gmNpcHp: (arg) => {
    const [npcId, deltaStr] = String(arg || "").split("|");
    updateGmCombatTracker((tr) => {
      const npc = tr.npcs.find((n) => n.id === npcId);
      if (!npc) return;
      if (deltaStr === "max") npc.curW = npc.maxW;
      else npc.curW = Math.max(0, Math.min(npc.maxW, npc.curW + (parseInt(deltaStr, 10) || 0)));
    });
  },
  gmNpcCond: (arg) => {
    const [npcId, encC] = String(arg || "").split("|");
    const cn = decodeURIComponent(encC || "");
    if (!cn) return;
    updateGmCombatTracker((tr) => {
      const npc = tr.npcs.find((n) => n.id === npcId);
      if (!npc) return;
      npc.conds = npc.conds || {};
      if (npc.conds[cn] > 0) delete npc.conds[cn];
      else npc.conds[cn] = 1;
    });
  },
  gmNpcRemove: (npcId) => {
    updateGmCombatTracker((tr) => { tr.npcs = tr.npcs.filter((n) => n.id !== npcId); });
  },
  gmNpcClearDead: () => {
    updateGmCombatTracker((tr) => { tr.npcs = tr.npcs.filter((n) => n.curW > 0); });
    showToast("Cleared defeated NPCs.", "info");
  },
  gmCombatCond: (arg) => {
    const parts = String(arg || "").split("|");
    const slotId = parts[0];
    const cond = decodeURIComponent(parts[1] || "");
    const delta = parts.length >= 3 ? (parseInt(parts[2], 10) || 0) : null;
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st || !row.charId || !cond) return;
    const st = Object.assign(newState(), JSON.parse(JSON.stringify(row.st)));
    migrateState(st);
    st.conditions = st.conditions || {};
    const cur = st.conditions[cond] || 0;
    const next = delta === null ? (cur > 0 ? 0 : 1) : Math.max(0, cur + delta);
    if (next > 0) st.conditions[cond] = next;
    else delete st.conditions[cond];
    gmSaveSlotCharacter(slotId, row.charId, st).then(() => {
      showToast(`${st.name || "Character"}: ${next > 0 ? `${cond} ×${next}` : `${cond} cleared`}.`, "ok");
      render();
    }).catch((err) => {
      showToast(`Failed to update condition: ${err.message || err}`, "error");
      render();
    });
  },
  gmToggleCard: (key) => {
    if (!key) return;
    gmUi.collapsedCards[key] = !gmUi.collapsedCards[key];
  },
  gmToggleAllCards: (tab) => {
    const active = gmPartyRows().filter((p) => p.st && p.D);
    const allMin = active.every((p) => !!gmUi.collapsedCards[`${tab}:${p.slotId}`]);
    active.forEach((p) => { gmUi.collapsedCards[`${tab}:${p.slotId}`] = !allMin; });
  },
  gmRemoveVault: (slotId) => {
    const cmp = getActiveGmCampaign();
    const party = cmp?.party || [];
    const slot = party.find((s) => s.slotId === slotId);
    const sameUidCount = slot ? party.filter((s) => s.uid === slot.uid && s.charId).length : 0;
    const promptMsg = sameUidCount <= 1
      ? "Remove this player from the campaign and rotate the invite code so they cannot rejoin with the old code? (Their own character data is NOT deleted.)"
      : "Remove this character from the campaign? (The player remains in the campaign with their other character(s), and their own data is NOT deleted.)";
    if (!confirm(promptMsg)) return;
    gmRemovePlayerVault(slotId).then((res) => {
      if (gmUi.inspectSlotId === slotId) gmUi.inspectSlotId = null;
      if (gmUi.xpTarget === slotId) gmUi.xpTarget = "all";
      const msg = res?.removedMember && res.newInviteCode
        ? `Player removed & invite code rotated to ${res.newInviteCode}.`
        : "Character removed from campaign.";
      showToast(msg, "ok");
      render();
    }).catch((err) => {
      showToast(`Failed to remove player: ${err.message || err}`, "error");
      gmSyncAllVaults().then(() => { if (appRole === "gm") render(); });
    });
  },
  gmMoveVault: (arg) => {
    const [slotId, delta] = arg.split("|");
    gmMovePlayerVault(slotId, +delta || 0).then(() => {
      if (appRole === "gm") render();
    }).catch((err) => {
      showToast(`Failed to reorder party: ${err.message || err}`, "error");
      gmSyncAllVaults().then(() => { if (appRole === "gm") render(); });
    });
  },
  gmToggleHideTalent: (arg) => {
    const [encKey, encName] = arg.split("|");
    toggleGmHiddenTalent(decodeURIComponent(encKey), decodeURIComponent(encName));
  },
  gmAdjStatus: (arg) => {
    const [slotId, deltaStr] = arg.split("|");
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st || !row.charId || !row.D?.baseStatus) return;
    const st = Object.assign(newState(), JSON.parse(JSON.stringify(row.st)));
    migrateState(st);
    const delta = +deltaStr;
    if (delta === 0) {
      st.statusMod = 0;
    } else {
      const baseIdx = STATUS_LADDER.indexOf(row.D.baseStatus);
      if (baseIdx < 0) return;
      const curIdx = Math.max(0, Math.min(STATUS_LADDER.length - 1, baseIdx + (st.statusMod || 0)));
      const nextIdx = Math.max(0, Math.min(STATUS_LADDER.length - 1, curIdx + delta));
      st.statusMod = nextIdx - baseIdx;
    }
    const nextD = derive(st);
    gmSaveSlotCharacter(slotId, row.charId, st).then(() => {
      showToast(`${st.name || "Character"} Status → ${nextD.status}${nextD.statusMod ? ` (base ${nextD.baseStatus})` : ""}.`, "ok");
      render();
    }).catch((err) => {
      showToast(`Failed to update Status: ${err.message || err}`, "error");
      render();
    });
  },
  gmSyncNow: () => {
    syncGmCampaignsFromCloud().then(() => {
      if (gmHubState.activeInvalidated) {
        if (loadGmCampaigns().length !== 1) gmUi.showSwitcher = true;
        gmUi.inspectSlotId = null;
        gmUi.inspectArchiveCharId = null;
        showToast("The previously open campaign is no longer available.", "info");
        render();
        return;
      }
      return gmSyncAllVaults().then(() => {
        if (gmHubState.activeInvalidated) {
          if (loadGmCampaigns().length !== 1) gmUi.showSwitcher = true;
          showToast("The previously open campaign is no longer available.", "info");
        } else {
          showToast("Synced campaign & all linked player vaults.", "ok");
        }
        render();
      });
    });
  },
  gmInspectSlot: (slotId) => { gmUi.inspectSlotId = slotId; window.scrollTo(0, 0); },
  gmCloseInspect: () => { gmUi.inspectSlotId = null; gmUi.inspectArchiveCharId = null; },
  gmInspectArchive: (charId) => {
    gmUi.inspectSlotId = null;
    gmUi.inspectArchiveCharId = charId || null;
  },
  gmExportArchiveJson: (charId) => {
    const cmp = getActiveGmCampaign();
    const arc = (cmp?.archives || []).find((a) => a.charId === charId);
    if (!arc || !arc.data) return;
    let obj = {};
    try { obj = JSON.parse(arc.data); } catch { return; }
    const json = JSON.stringify(Object.assign({ _charId: arc.charId }, obj), null, 1);
    const filename = `${(arc.name || obj.name || "archived_character").replace(/[^\w-]+/g, "_")}.character.json`;
    if (window.AndroidBridge?.saveFile) {
      window.AndroidBridge.saveFile(filename, "application/json", utf8ToBase64(json));
      return;
    }
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  },
  gmRestoreArchive: (charId) => {
    const cmp = getActiveGmCampaign();
    const arc = (cmp?.archives || []).find((a) => a.charId === charId);
    if (!arc) return;
    if (!confirm(`Restore "${arc.name || "character"}" back to ${arc.playerLabel || "the player"}'s account and campaign party?`)) return;
    gmRestoreArchivedCharacter(charId).then(() => {
      gmUi.inspectArchiveCharId = null;
      showToast(`Restored "${arc.name || "character"}" to the party!`, "ok");
      render();
    }).catch((err) => {
      showToast(err.message || String(err), "error");
      render();
    });
  },
  gmDeleteArchive: (charId) => {
    const cmp = getActiveGmCampaign();
    const arc = (cmp?.archives || []).find((a) => a.charId === charId);
    if (!arc) return;
    if (!confirm(`Permanently delete the archived snapshot of "${arc.name || "character"}"? This cannot be undone.`)) return;
    gmDeleteCampaignArchive(charId).then(() => {
      if (gmUi.inspectArchiveCharId === charId) gmUi.inspectArchiveCharId = null;
      showToast(`Deleted archive for "${arc.name || "character"}".`, "info");
      render();
    }).catch((err) => {
      showToast(err.message || String(err), "error");
      render();
    });
  },
  gmApproveJoinReq: (uid) => {
    gmApproveJoinRequest(uid).then((req) => {
      showToast(`Approved ${req.playerLabel || "player"} (${req.charName || "character"}) to join the campaign!`, "ok");
      render();
    }).catch((err) => {
      showToast(err.message || String(err), "error");
      render();
    });
  },
  gmDenyJoinReq: (uid) => {
    const reason = prompt("Optional reason for declining this join request:", "");
    if (reason === null) return;
    gmDenyJoinRequest(uid, reason).then((req) => {
      showToast(`Declined join request from ${req.playerLabel || "player"}.`, "info");
      render();
    }).catch((err) => {
      showToast(err.message || String(err), "error");
      render();
    });
  },
  gmClearJoinReq: (uid) => {
    gmDeleteJoinRequest(uid).then(() => {
      showToast("Cleared declined join request — player may request again.", "info");
      render();
    }).catch((err) => {
      showToast(err.message || String(err), "error");
      render();
    });
  },
  gmAwardXp: () => {
    if (gmUi.xpBusy) return;
    const slotIds = gmUi.xpTarget === "all" ? loadGmParty().map((s) => s.slotId) : [gmUi.xpTarget];
    const amt = gmUi.xpAmount;
    const note = gmUi.xpNote;
    gmUi.xpNote = "";
    awardXpToGmSlots(slotIds, amt, note);
  },
  gmAwardSingleXp: (slotId) => {
    if (gmUi.xpBusy) return;
    const box = gmUi.singleXpInputs[slotId] || { amt: "", note: "" };
    gmUi.singleXpInputs[slotId] = { amt: "", note: "" };
    awardXpToGmSlots([slotId], box.amt, box.note);
  },
  gmAdjFate: (arg) => {
    const [slotId, stat, deltaStr] = arg.split("|");
    const delta = Math.trunc(+deltaStr || 0);
    if (!delta || (stat !== "fate" && stat !== "fortune")) return;
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st || !row.charId) return;
    const st = Object.assign(newState(), JSON.parse(JSON.stringify(row.st)));
    migrateState(st);
    const note = String(gmUi.fateNotes[slotId] || "").trim();
    if (!note) { showToast("Enter a reason before modifying Fate or Fortune.", "error"); return; }
    st.fateLog = st.fateLog || [];
    st.fateLog.push({ stat, delta, note });
    gmUi.fateNotes[slotId] = "";
    const nextD = derive(st);
    gmSaveSlotCharacter(slotId, row.charId, st).then(() => {
      showToast(`${st.name || "Character"} ${stat === "fate" ? `Fate → ${nextD.fate}` : `Fortune → ${nextD.fortune}`}.`, "ok");
      render();
    }).catch((err) => {
      showToast(`Failed to update ${stat}: ${err.message || err}`, "error");
      render();
    });
  },
  gmRestoreFortune: (slotId) => {
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st || !row.charId) return;
    const st = Object.assign(newState(), JSON.parse(JSON.stringify(row.st)));
    migrateState(st);
    st.fortuneSpent = 0;
    gmSaveSlotCharacter(slotId, row.charId, st).then(() => {
      showToast(`Restored ${st.name || "Character"}'s Fortune to full.`, "ok");
      render();
    }).catch((err) => {
      showToast(`Failed to restore Fortune: ${err.message || err}`, "error");
      render();
    });
  },
  gmEditXpStart: (arg) => {
    const [slotId, idxStr] = arg.split("|");
    const idx = +idxStr;
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    const e = row?.st?.xp?.log?.[idx];
    if (!e || !(e.award > 0)) return;
    gmUi.editXp = { slotId, idx, amt: String(e.award), label: e.label || "" };
  },
  gmEditXpCancel: () => { gmUi.editXp = null; },
  gmEditXpSave: () => {
    if (!gmUi.editXp) return;
    const { slotId, idx, amt, label } = gmUi.editXp;
    const parsed = parseAmount(amt, { min: 1, max: 100000, integer: true, label: "XP amount" });
    if (!parsed.ok) { showToast(parsed.error, "error"); return; }
    const nextAmt = parsed.value;
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st || !row.charId) { gmUi.editXp = null; return; }
    const st = Object.assign(newState(), JSON.parse(JSON.stringify(row.st)));
    migrateState(st);
    const e = st.xp?.log?.[idx];
    if (!e || !(e.award > 0)) { gmUi.editXp = null; return; }
    if (nextAmt > 1000 && nextAmt !== e.award && !confirm(`Set XP award to +${nextAmt} XP? Continue?`)) return;
    const delta = nextAmt - e.award;
    st.xp.total = Math.max(0, (st.xp.total || 0) + delta);
    e.award = nextAmt;
    e.label = String(label || "").trim() || "GM Award";
    e.editedAt = Date.now();
    gmUi.editXp = null;
    gmSaveSlotCharacter(slotId, row.charId, st).then(() => {
      showToast(`Updated XP award for ${st.name || "Character"} (${delta >= 0 ? `+${delta}` : delta} XP).`, "ok");
      render();
    }).catch((err) => {
      showToast(`Failed to update XP: ${err.message || err}`, "error");
      render();
    });
  },
  gmDeleteXpAward: (arg) => {
    const [slotId, idxStr] = arg.split("|");
    const idx = +idxStr;
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    const curE = row?.st?.xp?.log?.[idx];
    if (!row || !row.st || !row.charId || !curE || !(curE.award > 0)) return;
    if (!confirm(`Remove awarded XP (+${curE.award} XP) from ${row.st.name || "Character"}?`)) return;
    const st = Object.assign(newState(), JSON.parse(JSON.stringify(row.st)));
    migrateState(st);
    const e = st.xp.log[idx];
    st.xp.total = Math.max(0, (st.xp.total || 0) - e.award);
    st.xp.log.splice(idx, 1);
    if (gmUi.editXp && gmUi.editXp.slotId === slotId && gmUi.editXp.idx === idx) gmUi.editXp = null;
    gmSaveSlotCharacter(slotId, row.charId, st).then(() => {
      showToast(`Removed +${e.award} XP from ${st.name || "Character"}.`, "info");
      render();
    }).catch((err) => {
      showToast(`Failed to remove XP: ${err.message || err}`, "error");
      render();
    });
  },
  gmSecretAdj: (arg) => {
    const [encKey, delta] = arg.split("|");
    const key = decodeURIComponent(encKey);
    const row = gmPartyRows().find((r) => r.secretKey === key);
    const cur = getGmSecretDamage(key);
    const rawNext = cur + (+delta || 0);
    if (row && row.maxW > 0) {
      const nextW = Math.max(0, Math.min(row.maxW, row.curW - rawNext));
      setGmSecretDamage(key, row.curW - nextW);
    } else {
      setGmSecretDamage(key, rawNext);
    }
  },
  gmSecretHealMax: (slotId) => {
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.secretKey) return;
    setGmSecretDamage(row.secretKey, row.curW - row.maxW);
  },
  gmSecretApply: (arg) => {
    const [slotId, mode] = arg.split("|");
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.secretKey) return;
    const parsed = parseAmount(gmUi.secretInputs[slotId], { min: 1, max: 10000, integer: true, label: "damage/heal amount" });
    if (!parsed.ok) { showToast(parsed.error, "error"); return; }
    const amt = parsed.value;
    const curSecretW = Math.max(0, Math.min(row.maxW, row.curW - getGmSecretDamage(row.secretKey)));
    const nextSecretW = mode === "heal"
      ? Math.min(row.maxW, curSecretW + amt)
      : Math.max(0, curSecretW - amt);
    setGmSecretDamage(row.secretKey, row.curW - nextSecretW);
    gmUi.secretInputs[slotId] = "";
  },
  gmClearSecret: (encKey) => {
    setGmSecretDamage(decodeURIComponent(encKey), 0);
    showToast("Secret damage offset discarded.", "info");
  },
  gmRevealSecret: (slotId) => {
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st || !row.charId || row.secretDmg === 0) return;
    const st = Object.assign(newState(), JSON.parse(JSON.stringify(row.st)));
    migrateState(st);
    const maxW = row.maxW;
    const nextW = Math.max(0, Math.min(maxW, row.curW - row.secretDmg));
    st.curWounds = nextW >= maxW ? null : nextW;
    gmSaveSlotCharacter(slotId, row.charId, st).then(() => {
      setGmSecretDamage(row.secretKey, 0);
      showToast(`Synced ${st.name || "Character"} Wounds to ${nextW}/${maxW}.`, "ok");
      render();
    }).catch((err) => {
      showToast(`Failed to sync Wounds: ${err.message || err}`, "error");
      render();
    });
  },
  gmCorrQuick: (arg) => {
    const [slotId, deltaStr] = arg.split("|");
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.secretKey) return;
    const delta = Math.trunc(+deltaStr || 0);
    if (!delta) return;
    const inp = gmUi.corrInputs[slotId] || {};
    const note = String(inp.note || "").trim();
    updateGmCorruptionRecord(row.secretKey, (rec) => {
      rec.secretOffset += delta;
      if (note) rec.log.push({ delta, source: note, ts: Date.now() });
    });
    if (note && gmUi.corrInputs[slotId]) gmUi.corrInputs[slotId].note = "";
  },
  gmCorrApply: (arg) => {
    const [slotId, mode] = arg.split("|");
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.secretKey) return;
    const inp = gmUi.corrInputs[slotId] || {};
    const parsed = parseAmount(inp.amt, { min: 1, max: 1000, integer: true, label: "Corruption amount" });
    if (!parsed.ok) { showToast(parsed.error, "error"); return; }
    const amt = parsed.value;
    const delta = mode === "sub" ? -amt : amt;
    const visCorr = row.st?.corruption || 0;
    const note = String(inp.note || "").trim();
    updateGmCorruptionRecord(row.secretKey, (rec) => {
      const nextTotal = Math.max(0, visCorr + rec.secretOffset + delta);
      rec.secretOffset = nextTotal - visCorr;
      rec.log.push({ delta, source: note || (delta > 0 ? "Secret corruption gain" : "Corruption reduced"), ts: Date.now() });
    });
    gmUi.corrInputs[slotId] = Object.assign({}, inp, { amt: "", note: "" });
  },
  gmCorrLogOnly: (slotId) => {
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.secretKey) return;
    const inp = gmUi.corrInputs[slotId] || {};
    const note = String(inp.note || "").trim();
    if (!note) { showToast("Enter a corruption source or note first.", "error"); return; }
    updateGmCorruptionRecord(row.secretKey, (rec) => {
      rec.log.push({ delta: 0, source: note, ts: Date.now() });
    });
    gmUi.corrInputs[slotId] = Object.assign({}, inp, { note: "" });
  },
  gmClearCorr: (encKey) => {
    const key = decodeURIComponent(encKey);
    updateGmCorruptionRecord(key, (rec) => { rec.secretOffset = 0; });
    showToast("Hidden corruption offset discarded.", "info");
  },
  gmRevealCorr: (slotId) => {
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st || !row.charId || !row.secretKey) return;
    const rec = getGmCorruptionRecord(row.secretKey);
    if (!rec.secretOffset) return;
    const st = Object.assign(newState(), JSON.parse(JSON.stringify(row.st)));
    migrateState(st);
    const nextC = Math.max(0, (st.corruption || 0) + rec.secretOffset);
    st.corruption = nextC;
    gmSaveSlotCharacter(slotId, row.charId, st).then(() => {
      updateGmCorruptionRecord(row.secretKey, (r) => { r.secretOffset = 0; });
      showToast(`Synced ${st.name || "Character"} Corruption to ${nextC}.`, "ok");
      render();
    }).catch((err) => {
      showToast(`Failed to sync Corruption: ${err.message || err}`, "error");
      render();
    });
  },
  gmDeleteCorrLog: (arg) => {
    const [encKey, idxStr] = arg.split("|");
    const key = decodeURIComponent(encKey);
    const idx = +idxStr;
    updateGmCorruptionRecord(key, (rec) => { rec.log.splice(idx, 1); });
  },
  gmAddMutation: (slotId) => {
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.secretKey) return;
    const inp = gmUi.corrInputs[slotId] || {};
    const name = String(inp.mutName || "").trim();
    if (!name) { showToast("Enter a mutation name.", "error"); return; }
    updateGmCorruptionRecord(row.secretKey, (rec) => {
      rec.mutations.push({
        type: inp.mutType === "Mental" ? "Mental" : "Physical",
        name,
        effect: String(inp.mutEffect || "").trim(),
        revealed: false,
        ts: Date.now(),
      });
    });
    gmUi.corrInputs[slotId] = Object.assign({}, inp, { mutName: "", mutEffect: "" });
    showToast(`Added mutation "${name}".`, "ok");
  },
  gmRemoveMutation: (arg) => {
    const [encKey, idxStr] = arg.split("|");
    const key = decodeURIComponent(encKey);
    const idx = +idxStr;
    updateGmCorruptionRecord(key, (rec) => { rec.mutations.splice(idx, 1); });
  },
  gmRevealMutation: (arg) => {
    const [slotId, idxStr] = arg.split("|");
    const idx = +idxStr;
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st || !row.charId || !row.secretKey) return;
    const rec = getGmCorruptionRecord(row.secretKey);
    const mut = rec.mutations[idx];
    if (!mut) return;
    const st = Object.assign(newState(), JSON.parse(JSON.stringify(row.st)));
    migrateState(st);
    const line = `[Mutation — ${mut.type || "Physical"}] ${mut.name}${mut.effect ? `: ${mut.effect}` : ""}`;
    st.characterNotes = st.characterNotes ? `${st.characterNotes}\n${line}` : line;
    gmSaveSlotCharacter(slotId, row.charId, st).then(() => {
      updateGmCorruptionRecord(row.secretKey, (r) => { if (r.mutations[idx]) r.mutations[idx].revealed = true; });
      showToast(`Revealed mutation "${mut.name}" to ${st.name || "Character"}'s Character Notes.`, "ok");
      render();
    }).catch((err) => {
      showToast(`Failed to sync mutation: ${err.message || err}`, "error");
      render();
    });
  },
  gmGearAddSecret: (slotId) => {
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st || !row.secretKey) return;
    const inp = gmUi.gearInputs[slotId] || {};
    const name = String(inp.name || "").trim().slice(0, 120);
    if (!name) { showToast("Enter an item name first.", "error"); return; }
    const catMatch = findGear(name);
    const encRaw = String(inp.enc ?? "").trim();
    let encVal = catMatch ? encOf(catMatch.name) : 0;
    if (encRaw !== "") {
      const pEnc = parseAmount(encRaw, { min: 0, max: 99, integer: true, label: "Encumbrance" });
      if (!pEnc.ok) { showToast(pEnc.error, "error"); return; }
      encVal = pEnc.value;
    }
    const locs = ownedStorageLocations(row.st);
    let loc = locs.includes(inp.loc) ? inp.loc : "Carried";
    if (loc === "Worn" && catMatch && /WEAPON|AMMUNITION/i.test(catMatch.table)) loc = "Carried";
    const note = String(inp.note || "").trim().slice(0, 200);
    updateGmGearRecord(row.secretKey, (rec) => {
      rec.adds.push({
        name: catMatch ? catMatch.name : name,
        enc: encVal,
        loc,
        note,
        catalog: !!catMatch,
        ts: Date.now(),
      });
    });
    gmUi.gearInputs[slotId] = Object.assign({}, inp, { name: "", enc: "", note: "" });
    showToast(`Staged secret addition "${catMatch ? catMatch.name : name}" for ${row.st.name || "Character"}.`, "ok");
  },
  gmGearRemovePendingAdd: (arg) => {
    const [encKey, idxStr] = String(arg || "").split("|");
    const key = decodeURIComponent(encKey);
    const idx = +idxStr;
    updateGmGearRecord(key, (rec) => { rec.adds.splice(idx, 1); });
  },
  gmGearToggleRemove: (arg) => {
    const [slotId, encItemKey] = String(arg || "").split("|");
    const itemKey = decodeURIComponent(encItemKey || "");
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st || !row.secretKey || !itemKey) return;
    const curRec = getGmGearRecord(row.secretKey);
    const alreadyStaged = curRec.removals.some((r) => r.key === itemKey);
    if (alreadyStaged) {
      updateGmGearRecord(row.secretKey, (rec) => {
        const idx = rec.removals.findIndex((r) => r.key === itemKey);
        if (idx >= 0) rec.removals.splice(idx, 1);
      });
      return;
    }
    const item = inventoryItems(row.st).find((it) => it.key === itemKey);
    if (!item) return;
    const inp = gmUi.gearInputs[slotId] || {};
    const reason = String(inp.removeReason || "").trim().slice(0, 160);
    if (!reason) {
      showToast("Enter a removal reason first (shown to player on reveal).", "error");
      setTimeout(() => {
        const el = document.querySelector(`[data-gm-gear-f="${slotId}|removeReason"]`);
        if (el && el.focus) el.focus();
      }, 10);
      return;
    }
    updateGmGearRecord(row.secretKey, (rec) => {
      rec.removals.push({ key: itemKey, name: item.name, reason, ts: Date.now() });
    });
  },
  gmGearCoinSecret: (arg) => {
    const [slotId, mode] = String(arg || "").split("|");
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st || !row.secretKey) return;
    const inp = gmUi.gearInputs[slotId] || {};
    const parsed = parseCoinsInput(inp.coinGC, inp.coinSS, inp.coinDD);
    if (!parsed.ok) { showToast(parsed.error, "error"); return; }
    const pennies = parsed.pennies;
    if (mode === "sub" && !inp.allowDebt) {
      const curRec = getGmGearRecord(row.secretKey);
      const stagedDelta = (curRec.coins || []).reduce((a, c) => a + (Math.trunc(+c.deltaPennies || 0)), 0);
      const avail = purseTotal(row.st) + stagedDelta;
      if (pennies > avail) {
        showToast(`Not enough money (has ${fmtMoney(Math.max(0, avail))}). Tick "Allow debt" to override.`, "error");
        return;
      }
    }
    const deltaPennies = mode === "sub" ? -pennies : pennies;
    const note = String(inp.coinNote || "").trim().slice(0, 160);
    updateGmGearRecord(row.secretKey, (rec) => {
      rec.coins.push({ deltaPennies, note, ts: Date.now() });
    });
    gmUi.gearInputs[slotId] = Object.assign({}, inp, { coinGC: "", coinSS: "", coinDD: "", coinNote: "" });
    showToast(`Staged secret ${deltaPennies > 0 ? "+" : "−"}${fmtMoney(pennies)} for ${row.st.name || "Character"}.`, "ok");
  },
  gmGearRemovePendingCoin: (arg) => {
    const [encKey, idxStr] = String(arg || "").split("|");
    const key = decodeURIComponent(encKey);
    const idx = +idxStr;
    updateGmGearRecord(key, (rec) => { rec.coins.splice(idx, 1); });
  },
  gmClearGear: (encKey) => {
    const key = decodeURIComponent(encKey);
    updateGmGearRecord(key, (rec) => { rec.adds = []; rec.removals = []; rec.coins = []; });
    showToast("Pending secret gear & coin changes discarded.", "info");
  },
  gmRevealGear: (slotId) => {
    revealGmGearForSlot(slotId, { quiet: false }).then(() => { render(); }).catch(() => { render(); });
  },
  gmToggleRestoreReqItem: (k) => {
    if (!k) return;
    gmUi.gmRestoreExclude = gmUi.gmRestoreExclude || {};
    if (gmUi.gmRestoreExclude[k]) delete gmUi.gmRestoreExclude[k];
    else gmUi.gmRestoreExclude[k] = true;
  },
  gmToggleCardRestoreItem: (k) => {
    if (!k) return;
    gmUi.gmCardRestoreSel = gmUi.gmCardRestoreSel || {};
    if (gmUi.gmCardRestoreSel[k]) delete gmUi.gmCardRestoreSel[k];
    else gmUi.gmCardRestoreSel[k] = true;
  },
  gmSelectAllCardRestore: (slotId) => {
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st) return;
    const idxs = [];
    (row.st.discardedLog || []).forEach((e, idx) => { if (e && e.removedByGm) idxs.push(idx); });
    if (!idxs.length) return;
    gmUi.gmCardRestoreSel = gmUi.gmCardRestoreSel || {};
    const allSel = idxs.every((idx) => !!gmUi.gmCardRestoreSel[`${slotId}|${idx}`]);
    idxs.forEach((idx) => {
      const k = `${slotId}|${idx}`;
      if (allSel) delete gmUi.gmCardRestoreSel[k];
      else gmUi.gmCardRestoreSel[k] = true;
    });
  },
  gmApproveRestoreBatch: (arg) => {
    const [slotId, idxListStr] = String(arg || "").split("|");
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st || !row.charId) return;
    const rawIdxs = String(idxListStr || "").split(",").map((s) => s.trim()).filter(Boolean).map((s) => +s).filter((n) => Number.isInteger(n) && n >= 0);
    const uniqueDesc = [...new Set(rawIdxs)].sort((a, b) => b - a);
    if (!uniqueDesc.length) return;
    const st = migrateState(Object.assign(newState(), JSON.parse(JSON.stringify(row.st))));
    const restoredNames = [];
    uniqueDesc.forEach((idx) => {
      const entry = (st.discardedLog || [])[idx];
      if (!entry) return;
      restoredNames.push(entry.name || "item");
      restoreDiscardedGear(st, idx);
    });
    if (!restoredNames.length) return;
    migrateState(st);
    gmSaveSlotCharacter(slotId, row.charId, st).then(() => {
      clearGmRestoreSelectionForSlot(slotId);
      const label = restoredNames.length === 1 ? `"${restoredNames[0]}"` : `${restoredNames.length} items`;
      showToast(`Restored ${label} to ${st.name || "Character"}.`, "ok");
      render();
    }).catch((err) => {
      showToast(`Failed to restore items: ${err.message || err}`, "error");
      render();
    });
  },
  gmDenyRestoreBatch: (arg) => {
    const [slotId, idxListStr] = String(arg || "").split("|");
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    if (!row || !row.st || !row.charId) return;
    const rawIdxs = String(idxListStr || "").split(",").map((s) => s.trim()).filter(Boolean).map((s) => +s).filter((n) => Number.isInteger(n) && n >= 0);
    const uniqueIdxs = [...new Set(rawIdxs)];
    if (!uniqueIdxs.length) return;
    const msg = uniqueIdxs.length === 1
      ? "Optional reason for declining this restore request:"
      : `Optional reason for declining ${uniqueIdxs.length} restore requests:`;
    const denyReason = prompt(msg, "");
    if (denyReason === null) return;
    const st = migrateState(Object.assign(newState(), JSON.parse(JSON.stringify(row.st))));
    const cleanDeny = String(denyReason || "").trim().slice(0, 200);
    const now = Date.now();
    const deniedNames = [];
    uniqueIdxs.forEach((idx) => {
      const entry = (st.discardedLog || [])[idx];
      if (!entry) return;
      const prev = entry.restoreRequest || {};
      entry.restoreRequest = {
        status: "denied",
        reason: prev.reason || "",
        at: prev.at || now,
        deniedReason: cleanDeny,
        deniedAt: now,
      };
      deniedNames.push(entry.name || "item");
    });
    if (!deniedNames.length) return;
    gmSaveSlotCharacter(slotId, row.charId, st).then(() => {
      clearGmRestoreSelectionForSlot(slotId);
      const label = deniedNames.length === 1 ? `"${deniedNames[0]}"` : `${deniedNames.length} items`;
      showToast(`Declined restore request for ${label}.`, "info");
      render();
    }).catch((err) => {
      showToast(`Failed to decline restore: ${err.message || err}`, "error");
      render();
    });
  },
  gmApproveRestoreGear: (arg) => { ACTIONS.gmApproveRestoreBatch(arg); },
  gmDenyRestoreGear: (arg) => { ACTIONS.gmDenyRestoreBatch(arg); },
  playerRequestUnlock: () => {
    const reason = (setupLockUi.reason || "").trim();
    if (!reason) { showToast("Enter a short reason for your GM first.", "error"); return; }
    const cid = rosterActiveId();
    setupLockUi.busy = true;
    render();
    playerRequestSetupUnlock(cid, reason).then(() => {
      setupLockUi.busy = false;
      setupLockUi.reason = "";
      showToast("Unlock request sent to your GM.", "ok");
      render();
    }).catch((err) => {
      setupLockUi.busy = false;
      showToast(err.message || String(err), "error");
      render();
    });
  },
  playerCancelUnlock: () => {
    const cid = rosterActiveId();
    setupLockUi.busy = true;
    render();
    playerCancelSetupUnlockRequest(cid).then(() => {
      setupLockUi.busy = false;
      showToast("Unlock request cancelled.", "info");
      render();
    }).catch((err) => {
      setupLockUi.busy = false;
      showToast(err.message || String(err), "error");
      render();
    });
  },
  gmLockSetup: (slotId) => {
    gmSetCharSetupLock(slotId, true, "").then(() => {
      showToast("Character setup locked.", "ok");
      render();
    }).catch((err) => {
      showToast(`Lock failed: ${err.message || err}`, "error");
      render();
    });
  },
  gmUnlockSetup: (slotId) => {
    gmSetCharSetupLock(slotId, false, "Unlocked by GM").then(() => {
      showToast("Character setup unlocked for edits.", "ok");
      render();
    }).catch((err) => {
      showToast(`Unlock failed: ${err.message || err}`, "error");
      render();
    });
  },
  gmApproveUnlock: (slotId) => {
    const row = gmPartyRows().find((r) => r.slotId === slotId);
    const reason = row?.slot?.unlockRequest?.reason || "Approved by GM";
    gmSetCharSetupLock(slotId, false, reason).then(() => {
      showToast(`Approved & unlocked setup for ${row?.st?.name || "character"}.`, "ok");
      render();
    }).catch((err) => {
      showToast(`Approve failed: ${err.message || err}`, "error");
      render();
    });
  },
  gmDenyUnlock: (slotId) => {
    gmDenySetupUnlockRequest(slotId, "").then(() => {
      showToast("Unlock request declined.", "info");
      render();
    }).catch((err) => {
      showToast(`Decline failed: ${err.message || err}`, "error");
      render();
    });
  },
  gmLockAllSetup: () => {
    gmBulkSetSetupLock(true, "Party setup locked by GM").then(() => {
      showToast("Locked setup for all campaign characters.", "ok");
      render();
    }).catch((err) => {
      showToast(`Bulk lock failed: ${err.message || err}`, "error");
      render();
    });
  },
  gmUnlockAllSetup: () => {
    gmBulkSetSetupLock(false, "Party setup unlocked by GM").then(() => {
      showToast("Unlocked setup for all campaign characters.", "ok");
      render();
    }).catch((err) => {
      showToast(`Bulk unlock failed: ${err.message || err}`, "error");
      render();
    });
  },
  openFeedback: () => {
    const user = getAuthUser();
    if (!feedbackUi.author) {
      feedbackUi.author = user?.displayName || (appRole === "player" && S?.name ? S.name : "") || "";
    }
    feedbackUi.open = true;
    feedbackUi.error = "";
    renderModalIntoDom();
    setTimeout(() => {
      const inp = document.querySelector(`[data-fb="title"]`);
      if (inp && inp.focus) inp.focus();
    }, 20);
  },
  closeFeedback: () => {
    feedbackUi.open = false;
    feedbackUi.error = "";
    renderModalIntoDom();
  },
  feedbackKind: (k) => {
    feedbackUi.kind = k === "idea" ? "idea" : "bug";
    renderModalIntoDom();
  },
  submitFeedback: () => {
    const title = (feedbackUi.title || "").trim();
    const details = (feedbackUi.details || "").trim();
    if (!title) { feedbackUi.error = "Please enter a short summary."; renderModalIntoDom(); return; }
    if (!details) { feedbackUi.error = "Please enter details."; renderModalIntoDom(); return; }
    const ctx = currentFeedbackContext();
    feedbackUi.busy = true;
    feedbackUi.error = "";
    renderModalIntoDom();
    submitFeedbackReport({
      kind: feedbackUi.kind,
      title,
      details,
      authorLabel: feedbackUi.author,
      screen: ctx.screen,
      platform: ctx.platform,
    }).then(() => {
      feedbackUi = { open: false, kind: "bug", title: "", details: "", author: feedbackUi.author, busy: false, error: "" };
      renderModalIntoDom();
      showToast("Thanks! Your report has been saved for review.", "ok");
    }).catch((err) => {
      feedbackUi.busy = false;
      feedbackUi.error = err.message || String(err);
      renderModalIntoDom();
    });
  },
  devLoadFeedback: () => {
    devUi.feedback.loading = true;
    devUi.feedback.error = "";
    render();
    listFeedbackReports(50).then((items) => {
      devUi.feedback.items = items;
      devUi.feedback.loading = false;
      devUi.feedback.loaded = true;
      render();
    }).catch((err) => {
      devUi.feedback.loading = false;
      devUi.feedback.error = err.message || String(err);
      render();
    });
  },
  devFeedbackFilter: (f) => {
    devUi.feedback.filter = ["open", "done", "all"].includes(f) ? f : "open";
  },
  devMarkFeedback: (arg) => {
    const [id, status] = String(arg || "").split("|");
    const rec = devUi.feedback.items.find((x) => x.id === id);
    if (!rec) return;
    const resTxt = status === "done" ? "Marked done in Developer View" : status === "wontfix" ? "Denied / won't fix" : "";
    updateFeedbackReport(rec, { status, resolution: resTxt }).then((updated) => {
      devUi.feedback.items = devUi.feedback.items.map((x) => (x.id === id ? updated : x));
      showToast(`Report marked ${status}.`, "ok");
      render();
    }).catch((err) => {
      showToast(err.message || String(err), "error");
      render();
    });
  },
  devDeleteFeedback: (id) => {
    if (!confirm("Delete this feedback report permanently?")) return;
    deleteFeedbackReport(id).then(() => {
      devUi.feedback.items = devUi.feedback.items.filter((x) => x.id !== id);
      showToast("Report deleted.", "info");
      render();
    }).catch((err) => {
      showToast(err.message || String(err), "error");
      render();
    });
  },
  devLoadErrorLogs: () => {
    devUi.errorLogs.loading = true;
    devUi.errorLogs.error = "";
    render();
    listErrorLogs(50).then((items) => {
      devUi.errorLogs.items = items;
      devUi.errorLogs.loading = false;
      devUi.errorLogs.loaded = true;
      render();
    }).catch((err) => {
      devUi.errorLogs.loading = false;
      devUi.errorLogs.error = err.message || String(err);
      render();
    });
  },
  devErrorLogFilter: (f) => {
    devUi.errorLogs.filter = ["open", "done", "all"].includes(f) ? f : "open";
  },
  devMarkErrorLog: (arg) => {
    const [id, status] = String(arg || "").split("|");
    const rec = devUi.errorLogs.items.find((x) => x.id === id);
    if (!rec) return;
    updateErrorLog(rec, { status }).then((updated) => {
      devUi.errorLogs.items = devUi.errorLogs.items.map((x) => (x.id === id ? updated : x));
      showToast(`Error log marked ${status}.`, "ok");
      render();
    }).catch((err) => {
      showToast(err.message || String(err), "error");
      render();
    });
  },
  devDeleteErrorLog: (id) => {
    if (!confirm("Delete this automatic error log permanently?")) return;
    deleteErrorLog(id).then(() => {
      devUi.errorLogs.items = devUi.errorLogs.items.filter((x) => x.id !== id);
      showToast("Error log deleted.", "info");
      render();
    }).catch((err) => {
      showToast(err.message || String(err), "error");
      render();
    });
  },
};
function bytesToBase64(bytes) {
  let bin = "";
  const chunk = 0x4000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, Math.min(i + chunk, bytes.length));
    for (let j = 0; j < slice.length; j++) bin += String.fromCharCode(slice[j]);
  }
  return btoa(bin);
}
function utf8ToBase64(str) {
  if (typeof TextEncoder === "function") {
    return bytesToBase64(new TextEncoder().encode(String(str)));
  }
  return btoa(unescape(encodeURIComponent(String(str))));
}
function clampCareerAdv() {
  Object.keys(S.careerAdv).forEach((n) => {
    const cap = 3 - S.speciesSkills.filter((s) => s.name === n).length;
    if (S.careerAdv[n] > cap) S.careerAdv[n] = cap;
    if (S.careerAdv[n] <= 0) delete S.careerAdv[n];
  });
}
function onCareerSkillChoiceChanged() {
  const valid = new Set(resolvedCareerSkills(S).map((s) => s.name).filter(Boolean));
  Object.keys(S.careerAdv).forEach((n) => { if (!valid.has(n)) delete S.careerAdv[n]; });
  clampCareerAdv();
}

/* ---------- events ---------- */
function setMenuOpen(open) {
  document.querySelector("header .actions")?.classList.toggle("open", open);
  document.querySelector("header .menu-toggle")?.setAttribute("aria-expanded", String(open));
}
document.addEventListener("click", (ev) => {
  const backdropKind = ev.target?.dataset?.backdropClose;
  if (backdropKind) {
    closeOverlayById(backdropKind);
    render();
    return;
  }
  const el = ev.target.closest("[data-act]");
  if (el?.dataset.act === "toggleMenu") {
    setMenuOpen(!document.querySelector("header .actions")?.classList.contains("open"));
    return;
  }
  if (!ev.target.closest("header .actions")) setMenuOpen(false);
  if (!el || el.tagName === "SELECT") return;
  if (el.disabled || el.closest('[data-setup-locked="1"]')) return;
  const fn = ACTIONS[el.dataset.act];
  if (!fn) return;
  if (el.closest("header .actions")) setMenuOpen(false);
  if (el.closest("summary")) ev.preventDefault();
  const actName = el.dataset.act;
  const actArg = el.dataset.arg;
  const preserveClickFocus = ["charBonus", "careerAdv", "setCareerAdv", "toggleSpeciesSkill", "toggleSpell", "toggleMiracle"].includes(actName);
  fn(actArg, el, ev);
  render();
  if (preserveClickFocus && actArg !== undefined) {
    const match = [...document.querySelectorAll(`[data-act="${actName}"]`)].find((n) => n.dataset.arg === actArg && !n.disabled);
    if (match && typeof match.focus === "function") match.focus({ preventScroll: true });
  }
});
function applyBind(el) {
  let v = el.type === "checkbox" && el.dataset.bool !== undefined ? el.checked : el.value;
  const bind = el.dataset.bind;
  if (bind === "appearance.age") {
    const raw = String(v ?? "").trim();
    if (!raw) { S.appearance.age = ""; return; }
    const parsed = parseAmount(raw, { min: 1, max: 999, integer: true, label: "Age" });
    if (!parsed.ok) {
      showToast(parsed.error, "error");
      el.value = S.appearance.age || "";
      return;
    }
    S.appearance.age = String(parsed.value);
    el.value = S.appearance.age;
    return;
  }
  if (bind === "appearance.height") {
    const res = validateHeightInput(v, !!S.appearance?.heightFreeText);
    if (!res.ok) {
      showToast(res.error, "error");
      el.value = S.appearance.height || "";
      return;
    }
    S.appearance.height = res.value;
    el.value = S.appearance.height;
    return;
  }
  if (/^rollsA\.\d+$/.test(bind) || /^rollsC\.\d+$/.test(bind)) {
    const key = bind.startsWith("rollsC") ? "rollsC" : "rollsA";
    const i = +bind.split(".")[1];
    if (!S[key]) S[key] = CHARS.map(() => null);
    const raw = String(v ?? "").trim();
    if (!raw) { S[key][i] = null; return; }
    const parsed = parseAmount(raw, { min: 2, max: 20, integer: true, label: "2d10 roll" });
    if (!parsed.ok) {
      showToast(parsed.error, "error");
      el.value = S[key][i] ?? "";
      return;
    }
    S[key][i] = parsed.value;
    el.value = String(parsed.value);
    return;
  }
  if (el.dataset.num !== undefined) v = v === "" ? null : Math.max(+el.min || -Infinity, Math.min(+el.max || Infinity, +v));
  if (el.dataset.bind?.startsWith("charOther.")) {
    const ch = el.dataset.bind.slice("charOther.".length);
    if (v === "" || v == null) {
      if (S.charOther) delete S.charOther[ch];
      return;
    }
    const parsed = parseAmount(v, { min: -200, max: 200, integer: true, label: "modifier" });
    if (!parsed.ok) {
      showToast(parsed.error, "error");
      el.value = S.charOther?.[ch] ?? "";
      return;
    }
    if (!S.charOther) S.charOther = {};
    if (parsed.value === 0) delete S.charOther[ch];
    else S.charOther[ch] = parsed.value;
    return;
  }
  if (el.dataset.wrap !== undefined) v = v.trim() ? `${el.dataset.wrap} (${v.trim()})` : null;
  if (v === "") v = el.tagName === "SELECT" ? null : "";
  if (bind === "manualChars") {
    if (v) {
      if (Array.isArray(S.rollsA) && S.rollsA.every((r) => r != null && r !== "")) {
        prevAutoRollsA = S.rollsA.slice();
      }
      if (!S.rollsA) S.rollsA = CHARS.map(() => null);
      if (!S.charMethod) { S.charMethod = "A"; S.charBonus = {}; }
    } else if (!S.rollsA?.some((r) => r != null && r !== "")) {
      if (Array.isArray(prevAutoRollsA) && prevAutoRollsA.every((r) => r != null)) {
        S.rollsA = prevAutoRollsA.slice();
      } else {
        S.rollsA = null;
        S.charMethod = null;
        S.charBonus = {};
      }
    }
  }
  if (bind === "careerTalent" || /^randomTalents\.\d+\.name$/.test(bind)) {
    if (v && !canAddCreationTalent(S, v, bind === "careerTalent" ? { skipCareer: true } : { skipRandomIndex: +bind.split(".")[1] })) {
      alert(`You cannot take ${skillBase(v)} again — only stackable Talents (e.g. Strong Back) may be taken twice at creation.`);
      render();
      return;
    }
  }
  if (/^careerSkillChoice\.(\d+)$/.test(bind) && v) {
    const idx = +bind.split(".")[1];
    const dup = resolvedCareerSkills(S).some((s) => s.index !== idx && s.name === v);
    if (dup) {
      showToast(`"${v}" is already listed in your Career Skills — choose a different specialisation.`, "error");
      render();
      return;
    }
  }
  if (/^speciesSkills\.(\d+)\.name$/.test(bind) && v) {
    const idx = +bind.split(".")[1];
    const dup = (S.speciesSkills || []).some((s, j) => j !== idx && s?.name === v);
    if (dup) {
      showToast(`"${v}" is already selected in your Species Skills — choose a different specialisation.`, "error");
      render();
      return;
    }
  }
  if (bind === "careerTalent" || /^randomTalents\.\d+\.name$/.test(bind) || bind === "lore" || bind === "deity") {
    const label = bind === "lore" ? "Changing lore" : bind === "deity" ? "Changing deity" : "Changing talent";
    if (!applyWithMagicPrune(label, (st) => { setPath(st, bind, v); })) {
      render();
      return;
    }
  } else {
    setPath(S, bind, v);
  }
  if (el.dataset.bind.startsWith("careerSkillChoice") || el.dataset.bind.startsWith("speciesSkills")) onCareerSkillChoiceChanged();
}
document.addEventListener("toggle", (ev) => {
  if (ev.target?.dataset?.ephemeralUi === "careerBrowser") {
    careerFilter.open = !!ev.target.open;
    return;
  }
  const gmBoxKey = ev.target?.dataset?.gmBox;
  if (gmBoxKey) {
    gmUi.openBoxes = gmUi.openBoxes || {};
    gmUi.openBoxes[gmBoxKey] = !!ev.target.open;
    return;
  }
  const gmKey = ev.target?.dataset?.gmCard;
  if (gmKey) {
    gmUi.collapsedCards[gmKey] = !ev.target.open;
    const togAll = document.querySelector('button[data-act="gmToggleAllCards"]');
    if (togAll) {
      const cards = Array.from(document.querySelectorAll("details.gm-char-card"));
      const allMin = cards.length > 0 && cards.every((c) => !c.open);
      togAll.textContent = allMin ? "▾ Expand All" : "▸ Minimize All";
    }
    return;
  }
  const key = ev.target?.dataset?.ui;
  if (!key) return;
  const st = uiOpenState();
  st[key] = ev.target.open;
  try { localStorage.setItem(UI_OPEN_KEY, JSON.stringify(st)); } catch { /* storage full or blocked */ }
}, true);
document.addEventListener("input", (ev) => {
  const el = ev.target;
  if (el.dataset.discardReq !== undefined) {
    shopFilter.restoreReason = el.value;
    return;
  }
  if (el.dataset.itemNote !== undefined) {
    const key = el.dataset.itemNote;
    S.itemNotes = S.itemNotes || {};
    if (el.value.trim()) S.itemNotes[key] = el.value;
    else delete S.itemNotes[key];
    save();
    return;
  }
  if (el.dataset.vault === "invite") {
    syncState.inviteInput = el.value;
    return;
  }
  if (el.dataset.vault === "joinNote") {
    syncState.joinNote = el.value;
    return;
  }
  if (el.dataset.auth) {
    authUi[el.dataset.auth] = el.value;
    return;
  }
  if (el.dataset.gm) {
    gmUi[el.dataset.gm] = el.value;
    return;
  }
  if (el.dataset.dev) {
    devUi[el.dataset.dev] = el.value;
    return;
  }
  if (el.dataset.fb) {
    feedbackUi[el.dataset.fb] = el.value;
    return;
  }
  if (el.dataset.gmSec) {
    gmUi.secretInputs[el.dataset.gmSec] = el.value;
    return;
  }
  if (el.dataset.gmNpc) {
    gmUi.npcDraft[el.dataset.gmNpc] = el.value;
    return;
  }
  if (el.dataset.gmCorrF) {
    const [slotId, field] = el.dataset.gmCorrF.split("|");
    gmUi.corrInputs[slotId] = Object.assign({ amt: "", note: "", mutType: "Physical", mutName: "", mutEffect: "" }, gmUi.corrInputs[slotId], { [field]: el.value });
    return;
  }
  if (el.dataset.gmLoot) {
    const f = el.dataset.gmLoot;
    const val = el.type === "checkbox" ? !!el.checked : el.value;
    gmUi.partyLoot = Object.assign({ gc: "", ss: "", dd: "", note: "", splitEqually: true }, gmUi.partyLoot, { [f]: val });
    return;
  }
  if (el.dataset.gmGearF) {
    const [slotId, field] = el.dataset.gmGearF.split("|");
    const val = el.type === "checkbox" ? !!el.checked : el.value;
    gmUi.gearInputs[slotId] = Object.assign({ name: "", enc: "", loc: "Carried", note: "", removeReason: "", coinGC: "", coinSS: "", coinDD: "", coinNote: "", allowDebt: false }, gmUi.gearInputs[slotId], { [field]: val });
    return;
  }
  if (el.dataset.gmXpAmt) {
    const id = el.dataset.gmXpAmt;
    gmUi.singleXpInputs[id] = Object.assign({ amt: "", note: "" }, gmUi.singleXpInputs[id], { amt: el.value });
    return;
  }
  if (el.dataset.gmXpNote) {
    const id = el.dataset.gmXpNote;
    gmUi.singleXpInputs[id] = Object.assign({ amt: "", note: "" }, gmUi.singleXpInputs[id], { note: el.value });
    return;
  }
  if (el.dataset.gmFateNote) {
    gmUi.fateNotes[el.dataset.gmFateNote] = el.value;
    return;
  }
  if (el.dataset.gmEditXp && gmUi.editXp) {
    gmUi.editXp[el.dataset.gmEditXp] = el.value;
    return;
  }
  if (el.dataset.advXp && advEditXp) {
    advEditXp[el.dataset.advXp] = el.value;
    return;
  }
  if (el.closest('[data-setup-locked="1"]')) return;
  if (el.dataset.unlockReason !== undefined) {
    setupLockUi.reason = el.value;
    return;
  }
  if (el.dataset.sheetSk === "q") {
    sheetUi.skillQ = el.value;
    const pos = el.selectionStart;
    render();
    const sel = isMobile() ? `.sheet-mobile [data-sheet-sk="q"]` : `.sheet [data-sheet-sk="q"]`;
    const n = document.querySelector(sel) || document.querySelector(`[data-sheet-sk="q"]`);
    if (n && n.focus) { n.focus(); if (n.setSelectionRange) n.setSelectionRange(pos, pos); }
    return;
  }
  if (el.dataset.lookup === "q") {
    lookupFilter.q = el.value;
    if (el.value.trim()) lookupFilter.open = true;
    const pos = el.selectionStart;
    renderGlobalLookupIntoDom();
    const n = document.querySelector(`.lookup-modal-sheet [data-lookup="q"]`) || document.querySelector(`[data-lookup="q"]`);
    if (n && n.focus) { n.focus(); if (n.setSelectionRange) n.setSelectionRange(pos, pos); }
    return;
  }
  if (el.dataset.career) {
    careerFilter[el.dataset.career] = el.value;
    const pos = el.selectionStart;
    render();
    const n = document.querySelector(`[data-career="${el.dataset.career}"]`);
    if (n && n.focus) { n.focus(); if (n.setSelectionRange) n.setSelectionRange(pos, pos); }
    return;
  }
  if (el.dataset.shop) {
    shopFilter[el.dataset.shop] = el.value;
    if (el.dataset.shop === "table") { shopFilter.cat = "All"; shopFilter.all = false; }
    const pos = el.selectionStart;
    render();
    const n = document.querySelector(`[data-shop="${el.dataset.shop}"]`);
    if (n && n.focus) { n.focus(); if (n.setSelectionRange) n.setSelectionRange(pos, pos); }
    return;
  }
  if (el.dataset.bind && el.dataset.rerender === undefined && el.dataset.validateOnChange === undefined && el.tagName !== "SELECT") {
    applyBind(el);
    if (el.dataset.bind === "name") {
      const brand = document.getElementById("brandTitle");
      if (brand) {
        brand.innerHTML = S.name
          ? `${esc(S.name)}${S.career ? ` <small>${esc(S.career)}</small>` : ""}`
          : `Character <small>Creator</small>`;
        brand.setAttribute("title", S.name ? `${S.name}${S.career ? ` — ${S.career}` : ""}` : "Character Creator");
      }
    }
    save();
  }
});
document.addEventListener("change", (ev) => {
  const el = ev.target;
  if (el.dataset.vault === "joinChar") {
    syncState.joinCharId = el.value;
    return;
  }
  if (el.closest('[data-setup-locked="1"]')) return;
  if (el.dataset.shop === "table") { shopFilter.table = el.value; shopFilter.cat = "All"; shopFilter.all = false; render(); return; }
  if (el.dataset.gm) { gmUi[el.dataset.gm] = el.value; return; }
  if (el.dataset.gmCorrF) {
    const [slotId, field] = el.dataset.gmCorrF.split("|");
    gmUi.corrInputs[slotId] = Object.assign({ amt: "", note: "", mutType: "Physical", mutName: "", mutEffect: "" }, gmUi.corrInputs[slotId], { [field]: el.value });
    return;
  }
  if (el.dataset.gmLoot) {
    const f = el.dataset.gmLoot;
    const val = el.type === "checkbox" ? !!el.checked : el.value;
    gmUi.partyLoot = Object.assign({ gc: "", ss: "", dd: "", note: "", splitEqually: true }, gmUi.partyLoot, { [f]: val });
    return;
  }
  if (el.dataset.gmGearF) {
    const [slotId, field] = el.dataset.gmGearF.split("|");
    const val = el.type === "checkbox" ? !!el.checked : el.value;
    gmUi.gearInputs[slotId] = Object.assign({ name: "", enc: "", loc: "Carried", note: "", removeReason: "", coinGC: "", coinSS: "", coinDD: "", coinNote: "", allowDebt: false }, gmUi.gearInputs[slotId], { [field]: val });
    return;
  }
  if (el.dataset.actChange) { ACTIONS[el.dataset.actChange](el.dataset.arg ?? el.value, el); render(); return; }
  if (el.dataset.bind) {
    const activeBind = document.activeElement?.dataset?.bind || "";
    applyBind(el);
    if (el.dataset.rerender !== undefined || el.tagName === "SELECT") {
      render();
      if (activeBind) {
        const target = document.querySelector(`[data-bind="${activeBind}"]`);
        if (target && typeof target.focus === "function") target.focus({ preventScroll: true });
      }
    } else {
      save();
    }
  }
});
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") {
    let closed = false;
    if (portraitModal.open) { portraitModal.open = false; closed = true; }
    else if (notifUi.open) { notifUi.open = false; closed = true; }
    else if (partyUi.open) { partyUi.open = false; closed = true; }
    else if (shareUi.open) { shareUi.open = false; shareUi.error = ""; closed = true; }
    else if (feedbackUi.open) { feedbackUi.open = false; feedbackUi.error = ""; closed = true; }
    else if (pendingImport) { pendingImport = null; closed = true; }
    else if (gmUi.moreOpen) { gmUi.moreOpen = false; closed = true; }
    else if (syncState.drawerOpen) { syncState.drawerOpen = false; closed = true; }
    else if (lookupFilter.open) { lookupFilter.open = false; lookupFilter.q = ""; closed = true; }
    else if (gmUi.inspectSlotId || gmUi.inspectArchiveCharId) { gmUi.inspectSlotId = null; gmUi.inspectArchiveCharId = null; closed = true; }
    else if (document.querySelector("header .actions.open")) { setMenuOpen(false); closed = true; }
    if (closed) { ev.preventDefault(); render(); }
    return;
  }
  if (ev.key === "Enter" && ev.target?.dataset?.gmEnter) {
    const act = ev.target.dataset.gmEnter;
    if (ACTIONS[act]) { ACTIONS[act](); render(); }
  }
});
if (typeof document !== "undefined" && document.addEventListener) {
  document.addEventListener("focusin", (ev) => {
    const el = ev.target;
    if (!el || !isMobile()) return;
    if (!/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    if (el.type === "checkbox" || el.type === "radio") return;
    if (!el.closest("main")) return;
    setTimeout(() => {
      try { el.scrollIntoView({ block: "center", behavior: "smooth" }); } catch { /* ignore */ }
    }, 120);
  });
}
document.getElementById("fileIn").addEventListener("change", (ev) => {
  const f = ev.target.files[0];
  if (!f) return;
  f.text().then((t) => { handleJsonImportText(t); }).catch(() => showToast("Could not read that file.", "error"));
  ev.target.value = "";
});
const portraitInEl = document.getElementById("portraitIn");
if (portraitInEl && portraitInEl.addEventListener) {
  portraitInEl.addEventListener("change", (ev) => {
    const f = ev.target.files && ev.target.files[0];
    if (!f) return;
    compressPortraitFile(f).then((dataUrl) => {
      S.portrait = dataUrl;
      if (portraitModal.open) portraitModal.src = dataUrl;
      showToast("Portrait updated.", "ok");
      render();
    }).catch((err) => {
      showToast(err.message || "Could not load portrait.", "error");
    });
    ev.target.value = "";
  });
}
applyTheme(loadTheme());
if (keepAwakeEnabled) applyKeepAwake(true, { quiet: true });
if (sharedView.shareId) {
  loadSharedCharacterFromUrl();
} else {
  if (typeof window !== "undefined" && window.location?.hash) {
    applyRouteFromHash(window.location.hash);
  }
  render();
}
if (typeof window !== "undefined" && window.addEventListener) {
  const onPopState = () => {
    if (suppressOverlayPop > 0) {
      suppressOverlayPop -= 1;
      return;
    }
    if (overlayStack.length > 0) {
      const topId = overlayStack.pop();
      if (topId && isOverlayCurrentlyOpen(topId)) {
        closeOverlayById(topId);
        suppressHashPush = true;
        try { render(); } finally { suppressHashPush = false; }
        return;
      }
    }
    const openNow = OVERLAY_ORDER.filter(isOverlayCurrentlyOpen);
    if (openNow.length > 0) {
      closeOverlayById(openNow[openNow.length - 1]);
      suppressHashPush = true;
      try { render(); } finally { suppressHashPush = false; }
      return;
    }
    suppressHashPush = true;
    try {
      if (applyRouteFromHash(window.location.hash)) render();
    } finally {
      suppressHashPush = false;
    }
  };
  const onHashNav = () => {
    if (suppressOverlayPop > 0 || overlayStack.length > 0) return;
    suppressHashPush = true;
    try {
      if (applyRouteFromHash(window.location.hash)) render();
    } finally {
      suppressHashPush = false;
    }
  };
  window.addEventListener("hashchange", onHashNav);
  window.addEventListener("popstate", onPopState);
  window.addEventListener("resize", () => syncHeaderHeightVar());
  window.addEventListener("error", (ev) => {
    if (typeof reportAppError !== "function") return;
    const msg = ev?.message || ev?.error?.message || "Uncaught script error";
    const stack = ev?.error?.stack || (ev?.filename ? `${ev.filename}:${ev.lineno || 0}:${ev.colno || 0}` : "");
    const ctx = currentFeedbackContext();
    reportAppError({ source: "onerror", message: msg, stack, screen: ctx.screen, platform: ctx.platform });
  });
  window.addEventListener("unhandledrejection", (ev) => {
    if (typeof reportAppError !== "function") return;
    const reason = ev?.reason;
    const msg = (reason && typeof reason === "object" && reason.message) ? reason.message : String(reason || "Unhandled promise rejection");
    const stack = (reason && typeof reason === "object" && reason.stack) ? reason.stack : "";
    const ctx = currentFeedbackContext();
    reportAppError({ source: "unhandledrejection", message: msg, stack, screen: ctx.screen, platform: ctx.platform });
  });
  window.addEventListener("online", () => {
    if (!isSignedIn()) return;
    if (appRole === "gm") {
      refreshGmHubFromCloud();
    } else if (appRole === "player") {
      syncAccountNow({ onActiveUpdated: applySyncedActiveCharacter, onAnyUpdated: () => render() });
    }
  });
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      if (keepAwakeEnabled) applyKeepAwake(true, { quiet: true });
      if (!isSignedIn()) return;
      if (appRole === "gm" && getActiveGmCampaign() && !gmUi.showSwitcher && !gmPollInFlight) {
        gmPollInFlight = true;
        gmSyncAllVaults().then((changed) => { if (changed && appRole === "gm") render(); }).finally(() => { gmPollInFlight = false; });
      } else if (appRole === "player" && !sharedView.shareId) {
        syncAccountNow({ onActiveUpdated: applySyncedActiveCharacter, onAnyUpdated: () => render() });
      }
    });
  }
}
if (typeof window !== "undefined") {
  window.__onNativePortraitPicked = (dataUrl, errMsg) => {
    if (errMsg) {
      showToast(errMsg, "error");
      return;
    }
    if (!dataUrl || !isSafePortraitDataUrl(dataUrl)) return;
    S.portrait = dataUrl;
    if (portraitModal.open) portraitModal.src = dataUrl;
    showToast("Portrait updated.", "ok");
    render();
  };
  window.__onPlayerNotifications = (added) => {
    renderNotifBadgeIntoDom();
    if (Array.isArray(added) && added.length) {
      const first = added[0];
      const more = added.length > 1 ? ` (+${added.length - 1} more)` : "";
      showToast(`GM Update (${first.charName || "Campaign"}): ${first.summary}${more}`, "info");
    }
  };
  window.__onSyncConflicts = (added) => {
    if (Array.isArray(added) && added.length) {
      showToast(`Sync conflict stashed (${added.length}) — open Account to review or restore.`, "info");
    }
  };
  window.__onCrossTabRosterChange = (info) => {
    if (!info) return;
    // S0-3 & S1-2: In GM View, never show Player Roster toasts — refresh GM party state cleanly instead!
    if (appRole === "gm") {
      if (isSignedIn() && getActiveGmCampaign() && !gmUi.showSwitcher && !gmPollInFlight) {
        gmPollInFlight = true;
        gmSyncAllVaults().then((changed) => {
          if (changed && appRole === "gm") render();
        }).finally(() => { gmPollInFlight = false; });
      }
      return;
    }
    if (info.sameChar && info.type === "char-deleted") {
      const next = rosterLoadStateById(rosterActiveId());
      if (next) {
        S = next;
        step = defaultStepForCharacter(S);
        safeSessionSet(STEP_KEY, step);
        undoStack.length = 0;
      }
      showToast("This character was deleted in another tab.", "info");
      if (appRole === "player") render();
      return;
    }
    if (info.sameChar && info.type === "char-updated") {
      // S0-1 & S0-3: Auto-apply clean remote/cross-tab updates; if user has unsaved edits, offer inline Reload button!
      if (typeof isTabStateClean === "function" && isTabStateClean(S)) {
        const fresh = rosterLoadStateById(rosterActiveId());
        if (fresh) {
          S = fresh;
          showToast("Character updated from another session.", "info");
          if (appRole === "player") render();
          return;
        }
      }
      showToast("This character was updated in another tab.", "info", { actionAct: "reloadActiveChar", actionLabel: "Reload" });
      return;
    }
    if (!info.sameChar && syncState.drawerOpen && appRole === "player") {
      renderVaultDrawerIntoDom();
    }
  };
  window.__onLocalRosterActiveUpdated = (charId, rawData) => {
    if (!charId || charId !== rosterActiveId() || !rawData) return;
    try {
      const fresh = migrateState(Object.assign(newState(), JSON.parse(rawData)));
      S = fresh;
      if (appRole === "player") render();
    } catch { /* ignore malformed update */ }
  };
  window.__onColdNativeOAuthDone = (sess, err, reopenDrawer) => {
    authUi.busy = false;
    if (err || !sess) {
      authUi.error = err?.message || "Google Sign-In cancelled.";
      showToast(authUi.error, "error");
      render();
      return;
    }
    authUi.error = "";
    if (reopenDrawer && appRole === "player") syncState.drawerOpen = true;
    showToast(`Signed in as ${sess.displayName || sess.email}.`, "ok");
    render();
    if (appRole === "gm") {
      refreshGmHubFromCloud();
    } else if (appRole === "player") {
      syncAccountNow({ onActiveUpdated: applySyncedActiveCharacter, onAnyUpdated: () => render() });
    }
  };
}
authHandleOAuthCallbackOnBoot().then((res) => {
  if (res && res.session) {
    if (res.reopenDrawer && appRole === "player") syncState.drawerOpen = true;
    showToast(`Signed in as ${res.session.displayName || res.session.email}.`, "ok");
    render();
  }
  if (!isSignedIn()) return;
  if (appRole === "gm") {
    refreshGmHubFromCloud();
  } else if (appRole === "player") {
    syncAccountNow({ onActiveUpdated: applySyncedActiveCharacter, onAnyUpdated: () => render() });
  }
}).catch((err) => {
  authUi.error = err.message || String(err);
  showToast(authUi.error, "error");
  render();
});
if (typeof window !== "undefined" && typeof navigator !== "undefined"
  && navigator.serviceWorker && typeof navigator.serviceWorker.register === "function"
  && !window.AndroidBridge
  && /^https?:$/.test(String(window.location?.protocol || ""))) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => {});
  });
}
