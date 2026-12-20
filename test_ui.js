// Headless end-to-end test of the built HTML using jsdom: node test_ui.js
// Runs all career×species combinations + random rolls + security/feature checks across parallel workers.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");
const { JSDOM, VirtualConsole } = require("jsdom");

const html = fs.readFileSync(path.join(__dirname, "Character_Creator.html"), "utf8")
  .replace(/<style>[\s\S]*?<\/style>/, "<style></style>");

function boot({ role = "player", url = "http://localhost/", mockFetch = null } = {}) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(e.message));
  vc.on("error", (e) => errors.push(String(e)));
  const dom = new JSDOM(html, {
    runScripts: "dangerously", url, virtualConsole: vc, pretendToBeVisual: true,
    beforeParse(w) {
      if (role) w.localStorage.setItem("dkl-role-v1", role);
      if (mockFetch) w.fetch = mockFetch;
      w.alert = (m) => errors.push("alert: " + m);
      w.confirm = () => true;
      w.print = () => {};
      w.scrollTo = () => {};
      w.URL.createObjectURL = () => "blob:x";
      w.URL.revokeObjectURL = () => {};
      w.addEventListener("error", (e) => errors.push(e.message));
    },
  });
  return { dom, w: dom.window, d: dom.window.document, errors };
}

function resetCtx(ctx) {
  ctx.errors.length = 0;
  ctx.w.eval(`
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("dkl-role-v1", "player");
    appRole = "player";
    sharedView = { shareId: "", loading: false, error: "", record: null };
    S = newState();
    step = "species";
    undoStack.length = 0;
    navShowCompleted = false;
    shopFilter = { q: "", table: "", cat: "All", all: false, tab: "market", affordable: false, customOpen: false, cashMode: "add", noteKey: "", restoreSel: {}, restoreReason: "" };
    careerFilter = { cls: "All", q: "" };
    sheetUi = { mobileTab: "combat", skillQ: "", trainedOnly: false };
    lookupFilter = { q: "", type: "all", ownedOnly: false, open: false };
    liveUi = { condTip: null, showCritForm: false, showPurseForm: false };
    charAssignUi = { pickIdx: null, swapCh: null };
    pendingImport = null;
    render();
  `);
  return ctx;
}

