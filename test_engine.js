const fs = require("fs");
const path = require("path");
const vm = require("vm");

const src = (f) => fs.readFileSync(path.join(__dirname, "src", f), "utf8");
const html = fs.readFileSync(path.join(__dirname, "Character_Creator.html"), "utf8");
const dataJson = html.match(/const DATA = (.*?);<\/script>/s)[1];
const ctx = { console, Math, JSON };
vm.createContext(ctx);
vm.runInContext(`const DATA = ${dataJson};\n${src("rules.js")}\n${src("engine.js")}\nthis.api = {DATA, SPECIES, SPECIES_ORDER, CHARS, careerFromRoll, parseChoice, newState, migrateState, isSafePortraitDataUrl, parseAmount, parseCoinsInput, invalidMagicItems, pruneInvalidMagic, groupTalentsByName, trappingCategory, gearForArmourSheet, derive, findCareer, findTalent, findSkill, parsePrice, fmtMoney, gearIndex, findGear, startingTrappings, speciesFromRoll, randomTalentFromRoll, doomingFromRoll, canAddCreationTalent, creationTalentDuplicateIssues, isCareerSkill, allTalents, hasTalent, xpSpent, rollD100Test};`, ctx);
const A = ctx.api;
let fails = 0;
const check = (cond, msg) => { if (!cond) { fails++; console.log("FAIL", msg); } };

for (const sid of A.SPECIES_ORDER) {
  for (let r = 1; r <= 100; r++) {
    const name = A.careerFromRoll(sid, r);
    check(name, `${sid} roll ${r} has no career`);
    const c = name && A.findCareer(name);
    check(c, `${sid} roll ${r} → ${name} not found`);
    if (c) check(c.species.includes(A.SPECIES[sid].short), `${name} not listed for ${sid}`);
  }
}
for (let r = 1; r <= 100; r++) {
  check(A.speciesFromRoll(r), `species roll ${r}`);
  check(A.randomTalentFromRoll(r), `talent roll ${r}`);
  check(A.doomingFromRoll(r), `dooming roll ${r}`);
}

let unresolved = 0;
for (const c of A.DATA.careers) for (const l of c.levels) for (const e of [...l.skills, ...l.talents, ...l.trappings]) {
  const ch = A.parseChoice(e);
  if (!ch.fixed && !ch.options && !ch.any) unresolved++;
}
check(unresolved === 0, `${unresolved} unparseable entries`);
console.log("sample choices:", JSON.stringify(A.parseChoice("Language (Classical, Guilder, or Thieves Tongue)")),
  JSON.stringify(A.parseChoice("Lore (Any One)")).slice(0, 80), JSON.stringify(A.parseChoice("Read/Write or Relentless")));

check(A.parsePrice("1 GC 2/6") === 240 + 30, "price 1 GC 2/6");
check(A.parsePrice("16/–") === 192, "price 16/–");
check(A.parsePrice("4d") === 4, "price 4d");
check(A.parsePrice("–") === null, "price –");
check(A.fmtMoney(270) === "1 GC 2s 6d", `fmt ${A.fmtMoney(270)}`);

// Sebastien, Human Boatman (rulebook page 24 example)
const S = A.newState();
Object.assign(S, { species: "human", speciesMode: "choose", career: "Boatman", careerMode: "choose", charMethod: "A",
  rollsA: [16, 13, 12, 16, 4, 12, 11, 22, 13, 20] });
