/* global DATA, CHARS, SPECIES, SPECIES_TABLE, RANDOM_TALENTS, DOOMINGS, CAREER_TABLE, SPECIES_ORDER, CLASS_TRAPPINGS,
   BASE_TRAPPINGS, CHAR_XP, SKILL_XP, CHAR_XP_1, SKILL_XP_1, SPELL_XP, PETTY_XP, LEVEL_TICKS, COLOUR_LORES */

const rnd = (sides) => 1 + Math.floor(Math.random() * sides);
const rollDice = (n, sides) => Array.from({ length: n }, () => rnd(sides)).reduce((a, b) => a + b, 0);
const d100 = () => rnd(100);
const bonus = (v) => Math.floor(v / 10);

function newState() {
  return {
    version: 4, name: "", portrait: "", shareId: "", shareOwnerUid: "", appearance: { age: "", height: "", eyes: "", hair: "", desc: "" },
    species: null, speciesMode: null, speciesRoll: null,
    career: null, careerMode: null, careerRolls: [], l2Trappings: [],
    charMethod: null, rollsA: null, rollsC: null, assign: null, points: null, charBonus: {}, charOther: {}, manualChars: false,
    speciesSkills: [], careerSkillChoice: {}, careerAdv: {},
    speciesTalentChoice: {}, randomTalents: [], manualRandom: false,
    dooming: null, manualDooming: false, careerTalent: null, talentChoice: {},
    trappingChoice: {}, wealth: null, moneyAdded: [], moneyLost: [], fateLog: [], inventory: [], customItems: [],
    itemLoc: {}, itemNotes: {}, removedGear: [], gearDiscardedSpend: 0, discardedLog: [], purse: null,
    lore: null, deity: null, spells: [], miracles: [],
    ambition: "", partyAmbition: "", bg: {}, notes: "", characterNotes: "",
    xp: { total: 0, log: [] }, adv: { chars: {}, skills: {} }, advPts: { chars: {}, skills: {} }, boughtTalents: [],
    careerLevel: 1, ticks: 0, careerHistory: [], allowNonCareer: false, allowIndividualAdv: false, advMode: "5", statusMod: 0,
    curWounds: null, fortuneSpent: 0, corruption: 0, conditions: {}, critWounds: [],
  };
}

/* ---------- lookups ---------- */
const skillBase = (name) => name.replace(/\s*\(.*\)\s*$/, "").trim();
const skillSpec = (name) => { const m = name.match(/\((.+)\)\s*$/); return m ? m[1] : null; };
const findSkill = (name) => DATA.skills.find((s) => s.name === skillBase(name));
const TALENT_ALIASES = { "Nimble Fingered": "Nimble-fingered", Resistance: "Resistant", "Hunters Eye": "Hunter’s Eye" };
function findTalent(name) {
  let base = skillBase(name);
  base = TALENT_ALIASES[base] || base;
  return DATA.talents.find((t) => t.base === base) || DATA.talents.find((t) => t.base.toLowerCase() === base.toLowerCase());
}
const findCareer = (name) => DATA.careers.find((c) => c.name === name);
const speciesCareers = (sid) => DATA.careers.filter((c) => c.species.includes(SPECIES[sid].short));

