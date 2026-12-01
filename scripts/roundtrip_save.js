// Compare a save file before and after load + save in the built app: node scripts/roundtrip_save.js <file.json>
const fs = require("fs");
const path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");

const file = process.argv[2];
const html = fs.readFileSync(path.join(__dirname, "..", "Character_Creator.html"), "utf8");
const raw = JSON.parse(fs.readFileSync(file, "utf8"));
const dom = new JSDOM(html, { runScripts: "dangerously", url: "http://localhost/", virtualConsole: new VirtualConsole(), pretendToBeVisual: true,
  beforeParse(w) { w.alert = () => {}; w.confirm = () => true; w.scrollTo = () => {}; } });
const w = dom.window;
const known = new Set(Object.keys(w.eval("newState()")));
w.eval(`S = Object.assign(newState(), ${JSON.stringify(raw)}); migrateState(S);`);
const out = JSON.parse(w.eval("JSON.stringify(S)"));
const keys = Object.keys(raw).filter((k) => !k.startsWith("_"));
console.log("unknown to newState:", keys.filter((k) => !known.has(k)).join(", ") || "none");
const dropped = keys.filter((k) => !(k in out));
const changed = keys.filter((k) => k in out && JSON.stringify(raw[k]) !== JSON.stringify(out[k]));
console.log("dropped:", dropped.join(", ") || "none");
for (const k of changed) console.log(`changed ${k}:`, JSON.stringify(raw[k]).slice(0, 200), "->", JSON.stringify(out[k]).slice(0, 200));
if (!changed.length) console.log("changed: none");
const added = Object.keys(out).filter((k) => !k.startsWith("_") && !(k in raw));
console.log("added defaults:", added.join(", ") || "none");