S.randomTalents = [{ name: "Acute Sense (Sight)" }, { name: "Attractive" }, { name: "Briber" }, { name: "Savvy" }];
S.careerTalent = "Strong Back";
S.adv.chars.T = 1;
const D = A.derive(S);
console.log("Sebastien chars:", A.CHARS.map((c) => `${c}${D.chars[c].current}`).join(" "));
console.log("wounds", D.wounds, "move", D.move, "enc", D.enc, "fate", D.fate, "fortune", D.fortune, "status", D.status);
check(D.wounds === 14, `wounds ${D.wounds} (expected 14)`);
check(D.move === 4, "move 4");
check(D.chars.Int.current === 47, `Int with Savvy ${D.chars.Int.current} (expected 47)`);
check(D.enc === 8, `enc ${D.enc} (expected 8 with Strong Back)`);
check(D.status === "Brass 3", `status ${D.status}`);
const dup = A.newState();
Object.assign(dup, { species: "human", career: "Soldier", careerTalent: "Warrior Born" });
dup.randomTalents = [{ name: "Warrior Born" }];
check(A.creationTalentDuplicateIssues(dup).length > 0, "Warrior Born duplicate flagged");
check(!A.canAddCreationTalent(dup, "Warrior Born", { skipRandomIndex: 1 }), "cannot add third WB slot");
const stack = A.newState();
Object.assign(stack, { species: "human", career: "Boatman", careerTalent: "Strong Back" });
check(A.canAddCreationTalent(stack, "Strong Back", { skipCareer: true }), "Strong Back second allowed");
stack.randomTalents = [{ name: "Strong Back" }];
check(!A.canAddCreationTalent(stack, "Strong Back"), "Strong Back capped at 2");
const art = A.newState();
Object.assign(art, { species: "human", career: "Boatman", careerTalent: "Strong Back" });
art.boughtTalents = ["Artistic (Poetry)"];
check(A.isCareerSkill(art, "Art"), "Artistic grants Art as career skill");
console.log("starting trappings:", A.startingTrappings(S).map((t) => t.name).join(", "));
const missingGear = A.startingTrappings(S).filter((t) => !A.findGear(t.name)).map((t) => t.name);
console.log("trappings without shop entry:", missingGear.join(", "));

const allTrap = new Set();
A.DATA.careers.forEach((c) => c.levels[0].trappings.forEach((t) => allTrap.add(t)));
const notFound = [...allTrap].filter((t) => A.parseChoice(t).fixed && !A.findGear(t));
console.log(`level-1 trappings not in shop (${notFound.length}/${allTrap.size}):`, notFound.slice(0, 40).join("; "));

// P0-2: parseAmount & parseCoinsInput matrix
check(A.parseAmount("10", { min: 1, max: 100 }).ok && A.parseAmount("10", { min: 1, max: 100 }).value === 10, "parseAmount valid int");
check(!A.parseAmount("-3", { min: 1 }).ok, "parseAmount rejects negative");
check(!A.parseAmount("25.5", { min: 1, integer: true }).ok, "parseAmount rejects decimal");
check(!A.parseAmount("9999999", { min: 1, max: 100000 }).ok, "parseAmount rejects > max");
check(!A.parseAmount("abc", { min: 1 }).ok, "parseAmount rejects NaN");
check(A.parseAmount("-5", { min: -200, max: 200, integer: true }).value === -5, "parseAmount allows negative mod");
check(!A.parseCoinsInput("0", "2.5", "0").ok, "parseCoinsInput rejects fractional shillings");
check(!A.parseCoinsInput("-1", "0", "0").ok, "parseCoinsInput rejects negative GC");
check(A.parseCoinsInput("1", "2", "6").pennies === 270, "parseCoinsInput computes pennies");

// P0-5: Every market gear item must have a non-empty name
const emptyGearItems = A.gearIndex().filter((g) => !g.name || !g.name.trim());
check(emptyGearItems.length === 0, `empty gear names found: ${emptyGearItems.length}`);
check(A.gearIndex()[27]?.name === "War Hammer", `expected gear[27] === 'War Hammer', got '${A.gearIndex()[27]?.name}'`);

// P0-4: invalidMagicItems & pruneInvalidMagic
const wizSt = A.migrateState(Object.assign(A.newState(), {
  species: "human",
  career: "Wizard",
  careerTalent: "Petty Magic",
  careerTalentEntry: "Petty Magic",
  spells: ["Dart", "Light", "Magic Flame"],
}));
check(A.invalidMagicItems(wizSt).spells.length === 0, "wizard with Petty Magic keeps petty spells");
wizSt.career = "Soldier";
wizSt.careerTalent = "Strike Mighty Blow";
wizSt.careerTalentEntry = "Strike Mighty Blow";
const invMag = A.invalidMagicItems(wizSt);
check(invMag.spells.length === 3, `expected 3 invalid petty spells after leaving Wizard, got ${invMag.spells.length}`);
A.pruneInvalidMagic(wizSt);
check(wizSt.spells.length === 0, "pruneInvalidMagic removes all invalid petty spells");

// P1-1: groupTalentsByName
const groupedT = A.groupTalentsByName([
  { name: "Strong Back", source: "Career" },
  { name: "Hardy", source: "Species" },
  { name: "Strong Back", source: "XP" },
]);
check(groupedT.length === 2 && groupedT[0].name === "Strong Back" && groupedT[0].count === 2 && groupedT[1].count === 1, "groupTalentsByName merges duplicate talents with rank count");

