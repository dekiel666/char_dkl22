// Checks Market "Loot": free, labelled Looted, discard/restore keep it free: node scripts/check_loot.js
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const html = fs.readFileSync(path.join(__dirname, "..", "Character_Creator.html"), "utf8");
const dom = new JSDOM(html, { runScripts: "dangerously", url: "http://localhost/", pretendToBeVisual: true,
  beforeParse(w) { w.alert = () => {}; w.confirm = () => true; w.scrollTo = () => {}; } });
const w = dom.window;
const out = w.eval(`(() => {
  S = newState(); S.species = "human"; S.career = findCareer("Boatman").name; S.wealth = { pennies: 240, text: "1 GC" };
  const gi = gearIndex().findIndex((g) => g.name === "Hand Weapon");
  const before = purseTotal(S);
  ACTIONS.lootItem(String(gi));
  const row = inventoryItems(S).find((it) => it.kind === "buy");
  const afterLoot = purseTotal(S);
  discardGearByKey(S, row.key);
  const afterDiscard = purseTotal(S);
  restoreDiscardedGear(S, S.discardedLog.length - 1);
  const restored = inventoryItems(S).find((it) => it.kind === "buy");
  return { before, afterLoot, afterDiscard, afterRestore: purseTotal(S), source: row.source, restoredSource: restored && restored.source };
})()`);
const ok = out.before === out.afterLoot && out.afterLoot === out.afterDiscard && out.afterDiscard === out.afterRestore
  && out.source === "Looted" && out.restoredSource === "Looted";
console.log(ok ? "loot: ok" : "loot: FAIL", JSON.stringify(out));
process.exit(ok ? 0 : 1);