/* Split a string on a separator regex, ignoring separators inside parentheses. */
function splitTop(str, sepRe) {
  const out = []; let depth = 0; let cur = ""; let i = 0;
  while (i < str.length) {
    const ch = str[i];
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (depth === 0) {
      const m = str.slice(i).match(sepRe);
      if (m && m.index === 0) { out.push(cur.trim()); cur = ""; i += m[0].length; continue; }
    }
    cur += ch; i++;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/* Describe the choice embedded in a career/species entry.
   Returns {fixed} | {options:[...]} | {any: base, specs:[...]} */
function parseChoice(entry) {
  const top = splitTop(entry, /^\s+or\s+/);
  if (top.length > 1) return { options: top };
  const m = entry.match(/^(.+?)\s*\((.+)\)$/);
  if (!m) return { fixed: entry };
  const [, base, inner] = m;
  if (/^any( one)?$/i.test(inner.trim()) || /\bany\b/i.test(inner) && !/,|\bor\b/.test(inner)) {
    if (["Bless", "Invoke"].includes(base)) return { any: base, specs: DEITIES.slice() };
    if (base === "Arcane Magic") return { any: base, specs: Object.keys(COLOUR_LORES).concat(OTHER_LORES) };
    if (base === "Chaos Magic") return { any: base, specs: CHAOS_LORES.slice() };
    const sk = DATA.skills.find((s) => s.name === base);
    const specs = sk && sk.specs ? sk.specs.map((s) => s.replace(/\*$/, "")) : [];
    return { any: base, specs };
  }
  if (/,|\bor\b/.test(inner)) {
    const opts = inner.split(/,\s*(?:or\s+)?|\s+or\s+/).map((s) => s.trim()).filter(Boolean);
    return { options: opts.map((o) => `${base} (${o})`) };
  }
  return { fixed: entry };
}
const isResolved = (name) => !!name && !!parseChoice(name).fixed;

/* ---------- species & career ---------- */
function speciesFromRoll(r) { return SPECIES_TABLE.find(([max]) => r <= max)[1]; }
function careerFromRoll(sid, r) {
  const col = SPECIES_ORDER.indexOf(sid);
  for (const [name, ranges] of Object.entries(CAREER_TABLE)) {
    const rg = ranges[col];
    if (!rg) continue;
    const [lo, hi] = rg.split("-").map(Number);
    if (r >= lo && r <= (hi || lo)) return name;
  }
  return null;
}
/** Roll d100 until the career differs from careers already represented in rolls (rulebook: reroll duplicates). */
function rollUniqueCareer(sid, rollsSoFar) {
  const taken = new Set(rollsSoFar.map((r) => careerFromRoll(sid, r)).filter(Boolean));
  let guard = 0;
  do {
    const r = d100();
    const name = careerFromRoll(sid, r);
    guard++;
    if (name && !taken.has(name)) return r;
  } while (guard < 200);
  return d100();
}
function randomTalentFromRoll(r) { return RANDOM_TALENTS.find(([max]) => r <= max)[1]; }
function doomingFromRoll(r) { return DOOMINGS.find(([max]) => r <= max)[1]; }

/* ---------- characteristics ---------- */
function baseChars(st) {
  const sp = SPECIES[st.species];
  const out = {};
  if (!sp || !st.charMethod) return null;
  for (const c of CHARS) {
    let roll = null;
    if (st.charMethod === "A") roll = st.rollsA && st.rollsA[CHARS.indexOf(c)];
    else if (st.charMethod === "B") roll = st.rollsA && st.assign && st.rollsA[st.assign[c]];
    else if (st.charMethod === "C") roll = st.rollsC && st.assign && st.rollsC[st.assign[c]];
    else if (st.charMethod === "P") roll = st.points ? st.points[c] : null;
    if (roll == null) return null;
    out[c] = roll + sp.mods[c];
  }
  return out;
}
const charBonusLimit = (st) => ({ A: 6, B: 3 }[st.charMethod] || 0);
function characteristicRollPool(st) {
  if (!st.charMethod || st.charMethod === "P") return null;
  return st.charMethod === "C" ? st.rollsC : st.rollsA;
}
function manualCharRollsValid(st) {
  if (!st.manualChars || st.charMethod === "P") return true;
  const pool = characteristicRollPool(st);
  return !!(pool && pool.length === 10 && pool.every((r) => r >= 2 && r <= 20));
}

/* ---------- talents ---------- */
function talentStackLimit(nameOrInfo) {
  const info = typeof nameOrInfo === "string" ? findTalent(nameOrInfo) : nameOrInfo;
  return info?.multi ? 2 : 1;
}

function countCreationTalentBase(st, base, opts = {}) {
  let n = 0;
  const sp = SPECIES[st.species];
  if (sp) {
    sp.talents.forEach((t, i) => {
      const ch = parseChoice(t);
      const nm = ch.fixed || st.speciesTalentChoice[i];
      if (nm && skillBase(nm) === base) n++;
    });
    (st.randomTalents || []).forEach((rt, ri) => {
      if (opts.skipRandomIndex === ri) return;
      if (rt?.name && skillBase(rt.name) === base) n++;
    });
  }
  if (!opts.skipCareer && st.careerTalent && skillBase(st.careerTalent) === base) n++;
  return n;
}

function canAddCreationTalent(st, name, opts = {}) {
  if (!name) return false;
  const base = skillBase(name);
  return countCreationTalentBase(st, base, opts) < talentStackLimit(base);
}

function creationTalentDuplicateIssues(st) {
  const tally = new Map();
  creationTalents(st).forEach((t) => {
    const b = skillBase(t.name);
    tally.set(b, (tally.get(b) || 0) + 1);
  });
  const out = [];
  tally.forEach((count, base) => {
    const limit = talentStackLimit(base);
    if (count > limit) out.push(`Talent “${base}” is taken ${count} times (maximum ${limit} at creation).`);
  });
  return out;
}

function creationTalents(st) {
  const list = [];
  const sp = SPECIES[st.species];
  if (sp) {
    sp.talents.forEach((t, i) => {
      const ch = parseChoice(t);
      const name = ch.fixed || st.speciesTalentChoice[i];
      if (name) list.push({ name, source: "Species" });
    });
    (st.randomTalents || []).forEach((rt) => { if (rt?.name) list.push({ name: rt.name, source: "Random" }); });
  }
  if (st.careerTalent) list.push({ name: st.careerTalent, source: "Career" });
  return list;
}
function allTalents(st) {
  return creationTalents(st).concat(st.boughtTalents.map((name) => ({ name, source: "XP" })));
}
function groupTalentsByName(talents) {
  const map = new Map();
  (talents || []).forEach((t) => {
    if (!t || !t.name) return;
    const prev = map.get(t.name);
    if (prev) {
      prev.count += 1;
      if (t.source && !prev.sources.includes(t.source)) prev.sources.push(t.source);
    } else {
      map.set(t.name, { name: t.name, count: 1, sources: t.source ? [t.source] : [] });
    }
  });
  return [...map.values()];
}
const talentCount = (st, base) => allTalents(st).filter((t) => skillBase(t.name) === base).length;
const hasTalent = (st, base) => talentCount(st, base) > 0;

/* ---------- skills ---------- */
function careerLevelSkills(career, level) {
  const out = [];
  career.levels.slice(0, level).forEach((lv, li) => lv.skills.forEach((s, si) => out.push({ entry: s, level: li + 1, index: si })));
  return out;
}
function resolvedCareerSkills(st) {
  const c = findCareer(st.career);
  if (!c) return [];
  return c.levels[0].skills.map((s, i) => {
    const ch = parseChoice(s);
    return { entry: s, name: ch.fixed || st.careerSkillChoice[i] || null, index: i };
  });
}
/* Skill advances gained at creation, keyed by concrete skill name. */
function creationSkillAdv(st) {
  const adv = {};
  const add = (n, v) => { if (n) adv[n] = (adv[n] || 0) + v; };
  const sp = SPECIES[st.species];
  if (sp) sp.languages.forEach((l) => add(l, 6));
  st.speciesSkills.forEach((s) => add(s.name, 1));
  Object.entries(st.careerAdv).forEach(([n, v]) => add(n, v));
  return adv;
}
function totalSkillAdv(st) {
  const adv = creationSkillAdv(st);
  Object.entries(st.adv.skills).forEach(([n, v]) => { adv[n] = (adv[n] || 0) + v; });
  return adv;
}
function skillMatchesEntry(name, entry) {
  const ch = parseChoice(entry);
  if (ch.fixed) return ch.fixed === name;
  if (ch.options) return ch.options.some((o) => skillMatchesEntry(name, o));
  if (ch.any) return skillBase(name) === ch.any;
  return false;
}
function talentAdvanceCareerSkills(st) {
  const out = [];
  if (hasTalent(st, "Artistic")) out.push("Art");
  return out;
}
function careerListsSkill(st, name, level = st.careerLevel) {
  const c = findCareer(st.career);
  if (!c) return false;
  if (level === 1 && resolvedCareerSkills(st).some((s) => s.name === name)) return true;
  for (let lv = 1; lv <= level; lv++) {
    if (careerLevelSkills(c, lv).some((s) => skillMatchesEntry(name, s.entry))) return true;
  }
  return false;
}
function isCareerSkill(st, name, level = st.careerLevel) {
  if (talentAdvanceCareerSkills(st).includes(name)) return true;
  return careerListsSkill(st, name, level);
}

/* ---------- derived ---------- */
const STATUS_LADDER = [
  "Brass 0", "Brass 1", "Brass 2", "Brass 3", "Brass 4", "Brass 5",
  "Silver 1", "Silver 2", "Silver 3", "Silver 4", "Silver 5",
  "Gold 1", "Gold 2", "Gold 3", "Gold 4", "Gold 5", "Gold 6", "Gold 7", "Gold 8", "Gold 9", "Gold 10",
];
function shiftStatus(baseStatus, delta) {
  const d = Math.trunc(+delta || 0);
  const idx = STATUS_LADDER.indexOf(String(baseStatus || "").trim());
  if (idx < 0) return baseStatus || "";
  return STATUS_LADDER[Math.max(0, Math.min(STATUS_LADDER.length - 1, idx + d))];
}
function derive(st) {
  const sp = SPECIES[st.species];
  const career = findCareer(st.career);
  const base = baseChars(st);
  const talents = allTalents(st);
  const chars = {};
  for (const c of CHARS) {
    const talentBonus = talents.filter((t) => { const i = findTalent(t.name); return i && i.bonus === c; }).length * 5;
    const initial = base ? base[c] + (st.charBonus[c] || 0) + talentBonus : null;
    const adv = st.adv.chars[c] || 0;
    const pts = st.advPts?.chars?.[c] || 0;
    const advPoints = adv * 5 + pts;
    const other = st.charOther?.[c] || 0;
    const current = initial == null ? null : initial + advPoints + other;
    chars[c] = { initial, adv, pts, advPoints, other, current, bonus: current == null ? null : bonus(current) };
  }
  const B = (c) => chars[c].bonus || 0;
  const skillAdv = totalSkillAdv(st);
  const skillPts = st.advPts?.skills || {};
  const skills = {};
  for (const sk of DATA.skills) {
    if (!sk.grouped && !sk.advanced) skills[sk.name] = 0;
    if (sk.grouped && !sk.advanced && sk.name !== "Melee") skills[sk.name] = skills[sk.name] || 0;
  }
  skills["Melee (Basic)"] = 0;
  delete skills.Melee;
  Object.keys(skillAdv).forEach((n) => { skills[n] = skillAdv[n]; });
  Object.keys(skillPts).forEach((n) => { if (skillPts[n] > 0 && skills[n] == null) skills[n] = 0; });
  const skillRows = Object.keys(skills).map((n) => {
    const info = findSkill(n);
    const ch = info ? info.char : "Int";
    const adv = skills[n];
    const pts = skillPts[n] || 0;
    const advPoints = adv * 5 + pts;
    return {
      name: n, char: ch, adv, pts, advPoints, advanced: info ? info.advanced : true, grouped: info ? info.grouped : false,
      value: chars[ch].current == null ? null : chars[ch].current + advPoints, career: isCareerSkill(st, n),
    };
  }).sort((a, b) => a.name.localeCompare(b.name));

  const hardy = talents.filter((t) => skillBase(t.name) === "Hardy").length;
  const wounds = B("S") + B("WP") + 2 * B("T") + hardy * B("T");
  let enc = B("S") * (hasTalent(st, "Sturdy") ? 2 : 1) + B("T");
  if (sp && sp.doubleEnc) enc *= 2;
  const strongBack = talentCount(st, "Strong Back");
  enc += strongBack >= 2 ? 3 : strongBack;
  const move = sp ? sp.move + (hasTalent(st, "Fleet-footed") ? 1 : 0) : null;
  const firstKept = st.speciesMode === "first" && st.careerMode === "first" && st.charMethod === "A";
  const logSum = (stat) => (st.fateLog || []).reduce((a, e) => a + (e.stat === stat ? (+e.delta || 0) : 0), 0);
  const fate = sp ? Math.max(0, sp.fate + (firstKept ? 1 : 0) + logSum("fate")) : null;
  const fortune = sp ? Math.max(0, sp.fortune + (st.speciesMode === "first" ? 1 : 0) + Math.min(3, talentCount(st, "Luck")) + logSum("fortune")) : null;
  const level = career ? career.levels[st.careerLevel - 1] : null;
  const baseStatus = level ? `${level.status} ${level.standing}` : "";
  const statusMod = Math.trunc(+st.statusMod || 0);
  const status = statusMod && baseStatus ? shiftStatus(baseStatus, statusMod) : baseStatus;
  return {
    sp, career, level, chars, skills: skillRows, talents, wounds, enc, move, walk: move * 2, run: move * 4,
    fate, fortune, firstKept, baseStatus, status, statusMod,
  };
}

/* ---------- money ---------- */
const GC = 240, SS = 12;
function parseAmount(raw, { min = 1, max = Infinity, integer = true, label = "amount" } = {}) {
  const s = String(raw ?? "").trim();
  if (!s) return { ok: false, value: null, error: `Enter a ${label}.` };
  if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(s)) {
    return { ok: false, value: null, error: `Enter a valid ${label}.` };
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return { ok: false, value: null, error: `Enter a valid ${label}.` };
  if (integer && !Number.isInteger(n)) {
    return { ok: false, value: null, error: `Enter a whole number for ${label} (no decimals).` };
  }
  if (n < min) {
    return { ok: false, value: null, error: min === 1 ? `Enter a positive ${label} (at least 1).` : `Must be at least ${min}.` };
  }
  if (n > max) {
    return { ok: false, value: null, error: `Maximum allowed ${label} is ${max}.` };
  }
  return { ok: true, value: n, error: "" };
}

function parseCoinsInput(rawGC, rawSS, rawDD, { maxUnit = 100000 } = {}) {
  const fields = [["GC", rawGC], ["s", rawSS], ["d", rawDD]];
  const vals = [];
  for (const [unit, raw] of fields) {
    const s = String(raw ?? "").trim();
    if (!s) { vals.push(0); continue; }
    const r = parseAmount(s, { min: 0, max: maxUnit, integer: true, label: unit });
    if (!r.ok) return { ok: false, pennies: 0, error: r.error };
    vals.push(r.value);
  }
  const pennies = vals[0] * 240 + vals[1] * 12 + vals[2];
  if (pennies <= 0) return { ok: false, pennies: 0, error: "Enter a positive coin amount (GC, s, or d)." };
  return { ok: true, pennies, gc: vals[0], ss: vals[1], dd: vals[2], error: "" };
}

function parsePrice(str) {
  if (!str) return null;
  const s = str.replace(/\s+/g, " ").trim();
  let total = 0; let matched = false;
  const gc = s.match(/(\d+)\s*GC?\b/i);
  if (gc) { total += +gc[1] * GC; matched = true; }
  const sd = s.match(/(\d+|–|-)\/(\d+|–|-)/);
  if (sd) {
    total += (/\d/.test(sd[1]) ? +sd[1] : 0) * SS + (/\d/.test(sd[2]) ? +sd[2] : 0);
    matched = true;
  }
  const d = !sd && s.match(/^(\d+)d$/);
  if (d) { total += +d[1]; matched = true; }
  return matched ? total : null;
}
function fmtMoney(p) {
  if (p == null) return "–";
  const neg = p < 0; p = Math.abs(p);
  const gc = Math.floor(p / GC), s = Math.floor((p % GC) / SS), d = p % SS;
  const parts = [];
  if (gc) parts.push(`${gc} GC`);
  if (s) parts.push(`${s}/–`.replace("/–", "s"));
  if (d || !parts.length) parts.push(`${d}d`);
  return (neg ? "−" : "") + parts.join(" ");
}
function rollWealth(level) {
  const n = level.standing;
  if (level.status === "Brass") { const r = rollDice(2 * n, 10); return { pennies: 20 + r, text: `20 + ${2 * n}d10 (${r}) brass pennies` }; }
  if (level.status === "Silver") { const r = rollDice(n, 10); return { pennies: (10 + r) * SS, text: `10 + ${n}d10 (${r}) silver shillings` }; }
  return { pennies: (2 + n) * GC, text: `2 + ${n} gold crowns` };
}

/* ---------- gear ---------- */
let GEAR_INDEX = null;
function gearIndex() {
  if (GEAR_INDEX) return GEAR_INDEX;
  GEAR_INDEX = [];
  for (const t of DATA.gear) {
    for (const r of t.rows) {
      const raw = r[t.cols[0]];
      const name = raw.replace(/^\(2H\)\s*/, "").replace(/\*+$/, "").trim();
      const item = {
        name, table: t.title, group: r.group, twoHanded: /^\(2H\)/.test(raw),
        priceText: r.Price || r.Cost, price: parsePrice(r.Price || r.Cost), enc: r.Enc ?? r["Enc when worn"],
        avail: r.Availability, page: r.page,
      };
      ["Reach", "Range", "Damage", "Qualities and Flaws", "Penalty", "Locations", "AP"].forEach((k) => {
        if (r[k] != null) item[k.toLowerCase().split(" ")[0]] = r[k];
      });
      if (r.Carries != null) item.carries = r.Carries;
      GEAR_INDEX.push(item);
    }
  }
  return GEAR_INDEX;
}
const GEAR_ALIASES = {
  "leather breastplate": "Leather Jerkin",
  helmet: "Helm",
  "leather skullcap": "Leather Coif",
  "sleeved mail shirt": "Mail Coat",
  "plate armour": "Breastplate",
  "2 sets of clothing": "Clothing",
  "sturdy boots and cloak": "Cloak",
  "tattered robes": "Robes",
  "hooded cloak": "Cloak",
  "warm coat": "Coat",
  "feinkopf lantern": "Feinkopf Lamp",
  "coach horn": "Instrument",
  "musical instrument": "Instrument",
};
function findGear(name, tableTitle) {
  const raw = String(name || "").trim();
  if (!raw) return undefined;
  const n = raw.toLowerCase().replace(/\s*\(.*\)$/, "").trim();
  const idx = tableTitle ? gearIndex().filter((g) => g.table === tableTitle) : gearIndex();
  const alias = GEAR_ALIASES[raw.toLowerCase()] || GEAR_ALIASES[n];
  if (alias) return idx.find((g) => g.name.toLowerCase() === alias.toLowerCase());
  const inner = (raw.match(/\(([^)]+)\)\s*$/) || [])[1];
  const lower = (g) => g.name.toLowerCase();
  const comma = inner ? `${n}, ${inner.toLowerCase()}` : null;
  const stripped = n.replace(/^(\d+d?\d*|a|an|\d+ sets of)\s+/, "").replace(/s$/, "");
  const prefix = idx.filter((g) => n.startsWith(lower(g)) && /^[\s,]|^$/.test(n.slice(lower(g).length)))
    .sort((a, b) => b.name.length - a.name.length)[0];
  return idx.find((g) => lower(g) === raw.toLowerCase())
    || idx.find((g) => lower(g) === n)
    || (comma && idx.find((g) => lower(g) === comma))
    || idx.find((g) => lower(g).replace(/\s*\(.*\)$/, "") === n)
    || (inner && idx.find((g) => lower(g) === inner.toLowerCase()))
    || idx.find((g) => lower(g).startsWith(`${n},`))
    || prefix
    || idx.find((g) => lower(g) === stripped || lower(g).replace(/s$/, "") === stripped);
}

const CUSTOM_WEAPON_KEYS = ["group", "reach", "range", "damage", "qualities"];
const CUSTOM_ARMOUR_KEYS = ["locations", "ap", "penalty", "qualities"];

function customItemFromKey(st, key) {
  const m = key && key.match(/^custom:(\d+)$/);
  if (!m) return null;
  return (st.customItems || [])[+m[1]] || null;
}

function customItemFromDiscardedEntry(entry) {
  const o = { name: entry.name, enc: entry.enc, category: entry.category || "trap" };
  const keys = o.category === "weapon" ? CUSTOM_WEAPON_KEYS : o.category === "armour" ? CUSTOM_ARMOUR_KEYS : [];
  keys.forEach((k) => { if (entry[k] != null && entry[k] !== "") o[k] = entry[k]; });
  return o;
}

function copyCustomItemToDiscardedEntry(entry, item) {
  if (!item) return;
  entry.enc = item.enc;
  entry.category = item.category || "trap";
  const keys = entry.category === "weapon" ? CUSTOM_WEAPON_KEYS : entry.category === "armour" ? CUSTOM_ARMOUR_KEYS : [];
  keys.forEach((k) => { if (item[k] != null && item[k] !== "") entry[k] = item[k]; });
}

function gearForInventoryItem(st, it) {
  const custom = it.kind === "custom" ? customItemFromKey(st, it.key) : null;
  const g = findGear(it.name);
  if (!custom) return g;
  const enc = custom.enc != null && custom.enc !== "" ? String(custom.enc) : (g?.enc ?? "0");
  if (custom.category === "weapon") {
    return {
      name: custom.name,
      table: "WEAPONS",
      enc,
      group: custom.group || g?.group || "",
      reach: custom.reach || g?.reach || "",
      range: custom.range || g?.range || "",
      damage: custom.damage || g?.damage || "",
      qualities: custom.qualities || g?.qualities || "",
      twoHanded: !!g?.twoHanded,
    };
  }
  if (custom.category === "armour") {
    return {
      name: custom.name,
      table: "ARMOUR",
      enc,
      locations: custom.locations || g?.locations || "",
      ap: custom.ap != null && custom.ap !== "" ? String(custom.ap) : (g?.ap || ""),
      penalty: custom.penalty || g?.penalty || "",
      qualities: custom.qualities || g?.qualities || "",
    };
  }
  return g || { name: custom.name, enc };
}

function isShieldGear(g) {
  if (!g) return false;
  return g.group === "SHIELDS" || /\bshield\b/i.test(String(g.qualities || ""));
}

function gearForArmourSheet(st, it) {
  if (it.kind === "custom") {
    const g = gearForInventoryItem(st, it);
    return g?.table === "ARMOUR" ? g : null;
  }
  return findGear(it.name, "ARMOUR");
}

function itemIsWeapon(st, it) {
  if (it.kind === "custom") {
    if (it.category === "weapon") return true;
    if (it.category === "armour") return isShieldGear(gearForInventoryItem(st, it));
    return false;
  }
  const g = findGear(it.name);
  if (g && /WEAPON|AMMUNITION/i.test(g.table)) return true;
  const armour = findGear(it.name, "ARMOUR");
  return isShieldGear(armour);
}

function armourVisibleOnSheet(st, it, g) {
  const loc = itemStorageLoc(st, it.key);
  if (isShieldGear(g)) return loc === "Carried";
  return loc === "Worn";
}

const encOf = (name) => { const g = findGear(name); const v = g ? parseInt(g.enc, 10) : NaN; return Number.isFinite(v) ? v : 0; };

function extraMoneyPennies(st) {
  const add = (st.moneyAdded || []).reduce((a, m) => a + (m.pennies || 0), 0);
  const lost = (st.moneyLost || []).reduce((a, m) => a + (m.pennies || 0), 0);
  return add - lost;
}
function gearSpent(st) {
  const inv = (st.inventory || []).reduce((a, it) => a + (it.price || 0), 0);
  return inv + (st.gearDiscardedSpend || 0);
}
function purseTotal(st) {
  return (st.wealth ? st.wealth.pennies : 0) + extraMoneyPennies(st) - gearSpent(st);
}

function remapIndexedMap(map, prefix, removedIndex) {
  const re = new RegExp(`^${prefix}:(\\d+)$`);
  const next = {};
  Object.entries(map || {}).forEach(([k, v]) => {
    const m = k.match(re);
    if (!m) { next[k] = v; return; }
    const idx = +m[1];
    if (idx === removedIndex) return;
    next[idx > removedIndex ? `${prefix}:${idx - 1}` : k] = v;
  });
  return next;
}

function remapIndexedItemLoc(st, prefix, removedIndex) {
  st.itemLoc = remapIndexedMap(st.itemLoc, prefix, removedIndex);
  st.itemNotes = remapIndexedMap(st.itemNotes, prefix, removedIndex);
}

function itemNoteOf(st, key) {
  return (st.itemNotes && st.itemNotes[key]) || "";
}

function returnBuyItem(st, i) {
  if (!(st.inventory || [])[i]) return;
  st.inventory.splice(i, 1);
  remapIndexedItemLoc(st, "buy", i);
}

function allInventoryItemRows(st) {
  return startingTrappings(st).map((t, i) => ({
    key: `start:${i}:${t.name}`, name: t.name, source: t.source, enc: encOf(t.name), price: null, kind: "start",
  })).concat((st.inventory || []).map((it, i) => ({
    key: `buy:${i}`, name: it.name, source: it.loot ? "Looted" : "Bought", enc: it.enc, price: it.price, idx: i, kind: "buy", loot: !!it.loot,
  }))).concat((st.customItems || []).map((it, i) => ({
    key: `custom:${i}`, name: it.name, source: "Custom", enc: it.enc, price: null, category: it.category || "trap",
    idx: i, kind: "custom",
  })));
}

function pushDiscardedLog(st, entry) {
  st.discardedLog = st.discardedLog || [];
  st.discardedLog.push({ ...entry, at: Date.now() });
}

function discardGearByKey(st, key) {
  const row = allInventoryItemRows(st).find((it) => it.key === key);
  if (!row || (st.removedGear || []).includes(key)) return;
  const loc = itemStorageLoc(st, key);
  const note = itemNoteOf(st, key);
  const entry = { kind: row.kind, name: row.name };
  if (row.source) entry.source = row.source;
  if (row.kind === "start") entry.startKey = key;
  if (row.kind === "buy") { entry.price = row.price; entry.enc = row.enc; if (row.loot) entry.loot = true; }
  if (row.kind === "custom") copyCustomItemToDiscardedEntry(entry, customItemFromKey(st, key));
  if (loc && loc !== "Carried") entry.storageLoc = loc;
  if (note) entry.note = note;

  st.removedGear = st.removedGear || [];
  if (key.startsWith("start:")) {
    if (!st.removedGear.includes(key)) st.removedGear.push(key);
    if (st.itemLoc) delete st.itemLoc[key];
    if (st.itemNotes) delete st.itemNotes[key];
    pushDiscardedLog(st, entry);
    return;
  }
  if (key.startsWith("buy:")) {
    const i = +key.slice(4);
    const it = (st.inventory || [])[i];
    if (!it) return;
    if (it.price) st.gearDiscardedSpend = (st.gearDiscardedSpend || 0) + it.price;
    st.inventory.splice(i, 1);
    remapIndexedItemLoc(st, "buy", i);
    pushDiscardedLog(st, entry);
    return;
  }
  if (key.startsWith("custom:")) {
    const i = +key.slice(7);
    if (!(st.customItems || [])[i]) return;
    st.customItems.splice(i, 1);
    remapIndexedItemLoc(st, "custom", i);
    pushDiscardedLog(st, entry);
  }
}

function restoreDiscardedGear(st, index) {
  const entry = (st.discardedLog || [])[index];
  if (!entry) return;
  st.removedGear = st.removedGear || [];
  if (entry.kind === "start") {
    const keys = new Set([entry.startKey]);
    allInventoryItemRows(st).forEach((it) => {
      if (it.kind === "start" && it.name === entry.name && (!entry.source || it.source === entry.source)) keys.add(it.key);
    });
    st.removedGear = st.removedGear.filter((k) => !keys.has(k));
    const row = allInventoryItemRows(st).find((it) => keys.has(it.key));
    if (row && entry.storageLoc) {
      st.itemLoc = st.itemLoc || {};
      st.itemLoc[row.key] = entry.storageLoc;
    }
    if (row && entry.note) {
      st.itemNotes = st.itemNotes || {};
      st.itemNotes[row.key] = entry.note;
    }
  } else if (entry.kind === "buy") {
    st.inventory = st.inventory || [];
    st.inventory.push({ name: entry.name, price: entry.price, enc: entry.enc, ...(entry.loot ? { loot: true } : {}) });
    if (entry.price) st.gearDiscardedSpend = Math.max(0, (st.gearDiscardedSpend || 0) - entry.price);
    const newKey = `buy:${st.inventory.length - 1}`;
    if (entry.storageLoc) {
      st.itemLoc = st.itemLoc || {};
      st.itemLoc[newKey] = entry.storageLoc;
    }
    if (entry.note) {
      st.itemNotes = st.itemNotes || {};
      st.itemNotes[newKey] = entry.note;
    }
  } else if (entry.kind === "custom") {
    st.customItems = st.customItems || [];
    st.customItems.push(customItemFromDiscardedEntry(entry));
    const newKey = `custom:${st.customItems.length - 1}`;
    if (entry.storageLoc) {
      st.itemLoc = st.itemLoc || {};
      st.itemLoc[newKey] = entry.storageLoc;
    }
    if (entry.note) {
      st.itemNotes = st.itemNotes || {};
      st.itemNotes[newKey] = entry.note;
    }
  }
  st.discardedLog.splice(index, 1);
}
function releaseCharacterFromCampaignConstraints(st) {
  if (!st || typeof st !== "object") return false;
  let changed = false;
  if (Array.isArray(st.discardedLog)) {
    st.discardedLog.forEach((e) => {
      if (!e || typeof e !== "object") return;
      if (e.removedByGm || e.restoreRequest) {
        if (e.gmReason) {
          const prevNote = String(e.note || "").trim();
          const tag = `Prev. GM: ${String(e.gmReason).trim()}`;
          if (!prevNote.includes(tag)) e.note = prevNote ? `${prevNote} · ${tag}` : tag;
        }
        delete e.removedByGm;
        delete e.gmReason;
        delete e.restoreRequest;
        changed = true;
      }
    });
  }
  return changed;
}
function itemEnc(it) {
  if (it.enc != null && it.enc !== "") return parseInt(it.enc, 10) || 0;
  return encOf(it.name);
}

function inventoryItems(st) {
  const removed = new Set(st.removedGear || []);
  return allInventoryItemRows(st).filter((it) => !removed.has(it.key));
}

function containerCarryCapacity(name) {
  const g = findGear(name);
  if (!g?.carries) return null;
  const n = parseInt(String(g.carries).replace(/[^\d]/g, ""), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function containerStorageLabel(name) {
  if (containerCarryCapacity(name) == null) return null;
  const n = name.toLowerCase();
  if (n.includes("backpack")) return "Backpack";
  if (n.includes("sling bag") || n.includes("sling")) return "Sling Bag";
  if (n.includes("saddlebag")) return "Saddlebags";
  if (n.includes("large") && n.includes("sack")) return "Large Sack";
  if (n.includes("sack")) return "Sack";
  if (n.includes("pouch")) return "Pouch";
  return name;
}

function isMountOrVehicle(name) {
  const raw = String(name || "").trim();
  if (!raw || containerCarryCapacity(raw) == null) return false;
  const g = findGear(raw);
  if (g) return g.table === "ANIMALS AND VEHICLES";
  if (/\bcoach\s+horn\b/i.test(raw)) return false;
  return /\b(horse|warhorse|destrier|pony|mule|cart|wagon|coach|barge|boat|coracle)\b/i.test(raw);
}

function itemStorageLoc(st, key) {
  st.itemLoc = st.itemLoc || {};
  if (st.itemLoc[key]) return st.itemLoc[key];
  if (st.worn?.[key]) return "Worn";
  return "Carried";
}

function ownedStorageLocations(st) {
  const set = new Set(["Carried", "Worn"]);
  inventoryItems(st).forEach((it) => {
    const label = containerStorageLabel(it.name);
    if (label) set.add(label);
  });
  return [...set];
}

function allowedStorageLocationsForItem(st, it, locations = null) {
  const locs = Array.isArray(locations) ? locations : ownedStorageLocations(st);
  const myLabel = containerStorageLabel(it.name);
  const isCont = myLabel != null;
  const myIsMount = isMountOrVehicle(it.name);
  if (myIsMount) {
    // Mounts/vehicles stay Carried (with party) or on a larger vehicle (never Worn or inside a Pouch)
    const enc = itemEnc(it);
    return locs.filter((l) => l === "Carried" || (enc > 0 && l === "Worn") || (l !== myLabel && isMountOrVehicle(l)));
  }
  if (isCont) {
    // Portable containers (Saddlebags, Backpack, Sack, Pouch...) can be Carried, Worn, or loaded onto any owned Mount/Vehicle
    return locs.filter((l) => l === "Carried" || l === "Worn" || (l !== myLabel && isMountOrVehicle(l)));
  }
  let opts = locs.slice();
  if (itemIsWeapon(st, it)) opts = opts.filter((l) => l !== "Worn");
  return opts;
}

function computeEncumbrance(st) {
  const items = inventoryItems(st);
  const containers = {};
  const containerItems = [];
  items.forEach((it) => {
    const label = containerStorageLabel(it.name);
    if (!label) return;
    containers[label] = {
      label,
      name: it.name,
      capacity: containerCarryCapacity(it.name),
      loc: itemStorageLoc(st, it.key),
      ownEnc: itemEnc(it),
      used: 0,
      items: [],
      containerKey: it.key,
      isMount: isMountOrVehicle(it.name),
      mountedOn: "",
    };
    containerItems.push({ it, label });
  });
  let personTotal = 0;
  // Pass 1: assign all non-container items so container `used` totals are known
  items.forEach((it) => {
    if (containerStorageLabel(it.name) != null) return;
    const loc = itemStorageLoc(st, it.key);
    const enc = itemEnc(it);
    if (containers[loc]) {
      containers[loc].used += enc;
      containers[loc].items.push(it);
      return;
    }
    if (loc === "Worn") personTotal += Math.max(0, enc - 1);
    else personTotal += enc;
  });
  // Pass 2: assign containers themselves (either on person or loaded onto a Mount/Vehicle!)
  containerItems.forEach(({ it, label }) => {
    const c = containers[label];
    const loc = c.loc;
    const host = loc !== label && containers[loc] && containers[loc].isMount ? containers[loc] : null;
    if (host) {
      c.mountedOn = host.label;
      const totalMountedEnc = c.ownEnc + c.used;
      host.used += totalMountedEnc;
      host.items.push(Object.assign({}, it, { _mountedContainerUsed: c.used, _mountedContainerLabel: c.label }));
    } else if (loc === "Worn") {
      personTotal += Math.max(0, c.ownEnc - 1);
    } else {
      personTotal += c.ownEnc;
    }
  });
  return { items, personTotal, containers: Object.values(containers) };
}

const TRAPPING_CAT_ORDER = ["Clothing", "Provisions", "Tools & Kits", "Misc", "Container", "Combat", "Armour"];

function trappingCategory(st, it) {
  if (containerStorageLabel(it.name) != null) return "Container";
  if (itemIsWeapon(st, it)) return "Combat";
  const g = gearForInventoryItem(st, it);
  if (g?.table === "ARMOUR" || it.category === "armour") return "Armour";
  if (g?.table === "CLOTHING AND ACCESSORIES") return "Clothing";
  if (g?.table && /FOOD|HERBS|POISONS/i.test(g.table)) return "Provisions";
  if (g?.table && /TOOLS|BOOKS|TRADE/i.test(g.table)) return "Tools & Kits";
  if (g?.table && /WEAPON|AMMUNITION/i.test(g.table)) return "Combat";
  return "Misc";
}

function trappingEffectiveEnc(it, loc) {
  const enc = itemEnc(it);
  return loc === "Worn" ? Math.max(0, enc - 1) : enc;
}

function stackTrappingItems(st, items, stack = true) {
  const rows = [];
  const byKey = new Map();
  items.forEach((it) => {
    const loc = itemStorageLoc(st, it.key);
    const cat = trappingCategory(st, it);
    const note = itemNoteOf(st, it.key).trim();
    const raw = itemEnc(it);
    const eff = trappingEffectiveEnc(it, loc);
    const groupKey = stack ? `${it.name}\0${loc}\0${cat}\0${note}` : it.key;
    const existing = byKey.get(groupKey);
    if (existing) {
      existing.qty += 1;
      existing.rawEnc += raw;
      existing.effectiveEnc += eff;
      existing.keys.push(it.key);
    } else {
      const entry = {
        name: it.name, loc, cat, note, qty: 1, rawEnc: raw, effectiveEnc: eff, keys: [it.key],
        isWeapon: itemIsWeapon(st, it), isContainer: containerStorageLabel(it.name) != null,
      };
      byKey.set(groupKey, entry);
      rows.push(entry);
    }
  });
  return rows.sort((a, b) => a.name.localeCompare(b.name) || a.note.localeCompare(b.note));
}

const SAFE_PORTRAIT_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]{16,80000}$/;
function isSafePortraitDataUrl(val) {
  return typeof val === "string" && SAFE_PORTRAIT_RE.test(val);
}

function sanitizeIntMap(obj, { allowedKeys = null, min = -9999, max = 9999 } = {}) {
  const out = {};
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;
  Object.entries(obj).forEach(([k, v]) => {
    if (allowedKeys && !allowedKeys.includes(k)) return;
    if (v == null || v === "") return;
    const n = +v;
    if (!Number.isFinite(n)) return;
    out[k] = Math.min(max, Math.max(min, Math.trunc(n)));
  });
  return out;
}

function migrateState(st) {
  if (!st || typeof st !== "object") return newState();
  st.name = String(st.name || "");
  st.ambition = String(st.ambition || st.longAmbition || "");
  st.partyAmbition = String(st.partyAmbition || "");
  st.notes = String(st.notes || "");
  st.characterNotes = String(st.characterNotes || "");
  const ap = st.appearance && typeof st.appearance === "object" && !Array.isArray(st.appearance) ? st.appearance : {};
  st.appearance = {
    age: String(ap.age ?? ""),
    height: String(ap.height ?? ""),
    eyes: String(ap.eyes ?? ""),
    hair: String(ap.hair ?? ""),
    desc: String(ap.desc ?? ""),
  };
  if (!isSafePortraitDataUrl(st.portrait)) st.portrait = "";
  if (typeof st.shareId !== "string" || !/^shr_[a-zA-Z0-9_-]{12,24}$/.test(st.shareId)) st.shareId = "";
  if (typeof st.shareOwnerUid !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(st.shareOwnerUid)) st.shareOwnerUid = "";

  st.careerLevel = Math.min(4, Math.max(1, Math.trunc(+st.careerLevel || 1)));
  st.ticks = Math.max(0, Math.trunc(+st.ticks || 0));
  st.careerHistory = (Array.isArray(st.careerHistory) ? st.careerHistory : []).map((x) => String(x || "")).filter(Boolean);
  st.boughtTalents = (Array.isArray(st.boughtTalents) ? st.boughtTalents : []).map((x) => String(x || "")).filter(Boolean);
  st.spells = (Array.isArray(st.spells) ? st.spells : []).map((x) => String(x || "")).filter(Boolean);
  st.miracles = (Array.isArray(st.miracles) ? st.miracles : []).map((x) => String(x || "")).filter(Boolean);
  st.l2Trappings = (Array.isArray(st.l2Trappings) ? st.l2Trappings : []).map((x) => String(x || "")).filter(Boolean);

  st.charBonus = sanitizeIntMap(st.charBonus, { allowedKeys: CHARS, min: -50, max: 50 });
  st.charOther = sanitizeIntMap(st.charOther, { allowedKeys: CHARS, min: -200, max: 200 });
  if (st.points && typeof st.points === "object" && !Array.isArray(st.points)) {
    const pts = {};
    CHARS.forEach((c) => {
      const n = +st.points[c];
      pts[c] = Number.isFinite(n) ? Math.min(100, Math.max(0, Math.trunc(n))) : 0;
    });
    st.points = pts;
  } else {
    st.points = null;
  }
  if (Array.isArray(st.rollsA)) {
    st.rollsA = st.rollsA.map((v) => (v == null || v === "" ? null : (Number.isFinite(+v) ? Math.trunc(+v) : null)));
  } else {
    st.rollsA = null;
  }
  if (Array.isArray(st.rollsC)) {
    st.rollsC = st.rollsC.map((v) => (v == null || v === "" ? null : (Number.isFinite(+v) ? Math.trunc(+v) : null)));
  } else {
    st.rollsC = null;
  }
  if (st.assign && typeof st.assign === "object" && !Array.isArray(st.assign)) {
    const asg = {};
    CHARS.forEach((c) => {
      const v = st.assign[c];
      if (v != null && v !== "" && Number.isFinite(+v)) asg[c] = Math.trunc(+v);
    });
    st.assign = asg;
  } else {
    st.assign = null;
  }
  const rawAdv = st.adv && typeof st.adv === "object" && !Array.isArray(st.adv) ? st.adv : {};
  st.adv = {
    chars: sanitizeIntMap(rawAdv.chars, { allowedKeys: CHARS, min: 0, max: 50 }),
    skills: sanitizeIntMap(rawAdv.skills, { min: 0, max: 50 }),
  };
  const rawAdvPts = st.advPts && typeof st.advPts === "object" && !Array.isArray(st.advPts) ? st.advPts : {};
  const normAdvPts = (rawMap, targetAdv, allowedKeys) => {
    const out = {};
    const clean = sanitizeIntMap(rawMap, { allowedKeys, min: 0, max: 250 });
    Object.entries(clean).forEach(([k, v]) => {
      if (v <= 0) return;
      const full = Math.floor(v / 5);
      const rem = v % 5;
      if (full > 0) targetAdv[k] = Math.min(50, (targetAdv[k] || 0) + full);
      if (rem > 0) out[k] = rem;
    });
    return out;
  };
  st.advPts = {
    chars: normAdvPts(rawAdvPts.chars, st.adv.chars, CHARS),
    skills: normAdvPts(rawAdvPts.skills, st.adv.skills, null),
  };
  st.allowIndividualAdv = !!st.allowIndividualAdv;
  st.advMode = st.advMode === "1" ? "1" : "5";
  st.careerAdv = sanitizeIntMap(st.careerAdv, { min: 0, max: 50 });

  const rawXp = st.xp && typeof st.xp === "object" && !Array.isArray(st.xp) ? st.xp : {};
  const rawLog = Array.isArray(rawXp.log) ? rawXp.log : [];
  st.xp = {
    total: Number.isFinite(+rawXp.total) ? Math.trunc(+rawXp.total) : 0,
    log: rawLog.filter((e) => e && typeof e === "object").map((e) => {
      const out = {
        label: String(e.label || ""),
        cost: Number.isFinite(+e.cost) ? Math.max(0, Math.trunc(+e.cost)) : 0,
      };
      if (Number.isFinite(+e.award) && Math.trunc(+e.award) > 0) out.award = Math.trunc(+e.award);
      if (e.source === "gm" || e.source === "player") out.source = e.source;
      if (e.type === "setup") out.type = "setup";
      if (Number.isFinite(+e.ts) && +e.ts > 0) out.ts = Math.trunc(+e.ts);
      return out;
    }),
  };

  if (st.dooming && typeof st.dooming === "object" && !Array.isArray(st.dooming)) {
    st.dooming = {
      text: String(st.dooming.text || ""),
      custom: !!st.dooming.custom,
      roll: st.dooming.roll != null && Number.isFinite(+st.dooming.roll) ? Math.trunc(+st.dooming.roll) : null,
    };
  } else {
    st.dooming = null;
  }

  if (st.wealth && typeof st.wealth === "object" && !Array.isArray(st.wealth)) {
    st.wealth = {
      pennies: Number.isFinite(+st.wealth.pennies) ? Math.max(0, Math.trunc(+st.wealth.pennies)) : 0,
      text: String(st.wealth.text || ""),
    };
  } else {
    st.wealth = null;
  }
  const sanitizeMoneyList = (arr) => (Array.isArray(arr) ? arr : [])
    .filter((m) => m && typeof m === "object")
    .map((m) => ({
      pennies: Number.isFinite(+m.pennies) ? Math.max(0, Math.trunc(+m.pennies)) : 0,
      note: String(m.note || ""),
    }));
  st.moneyAdded = sanitizeMoneyList(st.moneyAdded);
  st.moneyLost = sanitizeMoneyList(st.moneyLost);
  st.fateLog = (Array.isArray(st.fateLog) ? st.fateLog : [])
    .filter((e) => e && (e.stat === "fate" || e.stat === "fortune") && Number.isFinite(+e.delta) && +e.delta !== 0)
    .map((e) => ({ stat: e.stat, delta: Math.trunc(+e.delta), note: String(e.note || "") }));
  if (!st.itemLoc || typeof st.itemLoc !== "object" || Array.isArray(st.itemLoc)) st.itemLoc = {};
  if (!st.itemNotes || typeof st.itemNotes !== "object" || Array.isArray(st.itemNotes)) st.itemNotes = {};
  if (!Array.isArray(st.removedGear)) st.removedGear = [];
  st.gearDiscardedSpend = Number.isFinite(+st.gearDiscardedSpend) ? Math.max(0, Math.trunc(+st.gearDiscardedSpend)) : 0;
  if (!Array.isArray(st.discardedLog)) st.discardedLog = [];
  st.discardedLog = st.discardedLog.filter((e) => e && typeof e === "object").map((e) => {
    const out = Object.assign({}, e, {
      name: String(e.name || ""),
      source: e.source ? String(e.source) : undefined,
      note: e.note ? String(e.note) : undefined,
      storageLoc: e.storageLoc ? String(e.storageLoc) : undefined,
    });
    if (e.removedByGm) {
      out.removedByGm = true;
      out.gmReason = String(e.gmReason || "");
    } else {
      delete out.removedByGm;
      delete out.gmReason;
    }
    if (e.restoreRequest && typeof e.restoreRequest === "object" && (e.restoreRequest.status === "pending" || e.restoreRequest.status === "denied")) {
      out.restoreRequest = {
        status: e.restoreRequest.status,
        reason: String(e.restoreRequest.reason || "").slice(0, 200),
        at: Number.isFinite(+e.restoreRequest.at) ? Math.trunc(+e.restoreRequest.at) : 0,
        ...(e.restoreRequest.status === "denied" ? {
          deniedReason: String(e.restoreRequest.deniedReason || "").slice(0, 200),
          deniedAt: Number.isFinite(+e.restoreRequest.deniedAt) ? Math.trunc(+e.restoreRequest.deniedAt) : 0,
        } : {}),
      };
    } else {
      delete out.restoreRequest;
    }
    return out;
  });
  if (st.manualChars == null) st.manualChars = false;
  st.statusMod = Math.trunc(+st.statusMod || 0);
  if (st.curWounds != null) st.curWounds = Math.max(0, Math.trunc(+st.curWounds || 0));
  st.fortuneSpent = Math.max(0, Math.trunc(+st.fortuneSpent || 0));
  st.corruption = Math.max(0, Math.trunc(+st.corruption || 0));
  if (!st.conditions || typeof st.conditions !== "object" || Array.isArray(st.conditions)) st.conditions = {};
  Object.keys(st.conditions).forEach((k) => {
    const n = Math.trunc(+st.conditions[k] || 0);
    if (n <= 0) delete st.conditions[k]; else st.conditions[k] = n;
  });
  st.critWounds = (Array.isArray(st.critWounds) ? st.critWounds : [])
    .filter((c) => c && String(c.text || "").trim())
    .map((c) => ({ loc: String(c.loc || "Body"), text: String(c.text).trim() }));
  if (st.worn) {
    Object.entries(st.worn).forEach(([k, on]) => {
      if (on && !st.itemLoc[k]) st.itemLoc[k] = "Worn";
    });
  }
  inventoryItems(st).forEach((it) => {
    if (itemIsWeapon(st, it) && itemStorageLoc(st, it.key) === "Worn") st.itemLoc[it.key] = "Carried";
  });
  return st;
}

function startingTrappings(st) {
  const c = findCareer(st.career);
  const out = BASE_TRAPPINGS.map((n) => ({ name: n, source: "All Characters" }));
  if (!c) return out;
  (CLASS_TRAPPINGS[c.class] || []).forEach((n) => out.push({ name: n, source: `${c.class} Class` }));
  c.levels[0].trappings.forEach((t, i) => {
    const ch = parseChoice(t);
    out.push({ name: ch.fixed || st.trappingChoice[i] || t, source: `${c.name} (level 1)`, pending: !ch.fixed && !st.trappingChoice[i] });
  });
  st.l2Trappings.forEach((t) => out.push({ name: t, source: `${c.name} (level 2 bonus)` }));
  return out;
}

/* ---------- XP ---------- */
const advCost = (table, already) => table[Math.min(already, table.length - 1)];
function charAdvPoints(st, ch) {
  return (st.adv?.chars?.[ch] || 0) * 5 + (st.advPts?.chars?.[ch] || 0);
}
function skillAdvPoints(st, name) {
  return (totalSkillAdv(st)[name] || 0) * 5 + (st.advPts?.skills?.[name] || 0);
}
function nextCharAdvCost(st, ch, step = 5, career = true) {
  const bracket = Math.floor(charAdvPoints(st, ch) / 5);
  const base = step === 1 ? advCost(CHAR_XP_1, bracket) : advCost(CHAR_XP, bracket);
  return base * (career ? 1 : 2);
}
function nextSkillAdvCost(st, name, step = 5, career = true) {
  const bracket = Math.floor(skillAdvPoints(st, name) / 5);
  const base = step === 1 ? advCost(SKILL_XP_1, bracket) : advCost(SKILL_XP, bracket);
  return base * (career ? 1 : 2);
}
function partialAdvances(st) {
  const out = [];
  CHARS.forEach((ch) => {
    const pts = st.advPts?.chars?.[ch] || 0;
    if (pts > 0) out.push({ kind: "char", name: ch, pts, totalPts: charAdvPoints(st, ch), remaining: 5 - pts });
  });
  Object.entries(st.advPts?.skills || {}).forEach(([name, pts]) => {
    if (pts > 0) out.push({ kind: "skill", name, pts, totalPts: skillAdvPoints(st, name), remaining: 5 - pts });
  });
  return out;
}
function canReturnToFiveMode(st) {
  return partialAdvances(st).length === 0;
}
function applyCharAdvance(st, ch, step = 5) {
  st.adv = st.adv || { chars: {}, skills: {} };
  st.adv.chars = st.adv.chars || {};
  st.advPts = st.advPts || { chars: {}, skills: {} };
  st.advPts.chars = st.advPts.chars || {};
  if (step === 1) {
    const nextPts = (st.advPts.chars[ch] || 0) + 1;
    if (nextPts >= 5) {
      delete st.advPts.chars[ch];
      st.adv.chars[ch] = (st.adv.chars[ch] || 0) + 1;
      return { grantedTick: true, newTotalPts: charAdvPoints(st, ch) };
    }
    st.advPts.chars[ch] = nextPts;
    return { grantedTick: false, newTotalPts: charAdvPoints(st, ch) };
  }
  if ((st.advPts.chars[ch] || 0) > 0) return { blocked: true, grantedTick: false, newTotalPts: charAdvPoints(st, ch) };
  st.adv.chars[ch] = (st.adv.chars[ch] || 0) + 1;
  return { grantedTick: true, newTotalPts: charAdvPoints(st, ch) };
}
function applySkillAdvance(st, name, step = 5) {
  st.adv = st.adv || { chars: {}, skills: {} };
  st.adv.skills = st.adv.skills || {};
  st.advPts = st.advPts || { chars: {}, skills: {} };
  st.advPts.skills = st.advPts.skills || {};
  if (step === 1) {
    const nextPts = (st.advPts.skills[name] || 0) + 1;
    if (nextPts >= 5) {
      delete st.advPts.skills[name];
      st.adv.skills[name] = (st.adv.skills[name] || 0) + 1;
      return { grantedTick: true, newTotalPts: skillAdvPoints(st, name) };
    }
    st.advPts.skills[name] = nextPts;
    return { grantedTick: false, newTotalPts: skillAdvPoints(st, name) };
  }
  if ((st.advPts.skills[name] || 0) > 0) return { blocked: true, grantedTick: false, newTotalPts: skillAdvPoints(st, name) };
  st.adv.skills[name] = (st.adv.skills[name] || 0) + 1;
  return { grantedTick: true, newTotalPts: skillAdvPoints(st, name) };
}
const spellCost = (table, known) => table.find(([max]) => known < max + 1)[1];
function charAvailable(st, c) {
  const car = findCareer(st.career);
  const lvl = car && car.advance_scheme[c];
  return !!lvl && lvl <= st.careerLevel;
}
function careerTalentEntries(st) {
  const c = findCareer(st.career);
  if (!c) return [];
  const out = [];
  c.levels.slice(0, st.careerLevel).forEach((lv, li) => lv.talents.forEach((t) => out.push({ entry: t, level: li + 1 })));
  return out;
}
const ticksNeeded = (st) => LEVEL_TICKS[st.careerLevel + 1] || null;
const xpSpent = (st) => (st.xp?.log || []).reduce((a, e) => a + (Number.isFinite(+e?.cost) ? Math.trunc(+e.cost) : 0), 0);

/* ---------- magic ---------- */
function magicProfile(st, D) {
  const casters = ["Petty Magic", "Arcane Magic", "Chaos Magic", "Witch!"];
  const isCaster = casters.some((t) => hasTalent(st, t));
  const isPriest = hasTalent(st, "Bless") || hasTalent(st, "Invoke");
  const adv = (pred) => D.skills.some((s) => pred(s.name) && s.advPoints > 0);
  const casterReq = [
    ["Second Sight talent", hasTalent(st, "Second Sight")],
    ["Language (Magick) advance", adv((n) => n === "Language (Magick)")],
    ["Channelling advance (any wind)", adv((n) => skillBase(n) === "Channelling")],
    ["Petty Magic talent", hasTalent(st, "Petty Magic")],
  ];
  const priestReq = [["Bless (Deity) talent", hasTalent(st, "Bless")], ["Pray advance", adv((n) => n === "Pray")]];
  const arcane = allTalents(st).find((t) => ["Arcane Magic", "Chaos Magic"].includes(skillBase(t.name)));
  let lore = st.lore;
  const fixedLore = arcane && skillSpec(arcane.name) && !/any|lore/i.test(skillSpec(arcane.name)) ? skillSpec(arcane.name) : null;
  if (fixedLore) lore = fixedLore;
  const deityTalent = allTalents(st).find((t) => ["Bless", "Invoke"].includes(skillBase(t.name)));
  let deity = st.deity;
  if (deityTalent) { const sp = skillSpec(deityTalent.name); if (sp && DEITIES.includes(sp)) deity = sp; }
  return { isCaster, isPriest, casterReq, priestReq, arcane, lore, fixedLore, deity, hasBless: hasTalent(st, "Bless"), hasInvoke: hasTalent(st, "Invoke") };
}
const spellsOfLore = (lore) => DATA.spells.filter((s) => s.lore === lore);
const findSpell = (name) => DATA.spells.find((s) => s.name === name);
const findMiracle = (name) => DATA.miracles.find((m) => m.name === name);

/** Returns spells and miracles on `st` that the character is no longer eligible to cast. */
function invalidMagicItems(st) {
  if (!st) return { spells: [], miracles: [], clearLore: false, clearDeity: false };
  const D = derive(st);
  const M = magicProfile(st, D);
  const hasPetty = hasTalent(st, "Petty Magic");
  const hasWitch = hasTalent(st, "Witch!");
  const hasLoreCaster = !!(M.arcane || hasWitch);
  const spells = (Array.isArray(st.spells) ? st.spells : []).filter((name) => {
    const sp = findSpell(name);
    const isPetty = sp ? sp.lore === "Petty" : false;
    if (isPetty) return !hasPetty;
    if (!hasLoreCaster) return true;
    if (sp && sp.lore && sp.lore !== "Arcane" && !hasWitch && M.lore && sp.lore !== M.lore) return true;
    return false;
  });
  const miracles = (Array.isArray(st.miracles) ? st.miracles : []).filter((name) => {
    if (!M.hasInvoke) return true;
    const mir = findMiracle(name);
    if (M.deity && mir && mir.god && mir.god !== M.deity) return true;
    return false;
  });
  const clearLore = !hasLoreCaster && !!st.lore;
  const clearDeity = !M.isPriest && !!st.deity;
  return { spells, miracles, clearLore, clearDeity };
}

/** Removes any spells, miracles, lore, or deity the character no longer qualifies for. */
function pruneInvalidMagic(st) {
  const inv = invalidMagicItems(st);
  if (inv.spells.length && Array.isArray(st.spells)) {
    const drop = new Set(inv.spells);
    st.spells = st.spells.filter((n) => !drop.has(n));
  }
  if (inv.miracles.length && Array.isArray(st.miracles)) {
    const drop = new Set(inv.miracles);
    st.miracles = st.miracles.filter((n) => !drop.has(n));
  }
  if (inv.clearLore) st.lore = null;
  if (inv.clearDeity) st.deity = null;
  return inv;
}
