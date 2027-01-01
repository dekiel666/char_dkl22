const fs = require("fs");
const path = require("path");
const vm = require("vm");

const src = (f) => fs.readFileSync(path.join(__dirname, "src", f), "utf8");
const html = fs.readFileSync(path.join(__dirname, "Character_Creator.html"), "utf8");
const dataJson = html.match(/const DATA = (.*?);<\/script>/s)[1];
const ctx = { console, Math, JSON };
vm.createContext(ctx);
vm.runInContext(`const DATA = ${dataJson};\n${src("rules.js")}\n${src("engine.js")}\nthis.api = {DATA, SPECIES, SPECIES_ORDER, CHARS, CHAR_XP, SKILL_XP, CHAR_XP_1, SKILL_XP_1, careerFromRoll, parseChoice, newState, migrateState, isSafePortraitDataUrl, parseAmount, parseCoinsInput, invalidMagicItems, pruneInvalidMagic, groupTalentsByName, trappingCategory, gearForArmourSheet, derive, findCareer, findTalent, findSkill, parsePrice, fmtMoney, gearIndex, findGear, startingTrappings, speciesFromRoll, randomTalentFromRoll, doomingFromRoll, canAddCreationTalent, creationTalentDuplicateIssues, isCareerSkill, allTalents, hasTalent, xpSpent, containerCarryCapacity, isMountOrVehicle, allowedStorageLocationsForItem, computeEncumbrance, charAdvPoints, skillAdvPoints, nextCharAdvCost, nextSkillAdvCost, partialAdvances, canReturnToFiveMode, applyCharAdvance, applySkillAdvance, magicProfile};`, ctx);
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

// P3-5h: Talent & skill extraction bleed / typo fixes
const ssTal = A.findTalent("Second Sight");
check(ssTal && !/percieve/i.test(ssTal.desc) && /perceive/i.test(ssTal.desc), "Second Sight desc typo fixed");
const aaTal = A.findTalent("Animal Affinity");
check(aaTal && !/Specialisations:|clandestine markings/i.test(aaTal.desc) && /wild animals will not ordinarily attack you\./i.test(aaTal.desc), "Animal Affinity desc cleaned of Secret Signs bleed");
const ssSk = A.findSkill("Secret Signs");
check(ssSk && /^You have been taught how to use clandestine markings/i.test(ssSk.desc), "Secret Signs desc restored with opening sentence");
const playSk = A.findSkill("Play");
check(playSk && !/choose your initial Talents/i.test(playSk.desc), "Play desc cleaned of Talents header bleed");
const blessTal = A.findTalent("Bless");
check(blessTal && /Witch! Talents\.$/.test(blessTal.desc), "Bless desc ends with 'Witch! Talents.'");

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

// Feedback #4: Saddlebags assigned to Horse (nested container on mount)
check(A.isMountOrVehicle("Riding Horse"), "Riding Horse recognized as mount/vehicle");
check(!A.isMountOrVehicle("Saddlebags"), "Saddlebags is portable container, not mount");
const horseSt = A.migrateState(Object.assign(A.newState(), {
  species: "human", career: "Soldier",
  inventory: [
    { name: "Riding Horse", price: 0, enc: "–", loot: true },
    { name: "Saddlebags", price: 0, enc: "4", loot: true },
    { name: "Rope", price: 0, enc: "1", loot: true },
  ],
  itemLoc: { "buy:1": "Riding Horse", "buy:2": "Saddlebags" },
}));
const sbOpts = A.allowedStorageLocationsForItem(horseSt, { name: "Saddlebags", key: "buy:1" });
check(sbOpts.includes("Riding Horse"), `Saddlebags allowed locs should include Riding Horse, got ${JSON.stringify(sbOpts)}`);
const horseEnc = A.computeEncumbrance(horseSt);
const sbCont = horseEnc.containers.find((c) => c.label === "Saddlebags");
const hrCont = horseEnc.containers.find((c) => c.label === "Riding Horse");
check(sbCont && sbCont.mountedOn === "Riding Horse" && sbCont.used === 1, `Saddlebags mounted state invalid: ${JSON.stringify(sbCont)}`);
check(hrCont && hrCont.used === 5, `Riding Horse should carry Saddlebags(4)+Rope(1)=5 Enc, got ${hrCont?.used}`);
const unmountedSt = Object.assign({}, horseSt, { itemLoc: { "buy:1": "Carried", "buy:2": "Saddlebags" } });
const unmountedEnc = A.computeEncumbrance(unmountedSt);
check(unmountedEnc.personTotal - horseEnc.personTotal === 4, `Mounting Saddlebags on Riding Horse should reduce person Enc by 4 (unmounted=${unmountedEnc.personTotal}, mounted=${horseEnc.personTotal})`);