// P1-2: Armour bonus/career trapping aliases resolve to ARMOUR
for (const armName of ["Breastplate", "Leather Breastplate", "Helmet", "Leather Skullcap", "Sleeved Mail Shirt", "Plate Armour"]) {
  const g = A.findGear(armName);
  check(g && g.table === "ARMOUR" && parseInt(g.ap, 10) > 0, `expected '${armName}' -> ARMOUR with AP, got ${g ? g.name + "[" + g.table + "]" : "null"}`);
}

// P3-5h: Second Sight spelling fix
const ssTal = A.findTalent("Second Sight");
check(ssTal && !/percieve/i.test(ssTal.desc) && /perceive/i.test(ssTal.desc), "Second Sight desc typo fixed");

// Security & state migration checks
check(!A.isSafePortraitDataUrl('data:image/png;base64," onerror="alert(1)'), "rejects attribute-injection portrait");
check(!A.isSafePortraitDataUrl("data:image/svg+xml;base64,PHN2Zy8+"), "rejects SVG portrait");
check(A.isSafePortraitDataUrl("data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA=="), "accepts valid JPEG portrait");
const evil = A.migrateState(Object.assign(A.newState(), {
  portrait: 'data:image/png;base64," onerror="alert(1)',
  shareId: 'shr_bad"><script>',
  ticks: "<img src=x onerror=alert(1)>",
  dooming: { text: "Doom", roll: "<img src=x>" },
  charOther: { WS: "<script>1</script>", T: 5 },
  xp: { total: "<img src=x>", log: [{ label: "ok", award: "<img src=x onerror=alert(1)>", cost: "<b>10</b>" }, { label: "real", award: 50, cost: 0 }] },
}));
check(evil && evil.portrait === "", "migrateState clears malicious portrait and returns state");
check(evil.shareId === "", "migrateState clears malicious shareId");
check(evil.ticks === 0, "migrateState coerces ticks to int");
check(evil.dooming.roll === null, "migrateState coerces dooming.roll");
check(evil.charOther.WS === undefined && evil.charOther.T === 5, "migrateState strips non-numeric charOther");
check(evil.xp.total === 0, "migrateState coerces xp.total");
check(evil.xp.log[0].award === undefined && evil.xp.log[0].cost === 0 && evil.xp.log[1].award === 50, "migrateState coerces xp.log award/cost");
check(A.xpSpent(evil) === 0, "xpSpent returns numeric total");

// P3-14: rollD100Test WFRP 5e SL, auto-pass/fail, crit/fumble
const rOk = A.rollD100Test("Melee (Basic)", 48, 23);
check(rOk.sl === 2 && rOk.success && !rOk.crit && !rOk.fumble && rOk.verdict === "Success", `rollD100Test normal success: ${JSON.stringify(rOk)}`);
const rFail = A.rollD100Test("Melee (Basic)", 48, 67);
check(rFail.sl === -2 && !rFail.success && !rFail.crit && !rFail.fumble && rFail.verdict === "Failure", `rollD100Test normal fail: ${JSON.stringify(rFail)}`);
const rCrit = A.rollD100Test("Melee (Basic)", 48, 22);
check(rCrit.sl === 2 && rCrit.success && rCrit.crit && !rCrit.fumble && rCrit.verdict === "Critical!", `rollD100Test crit double: ${JSON.stringify(rCrit)}`);
const rFum = A.rollD100Test("Melee (Basic)", 48, 77);
check(rFum.sl === -3 && !rFum.success && !rFum.crit && rFum.fumble && rFum.verdict === "Fumble!", `rollD100Test fumble double: ${JSON.stringify(rFum)}`);
const rAutoPass = A.rollD100Test("Hard Test", 3, 5);
check(rAutoPass.success && !rAutoPass.fumble, `rollD100Test 01-05 auto-pass: ${JSON.stringify(rAutoPass)}`);
const rAutoFail = A.rollD100Test("Easy Test", 99, 96);
check(!rAutoFail.success && !rAutoFail.crit, `rollD100Test 96-100 auto-fail: ${JSON.stringify(rAutoFail)}`);
const rHundred = A.rollD100Test("Easy Test", 99, 100);
check(!rHundred.success && rHundred.fumble && rHundred.verdict === "Fumble!", `rollD100Test 100 fumble: ${JSON.stringify(rHundred)}`);

console.log(fails ? `${fails} FAILURES` : "ALL CHECKS PASSED");
process.exit(fails ? 1 : 0);