function make(ctx) {
  const { w, d } = ctx;
  const q = (s) => d.querySelector(s);
  const qa = (s) => [...d.querySelectorAll(s)];
  const click = (s) => { const el = typeof s === "string" ? q(s) : s; if (!el) throw new Error("missing " + s); el.click(); };
  const change = (el, v) => { el.value = v; el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const go = (k) => click(`#nav [data-act=go][data-arg="${k}"]`);
  const issues = (k) => w.eval(`issues(S, ${JSON.stringify(k)})`);
  const S = () => w.eval("S");
  function resolveAll() {
    for (let guard = 0; guard < 60; guard++) {
      const sel = qa("main select[data-bind]").find((s) => !s.disabled && !s.value && [...s.options].some((o) => o.value)
        && !/^_(newCareer|newSpell|newMiracle)/.test(s.dataset.bind));
      if (sel) { change(sel, [...sel.options].find((o) => o.value).value); continue; }
      const inp = qa("main input.spec").find((i) => !i.value);
      if (inp) {
        const dl = inp.getAttribute("list") && d.getElementById(inp.getAttribute("list"));
        const v = dl && dl.options.length ? dl.options[0].value : "Test";
        change(inp, v);
        continue;
      }
      return;
    }
    throw new Error("resolveAll did not converge");
  }
  function clickWhile(selector, done, max = 40) {
    for (let i = 0; i < max && !done(); i++) {
      const b = qa(selector).find((x) => !x.disabled);
      if (!b) return;
      b.click();
    }
  }
  return { q, qa, click, change, go, issues, S, resolveAll, clickWhile };
}

function runCharacterJob(ctx, job, failures) {
  let { species, career, opts = {} } = job;
  resetCtx(ctx);
  const t = make(ctx);
  const tag = `${species}/${career}${opts.label ? " " + opts.label : ""}`;
  const fail = (m) => failures.push(`${tag}: ${m}`);
  try {
    if (opts.rollSpecies) { t.click("[data-act=rollSpecies]"); t.click("[data-act=keepSpecies]"); }
    else t.click(`[data-act=chooseSpecies][data-arg="${species}"]`);
    species = t.S().species;

    t.go("career");
    if (opts.rollCareer) {
      t.click("[data-act=rollCareer]");
      if (opts.rollCareer === "three") { t.click("[data-act=rollCareer2]"); t.click("[data-act=pickCareerRoll][data-arg='2']"); }
      else t.click("[data-act=keepCareer]");
    } else {
      t.change(t.q("select[data-act-change=chooseCareer]"), career);
    }
    career = t.S().career;
    t.clickWhile("[data-act=toggleL2]:not(:checked)", () => !t.issues("career").length);
    if (t.issues("career").length) fail("career issues: " + t.issues("career"));

    t.go("chars");
    t.click("[data-act=rollChars]");
    const method = opts.method || "A";
    if (method !== "A") t.click(`[data-act=charMethod][data-arg=${method}]`);
    if (method === "C") t.click("[data-act=rollCharsC]");
    if (method === "B") { const s = t.q("select[data-act-change=assignRoll]"); if (s) t.change(s, "3"); }
    t.clickWhile("[data-act=charBonus][data-arg$='|1']", () => !t.issues("chars").length);
    if (t.issues("chars").length) fail("chars issues: " + t.issues("chars"));

    t.go("skills");
    t.clickWhile("[data-act=toggleSpeciesSkill]:not(:checked)", () => t.S().speciesSkills.length >= 5);
    t.resolveAll();
    for (const pre of ["Pray|", "Channelling", "Language (Magick)|"]) {
      const b = t.qa(`[data-act=careerAdv][data-arg^="${pre}"][data-arg$='|1']`).find((x) => !x.disabled);
      if (b) t.click(b);
    }
    t.clickWhile("[data-act=careerAdv][data-arg$='|1']", () => Object.values(t.S().careerAdv).reduce((a, b) => a + b, 0) >= 8, 20);
    t.resolveAll();
    if (t.issues("skills").length) fail("skills issues: " + t.issues("skills"));

    t.go("talents");
    const groups = new Set(t.qa("[data-act=speciesTalent]").map((r) => r.name));
    groups.forEach((g) => t.click(t.q(`[data-act=speciesTalent][name="${g}"]`)));
    t.clickWhile("[data-act=rollRandomTalent]", () => false, 10);
    if (t.q("[data-act=rollDooming]")) t.click("[data-act=rollDooming]");
    const cTals = t.qa("[data-act=careerTalent]");
    const allowedTals = cTals.filter((el) => ctx.w.eval(`canAddCreationTalent(S, ${JSON.stringify(el.dataset.arg || "")}, { skipCareer: true })`));
    t.click(allowedTals[opts.talentIdx || 0] || allowedTals[0] || cTals[0]);
    t.resolveAll();
    if (t.q("[data-act=rollDooming]")) t.click("[data-act=rollDooming]");
    if (t.q("[data-act=rollWealth]")) t.click("[data-act=rollWealth]");
    if (t.issues("talents").length) fail("talents issues: " + t.issues("talents") + " " + JSON.stringify(t.S().randomTalents));

    t.go("magic");
    t.resolveAll();
    const sp = t.qa("[data-act=toggleSpell]").slice(0, 2);
    sp.forEach(() => { const el = t.qa("[data-act=toggleSpell]:not(:checked)")[0]; if (el) t.click(el); });
    const mi = t.qa("[data-act=toggleMiracle]:not(:checked)")[0]; if (mi) t.click(mi);

    t.go("gear");
    const buy = t.qa("[data-act=buyItem]").find((b) => !b.disabled);
    if (buy) t.click(buy);
    const ownedTab = t.q('[data-act=shopTab][data-arg="owned"]');
    if (ownedTab) t.click(ownedTab);

    t.go("appearance");
    if (t.q("[data-act=randomName]")) t.click("[data-act=randomName]");
    ["rollAge", "rollHeight", "rollEyes", "rollHair"].forEach((a) => t.q(`[data-act=${a}]`) && t.click(`[data-act=${a}]`));
    const appNm = t.q("main [data-bind=name]");
    if (appNm && !appNm.value) { appNm.value = "Test Name"; appNm.dispatchEvent(new ctx.w.Event("change", { bubbles: true })); }

    t.go("background");
    const nm = t.q("main [data-bind=name]");
    if (nm && !nm.value) { nm.value = "Test Name"; nm.dispatchEvent(new ctx.w.Event("change", { bubbles: true })); }
    const amb = t.q("[data-bind=ambition]");
    if (amb) { amb.value = "Get rich"; amb.dispatchEvent(new ctx.w.Event("change", { bubbles: true })); }
    else fail("no ambition field");

    for (const k of ["species", "appearance", "career", "chars", "skills", "talents", "magic", "background"]) {
      const is = t.issues(k);
      if (is.length) fail(`${k} still has issues: ${is.join(" | ")}`);
    }

    t.go("sheet");
    const sheet = t.q("main").textContent;
    if (!sheet.includes(career)) fail("sheet lacks career name");
    if (/undefined|NaN|\[object Object\]/.test(sheet)) fail("sheet contains undefined/NaN: " + (sheet.match(/.{40}(undefined|NaN|\[object Object\]).{20}/) || [""])[0]);
    t.click("[data-act=print]");

    t.go("advance");
    t.q("#xpAdd").value = "2000";
    t.click("[data-act=addXp]");
    t.clickWhile("[data-act=buyChar]", () => false, 3);
    t.clickWhile("[data-act=buySkill]", () => false, 3);
    t.resolveAll();
    const bt = t.qa("[data-act=buyTalent]").find((b) => !b.disabled); if (bt) t.click(bt);
    t.clickWhile("[data-act=tick]", () => t.S().ticks >= 10, 12);
    const adv = t.q("[data-act=advanceCareer]"); if (adv && !adv.disabled) t.click(adv);
    if (t.S().careerLevel !== 2) fail("did not advance career level (ticks " + t.S().ticks + ")");
    t.click("[data-act=undo]");
    const nc = t.q("select[data-bind=_newCareer]");
    if (nc && nc.options.length > 1) { t.change(nc, nc.options[1].value); t.click("[data-act=changeCareer]"); }
    const advText = t.q("main").textContent;
    if (/undefined|NaN/.test(advText)) fail("advance view contains undefined/NaN: " + (advText.match(/.{40}(undefined|NaN).{20}/) || [""])[0]);

    const saved = ctx.w.localStorage.getItem("dkl-character-v1");
    if (!saved || JSON.parse(saved).career !== t.S().career) fail("autosave mismatch");
  } catch (e) {
    fail("EXCEPTION " + e.stack.split("\n").slice(0, 3).join(" / "));
  }
  ctx.errors.filter((e) => !/Not implemented: navigation/.test(e)).forEach((e) => fail("runtime error: " + e));
}

if (!isMainThread) {
  const ctx = boot();
  const failures = [];
  for (const job of workerData.jobs) runCharacterJob(ctx, job, failures);
  ctx.w.close();
  parentPort.postMessage({ runs: workerData.jobs.length, failures });
} else {
  (async function main() {
    const probe = boot();
    const careers = probe.w.eval("DATA.careers.map(c => [c.name, c.species])");
    const species = probe.w.eval("Object.entries(SPECIES).map(([id, s]) => [id, s.short])");

    const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
    const jobs = [];
    for (const [name, allowed] of careers) {
      if (only && !only.test(name)) continue;
      species.filter(([, short]) => allowed.includes(short)).forEach(([id]) => jobs.push({ species: id, career: name, opts: {} }));
    }
    if (!only) {
      ["B", "C", "P"].forEach((m) => jobs.push({ species: "human", career: "Wizard", opts: { method: m, label: "method " + m } }));
      for (let i = 0; i < 30; i++) jobs.push({ species: null, career: null, opts: { rollSpecies: true, rollCareer: i % 2 ? "three" : "first", label: "random#" + i } });
      jobs.push({ species: "human", career: "Priest", opts: { talentIdx: 1, label: "talent2" } });
    }

    const failures = [];
    let runs = 0;

    // Run feature & security checks on main thread (XSS, unified Worn/Carried gear, Live Share View)
    if (!only) {
      runs++;
      try {
        resetCtx(probe);
        const { w, d } = probe;
        w.eval(`
          S = Object.assign(newState(), {
            species: "human", career: "Soldier", name: "Dietrich", charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
            inventory: [{ name: "Mail Shirt", price: 0, enc: 2, loot: true }, { name: "Backpack", price: 0, enc: 2, loot: true }],
            itemLoc: { "buy:0": "Worn", "buy:1": "Worn" },
          });
          migrateState(S);
          step = "sheet";
          render();
        `);
        if (!d.querySelector(".sheet .loc-card.loc-worn") || !d.querySelector(".sheet .loc-card.loc-carried")) {
          failures.push("gear-unification: Character Sheet missing Worn/Carried container cards");
        }
        w.eval(`step = "gear"; shopFilter.tab = "owned"; render();`);
        if (!d.querySelector(".gear-sheet-mirror .loc-card.loc-worn") || !d.querySelector(".gear-sheet-mirror .loc-card.loc-carried")) {
          failures.push("gear-unification: Gear Shop My Gear tab missing Worn/Carried container cards");
        }

        w.eval(`
          const evilChar = {
            species: "human", career: "Soldier", name: 'Evil <img src=x onerror=alert(1)>',
            portrait: 'data:image/png;base64," onerror="alert(1)',
            charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
            charOther: { WS: '<img src=x onerror=alert(1)>' },
            ticks: '<img src=x onerror=alert(1)>',
            dooming: { text: 'Doom', roll: '<img src=x onerror=alert(1)>' },
            xp: { total: '<img src=x>', log: [{ label: '<b>Note</b>', award: '<img src=x onerror=alert(1)>', cost: '<script>alert(1)</script>' }] },
          };
          saveAuthSession({ uid: "gm1", email: "gm@test.invalid", displayName: "GM", idToken: "t", refreshToken: "r", expiresAt: Date.now() + 3600000 });
          saveGmCampaigns([{
            id: "cmp_xsstest001", name: "Test", gmUid: "gm1", gmUids: ["gm1"], gmName: "GM",
            inviteCode: "WFRP-AAAA-BBBB", memberUids: ["p1"], order: ["p1:char_evil1234"],
            createdAt: 1000, updatedAt: Date.now(),
            party: [{ slotId: "p1:char_evil1234", uid: "p1", memberUid: "p1", playerLabel: "P1", charId: "char_evil1234", selectedCharId: "char_evil1234", status: "synced", chars: [{ id: "char_evil1234", name: "Evil", data: JSON.stringify(evilChar) }] }],
            secrets: {}, hiddenTalents: {}, corruptionData: {},
          }]);
          setActiveGmCampaignId("cmp_xsstest001");
          appRole = "gm";
        `);
        for (const tab of ["overview", "xp", "combat", "corruption", "gear"]) {
          w.eval(`gmUi.tab = ${JSON.stringify(tab)}; gmUi.inspectSlotId = null; render();`);
          if (d.querySelectorAll("#main img, #main script, #main [onerror]").length > 0) {
            failures.push(`gm-xss: injected element or handler detected in GM tab ${tab}`);
          }
        }
        w.eval(`gmUi.inspectSlotId = "p1:char_evil1234"; render();`);
        if (d.querySelectorAll("#main img, #main script, #main [onerror]").length > 0) {
          failures.push("gm-xss: injected element or handler detected in GM inspect sheet");
        }

        // GM Secret Gear add/remove + index-safe reveal test
        const gearRes = await w.eval(`(async () => {
          const hero = migrateState(Object.assign(newState(), {
            species: "human", career: "Soldier", name: "Dietrich", charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
            inventory: [
              { name: "Mail Shirt", price: 0, enc: 2, loot: true },
              { name: "Lantern", price: 120, enc: 1, loot: false },
              { name: "Backpack", price: 0, enc: 2, loot: true },
              { name: "Healing Draught", price: 0, enc: 0, loot: true },
              { name: "Rope, 10 yards", price: 120, enc: 1, loot: false },
            ],
            itemLoc: { "buy:0": "Worn", "buy:2": "Worn", "buy:3": "Backpack", "buy:4": "Backpack" },
          }));
          saveGmCampaigns([{
            id: "cmp_geartest01", name: "Gear Test", gmUid: "gm1", gmUids: ["gm1"], gmName: "GM",
            inviteCode: "WFRP-GGGG-1111", memberUids: ["p1"], order: ["p1:char_gear1234"],
            createdAt: 1000, updatedAt: Date.now(),
            party: [{ slotId: "p1:char_gear1234", uid: "p1", memberUid: "p1", playerLabel: "P1", charId: "char_gear1234", selectedCharId: "char_gear1234", status: "synced", chars: [{ id: "char_gear1234", name: "Dietrich", data: JSON.stringify(hero) }] }],
            secrets: {}, hiddenTalents: {}, corruptionData: {}, gearData: {},
          }]);
          setActiveGmCampaignId("cmp_geartest01");
          appRole = "gm";
          gmUi.tab = "gear";
          gmUi.inspectSlotId = null;
          render();
          // Stage 2 removals (buy:1 Lantern AND buy:3 Healing Draught — tests reverse-index safety!) + 2 secret adds + 2 secret coin changes
          gmUi.gearInputs["p1:char_gear1234"] = { name: "Cursed Sigil", enc: "0", loc: "Backpack", note: "Planted by cultist", removeReason: "Pickpocketed" };
          ACTIONS.gmGearAddSecret("p1:char_gear1234");
          gmUi.gearInputs["p1:char_gear1234"] = { name: "Dagger", enc: "", loc: "Carried", note: "Silvered", removeReason: "Pickpocketed", coinGC: "2", coinSS: "5", coinDD: "0", coinNote: "Bounty bonus" };
          ACTIONS.gmGearAddSecret("p1:char_gear1234");
          ACTIONS.gmGearCoinSecret("p1:char_gear1234|add");
          gmUi.gearInputs["p1:char_gear1234"] = Object.assign(gmUi.gearInputs["p1:char_gear1234"], { coinGC: "1", coinSS: "0", coinDD: "6", coinNote: "Pickpocketed" });
          ACTIONS.gmGearCoinSecret("p1:char_gear1234|sub");
          // Verify removal without reason is blocked
          gmUi.gearInputs["p1:char_gear1234"] = Object.assign(gmUi.gearInputs["p1:char_gear1234"], { removeReason: "" });
          ACTIONS.gmGearToggleRemove("p1:char_gear1234|" + encodeURIComponent("buy:1"));
          const blockedWithoutReason = getGmGearRecord("p1:char_gear1234").removals.length === 0;
          gmUi.gearInputs["p1:char_gear1234"] = Object.assign(gmUi.gearInputs["p1:char_gear1234"], { removeReason: "Confiscated by watch" });
          ACTIONS.gmGearToggleRemove("p1:char_gear1234|" + encodeURIComponent("buy:1"));
          const removeReasonPreserved = gmUi.gearInputs["p1:char_gear1234"].removeReason === "Confiscated by watch";
          // Reuse persistent reason for second bulk removal!
          ACTIONS.gmGearToggleRemove("p1:char_gear1234|" + encodeURIComponent("buy:3"));
          gmUi.gearInputs["p1:char_gear1234"] = Object.assign(gmUi.gearInputs["p1:char_gear1234"], { removeReason: "Dropped in river" });
          ACTIONS.gmGearToggleRemove("p1:char_gear1234|" + encodeURIComponent("buy:4"));
          render();
          const alignedContainerCards = !!document.querySelector(".gm-gear-card .trappings-hybrid")
            && !!document.querySelector(".gm-gear-card .loc-card.loc-worn")
            && !!document.querySelector(".gm-gear-card .loc-card.loc-carried")
            && document.querySelectorAll(".gm-gear-card .trappings-containers-art .container-card").length >= 1;
          const beforeSyncSt = JSON.parse(getActiveGmCampaign().party[0].chars[0].data);
          const pendingRec = getGmGearRecord("p1:char_gear1234");
          // Mock authFetch for gmSaveSlotCharacter
          let savedCharState = null;
          const origFetch = window.fetch;
          window.fetch = async (url, opts) => {
            if (opts && opts.method === "PATCH" && String(url).includes("/characters/char_gear1234")) {
              const b = JSON.parse(opts.body);
              savedCharState = JSON.parse(b.fields.data.stringValue);
              return { ok: true, status: 200, json: async () => ({}) };
            }
            return { ok: false, status: 500, json: async () => ({}) };
          };
          ACTIONS.gmRevealGear("p1:char_gear1234");
          await new Promise((r) => setTimeout(r, 30));
          window.fetch = origFetch;
          const afterPending = getGmGearRecord("p1:char_gear1234");
          const lanternEntryIdx = (savedCharState?.discardedLog || []).findIndex((e) => e.name === "Lantern");
          const draughtEntryIdx = (savedCharState?.discardedLog || []).findIndex((e) => e.name === "Healing Draught");
          const ropeEntryIdx = (savedCharState?.discardedLog || []).findIndex((e) => e.name === "Rope, 10 yards");
          const lanternEntry = savedCharState?.discardedLog?.[lanternEntryIdx];
          const draughtEntry = savedCharState?.discardedLog?.[draughtEntryIdx];
          const ropeEntry = savedCharState?.discardedLog?.[ropeEntryIdx];

          // Player-side checks: direct restore blocked, reason-group quick select + bulk request works
          appRole = "player";
          S = migrateState(Object.assign(newState(), JSON.parse(JSON.stringify(savedCharState))));
          step = "sheet";
          render();
          const sheetShowsGmRemovedNotice = !!document.querySelector(".sheet-gm-rem-notice")
            && document.querySelector(".sheet-gm-rem-notice").textContent.includes("Confiscated by watch");
          step = "gear";
          shopFilter.tab = "owned";
          shopFilter.restoreSel = {};
          shopFilter.restoreReason = "";
          render();
          const discardAutoOpened = !!document.querySelector("details.gear-discard-box[open]");
          const hasGroupSelectChip = [...document.querySelectorAll(".discard-grp-chip")].some((el) => el.textContent.includes("Confiscated by watch (2)"));
          // Direct restore must be blocked
          ACTIONS.restoreDiscarded(String(lanternEntryIdx));
          const playerDirectRestoreBlocked = !S.inventory.some((x) => x.name === "Lantern")
            && (S.discardedLog || []).some((e) => e.name === "Lantern" && e.removedByGm);
          // Group select selects Lantern + Healing Draught only (not Rope)
          ACTIONS.selectDiscardRestoreGroup("Confiscated by watch");
          const groupSelNow = selectedDiscardRestoreIndices(S);
          const groupSelectExact = groupSelNow.length === 2
            && groupSelNow.includes(lanternEntryIdx)
            && groupSelNow.includes(draughtEntryIdx)
            && !groupSelNow.includes(ropeEntryIdx);
          // Empty reason must be blocked
          ACTIONS.requestDiscardedRestore();
          const playerEmptyReqBlocked = !S.discardedLog[lanternEntryIdx].restoreRequest;
          // Bulk request submits both selected items in one call
          shopFilter.restoreReason = "Recovered bundle from watchhouse";
          ACTIONS.requestDiscardedRestore();
          const playerBulkRestoreRequested = S.discardedLog[lanternEntryIdx].restoreRequest?.status === "pending"
            && S.discardedLog[lanternEntryIdx].restoreRequest?.reason === "Recovered bundle from watchhouse"
            && S.discardedLog[draughtEntryIdx].restoreRequest?.status === "pending"
            && S.discardedLog[draughtEntryIdx].restoreRequest?.reason === "Recovered bundle from watchhouse"
            && !S.discardedLog[ropeEntryIdx].restoreRequest;

          // GM-side checks: sees grouped batch alert card with 2 pills, tests partial approval + batch deny + direct multi-restore
          const playerWithReqs = JSON.parse(JSON.stringify(S));
          const cmpNow = getActiveGmCampaign();
          cmpNow.party[0].chars[0].data = JSON.stringify(playerWithReqs);
          saveGmCampaigns([cmpNow]);
          appRole = "gm";
          gmUi.tab = "gear";
          gmUi.gmRestoreExclude = {};
          gmUi.gmCardRestoreSel = {};
          render();
          const gmSeesGroupedBatchBanner = document.body.textContent.includes("Item Restore Requests (2)")
            && !!document.querySelector(".gm-unlock-alert-row.is-batch")
            && document.querySelectorAll(".gm-restore-pill.on").length === 2
            && !!document.querySelector(".gm-removed-log-box[open]");
          // Untick Healing Draught -> partial approval restores Lantern only
          ACTIONS.gmToggleRestoreReqItem("p1:char_gear1234|" + draughtEntryIdx);
          render();
          const partialApproveBtn = document.querySelector('[data-act="gmApproveRestoreBatch"]');
          const partialSelectionWorks = !!partialApproveBtn
            && partialApproveBtn.textContent.includes("(1)")
            && partialApproveBtn.dataset.arg === ("p1:char_gear1234|" + lanternEntryIdx);
          let restoredCharState = null;
          window.fetch = async (url, opts) => {
            if (opts && opts.method === "PATCH" && String(url).includes("/characters/char_gear1234")) {
              const b = JSON.parse(opts.body);
              restoredCharState = JSON.parse(b.fields.data.stringValue);
              return { ok: true, status: 200, json: async () => ({}) };
            }
            return { ok: false, status: 500, json: async () => ({}) };
          };
          ACTIONS.gmApproveRestoreBatch(partialApproveBtn.dataset.arg);
          await new Promise((r) => setTimeout(r, 30));
          const restoredLanternIdx = (restoredCharState?.inventory || []).findIndex((x) => x.name === "Lantern");
          const gmApprovedRestoreClean = restoredLanternIdx >= 0
            && !(restoredCharState.discardedLog || []).some((e) => e.name === "Lantern")
            && !(restoredCharState.itemNotes || {})["buy:" + restoredLanternIdx];
          // Deny the remaining Healing Draught request
          const remainingDraughtIdx = (restoredCharState?.discardedLog || []).findIndex((e) => e.name === "Healing Draught");
          const origPrompt = window.prompt;
          window.prompt = () => "Watch sergeant kept it";
          let deniedCharState = null;
          window.fetch = async (url, opts) => {
            if (opts && opts.method === "PATCH" && String(url).includes("/characters/char_gear1234")) {
              const b = JSON.parse(opts.body);
              deniedCharState = JSON.parse(b.fields.data.stringValue);
              return { ok: true, status: 200, json: async () => ({}) };
            }
            return { ok: false, status: 500, json: async () => ({}) };
          };
          ACTIONS.gmDenyRestoreGear("p1:char_gear1234|" + remainingDraughtIdx);
          await new Promise((r) => setTimeout(r, 30));
          window.prompt = origPrompt;
          const gmDeniedRestoreSaved = deniedCharState?.discardedLog?.[remainingDraughtIdx]?.restoreRequest?.status === "denied"
            && deniedCharState?.discardedLog?.[remainingDraughtIdx]?.restoreRequest?.deniedReason === "Watch sergeant kept it";
          // Now test GM direct multi-restore (both remaining items in one batch, verifying reverse-index safety!)
          ACTIONS.gmSelectAllCardRestore("p1:char_gear1234");
          render();
          const cardBatchBtn = document.querySelector('.gm-removed-batch-bar [data-act="gmApproveRestoreBatch"]');
          let multiRestoredState = null;
          window.fetch = async (url, opts) => {
            if (opts && opts.method === "PATCH" && String(url).includes("/characters/char_gear1234")) {
              const b = JSON.parse(opts.body);
              multiRestoredState = JSON.parse(b.fields.data.stringValue);
              return { ok: true, status: 200, json: async () => ({}) };
            }
            return { ok: false, status: 500, json: async () => ({}) };
          };
          ACTIONS.gmApproveRestoreBatch(cardBatchBtn.dataset.arg);
          await new Promise((r) => setTimeout(r, 30));
          window.fetch = origFetch;
          const gmMultiRestoreSafe = !!multiRestoredState
            && multiRestoredState.inventory.some((x) => x.name === "Healing Draught")
            && multiRestoredState.inventory.some((x) => x.name === "Rope, 10 yards")
            && (multiRestoredState.discardedLog || []).length === 0;

          return {
            alignedContainerCards,
            blockedWithoutReason,
            removeReasonPreserved,
            untouchedBeforeReveal: beforeSyncSt.inventory.length === 5 && (beforeSyncSt.customItems || []).length === 0 && (beforeSyncSt.moneyAdded || []).length === 0 && (beforeSyncSt.moneyLost || []).length === 0,
            pendingCountsOk: pendingRec.adds.length === 2 && pendingRec.removals.length === 3 && pendingRec.coins.length === 2,
            hasMailAndBackpack: !!savedCharState && savedCharState.inventory.some((x) => x.name === "Mail Shirt") && savedCharState.inventory.some((x) => x.name === "Backpack"),
            removedLanternAndDraught: !!savedCharState && !savedCharState.inventory.some((x) => x.name === "Lantern") && !savedCharState.inventory.some((x) => x.name === "Healing Draught") && !savedCharState.inventory.some((x) => x.name === "Rope, 10 yards"),
            removalReasonsVisibleInDiscardLog: !!lanternEntry && lanternEntry.removedByGm === true && lanternEntry.gmReason === "Confiscated by watch" && !lanternEntry.note && !!draughtEntry && draughtEntry.removedByGm === true && draughtEntry.gmReason === "Confiscated by watch" && !draughtEntry.note && !!ropeEntry && ropeEntry.gmReason === "Dropped in river",
            addedCatalogAndCustom: !!savedCharState && savedCharState.inventory.some((x) => x.name === "Dagger" && x.loot) && savedCharState.customItems.some((x) => x.name === "Cursed Sigil"),
            customInBackpack: !!savedCharState && savedCharState.itemLoc["custom:0"] === "Backpack" && savedCharState.itemNotes["custom:0"] === "Planted by cultist",
            coinsSynced: !!savedCharState && savedCharState.moneyAdded.some((m) => m.pennies === 540 && m.note.includes("Bounty bonus")) && savedCharState.moneyLost.some((m) => m.pennies === 246 && m.note.includes("Pickpocketed")),
            pendingCleared: afterPending.adds.length === 0 && afterPending.removals.length === 0 && afterPending.coins.length === 0,
            sheetShowsGmRemovedNotice,
            discardAutoOpened,
            hasGroupSelectChip,
            playerDirectRestoreBlocked,
            groupSelectExact,
            playerEmptyReqBlocked,
            playerBulkRestoreRequested,
            gmSeesGroupedBatchBanner,
            partialSelectionWorks,
            gmApprovedRestoreClean,
            gmDeniedRestoreSaved,
            gmMultiRestoreSafe,
          };
        })()`);
        Object.entries(gearRes).forEach(([k, v]) => {
          if (!v) failures.push(`gm-secret-gear: failed check ${k}`);
        });
      } catch (e) {
        failures.push("feature/security check EXCEPTION: " + (e.stack || e.message));
      }

      // Live Read-Only Shared View (?share=shr_...)
      runs++;
      const sampleShare = {
        species: "human", career: "Soldier", name: "Shared Dietrich", charMethod: "P",
        points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
        portrait: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==",
      };
      const shareDoc = {
        name: "projects/char-dkl22-vault/databases/(default)/documents/shares/shr_TestShareLink12345",
        fields: {
          ownerUid: { stringValue: "u1" },
          charId: { stringValue: "ch_1234567890" },
          name: { stringValue: "Shared Dietrich" },
          species: { stringValue: "Human" },
          career: { stringValue: "Soldier" },
          updatedAt: { integerValue: String(Date.now()) },
          data: { stringValue: JSON.stringify(sampleShare) },
        },
      };
      const shareCtx = boot({
        role: null,
        url: "http://localhost/?share=shr_TestShareLink12345",
        mockFetch: async () => ({ ok: true, status: 200, json: async () => shareDoc }),
      });
      await new Promise((r) => setTimeout(r, 40));
      const roleAttr = shareCtx.d.body.getAttribute("data-role");
      const mainTxt = shareCtx.d.getElementById("main").textContent;
      if (roleAttr !== "share" || !mainTxt.includes("Shared Dietrich") || !shareCtx.d.querySelector(".shared-banner")) {
        failures.push(`shared-view: failed to render read-only shared sheet (role=${roleAttr})`);
      }
      if (shareCtx.d.querySelector("[data-act=uploadPortrait]")) {
        failures.push("shared-view: portrait edit button should not appear in read-only shared sheet");
      }
      shareCtx.w.close();
    }
    probe.w.close();

    const workerCount = Math.min(jobs.length, Math.max(1, Math.min(8, os.cpus().length)));
    if (workerCount <= 1) {
      const single = boot();
      for (const j of jobs) { runs++; runCharacterJob(single, j, failures); }
      single.w.close();
    } else {
      const shards = Array.from({ length: workerCount }, () => []);
      jobs.forEach((j, idx) => shards[idx % workerCount].push(j));
      const results = await Promise.all(shards.map((shard) => new Promise((resolve, reject) => {
        const worker = new Worker(__filename, { workerData: { jobs: shard } });
        worker.on("message", resolve);
        worker.on("error", reject);
      })));
      results.forEach((r) => {
        runs += r.runs;
        failures.push(...r.failures);
      });
    }

    console.log(`${runs} runs completed, ${failures.length} problem(s)`);
    const grouped = {};
    failures.forEach((f) => { const k = f.replace(/^[^:]+: /, "").replace(/\d+/g, "#").slice(0, 120); (grouped[k] = grouped[k] || []).push(f.split(":")[0]); });
    Object.entries(grouped).forEach(([k, v]) => console.log(`- [${v.length}] ${k}\n    e.g. ${v.slice(0, 4).join(", ")}`));
    process.exit(failures.length ? 1 : 0);
  })();
}
