/* global DATA, CHARS, CHAR_NAMES, SPECIES, SPECIES_ORDER, RANDOM_TALENTS, DOOMINGS, CLASS_TRAPPINGS, CHAR_XP, SKILL_XP, SPELL_XP,
   PETTY_XP, TALENT_XP, ADVANCE_CAREER_XP, CHANGE_CAREER_XP, DEITIES, BLESSINGS_BY_CULT, COLOUR_LORES, OTHER_LORES,
   CHAOS_LORES, BACKGROUND_QUESTIONS, CONDITIONS, CRIT_LOCATIONS, newState, rnd, rollDice, d100, bonus, skillBase, skillSpec, findSkill, findTalent,
   findCareer, speciesCareers, parseChoice, isResolved, speciesFromRoll, careerFromRoll, rollUniqueCareer, randomTalentFromRoll, doomingFromRoll, baseChars,
   charBonusLimit, manualCharRollsValid, characteristicRollPool, creationTalents, allTalents, talentCount, hasTalent, talentStackLimit, canAddCreationTalent, creationTalentDuplicateIssues,
   resolvedCareerSkills, creationSkillAdv,
   isCareerSkill, careerListsSkill, talentAdvanceCareerSkills, careerLevelSkills, derive, parsePrice, fmtMoney, rollWealth, gearIndex, findGear, gearForInventoryItem, encOf,
   purseTotal, extraMoneyPennies, itemEnc, inventoryItems, computeEncumbrance, itemStorageLoc, gearForArmourSheet, isShieldGear, armourVisibleOnSheet, itemIsWeapon,
   ownedStorageLocations, containerStorageLabel, migrateState, discardGearByKey, returnBuyItem, restoreDiscardedGear, itemNoteOf,
   TRAPPING_CAT_ORDER, trappingCategory, trappingEffectiveEnc, stackTrappingItems,
   startingTrappings, advCost, spellCost, charAvailable, careerTalentEntries, ticksNeeded, xpSpent, magicProfile,
   spellsOfLore, findSpell, findMiracle, skillMatchesEntry, exportToExcel, bytesToBase64,
   syncState, generateVaultCode, loadVaultMeta, ensureRosterInitialized, rosterEntries, rosterActiveId,
   rosterSaveActiveState, rosterLoadStateById, rosterCreateNew, rosterDuplicateById, rosterDeleteById,
   syncVaultNow, connectVault, disconnectVault */