// Coach Horn must resolve to Instrument (MISCELLANEOUS TRAPPINGS), NOT Coach (ANIMALS AND VEHICLES)
const coachHorn = A.findGear("Coach Horn");
check(coachHorn && coachHorn.name === "Instrument" && coachHorn.table === "MISCELLANEOUS TRAPPINGS", `Coach Horn should match Instrument [MISCELLANEOUS TRAPPINGS], got ${coachHorn ? coachHorn.name + "[" + coachHorn.table + "]" : "null"}`);
check(A.findGear("Coach Horn", "ANIMALS AND VEHICLES") === undefined, "Coach Horn must not match ANIMALS AND VEHICLES table");
check(A.containerCarryCapacity("Coach Horn") === null, `Coach Horn should not be a container, got carries=${A.containerCarryCapacity("Coach Horn")}`);
check(!A.isMountOrVehicle("Coach Horn"), "Coach Horn must not be treated as a mount/vehicle");
check(A.trappingCategory(horseSt, { name: "Coach Horn", key: "start:0" }) === "Misc", "Coach Horn trappingCategory should be Misc");
const musInst = A.findGear("Musical Instrument");
check(musInst && musInst.name === "Instrument" && musInst.table === "MISCELLANEOUS TRAPPINGS", "Musical Instrument should match Instrument");
check(A.findGear("Coach")?.table === "ANIMALS AND VEHICLES" && A.isMountOrVehicle("Coach"), "Coach should remain a vehicle in ANIMALS AND VEHICLES");
check(A.findGear("Coach and Footman")?.name === "Coach" && A.isMountOrVehicle("Coach and Footman"), "Coach and Footman should still match Coach");

// Appendix II — Individual Characteristic & Skill Advances (+1)
check(A.CHAR_XP_1.length === 15 && A.SKILL_XP_1.length === 15, "Appendix II tables have 15 brackets");
for (let i = 0; i < 15; i++) {
  check(A.CHAR_XP_1[i] * 5 === A.CHAR_XP[i], `CHAR_XP_1[${i}] (${A.CHAR_XP_1[i]}) * 5 === CHAR_XP[${i}] (${A.CHAR_XP[i]})`);
  check(A.SKILL_XP_1[i] * 5 === A.SKILL_XP[i], `SKILL_XP_1[${i}] (${A.SKILL_XP_1[i]}) * 5 === SKILL_XP[${i}] (${A.SKILL_XP[i]})`);
}
const indSt = A.migrateState(Object.assign(A.newState(), {
  species: "human", career: "Soldier", charMethod: "A",
  rollsA: [10, 10, 10, 10, 10, 10, 10, 10, 10, 10],
  speciesSkills: [{ opt: "Melee (Basic)", name: "Melee (Basic)" }],
}));
check(A.canReturnToFiveMode(indSt), "fresh character can use +5 mode");
check(A.nextCharAdvCost(indSt, "WS", 1, true) === 25, "WS +1 (1..5) costs 25 XP");
check(A.nextCharAdvCost(indSt, "Int", 1, false) === 50, "non-career +1 (1..5) costs 50 XP (x2)");
check(A.nextSkillAdvCost(indSt, "Melee (Basic)", 1, true) === 15, "Melee (Basic) at +5 creation adv -> +1 (6..10) costs 15 XP");
for (let step = 1; step <= 4; step++) {
  const r = A.applyCharAdvance(indSt, "WS", 1);
  check(!r.grantedTick && r.newTotalPts === step, `WS +1 #${step} should not grant tick, totalPts=${r.newTotalPts}`);
}
check(!A.canReturnToFiveMode(indSt) && A.partialAdvances(indSt).length === 1, "partial WS blocks returning to +5 mode");
check(A.applyCharAdvance(indSt, "WS", 5).blocked === true, "cannot apply +5 on partial WS");
const dPart = A.derive(indSt);
check(dPart.chars.WS.advPoints === 4 && dPart.chars.WS.current === 34, `derived WS should be 34 (+4), got ${dPart.chars.WS.current}`);
const r5 = A.applyCharAdvance(indSt, "WS", 1);
check(r5.grantedTick && r5.newTotalPts === 5 && indSt.adv.chars.WS === 1 && !indSt.advPts.chars.WS, "5th WS +1 rolls over into adv=1 and grants tick");
check(A.canReturnToFiveMode(indSt), "after reaching +5, can return to +5 mode");
check(A.nextCharAdvCost(indSt, "WS", 1, true) === 35, "WS +1 (6..10) now costs 35 XP");
// Skill +1 on Advanced skill with 0 prior advances makes it appear as trained in derive()
const sk1 = A.applySkillAdvance(indSt, "Heal", 1);
check(!sk1.grantedTick && sk1.newTotalPts === 1, "Heal +1 -> 1 pt, no tick");
const healRow = A.derive(indSt).skills.find((s) => s.name === "Heal");
check(healRow && healRow.advPoints === 1 && healRow.value === 31, `Heal +1 should appear with value 31, got ${JSON.stringify(healRow)}`);
// migrateState normalizes advPts >= 5 into adv
const overPts = A.migrateState(Object.assign(A.newState(), { adv: { chars: { WS: 1 }, skills: {} }, advPts: { chars: { WS: 7 }, skills: { Swim: 10 } } }));
check(overPts.adv.chars.WS === 2 && overPts.advPts.chars.WS === 2, "migrateState rolls over advPts.chars >= 5");
check(overPts.adv.skills.Swim === 2 && !overPts.advPts.skills.Swim, "migrateState rolls over exact multiple of 5 in advPts.skills");

console.log(fails ? `${fails} FAILURES` : "ALL CHECKS PASSED");
process.exit(fails ? 1 : 0);
