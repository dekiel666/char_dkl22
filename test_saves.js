// Load saved character JSON files through the built app: node test_saves.js <file.json> [...]
const fs = require("fs");
const path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");

const html = fs.readFileSync(path.join(__dirname, "Character_Creator.html"), "utf8");
const files = process.argv.slice(2);
if (!files.length) { console.error("usage: node test_saves.js <file.json> [...]"); process.exit(2); }

const STEPS = ["species", "career", "chars", "skills", "talents", "magic", "gear", "background", "sheet", "advance", "modifiers"];
let failed = 0;

for (const file of files) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(e.message));
  const dom = new JSDOM(html, {
    runScripts: "dangerously", url: "http://localhost/", virtualConsole: vc, pretendToBeVisual: true,
    beforeParse(w) {
      w.localStorage.setItem("dkl-role-v1", "player");
      w.alert = (m) => errors.push("alert: " + m);
      w.confirm = () => true;
      w.print = () => {};
      w.scrollTo = () => {};
    },
  });
  const w = dom.window;
  const text = fs.readFileSync(file, "utf8");
  try {
    w.eval(`S = Object.assign(newState(), JSON.parse(${JSON.stringify(text)})); migrateState(S);`);
    const before = w.eval("JSON.stringify(derive(S))");
    for (const k of STEPS) {
      w.document.querySelector(`#nav [data-act=go][data-arg="${k}"]`).click();
      if (!w.document.getElementById("main").innerHTML.trim()) errors.push(`empty view: ${k}`);
    }
    w.eval(`S = Object.assign(newState(), JSON.parse(JSON.stringify(S))); migrateState(S);`);
    if (w.eval("JSON.stringify(derive(S))") !== before) errors.push("save/reload changed derived stats");
    const D = w.eval("derive(S)");
    console.log(`${errors.length ? "FAIL" : "ok  "} ${path.basename(file)} — ${w.eval("S.name") || "(no name)"}, Fate ${D.fate}, Fortune ${D.fortune}`);
  } catch (e) {
    errors.push(String(e && e.message || e));
  }
  if (errors.length) { failed++; errors.slice(0, 5).forEach((e) => console.log("     " + e)); }
  w.close();
}
process.exit(failed ? 1 : 0);