const STORE_KEY = "dkl-character-v1";
const STEP_KEY = "dkl-step";
const legacyKey = (b64) => { try { return atob(b64); } catch { return ""; } };
let S = load() || newState();
let step = sessionStorage.getItem(STEP_KEY) || sessionStorage.getItem(legacyKey("d2ZycDZlLXN0ZXA=")) || "species";
const undoStack = [];
let shopFilter = { q: "", table: "", cat: "All", all: false };
let careerFilter = { cls: "All", q: "" };
let lookupFilter = { q: "", type: "all", ownedOnly: false, open: false };
let navShowCompleted = false;
let liveUi = { condTip: null, showCritForm: false, showPurseForm: false };
const THEME_KEY = "dkl-theme";
function loadTheme() {
  try { return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light"; } catch { return "light"; }
}
function applyTheme(theme) {
  const dark = theme === "dark";
  if (document.documentElement?.setAttribute) document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  const b = document.getElementById("themeToggleBtn");
  if (b) {
    b.textContent = dark ? "☀" : "🌙";
    b.setAttribute("title", dark ? "Switch to Light Mode" : "Switch to Dark Mode");
    b.setAttribute("aria-label", dark ? "Switch to Light Mode" : "Switch to Dark Mode");
  }
}
const CREATION_STEPS = new Set(["species", "career", "chars", "skills", "talents", "background"]);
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
  ["species", "1 · Species"], ["career", "2 · Career"], ["chars", "3 · Characteristics"], ["skills", "4 · Skills"],
  ["talents", "5 · Talents & Trappings"], ["magic", "Magic & Prayers"], ["gear", "Gear Shop"],
  ["background", "6 · Personality"], ["sheet", "Character Sheet"], ["advance", "Advancement (XP)"],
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
  return rosterLoadStateById(roster.activeId) || legacy || newState();
}
function save() {
  localStorage.setItem(STORE_KEY, JSON.stringify(S));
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
function talentLabel(name) {
  return `<span class="tip" title="${esc(talentTip(name))}">${esc(name)}</span>`;
}

/* A control that resolves a choice entry ("A or B", "Lore (Any One)") into a concrete name stored at `path`. */
function choiceWidget(entry, path, opts = {}) {
  const ch = parseChoice(entry);
  const val = getPath(S, path);
  if (ch.fixed) return esc(ch.fixed);
  if (ch.options) {
    const inner = ch.options.map((o) => {
      const sub = parseChoice(o);
      return opt(o, sub.any ? `${o} …` : o, val === o || (sub.any && val && skillBase(val) === sub.any));
    }).join("");
    const sel = `<select data-bind="${path}" data-rerender ${opts.disabled ? "disabled" : ""}>${opt("", `Choose: ${entry}`, !val)}${inner}</select>`;
    const chosenSub = val && parseChoice(val).any ? parseChoice(val) : null;
    return chosenSub ? sel + " " + anyInput(chosenSub, path, null) : sel;
  }
  return anyInput(ch, path, val);
}
function anyInput(ch, path, val) {
  const id = `dl-${ch.any.replace(/\W/g, "")}`;
  const cur = val && skillBase(val) === ch.any && isResolved(val) ? skillSpec(val) || "" : "";
  const list = ch.specs.length ? `<datalist id="${id}">${ch.specs.map((s) => opt(s)).join("")}</datalist>` : "";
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
    if (M.isCaster) M.casterReq.forEach(([l, ok]) => !ok && out.push(`Spellcaster missing: ${l}.`));
    if (M.isPriest) M.priestReq.forEach(([l, ok]) => !ok && out.push(`Priest missing: ${l}.`));
    if ((M.hasBless || M.hasInvoke) && !M.deity) out.push("Choose your deity.");
  }
  if (key === "background") {
    if (!st.name) out.push("Give your Character a name.");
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
  const look = sp ? section("species.look", "Name and Appearance", `<div class="grid2">
      <label><span class="lbl-t">Name</span> <input data-bind="name" value="${esc(S.name)}"> ${btn("randomName", "Random")}</label>
      <label><span class="lbl-t">Age</span> <input data-bind="appearance.age" value="${esc(S.appearance.age)}"> ${btn("rollAge", `Roll ${sp.age[0]}+${sp.age[1]}d10`)}</label>
      <label><span class="lbl-t">Height</span> <input data-bind="appearance.height" value="${esc(S.appearance.height)}"> ${btn("rollHeight", "Roll")}</label>
      <label><span class="lbl-t">Eyes</span> <select data-bind="appearance.eyes">${opt("", "—")}${sp.eyes.map((e) => opt(e, e, S.appearance.eyes === e)).join("")}</select> ${btn("rollEyes", "Roll")}</label>
      <label><span class="lbl-t">Hair</span> <select data-bind="appearance.hair">${opt("", "—")}${sp.hair.map((e) => opt(e, e, S.appearance.hair === e)).join("")}</select> ${btn("rollHair", "Roll")}</label>
      <label class="wide"><span class="lbl-t">Description</span> <input data-bind="appearance.desc" value="${esc(S.appearance.desc)}" placeholder="Scars, clothing, mannerisms…"></label>
    </div>`) : "";
  return `<h1>1. Species ${pg(23)}</h1><div class="box">${rollBox}</div>
    ${section("species.list", "Species", `<div class="cards">${cards}</div>`, { count: sp ? esc(sp.short) : "", mobileOpen: !sel })}${look}`;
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
  if (!S.species) return `<h1>2. Class and Career</h1><p class="warn">Choose a Species first.</p>`;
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
      if (rolls.length === 1) rollBox += btn("keepCareer", `Keep ${names[0]} (+2 level-2 Trappings)`, "0", "primary") + " " + btn("rollCareer2", "Roll twice more");
      else rollBox += names.map((n, i) => btn("pickCareerRoll", `Take ${n} (+1 level-2 Trapping)`, String(i), "primary")).join(" ");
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
  const browser = section("career.browser", "Browse Careers", `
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
    }).join("") || `<p class="small muted">No matching careers for this species.</p>`}</div>`, { count: `${filteredCareers.length}`, mobileOpen: !S.career });
  const c = findCareer(S.career);
  let bonusBox = "";
  const need = bonusTrappingsNeeded(S);
  if (c && need) {
    bonusBox = `<div class="box"><h3>Bonus Trappings from ${esc(c.levels[1].title)} (pick ${need})</h3>
      ${c.levels[1].trappings.map((t) => `<label class="chk"><input type="checkbox" data-act="toggleL2" data-arg="${esc(t)}"
        ${S.l2Trappings.includes(t) ? "checked" : ""} ${!S.l2Trappings.includes(t) && S.l2Trappings.length >= need ? "disabled" : ""}> ${esc(t)}</label>`).join("")}
      <p class="small">Each bonus Trapping ticks a box on your Career Advancement Tracker.</p></div>`;
  }
  return `<h1>2. Class and Career ${pg(36)}</h1><div class="box">${rollBox}<hr>${chooser}</div>${bonusBox}
    ${c ? section("career.card", "Career path", careerCard(c), { count: esc(c.name) }) : ""}${browser}`;
}

/* ---------- step: characteristics ---------- */
function charRollInput(i, key) {
  const arr = S[key];
  const v = arr?.[i];
  return `<input type="number" min="2" max="20" class="num" data-bind="${key}.${i}" data-num data-rerender value="${v == null || v === "" ? "" : v}">`;
}
function manualCharRollPoolEditor(poolKey) {
  return `<p class="small">Enter each 2d10 total (2–20). ${poolKey === "rollsC" ? "These are your new set for method C." : "For method B, assign them below."}</p>
    ${charInputTiles((_, i) => charRollInput(i, poolKey))}`;
}
function viewChars() {
  if (!S.species || !S.career) return `<h1>3. Characteristics</h1><p class="warn">Choose Species and Career first.</p>`;
  const sp = SPECIES[S.species];
  const c = findCareer(S.career);
  const careerChars = CHARS.filter((ch) => c.advance_scheme[ch] === 1);
  const manualToggle = `<label class="chk small"><input type="checkbox" data-bind="manualChars" data-bool data-rerender ${S.manualChars ? "checked" : ""}> Enter 2d10 totals manually (with GM permission)</label>`;
  if (!S.rollsA) {
    const manualBlock = S.manualChars ? `<div class="manual-chars">${manualCharRollPoolEditor("rollsA")}
      ${btn("confirmManualChars", "Use these values", "", "primary")}</div>` : "";
    return `<h1>3. Characteristics ${pg(38)}</h1><div class="box">
      <p>Roll 2d10 for each Characteristic in order. You can then keep them (A, +6 Career points, counts for Fickle Fate),
      rearrange them (B, +3 Career points), or roll a new set / use 100-point buy (C, no bonus).</p>
      ${btn("rollChars", "Roll 2d10 × 10", "", "primary")} ${manualToggle}
      ${manualBlock}</div>`;
  }
  const m = S.charMethod;
  const methods = [
    ["A", "A · Keep in order (+6)"], ["B", "B · Rearrange (+3)"], ["C", "C · Roll new set & assign"], ["P", "C · 100-point buy"],
  ].map(([k, l]) => btn("charMethod", l, k, m === k ? "primary" : "")).join(" ");
  const methodsBar = `<div class="methods">${methods}</div>`;
  const rolls = m === "C" ? S.rollsC : S.rollsA;
  const base = baseChars(S) || {};
  const limit = charBonusLimit(S);
  const used = Object.values(S.charBonus).reduce((a, b) => a + b, 0);
  const D = derive(S);
  const rollCol = S.manualChars ? "2d10 (manual)" : "2d10";
  const rows = CHARS.map((ch, i) => {
    let rollCell;
    if (m === "A") rollCell = S.manualChars ? charRollInput(i, "rollsA") : S.rollsA[i];
    else if (m === "P") rollCell = `<input type="number" min="4" max="16" class="num" data-bind="points.${ch}" data-num data-rerender value="${S.points[ch]}">`;
    else if (rolls) {
      rollCell = `<select data-act-change="assignRoll" data-arg="${ch}">${rolls.map((r, ri) => opt(ri, `${r ?? "?"}`, S.assign[ch] === ri)).join("")}</select>`;
    } else rollCell = "–";
    const isCareer = careerChars.includes(ch);
    const b = S.charBonus[ch] || 0;
    const bonusCell = isCareer && limit ? `<div class="pm-ctl">${btn("charBonus", "−", `${ch}|-1`, "sm", b <= 0)}<b class="pm-val tabular-nums">${b}</b>${btn("charBonus", "+", `${ch}|1`, "sm", used >= limit)}</div>` : "";
    return `<tr class="${isCareer ? "hl" : ""}"><th title="${CHAR_NAMES[ch]}">${ch}</th><td>${rollCell}</td><td>+${sp.mods[ch]}</td>
      <td>${bonusCell}</td><td><b>${D.chars[ch].initial ?? "–"}</b></td><td>${D.chars[ch].bonus ?? ""}</td></tr>`;
  }).join("");
  const pointsSum = m === "P" ? CHARS.reduce((a, ch) => a + (S.points[ch] || 0), 0) : null;
  const poolEdit = S.manualChars && m === "B" ? `<div class="manual-chars">${manualCharRollPoolEditor("rollsA")}</div>` : "";
  const poolEditC = S.manualChars && m === "C" && S.rollsC ? `<div class="manual-chars">${manualCharRollPoolEditor("rollsC")}</div>` : "";
  return `<h1>3. Characteristics ${pg(38)}</h1>
    <div class="box">${methodsBar} ${manualToggle}
    <p class="small">${m === "A" ? "Rolls kept in order. Distribute up to 6 points among your highlighted Career Characteristics." :
      m === "B" ? "Assign the rolled values as you like (each value once), then distribute up to 3 Career points." :
      m === "C" ? "A brand new set, assigned as you like. No other increases." : "Distribute 100 points, minimum 4 and maximum 16 each. No other increases."}
      Talent bonuses (e.g. Savvy) are included in the total.</p>
    ${m === "C" && !S.rollsC ? `<p>${S.manualChars ? btn("initManualRollsC", "Start manual set (2d10 × 10)", "", "primary") : btn("rollCharsC", "Roll a new set of 2d10 × 10", "", "primary")}</p>` : ""}
    ${poolEdit}${poolEditC}
    ${pointsSum != null ? `<p>Points used: <b class="${pointsSum === 100 ? "ok" : "warn"}">${pointsSum} / 100</b></p>
      <div class="trap-enc-bar step-prog"><div class="trap-enc-fill${pointsSum > 100 ? " over" : ""}" style="width:${Math.min(100, pointsSum)}%"></div></div>` : ""}
    ${limit ? `<p>Career points used: <b>${used} / ${limit}</b> (Career Characteristics: ${careerChars.join(", ")})</p>
      <div class="trap-enc-bar step-prog"><div class="trap-enc-fill" style="width:${Math.round((used / limit) * 100)}%"></div></div>` : ""}
    <table class="grid char-assign"><tr><th></th><th>${rollCol}</th><th>Species</th><th>Career bonus</th><th>Total</th><th>Bonus</th></tr>${rows}</table></div>`;
}

/* ---------- step: skills ---------- */
function viewSkills() {
  if (!baseChars(S)) return `<h1>4. Skills</h1><p class="warn">Determine Characteristics first.</p>`;
  const sp = SPECIES[S.species];
  const D = derive(S);
  const val = (n) => { const r = D.skills.find((s) => s.name === n); return r ? r.value : null; };
  const speciesRows = sp.skills.map((opt0, i) => {
    const picked = S.speciesSkills.find((s) => s.opt === opt0);
    const idx = S.speciesSkills.indexOf(picked);
    const ch = parseChoice(opt0);
    const control = picked && !ch.fixed ? choiceWidget(opt0, `speciesSkills.${idx}.name`) : esc(opt0);
    return `<tr><td><input type="checkbox" data-act="toggleSpeciesSkill" data-arg="${i}" ${picked ? "checked" : ""}
      ${!picked && S.speciesSkills.length >= 5 ? "disabled" : ""}></td><td>${control}</td><td>${picked && picked.name ? val(picked.name) ?? "" : ""}</td></tr>`;
  }).join("");
  const rc = resolvedCareerSkills(S);
  const used = Object.values(S.careerAdv).reduce((a, b) => a + b, 0);
  const speciesAdv = (n) => S.speciesSkills.filter((s) => s.name === n).length;
  const careerRows = rc.map((s) => {
    const n = s.name;
    const a = n ? S.careerAdv[n] || 0 : 0;
    const cap = n ? 3 - speciesAdv(n) : 0;
    const info = n ? findSkill(n) : null;
    const pips = [1, 2, 3].map((pip) => {
      const canSet = n && isResolved(n) && pip <= cap && (pip <= a || used + (pip - a) <= 8);
      return `<button type="button" class="sk-pip${a >= pip ? " on" : ""}" data-act="setCareerAdv" data-arg="${esc(n || "")}|${pip}"${canSet ? "" : " disabled"} aria-label="${esc(n || "Skill")} ${pip} advances"></button>`;
    }).join("");
    return `<tr><td>${choiceWidget(s.entry, `careerSkillChoice.${s.index}`)}</td>
      <td>${info ? info.char : ""}${info && info.advanced ? " <span class='tag'>adv</span>" : ""}</td>
      <td><div class="sk-adv-ctl"><span class="sk-pips">${pips}</span><span class="pm-ctl">${btn("careerAdv", "−", `${n}|-1`, "sm", !n || a <= 0)}<b class="pm-val tabular-nums">${a}</b>${btn("careerAdv", "+", `${n}|1`, "sm", !n || !isResolved(n) || a >= cap || used >= 8)}</span></div></td>
      <td class="sk-roll">${n && isResolved(n) ? `<b>${val(n) ?? ""}</b>` : ""}</td></tr>`;
  }).join("");
  const langs = sp.languages.map((l) => `${esc(l)} <b>${val(l)}</b>`).join(", ");
  return `<h1>4. Skills ${pg(38)}</h1>
    <div class="box"><p><b>Fluent languages</b> (+30): ${langs}</p></div>
    <div class="cols">
      ${section("skills.species", "Species Skills — pick 5 (+5 each)", `<div class="trap-enc-bar step-prog"><div class="trap-enc-fill" style="width:${Math.min(100, (S.speciesSkills.length / 5) * 100)}%"></div></div><table class="grid">${speciesRows}</table>`, { count: `${S.speciesSkills.length}/5` })}
      ${section("skills.career", "Career Skills — assign 8 Advances", `<div class="trap-enc-bar step-prog"><div class="trap-enc-fill" style="width:${Math.min(100, (used / 8) * 100)}%"></div></div><p class="small">Max 3 Advances (+15) per Skill at creation, including Species Advances.</p>
        <table class="grid career-skills-tbl"><tr><th>Skill</th><th>Char</th><th>Advances</th><th>Value</th></tr>${careerRows}</table>`, { count: `${used}/8` })}
    </div>`;
}

/* ---------- step: talents & trappings ---------- */
function viewTalents() {
  if (!S.species || !S.career) return `<h1>5. Talents & Trappings</h1><p class="warn">Choose Species and Career first.</p>`;
  const sp = SPECIES[S.species];
  const c = findCareer(S.career);
  const talentDescHtml = (name) => {
    const info = findTalent(name);
    return info?.desc ? `<div class="tal-card-desc small muted">${esc(info.desc)}${info.page ? ` ${pg(info.page)}` : ""}</div>` : "";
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
  return `<h1>5. Talents, Trappings, and Final Details ${pg(39)}</h1>
    <div class="cols">
      ${section("talents.talents", "Talents", `<h3>Species Talents</h3><ul class="tal-card-list">${spTal}</ul>${rnd}${doom}
        <h3>Career Talent — choose 1 from ${esc(lvl.title)}</h3><ul class="tal-card-list">${careerTal}</ul>`)}
      ${section("talents.trappings", "Trappings, Wealth &amp; Final details", `<h3>Starting Trappings</h3>
        ${trap ? `<ul>${trap}</ul>` : ""}
        <ul class="small">${startingTrappings(S).map((t) => `<li>${esc(t.name)} <span class="muted">— ${esc(t.source)}</span></li>`).join("")}</ul>
        <h3>Starting Wealth (${lvl.status} ${lvl.standing})</h3>
        ${S.wealth ? `<p><b>${fmtMoney(S.wealth.pennies)}</b> <span class="muted">(${esc(S.wealth.text)})</span></p>` : btn("rollWealth", "Roll starting wealth", "", "primary")}
        <h3>Final details</h3>
        <table class="grid"><tr><th>Wounds</th><td>${D.wounds}</td><td class="small">SB + WPB + 2×TB${hasTalent(S, "Hardy") ? " + TB (Hardy)" : ""}</td></tr>
        <tr><th>Movement</th><td>${D.move}</td><td class="small">Walk ${D.walk} yd, Run ${D.run} yd</td></tr>
        <tr><th>Max Enc</th><td>${D.enc}</td><td class="small">SB + TB${D.sp.doubleEnc ? ", doubled (Dwarf)" : ""}</td></tr>
        <tr><th>Fate</th><td>${D.fate}</td><td class="small">${D.firstKept ? "+1 Fickle Fate (kept all first results)" : "Keep first Species, Career and Characteristic results for +1"}</td></tr>
        <tr><th>Fortune</th><td>${D.fortune}</td><td class="small">${S.speciesMode === "first" ? "+1 for keeping rolled Species" : ""}</td></tr></table>`)}
      </div>`;
}

/* ---------- step: magic ---------- */
function viewMagic() {
  const D = derive(S);
  const M = magicProfile(S, D);
  const req = (list) => `<ul class="req">${list.map(([l, ok]) => `<li class="${ok ? "ok" : "warn"}">${ok ? "✔" : "✘"} ${esc(l)}</li>`).join("")}</ul>`;
  if (!M.isCaster && !M.isPriest) {
    return `<h1>Magic & Prayers ${pg(40)} <span class="tag">optional</span></h1>
      <div class="box"><p>Your Character has no magical or divine Talents yet. You can <b>skip this step</b> and continue to Gear Shop.</p>
      <p class="small muted">If you pursue magic later, a starting spellcaster typically needs Second Sight, Language (Magick), Channelling, and Petty Magic.
      A priest needs Bless (Deity) and the Pray Skill — often bought on the Advancement tab.</p>
      <details class="optional-checklists">
        <summary>Reference checklists (optional)</summary>
        <h3>Spellcaster checklist</h3>${req(M.casterReq)}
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
    const casterOk = M.casterReq.every(([, ok]) => ok);
    html += section("magic.caster", "Spellcaster checklist", req(M.casterReq), { count: casterOk ? "✔" : "", mobileOpen: !casterOk });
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
  const isCont = containerStorageLabel(it.name) != null;
  let opts = locations.filter((l) => !isCont || l === "Carried" || l === "Worn");
  if (itemIsWeapon(S, it)) opts = opts.filter((l) => l !== "Worn");
  return `<select data-act-change="setItemStorage" data-arg="${esc(it.key)}">${opts.map((l) => opt(l, l, loc === l)).join("")}</select>`;
}
function containerPanels(containers) {
  if (!containers.length) return "";
  return `<h3>Containers</h3>
    <p class="small">Items stowed in a bag count against that container's capacity, not yours. Only the container's Enc counts on your person (Worn −1 Enc). ${pg(299)}</p>
    ${containers.map((c) => `<div class="box container-box"><b>${esc(c.label)}</b> <span class="muted">(${esc(c.name)})</span>
      — <span class="${c.used > c.capacity ? "warn" : "ok"}">${c.used} / ${c.capacity} Enc inside</span>
      <ul class="small">${c.items.length ? c.items.map((i) => {
        const note = itemNoteOf(S, i.key).trim();
        return `<li>${esc(i.name)} (${itemEnc(i)} Enc)${note ? ` <span class="item-note-inline">— ${esc(note)}</span>` : ""}</li>`;
      }).join("") : "<li class='muted'>Empty</li>"}</ul></div>`).join("")}`;
}
function purse() { return purseTotal(S); }
function gearItemActions(it) {
  const parts = [];
  if (it.kind === "buy" && !it.loot) parts.push(btn("sellItem", "Return", String(it.idx), "sm"));
  parts.push(btn("discardGear", "Discard", it.key, "sm"));
  return parts.join(" ");
}
function discardedGearPanel() {
  const log = S.discardedLog || [];
  if (!log.length) return "";
  const rows = log.map((e, i) => {
    const meta = [e.source, e.kind === "buy" && e.price ? `paid ${fmtMoney(e.price)}` : null, e.storageLoc, e.note ? `note: ${e.note}` : null].filter(Boolean);
    return `<li><b>${esc(e.name)}</b>${meta.length ? ` <span class="muted small">(${esc(meta.join(" · "))})</span>` : ""} ${btn("restoreDiscarded", "Restore", String(i), "sm")}</li>`;
  }).join("");
  return `<p class="small">Discarded items leave your inventory until you <b>Restore</b> them here (or they stay off your sheet and export).</p>
    <ul class="small discard-log">${rows}</ul>`;
}
function viewGear() {
  if (!S.career) return `<h1>Gear Shop</h1><p class="warn">Choose a Career first.</p>`;
  const D = derive(S);
  const { items, total, containers } = encTotals();
  const storageLocs = ownedStorageLocations(S);
  const money = purse();
  const inv = items.map((it) => `<tr><td class="c-name"><div>${esc(it.name)}</div>
    <input type="text" class="item-note-in" data-item-note="${esc(it.key)}" value="${esc(itemNoteOf(S, it.key))}" placeholder="Add note (e.g. silvered, damaged, gifted)…"></td>
    <td class="muted small c-meta">${esc(it.source)}</td><td class="c-meta" data-l="Enc">${itemEnc(it)}</td>
    <td class="c-ctl">${storageSelect(it, storageLocs)}</td>
    <td class="c-ctl">${gearItemActions(it)}</td></tr>`).join("");
  const cashIn = (S.moneyAdded || []).map((m, i) => `<li>+ ${fmtMoney(m.pennies)}${m.note ? ` — ${esc(m.note)}` : ""} ${btn("removeMoney", "×", String(i), "sm")}</li>`).join("");
  const cashOut = (S.moneyLost || []).map((m, i) => `<li>− ${fmtMoney(m.pennies)}${m.note ? ` — ${esc(m.note)}` : ""} ${btn("removeMoneyLost", "×", String(i), "sm")}</li>`).join("");
  const tables = [...new Set(gearIndex().map((g) => g.table))];
  const q = shopFilter.q.toLowerCase();
  const ownedCounts = new Map();
  items.forEach((it) => {
    const k = it.name.toLowerCase();
    ownedCounts.set(k, (ownedCounts.get(k) || 0) + 1);
  });
  const matches = gearIndex().filter((g) => shopCatMatch(g, shopFilter.cat) && (!shopFilter.table || g.table === shopFilter.table)
    && (!q || g.name.toLowerCase().includes(q) || (g.group || "").toLowerCase().includes(q)));
  const capped = isMobile() && !shopFilter.all && matches.length > MOBILE_SHOP_LIMIT;
  const shopChips = `<div class="shop-chips">${SHOP_CATS.map((cat) => `<button type="button" class="chip-btn${shopFilter.cat === cat ? " active" : ""}" data-act="shopCat" data-arg="${esc(cat)}">${esc(cat)}</button>`).join("")}</div>`;
  const rows = (capped ? matches.slice(0, MOBILE_SHOP_LIMIT) : matches)
    .map((g) => {
      const gi = gearIndex().indexOf(g);
      const owned = ownedCounts.get(g.name.toLowerCase()) || 0;
      const extra = [g.reach && `Reach ${g.reach}`, g.range && `Range ${g.range}`, g.damage && `Dmg ${g.damage}`, g.locations && `${g.locations}`,
        g.ap && `AP ${g.ap}`, g.penalty && g.penalty !== "–" && g.penalty, g.carries && `Carries ${g.carries}`, g.qualities && g.qualities !== "–" && g.qualities]
        .filter(Boolean).join(" · ");
      return `<tr><td class="c-name"><b>${esc(g.name)}</b>${g.twoHanded ? " <span class='tag'>2H</span>" : ""}${owned ? ` <span class="tag owned">Owned ×${owned}</span>` : ""}<div class="small muted">${esc(g.group || "")} ${esc(extra)}</div></td>
        <td class="c-price">${esc(g.priceText)}</td><td class="c-meta" data-l="Enc">${esc(g.enc)}</td><td class="small c-meta">${esc(g.avail)}</td>
        <td class="c-ctl">${g.price != null ? btn("buyItem", "Buy", String(gi), "sm", g.price > money) : ""}${btn("lootItem", "Loot", String(gi), "sm")}</td></tr>`;
    }).join("");
  const discardLog = discardedGearPanel();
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
          <label>AP <input data-bind="_customAp" data-num min="0" value="${esc(S._customAp ?? "")}" size="3"></label>
          <label>Penalty <input data-bind="_customPenalty" value="${esc(S._customPenalty || "")}" placeholder="e.g. –10 Agi" size="10"></label>
          <label class="grow">Qualities <input data-bind="_customQualities" value="${esc(S._customQualities || "")}" placeholder="e.g. Durable"></label>
        </div>` : "";
  return `<h1>Gear Shop ${pg(296)}</h1>
    <div class="cols">
      <div class="col">${section("gear.purse", "Purse", `
        <p class="small">1 GC = 20 shillings (s) = 240 pennies (d). Starting wealth from your career roll; add loot or pay later below.</p>
        ${S.wealth ? `<p class="small muted">Starting roll: ${fmtMoney(S.wealth.pennies)} (${esc(S.wealth.text)})</p>` : `<p class="small warn">Roll starting wealth on the Talents step, or add cash manually.</p>`}
        ${cashIn || cashOut ? `<ul class="small cash-log">${cashIn}${cashOut}</ul>` : ""}
        <div class="row add-money">
          <label>GC <input data-bind="_addGC" data-num min="0" value="${esc(S._addGC ?? "")}" size="3"></label>
          <label>s <input data-bind="_addSS" data-num min="0" value="${esc(S._addSS ?? "")}" size="3"></label>
          <label>d <input data-bind="_addDD" data-num min="0" value="${esc(S._addDD ?? "")}" size="3"></label>
          <label class="grow">Note <input data-bind="_addMoneyNote" value="${esc(S._addMoneyNote || "")}" placeholder="e.g. loot from bandits"></label>
          ${btn("addMoney", "Add cash", "", "sm")}
        </div>
        ${uiDetails("gear.cashLoss", "Record cash loss", `<div class="row add-money">
          <label>GC <input data-bind="_loseGC" data-num min="0" value="${esc(S._loseGC ?? "")}" size="3"></label>
          <label>s <input data-bind="_loseSS" data-num min="0" value="${esc(S._loseSS ?? "")}" size="3"></label>
          <label>d <input data-bind="_loseDD" data-num min="0" value="${esc(S._loseDD ?? "")}" size="3"></label>
          <label class="grow">Note <input data-bind="_loseMoneyNote" value="${esc(S._loseMoneyNote || "")}" placeholder="e.g. stolen purse"></label>
          ${btn("loseMoney", "Record loss", "", "sm")}
        </div>`, { open: !isMobile(), cls: "collapse-block" })}
        ${uiDetails("gear.customItem", "Custom item", `<p class="small">For gear not in the rulebook list (homebrew, gifts, odd trappings).</p>
        <div class="row add-custom">
          <label class="grow">Name <input data-bind="_customName" value="${esc(S._customName || "")}" placeholder="e.g. Lucky charm"></label>
          <label>Enc <input data-bind="_customEnc" data-num min="0" value="${esc(S._customEnc ?? "")}" size="3"></label>
          <label>Type <select data-bind="_customCat" data-rerender>${opt("trap", "Trapping", customCat === "trap")}${opt("weapon", "Weapon", customCat === "weapon")}${opt("armour", "Armour", customCat === "armour")}</select></label>
          <label class="grow">Note <input data-bind="_customNote" value="${esc(S._customNote || "")}" placeholder="Optional note…"></label>
          ${btn("addCustomItem", "Add", "", "sm")}
        </div>
        ${customWeaponFields}${customArmourFields}`, { open: !isMobile(), cls: "collapse-block" })}`,
        { count: `<span class="${money < 0 ? "warn" : "ok"}">${fmtMoney(money)}</span>` })}
      ${section("gear.person", "On your person", `
        <p class="small">Set location to <b>Worn</b> (−1 Enc on you) for armour and containers; weapons and shields cannot be worn. Stow other items inside a container you carry.</p>
        <table class="grid cardify"><tr><th>Item</th><th>Source</th><th>Enc</th><th>Location</th><th></th></tr>${inv}</table>
        ${containerPanels(containers)}`, { count: `<span class="${total > D.enc ? "warn" : "ok"}">Enc ${total} / ${D.enc}</span>` })}</div>
      ${section("gear.market", "Market", `
        <p class="small muted"><b>Buy</b> pays from your purse. <b>Loot</b> adds the item for free (found, gifted or taken in play).</p>
        ${shopChips}
        <div class="shop-controls">
          <input placeholder="Search…" value="${esc(shopFilter.q)}" data-shop="q">
          <select data-shop="table">${opt("", "All tables")}${tables.map((t) => opt(t, t, shopFilter.table === t)).join("")}</select>
        </div>
        <table class="grid cardify"><tr><th>Item</th><th>Price</th><th>Enc</th><th>Avail.</th><th></th></tr>${rows}</table>
        ${capped ? `<p class="small muted">Showing ${MOBILE_SHOP_LIMIT} of ${matches.length}. Search or pick a table to narrow the list. ${btn("shopShowAll", "Show all", "", "sm")}</p>` : ""}`,
        { count: `${matches.length} items`, cls: "shop" })}
    </div>${discardLog ? section("gear.discarded", "Discarded gear log", discardLog, { count: String(S.discardedLog.length), mobileOpen: false, cls: "discarded-log-panel" }) : ""}`;
}

/* ---------- step: background ---------- */
function viewBackground() {
  return `<h1>6. Personality and Background ${pg(41)}</h1>
    ${section("bg.ambitions", "Name &amp; Ambitions", `<label class="wide">Name <input data-bind="name" value="${esc(S.name)}"></label>
    <label class="wide">Personal Ambition <input data-bind="ambition" value="${esc(S.ambition)}" placeholder="e.g. Owning your own coaching inn"></label>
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
    <p class="small">Point changes from mutations, amputations, deformities, or GM rulings (negative values allowed). Matches the Excel <i>Other modifier</i> row.</p>
    ${charInputTiles((ch) => `<input type="number" class="num" data-bind="charOther.${ch}" value="${S.charOther?.[ch] ?? ""}" placeholder="0">`)}`,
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
      <label>Change <input type="number" data-bind="_fateDelta" value="${esc(S._fateDelta ?? "")}" placeholder="-1 or +1" size="4"></label>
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
    <p class="small">Track mutations, injuries, and other changes after creation. Values here update your Character Sheet and Excel export.</p>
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
function sheetWeapons(D) {
  const sb = D.chars.S.bonus || 0;
  return inventoryItems(S).map((it) => {
    const g = gearForInventoryItem(S, it);
    if (!g || !/WEAPON|AMMUNITION/i.test(g.table)) return null;
    if (!g.damage && it.kind !== "custom") return null;
    const dmg = (g.damage || "").replace(/\+?SB/i, "").replace(/\s+/g, "");
    const total = g.damage && /SB/i.test(g.damage) ? sb + (parseInt(dmg, 10) || 0) : (g.damage || "—");
    return { g, total, skill: weaponSkillInfo(D, g), quals: weaponQualityTags(g.qualities), note: itemNoteOf(S, it.key).trim() };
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
    return `<button type="button" class="fort-pip${on ? " on" : ""}" data-act="setFortunePip" data-arg="${i}" title="${on ? "Available Fortune (click to spend)" : "Spent Fortune (click to restore)"}">${on ? "★" : "○"}</button>`;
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
      <label class="small">GC <input type="number" class="num" min="0" data-bind="_qGC" value="${esc(S._qGC ?? "")}" placeholder="0"></label>
      <label class="small">s <input type="number" class="num" min="0" data-bind="_qSS" value="${esc(S._qSS ?? "")}" placeholder="0"></label>
      <label class="small">d <input type="number" class="num" min="0" data-bind="_qDD" value="${esc(S._qDD ?? "")}" placeholder="0"></label>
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
          ${btn("adjWounds", "−1", "-1", "sm", curW <= 0)}
          <div class="trap-enc-bar live-w-bar"><div class="trap-enc-fill${wCls}" style="width:${wPct}%"></div></div>
          ${btn("adjWounds", "+1", "1", "sm", curW >= maxW)}
          ${btn("adjWounds", "Full", "full", "sm", curW >= maxW)}
        </div>
      </div>
      <div class="live-fortune">
        <div class="live-head small"><b>Fortune</b> <span class="tabular-nums">${availF} / ${maxF}</span></div>
        <div class="live-pips">${pips || `<span class="small muted">—</span>`}</div>
      </div>
      <div class="live-counter">
        <div class="live-head small"><b>Corruption</b> <span class="tabular-nums${corrWarn ? " warn" : ""}">${corr} / ${corrMax}</span></div>
        <div class="live-ctl-row">
          ${btn("adjCorruption", "−", "-1", "sm", corr <= 0)}
          <b class="live-num tabular-nums${corrWarn ? " warn" : ""}">${corr}</b>
          ${btn("adjCorruption", "+", "1", "sm")}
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
  let opts = storageLocs.filter((l) => !row.isContainer || l === "Carried" || l === "Worn");
  if (row.isWeapon) opts = opts.filter((l) => l !== "Worn");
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
function partitionSheetTrappings(st, items, containers, prefs) {
  const containerLabels = new Set(containers.map((c) => c.label));
  const onPersonAll = items.filter((it) => !containerLabels.has(itemStorageLoc(st, it.key)));
  const hiddenCount = prefs.hideCombat ? onPersonAll.filter((it) => isShownInCombatTables(st, it)).length : 0;
  const onPerson = prefs.hideCombat ? onPersonAll.filter((it) => !isShownInCombatTables(st, it)) : onPersonAll;
  const byCat = {};
  onPerson.forEach((it) => {
    const cat = trappingCategory(st, it);
    (byCat[cat] = byCat[cat] || []).push(it);
  });
  const groups = TRAPPING_CAT_ORDER
    .filter((cat) => byCat[cat]?.length)
    .map((cat) => {
      const rows = stackTrappingItems(st, byCat[cat], prefs.stack);
      const enc = rows.reduce((s, r) => s + r.effectiveEnc, 0);
      return { cat, rows, enc };
    });
  return { groups, hiddenCount };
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
function containerIconSvg(c, st, storageLocs, prefs) {
  const rows = stackTrappingItems(st, c.items, prefs.stack);
  const itemList = rows.length
    ? `<ul class="container-items-list">${rows.map((r) => `<li class="container-item-row">
        <span class="trap-item-name">${esc(r.name)}${r.qty > 1 ? ` <span class="trap-qty">×${r.qty}</span>` : ""}${r.note ? `<div class="item-note-text small muted">${esc(r.note)}</div>` : ""}</span>
        <span class="trap-item-right"><span class="muted">${r.rawEnc} Enc</span>${trappingMoveSelect(r, storageLocs, prefs)}</span>
      </li>`).join("")}</ul>`
    : `<p class="container-items-empty small muted">Empty</p>`;
  const over = c.used > c.capacity;
  const ownEff = Math.max(0, c.ownEnc - (c.loc === "Worn" ? 1 : 0));
  return `<figure class="container-card${over ? " container-over" : ""}">
    ${containerArtSvg(c)}
    <figcaption class="container-caption">
      <div class="container-head"><b>${esc(c.label)}</b> <span class="container-cap ${over ? "warn" : ""}">${c.used}/${c.capacity} Enc</span></div>
      <div class="muted small">${esc(c.loc)} · Own Enc: ${ownEff}</div>
      ${containerCapBarHtml(c)}
      ${itemList}
    </figcaption></figure>`;
}
function trappingsContainerArt(containers, st, storageLocs, prefs) {
  if (!containers.length) return "";
  return `<div class="trappings-containers-art" aria-label="Containers in use">${containers.map((c) => containerIconSvg(c, st, storageLocs, prefs)).join("")}</div>`;
}
function trappingsSheetBlock(st, items, total, encMax, containers) {
  const prefs = trappingsPrefs();
  const storageLocs = ownedStorageLocations(st);
  const { groups, hiddenCount } = partitionSheetTrappings(st, items, containers, prefs);
  const personGroupsHtml = groups.length
    ? groups.map((g) => `<div class="trap-cat-group">
        <div class="trap-cat-head"><span>${esc(g.cat)}</span><span class="muted">${g.enc} Enc</span></div>
        <ul class="trap-list">${g.rows.map((r) => `<li class="trap-row">
          <span class="trap-item-name">${esc(r.name)}${r.qty > 1 ? ` <span class="trap-qty">×${r.qty}</span>` : ""} <span class="muted">(${esc(r.loc)}${r.loc === "Worn" && r.rawEnc > 0 ? " −1" : ""})</span>${r.note ? `<div class="item-note-text small muted">${esc(r.note)}</div>` : ""}</span>
          <span class="trap-item-right"><span class="trap-enc-val">${r.effectiveEnc} Enc</span>${trappingMoveSelect(r, storageLocs, prefs)}</span>
        </li>`).join("")}</ul>
      </div>`).join("")
    : `<p class="small muted">${items.length ? "All on-person items are stowed in containers or hidden by filter." : "No trappings."}</p>`;
  return `<h3>Trappings</h3>
    ${trappingEncBarHtml(total, encMax)}
    ${trappingToolbarHtml(prefs, hiddenCount)}
    <div class="trappings-hybrid${containers.length ? "" : " no-containers"}">
      <div class="trap-person-panel">
        <div class="trap-panel-head"><b>On Person (Worn &amp; Carried)</b></div>
        ${personGroupsHtml}
      </div>
      ${trappingsContainerArt(containers, st, storageLocs, prefs)}
    </div>`;
}
function armourLocationsLabel(g) {
  if (isShieldGear(g)) return "Shield";
  const loc = String(g.locations || "").trim();
  if (!loc || loc === "–" || loc === "-") return "—";
  return loc;
}
function armourByLocation() {
  const locs = { Head: 0, Arms: 0, Body: 0, Legs: 0 };
  const rows = [];
  let shieldAp = 0;
  inventoryItems(S).forEach((it) => {
    const g = gearForArmourSheet(S, it);
    if (!g) return;
    const ap = parseInt(g.ap, 10) || 0;
    if (!ap && it.kind !== "custom") return;
    if (!armourVisibleOnSheet(S, it, g)) return;
    const note = itemNoteOf(S, it.key).trim();
    rows.push(note ? { ...g, note } : g);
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
    <figcaption class="small muted">Body armour when <b>Worn</b> · Shield when <b>Carried</b></figcaption>
  </figure>`;
}
function skillTableCompact(list) {
  if (!list.length) return "";
  return `<table class="grid sk sk-compact"><thead><tr><th>Skill</th><th>C</th><th>A</th><th class="sk-roll">#</th></tr></thead><tbody>${list.map((s) =>
    `<tr class="${s.career ? "career-sk" : ""}"><td>${esc(s.name)}${s.grouped && !skillSpec(s.name) ? " <span class='muted small'>(any)</span>" : ""}${s.career ? ` <span class="sk-star" title="Career skill">★</span>` : ""}</td><td>${s.char}</td><td>${s.adv || ""}</td><td class="sk-roll"><b>${s.value ?? ""}</b></td></tr>`).join("")}</tbody></table>`;
}
function skillColumns(list, ncol) {
  if (!list.length) return [];
  const per = Math.ceil(list.length / ncol);
  return Array.from({ length: ncol }, (_, i) => list.slice(i * per, (i + 1) * per)).filter((col) => col.length);
}
function talentsSheetBlock(talents) {
  if (!talents.length) return `<p class="small muted">—</p>`;
  return `<div class="sheet-talents-desc">${talents.map((t) => {
    const info = findTalent(t.name);
    return `<div class="talent-card"><div class="talent-head"><b>${esc(t.name)}</b>${info?.page ? `<span class="talent-pg">${info.page}</span>` : ""}</div>
      ${info?.desc ? `<p class="talent-desc small">${esc(info.desc)}</p>` : ""}</div>`;
  }).join("")}</div>`;
}
/** Phone layout of the sheet; the desktop `.sheet` stays the print source. */
function sheetMobile(D) {
  const c = D.career;
  const lv = D.level;
  const sec = (key, title, body, extra = "") => uiDetails(`sheet.${key}`, `<span>${title}</span>${extra ? `<span class="m-cnt">${extra}</span>` : ""}`,
    `<div class="m-sec-body">${body}</div>`, { cls: "m-sec" });
  const head = `<div class="m-head">
    <div class="w"><span class="lbl">Name</span><b class="m-name">${esc(S.name || "—")}</b></div>
    <div><span class="lbl">Species</span>${esc(D.sp.name)}</div>
    <div><span class="lbl">Class</span>${esc(c.class)}</div>
    <div><span class="lbl">Career</span>${esc(c.name)} (${esc(lv.title)})</div>
    <div><span class="lbl">Status</span>${esc(D.status)}</div>
    ${[S.appearance.age && `Age ${S.appearance.age}`, S.appearance.height, S.appearance.eyes && `${S.appearance.eyes} eyes`, S.appearance.hair && `${S.appearance.hair} hair`, S.appearance.desc].some(Boolean)
      ? `<div class="w"><span class="lbl">Appearance</span>${esc([S.appearance.age && `Age ${S.appearance.age}`, S.appearance.height, S.appearance.eyes && `${S.appearance.eyes} eyes`, S.appearance.hair && `${S.appearance.hair} hair`, S.appearance.desc].filter(Boolean).join(", "))}</div>` : ""}
  </div>`;
  const chars = `<div class="m-chars">${CHARS.map((ch) => {
    const x = D.chars[ch];
    const sch = c.advance_scheme[ch];
    const parts = [x.initial ?? "", x.adv ? `+${x.adv * 5}` : "", x.other ? (x.other > 0 ? `+${x.other}` : x.other) : ""].filter((v) => v !== "").join(" ");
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
    <div><span class="lbl">XP</span><b>${S.xp.total - xpSpent(S)}</b><small>${xpSpent(S)} spent · ${S.xp.total} total</small></div>
  </div>`;
  const skRow = (s) => `<div class="m-sk${s.career ? " car" : ""}"><span>${esc(s.name)}${s.grouped && !skillSpec(s.name) ? " <span class='muted small'>(any)</span>" : ""}</span><span class="n">${s.char}</span><span class="n">${s.adv || ""}</span><span class="t">${s.value ?? ""}</span></div>`;
  const basic = D.skills.filter((s) => !s.advanced);
  const advanced = D.skills.filter((s) => s.advanced && (s.adv > 0 || s.career));
  const skills = `<div class="m-sk m-sk-head"><span>Skill</span><span class="n">Char</span><span class="n">Adv</span><span class="t">Total</span></div>
    ${basic.map(skRow).join("")}${advanced.length ? `<div class="m-sub">Advanced</div>${advanced.map(skRow).join("")}` : ""}`;
  const talents = D.talents.length ? D.talents.map((t) => {
    const info = findTalent(t.name);
    return `<details class="m-tal"><summary><b>${esc(t.name)}</b>${pg(info?.page)}</summary>${info?.desc ? `<p class="small">${esc(info.desc)}</p>` : ""}</details>`;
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
  const tPrefs = trappingsPrefs();
  const storageLocs = ownedStorageLocations(S);
  const { groups: tGroups, hiddenCount } = partitionSheetTrappings(S, items, containers, tPrefs);
  const mPersonHtml = tGroups.length ? `<div class="m-bag">
    <div class="m-bag-h"><span>On Person (Worn &amp; Carried)</span></div>
    ${tGroups.map((g) => `<div class="m-sub">${esc(g.cat)} <span class="muted">(${g.enc} Enc)</span></div>
      <ul>${g.rows.map((r) => `<li>
        <span>${esc(r.name)}${r.qty > 1 ? ` <span class="trap-qty">×${r.qty}</span>` : ""} <span class="muted small">(${esc(r.loc)}${r.loc === "Worn" && r.rawEnc > 0 ? " −1" : ""})</span>${r.note ? `<div class="item-note-text small muted">${esc(r.note)}</div>` : ""}</span>
        <span class="trap-item-right"><span class="muted small">${r.effectiveEnc}</span>${trappingMoveSelect(r, storageLocs, tPrefs)}</span>
      </li>`).join("")}</ul>`).join("")}
  </div>` : "";
  const mContainersHtml = containers.map((ct) => {
    const rows = stackTrappingItems(S, ct.items, tPrefs.stack);
    const over = ct.used > ct.capacity;
    return `<div class="m-bag${over ? " container-over" : ""}">
      <div class="m-bag-cap">
        ${containerArtSvg(ct)}
        <div class="m-bag-meta">
          <div class="m-bag-h"><span>${esc(ct.label)} <span class="muted small">(${esc(ct.loc)})</span></span><span class="${over ? "warn" : "muted"}">${ct.used} / ${ct.capacity}</span></div>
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
    ${trappingToolbarHtml(tPrefs, hiddenCount)}
    ${mPersonHtml}${mContainersHtml}${!mPersonHtml && !mContainersHtml ? `<p class="small muted">No trappings.</p>` : ""}`;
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
  const amb = `<p><b>Personal:</b> ${esc(S.ambition) || "<span class='muted'>—</span>"}</p><p><b>Party:</b> ${esc(S.partyAmbition) || "<span class='muted'>—</span>"}</p>
    ${S.dooming?.text ? `<p><b>Dooming:</b> <i>${esc(S.dooming.text)}</i></p>` : ""}`;
  const bg = S.bg && Object.values(S.bg).some(Boolean)
    ? BACKGROUND_QUESTIONS.filter(([k]) => S.bg[k]).map(([k, q]) => `<p class="small"><b>${esc(q)}</b> ${esc(S.bg[k])}</p>`).join("") : "";
  return `<div class="sheet-mobile">
    ${head}${chars}${stats}${livePlayTrackerHtml(D)}
    ${sec("skills", "Skills", skills, "bold = career")}
    ${sec("talents", "Talents", talents, String(D.talents.length))}
    ${sec("weapons", "Weapons", weaponHtml)}
    ${sec("armour", "Armour", armourHtml)}
    ${sec("trappings", "Trappings", trappings)}
    ${magic ? sec("magic", "Spells and Prayers", magic) : ""}
    ${sec("ambitions", "Ambitions", amb)}
    ${sec("career", "Career path", path)}
    ${bg ? sec("background", "Background", bg) : ""}
    ${S.characterNotes ? sec("notes", "Character notes", `<p class="small sheet-notes">${esc(S.characterNotes)}</p>`) : ""}
    ${S.notes ? sec("bgnotes", "Background notes", `<p class="small">${esc(S.notes)}</p>`) : ""}
  </div>`;
}
function viewSheet() {
  const D = derive(S);
  const c = D.career;
  if (!D.sp || !c || !baseChars(S)) return `<h1>Character Sheet</h1><p class="warn">Complete Species, Career and Characteristics first.</p>`;
  const lv = D.level;
  const basicSkills = D.skills.filter((s) => !s.advanced);
  const advancedSkills = D.skills.filter((s) => s.advanced && (s.adv > 0 || s.career));
  const basicCols = skillColumns(basicSkills, 3);
  const advancedCols = skillColumns(advancedSkills, 3);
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
    const parts = [x.initial ?? "", x.adv ? `+${x.adv * 5}` : "", x.other ? (x.other > 0 ? `+${x.other}` : x.other) : ""].filter((v) => v !== "").join(" ");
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
  return `<div class="sheet">
    <section class="sheet-page sheet-page-1">
    <div class="sheet-head">
      <div><span class="lbl">Name</span><b class="big">${esc(S.name || "—")}</b></div>
      <div><span class="lbl">Species</span>${esc(D.sp.name)}</div>
      <div><span class="lbl">Class</span>${esc(c.class)}</div>
      <div><span class="lbl">Career</span>${esc(c.name)} (${esc(lv.title)})</div>
      <div><span class="lbl">Status</span>${esc(D.status)}</div>
      <div class="wide"><span class="lbl">Appearance</span>${esc([S.appearance.age && `Age ${S.appearance.age}`, S.appearance.height, S.appearance.eyes && `${S.appearance.eyes} eyes`, S.appearance.hair && `${S.appearance.hair} hair`, S.appearance.desc].filter(Boolean).join(", "))}</div>
    </div>
    ${charTilesHtml}
    <div class="sheet-stats">
      <div><span class="lbl">Wounds</span><b class="big">${D.wounds}</b></div>
      <div><span class="lbl">Fate</span><b class="big">${D.fate}</b></div>
      <div><span class="lbl">Fortune</span><b class="big">${D.fortune}</b></div>
      <div><span class="lbl">Move</span><b class="big">${D.move}</b><span class="small">Walk ${D.walk} · Run ${D.run}</span></div>
      <div><span class="lbl">Enc</span><b class="big ${total > D.enc ? "warn" : ""}">${total}/${D.enc}</b></div>
      <div><span class="lbl">XP</span><span class="xp-line">${S.xp.total - xpSpent(S)} avail · ${xpSpent(S)} spent · ${S.xp.total} total</span></div>
    </div>
    ${livePlayTrackerHtml(D)}
    <h3>Skills <span class="sheet-hint small muted">(★ bold = career skill)</span></h3>
    <h4 class="sheet-skills-sub">Basic</h4>
    <div class="sheet-skills-cols sheet-skills-basic">${basicCols.map((col) => skillTableCompact(col)).join("")}</div>
    ${advancedSkills.length ? `<h4 class="sheet-skills-sub">Advanced</h4>
    <div class="sheet-skills-cols sheet-skills-advanced">${advancedCols.map((col) => skillTableCompact(col)).join("")}</div>` : ""}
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
    <div class="sheet-full-block">${trappingsSheetBlock(S, items, total, D.enc, containers)}</div>
    <div class="sheet-full-block sheet-ambitions"><h3>Ambitions</h3>
      <p><b>Personal:</b> ${esc(S.ambition)}</p>
      <p><b>Party:</b> ${esc(S.partyAmbition)}</p>
      ${S.dooming?.text ? `<p><b>Dooming:</b> <i>${esc(S.dooming.text)}</i>${S.dooming.custom ? " <span class='muted small'>(custom)</span>" : ""}${S.dooming.roll != null ? ` <span class="muted small">(rolled ${S.dooming.roll})</span>` : ""}</p>` : ""}
    </div>
    ${spells.length || blessings.length || miracles.length ? `<h3>Spells and Prayers</h3><table class="grid sheet-spells"><tr><th>Name</th><th>CN</th><th>Range</th><th>Target</th><th>Duration</th><th>Effect</th></tr>
      ${spells.map((s) => `<tr><td><b>${esc(s.name)}</b> <span class="muted small">${esc(s.lore)}</span></td><td>${esc(s.cn)}</td><td>${esc(s.range)}</td><td>${esc(s.target)}</td><td>${esc(s.duration)}</td><td class="small">${esc(s.desc)}</td></tr>`).join("")}
      ${blessings.map((b) => { const bl = DATA.blessings.find((x) => x.name === `Blessing of ${b}`) || {}; return `<tr><td><b>Blessing of ${esc(b)}</b></td><td>–</td><td>${esc(bl.range)}</td><td>${esc(bl.target)}</td><td>${esc(bl.duration)}</td><td class="small">${esc(bl.desc)}</td></tr>`; }).join("")}
      ${miracles.map((m) => `<tr><td><b>${esc(m.name)}</b> <span class="muted small">${esc(m.god)}</span></td><td>–</td><td>${esc(m.range)}</td><td>${esc(m.target)}</td><td>${esc(m.duration)}</td><td class="small">${esc(m.desc)}</td></tr>`).join("")}</table>` : ""}
    <h3>Career Path</h3>
    ${careerStepperHtml}
    ${S.bg && Object.values(S.bg).some(Boolean) ? `<h3>Background</h3>${BACKGROUND_QUESTIONS.filter(([k]) => S.bg[k]).map(([k, q]) => `<p class="small"><b>${esc(q)}</b> ${esc(S.bg[k])}</p>`).join("")}` : ""}
    ${S.characterNotes ? `<h3>Character notes</h3><p class="small sheet-notes">${esc(S.characterNotes)}</p>` : ""}
    ${S.notes ? `<h3>Background notes</h3><p class="small">${esc(S.notes)}</p>` : ""}
    </section>
  </div>
  ${sheetMobile(D)}`;
}

/* ---------- advancement ---------- */
function viewAdvance() {
  const D = derive(S);
  const c = D.career;
  if (!c || !baseChars(S)) return `<h1>Advancement</h1><p class="warn">Finish character creation first.</p>`;
  const spent = xpSpent(S);
  const avail = S.xp.total - spent;
  const mult = (career) => (career ? 1 : 2);
  const charRows = CHARS.map((ch) => {
    const career = charAvailable(S, ch);
    const n = S.adv.chars[ch] || 0;
    const cost = advCost(CHAR_XP, n) * mult(career);
    const can = (career || S.allowNonCareer) && cost <= avail;
    return `<tr class="${career ? "hl" : ""}"><th>${ch}</th><td>${D.chars[ch].current}</td><td>${n ? "+" + n * 5 : ""}</td><td>${cost}${career ? "" : " (×2)"}</td>
      <td>${btn("buyChar", "+5", ch, "sm", !can)}</td></tr>`;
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
    const adv = name && isResolved(name) ? D.skills.find((s) => s.name === name)?.adv || 0 : 0;
    const cost = advCost(SKILL_XP, adv);
    const ctrl = ch.fixed || (e.level === 1 && name) ? esc(name) : choiceWidget(e.entry, `_advChoice.${key}`);
    const val = name && isResolved(name) ? (D.skills.find((s) => s.name === name)?.value ?? (D.chars[(findSkill(name) || {}).char || "Int"].current)) : "";
    return `<tr><td>${e.level}</td><td>${ctrl}</td><td>${adv || ""}</td><td>${val}</td><td>${cost}</td>
      <td>${btn("buySkill", "+5", name || "", "sm", !name || !isResolved(name) || cost > avail)}</td></tr>`;
  }).join("");
  const talentSkillRows = talentAdvanceCareerSkills(S).filter((n) => !careerListsSkill(S, n)).map((name) => {
    const adv = D.skills.find((s) => s.name === name)?.adv || 0;
    const cost = advCost(SKILL_XP, adv);
    const val = D.skills.find((s) => s.name === name)?.value ?? "";
    return `<tr class="hl"><td>★</td><td>${esc(name)} <span class="muted small">(Artistic)</span></td><td>${adv || ""}</td><td>${val}</td><td>${cost}</td>
      <td>${btn("buySkill", "+5", name, "sm", cost > avail)}</td></tr>`;
  }).join("");
  const nonCareer = S.allowNonCareer ? `<p>Non-career Skill: <input list="dl-allskills" data-bind="_ncSkill" value="${esc(S._ncSkill || "")}" placeholder="e.g. Swim, Lore (Law)">
    <datalist id="dl-allskills">${DATA.skills.map((s) => opt(s.grouped ? `${s.name} ()` : s.name)).join("")}</datalist>
    ${btn("buyNonCareerSkill", "Buy (×2 cost)", "", "sm")}</p>
    <p>Non-career Talent: <input list="dl-alltalents" data-bind="_ncTalent" value="${esc(S._ncTalent || "")}">
    <datalist id="dl-alltalents">${DATA.talents.map((t) => opt(t.name)).join("")}</datalist> ${btn("buyNonCareerTalent", `Buy (${TALENT_XP})`, "", "sm")}</p>` : "";
  const talentRows = careerTalentEntries(S).map((e, i) => {
    const ch = parseChoice(e.entry);
    const key = `t${i}`;
    const name = ch.fixed || getPath(S, `_advChoice.${key}`);
    const count = name ? talentCount(S, skillBase(name)) : 0;
    const info = findTalent(e.entry);
    const blocked = name && talentCount(S, skillBase(name)) >= talentStackLimit(name);
    return `<tr><td>${e.level}</td><td>${ch.fixed ? talentLabel(e.entry) : choiceWidget(e.entry, `_advChoice.${key}`)}</td><td>${count || ""}</td>
      <td>${btn("buyTalent", `Buy (${TALENT_XP})`, name || "", "sm", !name || !isResolved(name) || blocked || TALENT_XP > avail)}</td></tr>`;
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
  return `<h1>Advancement (XP) ${pg(191)}</h1>
    <div class="box xpbar">
      <div class="xp-now-wrap">
        <span class="xp-now"><b>XP:</b> current <b class="big">${avail}</b> · spent ${spent} · total ${S.xp.total}</span>
        <div class="trap-enc-bar xp-bar"><div class="trap-enc-fill${avail < 0 ? " over" : ""}" style="width:${xpPct}%"></div></div>
      </div>
      <span class="right"><input type="number" class="num" id="xpAdd" placeholder="XP"> <input id="xpNote" placeholder="reason"> ${btn("addXp", "Award XP", "", "primary")}</span>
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
      Allow non-career purchases (double cost for Characteristics/Skills; normally via Training / Unusual Learning Endeavours)</label>`,
      { count: need ? `${S.ticks}/${need} ticks` : "top level" })}
    <div class="cols">
      ${section("adv.chars", "Characteristics", `<table class="grid adv-table"><tr><th></th><th>Value</th><th>Adv</th><th>Cost</th><th></th></tr>${charRows}</table>`, { mobileOpen: false })}
      ${section("adv.skills", `Career Skills (levels 1–${S.careerLevel})`, `<table class="grid adv-table adv-skills"><tr><th>Lvl</th><th>Skill</th><th>Adv</th><th>Value</th><th>Cost</th><th></th></tr>${skillRows}${talentSkillRows}</table>${nonCareer}`, { mobileOpen: false })}
    </div>
    <div class="cols">
      ${section("adv.talents", "Career Talents", `<table class="grid adv-table"><tr><th>Lvl</th><th>Talent</th><th>Owned</th><th></th></tr>${talentRows}</table>`, { mobileOpen: false })}
      ${magic}
    </div>
    ${section("adv.log", "XP log", `<p>${btn("undo", "Undo last", "", "sm", !undoStack.length)}</p>${xpLogTables()}`, { count: `${S.xp.log.length} entries`, mobileOpen: false })}`;
}

function xpLogTables() {
  const rev = S.xp.log.slice().reverse();
  const awarded = rev.filter((e) => (e.award || 0) > 0);
  const used = rev.filter((e) => (e.award || 0) <= 0);
  const row = (cells) => `<tr>${cells}</tr>`;
  const empty = `<tr><td colspan="2" class="muted small">—</td></tr>`;
  const awardedRows = awarded.length
    ? awarded.map((e) => row(`<td>${esc(e.label)}</td><td class="xp-gain">+${e.award}</td>`)).join("")
    : empty;
  const usedRows = used.length
    ? used.map((e) => row(`<td>${esc(e.label)}</td><td class="xp-spend">${e.cost > 0 ? "−" + e.cost : "—"}</td>`)).join("")
    : empty;
  return `<div class="cols tight xp-log-cols">
    <div><h4>Awarded</h4><table class="grid small"><tr><th>Note</th><th>XP</th></tr>${awardedRows}</table></div>
    <div><h4>Spent / used</h4><table class="grid small"><tr><th>Note</th><th>XP</th></tr>${usedRows}</table></div>
  </div>`;
}

/* ---------- render ---------- */
const VIEWS = { species: viewSpecies, career: viewCareer, chars: viewChars, skills: viewSkills, talents: viewTalents,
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
  const vault = loadVaultMeta();
  if (!vault) return `☁ Characters (${count})`;
  if (syncState.status === "syncing") return `☁ Syncing… (${count})`;
  if (syncState.status === "offline") return `☁ Offline (${count})`;
  if (syncState.status === "error") return `☁ Sync! (${count})`;
  return `☁ Synced (${count})`;
}
function renderVaultDrawer() {
  if (!syncState.drawerOpen) return "";
  const list = rosterEntries();
  const activeId = rosterActiveId();
  const vault = loadVaultMeta();
  const rowsHtml = list.map((c) => {
    const isCur = c.id === activeId;
    const meta = [c.species, c.career].filter(Boolean).join(" · ") || "New character";
    const time = fmtShortTime(c.updatedAt);
    return `<div class="vault-char-row${isCur ? " active" : ""}">
      <div class="vault-char-info">
        <div class="vault-char-name"><b>${esc(c.name || "(Unnamed)")}</b>${isCur ? ` <span class="tag active-tag">Active</span>` : ""}${c.dirty && vault ? ` <span class="tag">Pending sync</span>` : ""}</div>
        <div class="small muted">${esc(meta)}${time ? ` · ${esc(time)}` : ""}</div>
      </div>
      <div class="vault-char-ctl">
        ${isCur ? "" : btn("rosterOpen", "Open", c.id, "sm primary")}
        ${btn("rosterDup", "Copy", c.id, "sm")}
        ${btn("rosterDel", "Delete", c.id, "sm")}
      </div>
    </div>`;
  }).join("");
  const statusLine = syncState.status === "syncing"
    ? `<span class="small muted">Syncing with Firebase…</span>`
    : syncState.status === "error"
      ? `<span class="small warn">${esc(syncState.message)}</span>`
      : syncState.status === "offline"
        ? `<span class="small warn">Offline — edits saved locally and will sync when back online.</span>`
        : vault
          ? `<span class="small ok">Synced${syncState.lastSync || vault.lastSync ? ` (${esc(fmtShortTime(syncState.lastSync || vault.lastSync))})` : ""}</span>`
          : `<span class="small muted">Not connected — characters are stored locally on this device.</span>`;
  const cloudHtml = vault
    ? `<div class="vault-code-box">
        <span class="small muted">Vault Code (share with your other devices or party):</span>
        <div class="vault-code-row">
          <code class="vault-code-val">${esc(syncState.showCode ? vault.code : maskVaultCode(vault.code))}</code>
          ${btn("vaultToggleShow", syncState.showCode ? "Hide" : "Show", "", "sm")}
          ${btn("vaultCopyCode", "Copy Code", "", "sm")}
        </div>
      </div>
      <div class="vault-cloud-actions">
        ${btn("vaultSync", "Sync Now", "", "sm primary", syncState.status === "syncing")}
        ${btn("vaultDisconnect", "Disconnect", "", "sm")}
      </div>`
    : `<p class="small muted">Enter a secret Vault Code (at least 12 characters) or generate one to auto-sync your characters across PC and Android — no accounts needed.</p>
      <div class="vault-connect-row">
        <input type="text" class="vault-code-input" data-vault="code" value="${esc(syncState.codeInput)}" placeholder="e.g. dkl-k7m2-p9x4-w3n8-q5v6" autocomplete="off">
        ${btn("vaultConnect", "Connect", "", "sm primary", syncState.status === "syncing")}
      </div>
      <div class="vault-cloud-actions">
        ${btn("vaultGenerate", "Generate New Vault Code", "", "sm", syncState.status === "syncing")}
      </div>`;
  return `<div class="vault-drawer-wrap">
    <div class="vault-panel">
      <div class="vault-panel-head">
        <b>Characters &amp; Cloud Sync Vault</b>
        ${btn("toggleVault", "Close ×", "", "sm")}
      </div>
      <div class="vault-cols">
        <div class="vault-col">
          <div class="vault-col-head"><span>Your Characters (${list.length})</span>${btn("rosterNew", "+ New Character", "", "sm primary")}</div>
          <div class="vault-char-list">${rowsHtml}</div>
        </div>
        <div class="vault-col vault-cloud-col">
          <div class="vault-col-head"><span>Cloud Sync (Firebase)</span></div>
          ${cloudHtml}
          <div class="vault-status">${statusLine}</div>
        </div>
      </div>
    </div>
  </div>`;
}
function renderVaultDrawerIntoDom() {
  const btnEl = document.getElementById("vaultToggleBtn");
  if (btnEl) {
    btnEl.textContent = vaultBadgeLabel();
    btnEl.classList.toggle("connected", !!loadVaultMeta());
    btnEl.classList.toggle("sync-err", syncState.status === "error" || syncState.status === "offline");
  }
  const el = document.getElementById("vaultDrawer");
  if (el) el.innerHTML = renderVaultDrawer();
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
      charVal: D.chars[s.char]?.current ?? null, adv: s.adv || 0, val: s.value,
      career: !!s.career, advanced: !!s.advanced, trained: s.adv > 0 || !s.advanced || !!s.career,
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
  const advTxt = sk.adv ? `+${sk.adv * 5} (${sk.adv})` : "0";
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
  return `<div class="global-lookup-wrap">
    <div class="global-lookup-bar">
      <input type="search" class="lookup-input" data-lookup="q" value="${esc(q)}" placeholder="Search skills &amp; talents by name, keyword, or characteristic (e.g. fear, climb, WP)…" aria-label="Search skills and talents">
      <button type="button" class="btn sm" data-act="lookupToggle">${active ? "Hide" : "Browse"}</button>
      ${q || lookupFilter.open ? `<button type="button" class="btn sm" data-act="lookupClear">Clear</button>` : ""}
    </div>
    ${body}
  </div>`;
}
function renderGlobalLookupIntoDom() {
  const el = document.getElementById("globalLookup");
  if (el) el.innerHTML = renderGlobalLookup();
}

function stepNavMark(k) {
  if (["sheet", "advance", "gear", "modifiers"].includes(k)) return "";
  if (k === "magic" && magicStepOptional(S)) return "";
  const n = issues(S, k).length;
  if (n) return `<span class="badge">${n}</span>`;
  if (k === "species" && S.species) return `<span class="done">${esc(SPECIES[S.species].short)}</span>`;
  if (k === "career" && S.career) return `<span class="done">${esc(S.career)}</span>`;
  return "<span class='done'>✔</span>";
}
function isStepDoneCreation(k) {
  if (CREATION_STEPS.has(k)) return issues(S, k).length === 0;
  if (k === "magic") return !!S.career && magicStepOptional(S);
  return false;
}
function render() {
  const collapsible = STEPS.filter(([k]) => isStepDoneCreation(k) && k !== step);
  const isHidden = (k) => !navShowCompleted && isStepDoneCreation(k) && k !== step;
  const toggleBtn = collapsible.length
    ? `<button type="button" class="step step-toggle" data-act="toggleNavDone"><span class="step-lbl">${navShowCompleted ? "▾ Hide done" : `✔ Creation (${collapsible.length}) ▸`}</span></button>`
    : "";
  const nav = toggleBtn + STEPS.map(([k, l]) => {
    const mark = stepNavMark(k);
    const sep = k === "sheet" ? `<div class="nav-sep" aria-hidden="true"><span>Play &amp; Sheet</span></div>` : "";
    const hiddenCls = isHidden(k) ? " step-hidden" : "";
    const sheetCls = k === "sheet" ? " step-sheet" : "";
    return `${sep}<button class="step ${k === step ? "active" : ""}${hiddenCls}${sheetCls}" data-act="go" data-arg="${k}"><span class="step-lbl">${l}</span> ${mark}</button>`;
  }).join("");
  const visibleSteps = STEPS.filter(([k]) => !isHidden(k));
  const idx = visibleSteps.findIndex(([k]) => k === step);
  const stepIssues = issues(S, step);
  const sheetBtn = document.getElementById("sheetJumpBtn");
  if (sheetBtn) sheetBtn.classList.toggle("active", step === "sheet");
  renderVaultDrawerIntoDom();
  renderGlobalLookupIntoDom();
  document.getElementById("nav").innerHTML = nav;
  document.getElementById("main").innerHTML = VIEWS[step]()
    + (stepIssues.length ? `<div class="box issues">${stepIssues.map((i) => `<p class="warn">• ${esc(i)}</p>`).join("")}</div>` : "")
    + `<div class="pager no-print">${idx > 0 ? btn("go", "← Back", visibleSteps[idx - 1][0]) : ""}${idx >= 0 && idx < visibleSteps.length - 1 ? btn("go", "Next →", visibleSteps[idx + 1][0], "primary") : ""}</div>`;
  centerActiveStep();
  save();
}
function centerActiveStep() {
  if (!isMobile()) return;
  const nav = document.getElementById("nav");
  const a = nav.querySelector(".step.active");
  if (a) nav.scrollLeft = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;
}

/* ---------- actions ---------- */
function snapshot(label) { undoStack.push(JSON.stringify(S)); if (undoStack.length > 50) undoStack.shift(); return label; }
function spend(cost, label, careerTick) {
  const D = derive(S);
  if (S.xp.total - xpSpent(S) < cost) { alert("Not enough XP."); return false; }
  snapshot();
  S.xp.log.push({ label, cost });
  if (careerTick) S.ticks += 1;
  return !!D;
}
function resetCareerDependent() {
  Object.assign(S, { careerSkillChoice: {}, careerAdv: {}, careerTalent: null, careerTalentEntry: null, trappingChoice: {}, l2Trappings: [], wealth: null, charBonus: {} });
}
function resetSpeciesDependent() {
  Object.assign(S, { speciesSkills: [], speciesTalentChoice: {}, randomTalents: [], dooming: null, career: null, careerMode: null, careerRolls: [] });
  resetCareerDependent();
}
const ACTIONS = {
  go: (k) => { step = k; sessionStorage.setItem(STEP_KEY, k); window.scrollTo(0, 0); },
  rollSpecies: () => { S.speciesRoll = d100(); },
  keepSpecies: () => { const id = speciesFromRoll(S.speciesRoll); if (S.species !== id) resetSpeciesDependent(); S.species = id; S.speciesMode = "first"; },
  chooseSpecies: (id) => { if (S.species !== id) resetSpeciesDependent(); S.species = id; S.speciesMode = "choose"; },
  randomName: () => { const sp = SPECIES[S.species]; S.name = `${pick(sp.forenames)} ${pick(sp.surnames)}`; },
  rollAge: () => { const sp = SPECIES[S.species]; S.appearance.age = String(sp.age[0] + rollDice(sp.age[1], 10)); },
  rollHeight: () => {
    const sp = SPECIES[S.species]; const n = S.species === "human" ? 2 : 1;
    const inches = sp.height[0] + rollDice(n, 10);
    S.appearance.height = `${Math.floor(inches / 12)}'${inches % 12}"`;
  },
  rollEyes: () => { S.appearance.eyes = pick(SPECIES[S.species].eyes); },
  rollHair: () => { S.appearance.hair = pick(SPECIES[S.species].hair); },
  rollCareer: () => { if (!S.careerRolls.length) { S.careerRolls = [d100()]; } },
  keepCareer: () => { const n = careerFromRoll(S.species, S.careerRolls[0]); resetCareerDependent(); S.career = n; S.careerMode = "first"; S.ticks = 0; },
  rollCareer2: () => {
    if (S.careerRolls.length !== 1) return;
    S.careerRolls.push(rollUniqueCareer(S.species, S.careerRolls));
    S.careerRolls.push(rollUniqueCareer(S.species, S.careerRolls));
  },
  pickCareerRoll: (i) => { resetCareerDependent(); S.career = careerFromRoll(S.species, S.careerRolls[+i]); S.careerMode = "three"; S.ticks = 0; },
  chooseCareer: (name) => { if (!name) return; resetCareerDependent(); S.career = name; S.careerMode = null; S.ticks = 0; if (!S.careerRolls.length) S.careerRolls = []; },
  chooseCareerBtn: (name) => { ACTIONS.chooseCareer(name); },
  careerClass: (cls) => { careerFilter.cls = cls; },
  toggleL2: (t) => {
    const i = S.l2Trappings.indexOf(t);
    if (i >= 0) S.l2Trappings.splice(i, 1); else S.l2Trappings.push(t);
    S.ticks = S.l2Trappings.length;
  },
  rollChars: () => { S.manualChars = false; S.rollsA = CHARS.map(() => rollDice(2, 10)); S.charMethod = "A"; S.charBonus = {}; },
  confirmManualChars: () => {
    S.rollsA = S.rollsA || CHARS.map(() => null);
    if (!manualCharRollsValid({ ...S, charMethod: "A" })) {
      alert("Enter all ten 2d10 totals (each 2–20).");
      return;
    }
    S.charMethod = "A";
    S.charBonus = {};
  },
  initManualRollsC: () => {
    S.rollsC = CHARS.map(() => null);
    S.assign = Object.fromEntries(CHARS.map((c, i) => [c, i]));
  },
  charMethod: (m) => {
    S.charMethod = m; S.charBonus = {};
    if (m === "B") S.assign = Object.fromEntries(CHARS.map((c, i) => [c, i]));
    if (m === "C") S.assign = S.rollsC ? Object.fromEntries(CHARS.map((c, i) => [c, i])) : null;
    if (m === "P" && !S.points) S.points = Object.fromEntries(CHARS.map((c) => [c, 10]));
  },
  rollCharsC: () => { S.manualChars = false; S.rollsC = CHARS.map(() => rollDice(2, 10)); S.assign = Object.fromEntries(CHARS.map((c, i) => [c, i])); },
  assignRoll: (ch, el) => {
    const idx = +el.value;
    const other = CHARS.find((c) => S.assign[c] === idx);
    if (other) S.assign[other] = S.assign[ch];
    S.assign[ch] = idx;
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
  },
  careerAdv: (arg) => {
    const [n, d] = arg.split("|");
    const v = (S.careerAdv[n] || 0) + +d;
    if (v <= 0) delete S.careerAdv[n]; else S.careerAdv[n] = v;
  },
  setCareerAdv: (arg) => {
    const [n, pipStr] = arg.split("|");
    const pip = +pipStr;
    if (!n || !Number.isFinite(pip)) return;
    const cur = S.careerAdv[n] || 0;
    const next = cur === pip ? pip - 1 : pip;
    if (next <= 0) delete S.careerAdv[n]; else S.careerAdv[n] = next;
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
    const gc = Math.max(0, +S._qGC || 0);
    const ss = Math.max(0, +S._qSS || 0);
    const dd = Math.max(0, +S._qDD || 0);
    const pennies = Math.round(gc * 240 + ss * 12 + dd);
    if (pennies <= 0) { alert("Enter an amount (GC, s, or d)."); return; }
    const note = (S._qNote || "").trim();
    if (mode === "add") {
      S.moneyAdded = S.moneyAdded || [];
      S.moneyAdded.push({ pennies, note: note || "Quick gain" });
    } else {
      S.moneyLost = S.moneyLost || [];
      S.moneyLost.push({ pennies, note: note || "Quick spend" });
    }
    S._qGC = ""; S._qSS = ""; S._qDD = ""; S._qNote = "";
  },
  toggleTheme: () => {
    const next = loadTheme() === "dark" ? "light" : "dark";
    try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
    applyTheme(next);
  },
  speciesTalent: (arg) => { const [i, n] = arg.split("|"); S.speciesTalentChoice[i] = n; },
  rollRandomTalent: (i) => {
    const slot = +i;
    S.randomTalents = S.randomTalents || [];
    let r, name, guard = 0;
    do {
      r = d100();
      name = randomTalentFromRoll(r);
      guard++;
    } while (!canAddCreationTalent(S, name, { skipRandomIndex: slot }) && guard < 200);
    S.randomTalents[slot] = { roll: r, name, base: name };
  },
  manualRandom: (i, el) => {
    if (!el.value) return;
    if (!canAddCreationTalent(S, el.value, { skipRandomIndex: +i })) {
      alert(`You cannot take ${el.value} again — only Talents marked as stackable (e.g. Strong Back) may be taken twice.`);
      return;
    }
    S.randomTalents = S.randomTalents || [];
    S.randomTalents[+i] = { roll: null, name: el.value, base: el.value };
  },
  clearRandomTalent: (i) => {
    S.randomTalents = S.randomTalents || [];
    S.randomTalents[+i] = null;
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
    S.careerTalentEntry = t;
    S.careerTalent = ch.fixed || null;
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
  buyItem: (gi) => { const g = gearIndex()[+gi]; S.inventory.push({ name: g.name, price: g.price, enc: g.enc }); },
  lootItem: (gi) => { const g = gearIndex()[+gi]; S.inventory.push({ name: g.name, price: 0, enc: g.enc, loot: true }); },
  toggleNavDone: () => { navShowCompleted = !navShowCompleted; },
  toggleVault: () => { syncState.drawerOpen = !syncState.drawerOpen; },
  rosterOpen: (id) => {
    const next = rosterLoadStateById(id);
    if (next) { S = next; undoStack.length = 0; syncState.drawerOpen = false; liveUi = { condTip: null, showCritForm: false, showPurseForm: false }; }
  },
  rosterNew: () => {
    S = rosterCreateNew(newState());
    undoStack.length = 0;
    step = "species";
    navShowCompleted = false;
    liveUi = { condTip: null, showCritForm: false, showPurseForm: false };
    syncState.drawerOpen = false;
  },
  rosterDup: (id) => {
    const copy = rosterDuplicateById(id);
    if (copy) { S = copy; undoStack.length = 0; }
  },
  rosterDel: (id) => {
    if (!confirm("Delete this character from your roster (and cloud vault if connected)?")) return;
    const next = rosterDeleteById(id);
    if (next) { S = next; undoStack.length = 0; }
  },
  vaultConnect: () => {
    const code = (syncState.codeInput || "").trim();
    if (code.length < 12) { alert("Vault code must be at least 12 characters."); return; }
    connectVault(code, { onActiveUpdated: (st) => { S = st; render(); } }).catch((err) => {
      syncState.status = "error";
      syncState.message = err.message || String(err);
      renderVaultDrawerIntoDom();
    });
  },
  vaultGenerate: () => {
    const code = generateVaultCode();
    syncState.showCode = true;
    connectVault(code, { onActiveUpdated: (st) => { S = st; render(); } }).catch((err) => {
      syncState.status = "error";
      syncState.message = err.message || String(err);
      renderVaultDrawerIntoDom();
    });
  },
  vaultSync: () => {
    syncVaultNow({ onActiveUpdated: (st) => { S = st; render(); } });
  },
  vaultCopyCode: () => {
    const vault = loadVaultMeta();
    if (!vault) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(vault.code).then(() => {
        syncState.message = "Code copied!";
        renderVaultDrawerIntoDom();
      }).catch(() => alert(`Vault Code:\n${vault.code}`));
    } else {
      alert(`Vault Code:\n${vault.code}`);
    }
  },
  vaultToggleShow: () => { syncState.showCode = !syncState.showCode; },
  vaultDisconnect: () => {
    if (!confirm("Disconnect from this Cloud Vault? Local characters stay on this device.")) return;
    disconnectVault();
  },
  lookupType: (t) => { lookupFilter.type = t; lookupFilter.open = true; },
  lookupOwned: () => { lookupFilter.ownedOnly = !lookupFilter.ownedOnly; lookupFilter.open = true; },
  lookupToggle: () => { lookupFilter.open = !lookupFilter.open; if (!lookupFilter.open) lookupFilter.q = ""; },
  lookupClear: () => { lookupFilter = { q: "", type: "all", ownedOnly: false, open: false }; },
  shopCat: (cat) => { shopFilter.cat = cat; shopFilter.table = ""; shopFilter.all = false; },
  shopShowAll: () => { shopFilter.all = true; },
  sellItem: (i) => { returnBuyItem(S, +i); },
  discardGear: (key) => {
    const msg = key.startsWith("buy:")
      ? "Discard this item? It moves to the discarded log (no shop refund until you restore it)."
      : "Discard this item? It moves to the discarded log below.";
    if (!confirm(msg)) return;
    discardGearByKey(S, key);
  },
  restoreDiscarded: (i) => { restoreDiscardedGear(S, +i); },
  addCustomItem: () => {
    const name = (S._customName || "").trim();
    if (!name) { alert("Enter a name for the custom item."); return; }
    const category = S._customCat || "trap";
    const item = { name, enc: S._customEnc == null || S._customEnc === "" ? 0 : +S._customEnc, category };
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
  },
  addMoney: () => {
    const gc = +S._addGC || 0; const ss = +S._addSS || 0; const dd = +S._addDD || 0;
    const pennies = gc * 240 + ss * 12 + dd;
    if (pennies <= 0) { alert("Enter an amount (GC, s, or d)."); return; }
    S.moneyAdded = S.moneyAdded || [];
    S.moneyAdded.push({ pennies, note: (S._addMoneyNote || "").trim() });
    S._addGC = ""; S._addSS = ""; S._addDD = ""; S._addMoneyNote = "";
  },
  removeMoney: (i) => { S.moneyAdded.splice(+i, 1); },
  addFateEntry: () => {
    const delta = Math.trunc(+S._fateDelta || 0);
    if (!delta) { alert("Enter a non-zero change (e.g. -1 or 1)."); return; }
    S.fateLog = S.fateLog || [];
    S.fateLog.push({ stat: S._fateStat === "fortune" ? "fortune" : "fate", delta, note: (S._fateNote || "").trim() });
    S._fateDelta = ""; S._fateNote = "";
  },
  removeFateEntry: (i) => { S.fateLog.splice(+i, 1); },
  loseMoney: () => {
    const gc = +S._loseGC || 0; const ss = +S._loseSS || 0; const dd = +S._loseDD || 0;
    const pennies = gc * 240 + ss * 12 + dd;
    if (pennies <= 0) { alert("Enter an amount lost (GC, s, or d)."); return; }
    S.moneyLost = S.moneyLost || [];
    S.moneyLost.push({ pennies, note: (S._loseMoneyNote || "").trim() });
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
    const v = parseInt(document.getElementById("xpAdd").value, 10);
    if (!v) return;
    snapshot();
    S.xp.total += v;
    S.xp.log.push({ label: `Awarded: ${document.getElementById("xpNote").value || "XP"}`, cost: 0, award: v });
  },
  buyChar: (ch) => {
    const career = charAvailable(S, ch);
    const n = S.adv.chars[ch] || 0;
    const cost = advCost(CHAR_XP, n) * (career ? 1 : 2);
    if (spend(cost, `${ch} +5 (${cost} XP)`, career)) S.adv.chars[ch] = n + 1;
  },
  buySkill: (name) => {
    const D = derive(S);
    const adv = D.skills.find((s) => s.name === name)?.adv || 0;
    const cost = advCost(SKILL_XP, adv);
    if (spend(cost, `${name} +5 (${cost} XP)`, true)) S.adv.skills[name] = (S.adv.skills[name] || 0) + 1;
  },
  buyNonCareerSkill: () => {
    const name = (S._ncSkill || "").replace(/\s*\(\)\s*$/, "").trim();
    if (!name || !findSkill(name)) { alert("Unknown skill."); return; }
    const D = derive(S);
    const career = isCareerSkill(S, name);
    const adv = D.skills.find((s) => s.name === name)?.adv || 0;
    const cost = advCost(SKILL_XP, adv) * (career ? 1 : 2);
    if (spend(cost, `${name} +5 (${cost} XP${career ? "" : ", non-career"})`, career)) S.adv.skills[name] = (S.adv.skills[name] || 0) + 1;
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
    if (s) { S = Object.assign(newState(), JSON.parse(s)); migrateState(S); }
  },
  newChar: () => {
    if (confirm("Start a new blank character? (Your current character stays saved in Characters.)")) {
      S = rosterCreateNew(newState());
      undoStack.length = 0;
      step = "species";
      navShowCompleted = false;
      liveUi = { condTip: null, showCritForm: false, showPurseForm: false };
    }
  },
  saveJson: () => {
    const json = JSON.stringify(S, null, 1);
    const filename = `${(S.name || "character").replace(/[^\w-]+/g, "_")}.character.json`;
    if (window.AndroidBridge?.saveFile) {
      window.AndroidBridge.saveFile(filename, "application/json", bytesToBase64(new TextEncoder().encode(json)));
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
  exportExcel: async () => {
    if (!baseChars(S)) { alert("Complete Species, Career and Characteristics before exporting."); return; }
    try {
      await exportToExcel(S);
    } catch (err) {
      alert(`Excel export failed: ${err.message || err}`);
    }
  },
};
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
  const el = ev.target.closest("[data-act]");
  if (el?.dataset.act === "toggleMenu") {
    setMenuOpen(!document.querySelector("header .actions")?.classList.contains("open"));
    return;
  }
  if (!ev.target.closest("header .actions")) setMenuOpen(false);
  if (!el || el.tagName === "SELECT") return;
  if (el.disabled) return;
  const fn = ACTIONS[el.dataset.act];
  if (!fn) return;
  if (el.closest("header .actions")) setMenuOpen(false);
  fn(el.dataset.arg, el);
  render();
});
function applyBind(el) {
  let v = el.type === "checkbox" && el.dataset.bool !== undefined ? el.checked : el.value;
  if (el.dataset.num !== undefined) v = v === "" ? null : Math.max(+el.min || -Infinity, Math.min(+el.max || Infinity, +v));
  if (el.dataset.bind?.startsWith("charOther.")) {
    const ch = el.dataset.bind.slice("charOther.".length);
    if (v === "" || v == null) {
      if (S.charOther) delete S.charOther[ch];
      return;
    }
    if (!S.charOther) S.charOther = {};
    S.charOther[ch] = +v;
    return;
  }
  if (el.dataset.wrap !== undefined) v = v.trim() ? `${el.dataset.wrap} (${v.trim()})` : null;
  if (v === "") v = el.tagName === "SELECT" ? null : "";
  const bind = el.dataset.bind;
  if (bind === "manualChars") {
    if (v) {
      if (!S.rollsA) S.rollsA = CHARS.map(() => null);
      if (!S.charMethod) { S.charMethod = "A"; S.charBonus = {}; }
    } else if (!S.rollsA?.some((r) => r != null && r !== "")) {
      S.rollsA = null;
      S.charMethod = null;
      S.charBonus = {};
    }
  }
  if (/^rollsA\.\d+$/.test(bind) || /^rollsC\.\d+$/.test(bind)) {
    const key = bind.startsWith("rollsC") ? "rollsC" : "rollsA";
    const i = +bind.split(".")[1];
    if (!S[key]) S[key] = CHARS.map(() => null);
    S[key][i] = v;
    return;
  }
  if (bind === "careerTalent" || /^randomTalents\.\d+\.name$/.test(bind)) {
    if (v && !canAddCreationTalent(S, v, bind === "careerTalent" ? { skipCareer: true } : { skipRandomIndex: +bind.split(".")[1] })) {
      alert(`You cannot take ${skillBase(v)} again — only stackable Talents (e.g. Strong Back) may be taken twice at creation.`);
      render();
      return;
    }
  }
  setPath(S, bind, v);
  if (el.dataset.bind.startsWith("careerSkillChoice") || el.dataset.bind.startsWith("speciesSkills")) onCareerSkillChoiceChanged();
}
document.addEventListener("toggle", (ev) => {
  const key = ev.target?.dataset?.ui;
  if (!key) return;
  const st = uiOpenState();
  st[key] = ev.target.open;
  try { localStorage.setItem(UI_OPEN_KEY, JSON.stringify(st)); } catch { /* storage full or blocked */ }
}, true);
document.addEventListener("input", (ev) => {
  const el = ev.target;
  if (el.dataset.itemNote !== undefined) {
    const key = el.dataset.itemNote;
    S.itemNotes = S.itemNotes || {};
    if (el.value.trim()) S.itemNotes[key] = el.value;
    else delete S.itemNotes[key];
    save();
    return;
  }
  if (el.dataset.vault === "code") {
    syncState.codeInput = el.value;
    return;
  }
  if (el.dataset.lookup === "q") {
    lookupFilter.q = el.value;
    if (el.value.trim()) lookupFilter.open = true;
    const pos = el.selectionStart;
    renderGlobalLookupIntoDom();
    const n = document.querySelector(`[data-lookup="q"]`);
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
  if (el.dataset.bind && el.dataset.rerender === undefined && el.tagName !== "SELECT") { applyBind(el); save(); }
});
document.addEventListener("change", (ev) => {
  const el = ev.target;
  if (el.dataset.shop === "table") { shopFilter.table = el.value; shopFilter.cat = "All"; shopFilter.all = false; render(); return; }
  if (el.dataset.actChange) { ACTIONS[el.dataset.actChange](el.dataset.arg ?? el.value, el); render(); return; }
  if (el.dataset.bind) { applyBind(el); if (el.dataset.rerender !== undefined || el.tagName === "SELECT") render(); else save(); }
});
document.getElementById("fileIn").addEventListener("change", (ev) => {
  const f = ev.target.files[0];
  if (!f) return;
  f.text().then((t) => {
    try {
      S = Object.assign(newState(), JSON.parse(t));
      migrateState(S);
      step = "sheet";
      render();
    } catch { alert("Could not read that file."); }
  });
  ev.target.value = "";
});
applyTheme(loadTheme());
render();
if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("online", () => {
    if (loadVaultMeta()) syncVaultNow({ onActiveUpdated: (st) => { S = st; render(); } });
  });
}
if (loadVaultMeta()) {
  syncVaultNow({ onActiveUpdated: (st) => { S = st; render(); } });
}
