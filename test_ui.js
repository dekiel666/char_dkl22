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

        // All 6 Feedback Items E2E Check:
        // #1 Max 10 chars/account, #2 GM Join Approval, #3 Leave releases GM locks/items,
        // #4 Permanent discard from log, #5 Permanent GM Archive + 14-day delete restore, #6 Same-session GM reveal sync
        const fbRes = await w.eval(`(async () => {
          localStorage.clear();
          sessionStorage.clear();
          saveRoster({ activeId: null, chars: {} });
          savePlayerPendingJoins([]);
          savePlayerJoinedCampaigns([]);
          // #1 Max 10 characters per account
          for (let i = 0; i < 10; i++) rosterCreateNew(Object.assign(newState(), { name: "Hero " + i }));
          let capBlockedCreate = false;
          try { rosterCreateNew(newState()); } catch (e) { capBlockedCreate = /max 10/i.test(e.message); }
          let capBlockedDup = false;
          try { rosterDuplicateById(rosterActiveId()); } catch (e) { capBlockedDup = /max 10/i.test(e.message); }
          let overwriteAllowedAtCap = false;
          try {
            rosterUpsertImported(Object.assign(newState(), { name: "Hero Overwritten" }), { mode: "overwrite", targetId: rosterActiveId() });
            overwriteAllowedAtCap = rosterEntries().length === 10;
          } catch {}

          // #4 Permanent discard from log (both GM-removed and player-discarded, without GM approval)
          S = migrateState(Object.assign(newState(), {
            species: "human", career: "Soldier", name: "Dietrich", charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
            discardedLog: [
              { kind: "buy", name: "Lantern", price: 120, enc: 1, removedByGm: true, gmReason: "Confiscated" },
              { kind: "buy", name: "Dagger", price: 96, enc: 0, removedByGm: true, gmReason: "Confiscated" },
              { kind: "buy", name: "Rope, 10 yards", price: 120, enc: 1, removedByGm: true, gmReason: "Dropped" },
              { kind: "buy", name: "Blanket", price: 24, enc: 1 },
              { kind: "buy", name: "Torch", price: 4, enc: 0 },
            ],
          }));
          shopFilter.restoreSel = {};
          ACTIONS.deleteDiscardedPermanently("0"); // Deletes GM-removed Lantern directly!
          const permDeleteGmItemOk = !S.discardedLog.some((e) => e.name === "Lantern") && S.discardedLog.length === 4;
          shopFilter.restoreSel = { 0: true, 1: true };
          ACTIONS.deleteSelectedDiscarded(); // Deletes Dagger & Rope in bulk!
          const permDeleteBulkOk = S.discardedLog.length === 2 && S.discardedLog.every((e) => !e.removedByGm);
          ACTIONS.clearPlayerDiscarded();
          const clearPlayerDiscardedOk = S.discardedLog.length === 0;

          // #3 Leaving campaign releases GM constraints
          const trapped = migrateState(Object.assign(newState(), {
            species: "human", career: "Soldier", name: "Freed Hero",
            discardedLog: [{ kind: "buy", name: "Lantern", price: 120, enc: 1, removedByGm: true, gmReason: "Confiscated", restoreRequest: { status: "pending", reason: "Please", at: Date.now() } }],
          }));
          const releasedChanged = releaseCharacterFromCampaignConstraints(trapped);
          const leaveReleasesGmConstraints = releasedChanged
            && !trapped.discardedLog[0].removedByGm
            && !trapped.discardedLog[0].restoreRequest
            && String(trapped.discardedLog[0].note || "").includes("Prev. GM: Confiscated");

          // #6 Same-session GM reveal immediately updates active in-memory S for player
          localStorage.clear();
          saveAuthSession({ uid: "same_u1", email: "same@test.invalid", displayName: "SameUser", idToken: "t", refreshToken: "r", expiresAt: Date.now() + 3600000 });
          const sameHero = migrateState(Object.assign(newState(), {
            species: "human", career: "Soldier", name: "Self Hero", charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
            inventory: [{ name: "Lantern", price: 120, enc: 1, loot: false }],
          }));
          saveRoster({
            activeId: "ch_same123456",
            chars: { ch_same123456: { id: "ch_same123456", name: "Self Hero", species: "Human", career: "Soldier", campaignId: "cmp_same0001", updatedAt: 1000, dirty: false, deleted: false, data: JSON.stringify(sameHero) } },
          });
          S = migrateState(Object.assign(newState(), JSON.parse(JSON.stringify(sameHero))));
          saveGmCampaigns([{
            id: "cmp_same0001", name: "Same Cmp", gmUid: "same_u1", gmUids: ["same_u1"], gmName: "GM",
            inviteCode: "WFRP-SAME-1111", memberUids: ["same_u1"], order: ["same_u1:ch_same123456"],
            createdAt: 1000, updatedAt: Date.now(),
            party: [{ slotId: "same_u1:ch_same123456", uid: "same_u1", memberUid: "same_u1", playerLabel: "SameUser", charId: "ch_same123456", selectedCharId: "ch_same123456", status: "synced", chars: [{ id: "ch_same123456", name: "Self Hero", data: JSON.stringify(sameHero) }] }],
            joinRequests: [], archives: [], secrets: {}, hiddenTalents: {}, corruptionData: {}, gearData: {},
          }]);
          setActiveGmCampaignId("cmp_same0001");
          appRole = "gm";
          gmUi.tab = "gear";
          gmUi.gearInputs["same_u1:ch_same123456"] = { name: "", enc: "", loc: "Carried", note: "", removeReason: "Stolen in session", coinGC: "", coinSS: "", coinDD: "", coinNote: "" };
          ACTIONS.gmGearToggleRemove("same_u1:ch_same123456|" + encodeURIComponent("buy:0"));
          const origFetch = window.fetch;
          window.fetch = async (url, opts) => {
            if (opts && opts.method === "PATCH" && String(url).includes("/characters/ch_same123456")) {
              return { ok: true, status: 200, json: async () => ({}) };
            }
            return { ok: false, status: 500, json: async () => ({}) };
          };
          ACTIONS.gmRevealGear("same_u1:ch_same123456");
          await new Promise((r) => setTimeout(r, 30));
          // Switch straight to Player role in same session (no reload!)
          ACTIONS.setRole("player");
          const sameSessionSyncVisible = !S.inventory.some((x) => x.name === "Lantern")
            && (S.discardedLog || []).some((e) => e.name === "Lantern" && e.removedByGm && e.gmReason === "Stolen in session");

          // #2 GM Approval to join campaign (player submits joinRequest, GM approves / denies)
          saveAuthSession({ uid: "p2_uid", email: "p2@test.invalid", displayName: "Krzysztof", idToken: "t", refreshToken: "r", expiresAt: Date.now() + 3600000 });
          saveRoster({
            activeId: "ch_p2hero1234",
            chars: { ch_p2hero1234: { id: "ch_p2hero1234", name: "Hans", species: "Human", career: "Soldier", campaignId: "", updatedAt: 1000, dirty: false, deleted: false, data: JSON.stringify(sameHero) } },
          });
          let joinReqWritten = null;
          let illegalMemberCreate = false;
          window.fetch = async (url, opts) => {
            const u = String(url);
            const m = opts?.method || "GET";
            if (m === "GET" && u.includes("/invites/WFRP-JOIN-9999")) {
              return { ok: true, status: 200, json: async () => ({ name: "invites/WFRP-JOIN-9999", fields: { campaignId: { stringValue: "cmp_join0001" }, name: { stringValue: "Reikland" }, gmName: { stringValue: "GM" }, gmUid: { stringValue: "gm_other" }, createdAt: { integerValue: "1000" } } }) };
            }
            if (m === "GET" && u.includes("/members/p2_uid")) return { ok: false, status: 404, json: async () => ({}) };
            if (m === "GET" && u.includes("/joinRequests/p2_uid")) {
              if (joinReqWritten) return { ok: true, status: 200, json: async () => ({ name: "joinRequests/p2_uid", fields: joinReqWritten.fields }) };
              return { ok: false, status: 404, json: async () => ({}) };
            }
            if (m === "PATCH" && u.includes("/joinRequests/p2_uid")) {
              joinReqWritten = JSON.parse(opts.body);
              return { ok: true, status: 200, json: async () => ({}) };
            }
            if (m === "PATCH" && u.includes("/members/p2_uid")) { illegalMemberCreate = true; return { ok: false, status: 403, json: async () => ({}) }; }
            return { ok: false, status: 500, json: async () => ({}) };
          };
          const joinOut = await playerJoinCampaign("WFRP-JOIN-9999", "ch_p2hero1234", "Krzysztof", "Ready for session 1");
          let dupJoinBlocked = false;
          try { await playerJoinCampaign("WFRP-JOIN-9999", "ch_p2hero1234", "Krzysztof", "Spam!"); } catch (e) { dupJoinBlocked = /already have a pending/i.test(e.message); }
          const joinRequestFlowOk = joinOut.status === "pending"
            && !illegalMemberCreate
            && joinReqWritten?.fields?.status?.stringValue === "pending"
            && joinReqWritten?.fields?.note?.stringValue === "Ready for session 1"
            && loadPlayerPendingJoins().length === 1
            && dupJoinBlocked;

          // #5 Permanent GM Archives (left + deleted) & 14-day restore of deleted character
          saveAuthSession({ uid: "gm_other", email: "gm@test.invalid", displayName: "GM", idToken: "t", refreshToken: "r", expiresAt: Date.now() + 3600000 });
          const nowMs = Date.now();
          const leftArcData = JSON.stringify(migrateState(Object.assign(newState(), { species: "human", career: "Soldier", name: "Departed Otto", charMethod: "P", points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 } })));
          const delArcData = JSON.stringify(migrateState(Object.assign(newState(), { species: "human", career: "Wizard", name: "Deleted Alaric", charMethod: "P", points: { WS: 10, BS: 10, S: 10, T: 10, I: 12, Ag: 10, Dex: 10, Int: 16, WP: 12, Fel: 10 } })));
          saveGmCampaigns([{
            id: "cmp_join0001", name: "Reikland", gmUid: "gm_other", gmUids: ["gm_other"], gmName: "GM",
            inviteCode: "WFRP-JOIN-9999", memberUids: ["p2_uid"], order: [],
            createdAt: 1000, updatedAt: nowMs, party: [],
            joinRequests: [{ uid: "p3_uid", playerLabel: "Anna", charId: "ch_anna123456", charName: "Freya", charSpecies: "Human", charCareer: "Scout", inviteCode: "WFRP-JOIN-9999", note: "Hi!", status: "pending", deniedReason: "", createdAt: nowMs, updatedAt: nowMs }],
            archives: [
              { ownerUid: "p_old", charId: "ch_otto123456", playerLabel: "OldPlayer", name: "Departed Otto", species: "Human", career: "Soldier", reason: "left", archivedAt: nowMs - 86400000, restoreUntil: 0, updatedAt: nowMs, data: leftArcData },
              { ownerUid: "p2_uid", charId: "ch_alaric1234", playerLabel: "Krzysztof", name: "Deleted Alaric", species: "Human", career: "Wizard", reason: "deleted", archivedAt: nowMs - 3600000, restoreUntil: nowMs + 13 * 86400000, updatedAt: nowMs, data: delArcData },
            ],
            secrets: {}, hiddenTalents: {}, corruptionData: {}, gearData: {},
          }]);
          setActiveGmCampaignId("cmp_join0001");
          appRole = "gm";
          gmUi.tab = "vaults";
          gmUi.inspectSlotId = null;
          gmUi.inspectArchiveCharId = null;
          render();
          const gmSeesJoinReqBanner = document.body.textContent.includes("Campaign Join Requests (1)")
            && document.body.textContent.includes("Freya");
          const gmSeesArchives = document.body.textContent.includes("Departed Otto")
            && document.body.textContent.includes("Deleted Alaric")
            && document.body.textContent.includes("13d left to restore");
          // Inspect permanent archived sheet of departed character!
          ACTIONS.gmInspectArchive("ch_otto123456");
          render();
          const gmInspectsArchivedSheet = document.body.textContent.includes("Archived Snapshot")
            && document.body.textContent.includes("Departed Otto")
            && document.body.textContent.includes("Soldier");
          // Restore deleted character within 14-day window!
          let restoredDocPatched = false;
          let restoredArchiveDeleted = false;
          let restoredMemberUpdated = false;
          window.fetch = async (url, opts) => {
            const u = String(url);
            const m = opts?.method || "GET";
            if (m === "PATCH" && u.includes("/users/p2_uid/characters/ch_alaric1234")) {
              const b = JSON.parse(opts.body);
              restoredDocPatched = b.fields?.campaignId?.stringValue === "cmp_join0001" && b.fields?.name?.stringValue === "Deleted Alaric";
              return { ok: true, status: 200, json: async () => ({}) };
            }
            if (m === "GET" && u.includes("/campaigns/cmp_join0001/members/p2_uid")) {
              return { ok: true, status: 200, json: async () => ({ name: "members/p2_uid", fields: { uid: { stringValue: "p2_uid" }, playerLabel: { stringValue: "Krzysztof" }, charIds: { arrayValue: { values: [] } }, inviteCode: { stringValue: "WFRP-JOIN-9999" }, joinedAt: { integerValue: "1000" }, updatedAt: { integerValue: "1000" } } }) };
            }
            if (m === "PATCH" && u.includes("/campaigns/cmp_join0001/members/p2_uid")) {
              const b = JSON.parse(opts.body);
              restoredMemberUpdated = (b.fields?.charIds?.arrayValue?.values || []).some((v) => v.stringValue === "ch_alaric1234");
              return { ok: true, status: 200, json: async () => ({}) };
            }
            if (m === "DELETE" && u.includes("/campaigns/cmp_join0001/archives/ch_alaric1234")) {
              restoredArchiveDeleted = true;
              return { ok: true, status: 200, json: async () => ({}) };
            }
            return { ok: false, status: 500, json: async () => ({}) };
          };
          await gmRestoreArchivedCharacter("ch_alaric1234");
          window.fetch = origFetch;
          const gmRestoreDeletedWorks = restoredDocPatched && restoredMemberUpdated && restoredArchiveDeleted;

          return {
            capBlockedCreate,
            capBlockedDup,
            overwriteAllowedAtCap,
            permDeleteGmItemOk,
            permDeleteBulkOk,
            clearPlayerDiscardedOk,
            leaveReleasesGmConstraints,
            sameSessionSyncVisible,
            joinRequestFlowOk,
            gmSeesJoinReqBanner,
            gmSeesArchives,
            gmInspectsArchivedSheet,
            gmRestoreDeletedWorks,
          };
        })()`);
        Object.entries(fbRes).forEach(([k, v]) => {
          if (!v) failures.push(`feedback-batch-6: failed check ${k}`);
        });

        // Drop 1 (P0-1..P0-5) E2E regression tests
        const drop1Res = await w.eval(`(async () => {
          const origConfirm = window.confirm;
          const origAlert = window.alert;
          const origFetch = window.fetch;
          window.alert = () => {};

          // --- P0-5: No empty gear names, idx 27 is War Hammer ---
          const gIdx = gearIndex();
          const p05WarHammerPresent = gIdx.every((g) => g.name && g.name.trim().length > 0) && gIdx[27]?.name === "War Hammer";

          // --- P0-1: Multi-tab isolation, no duplicates across 20 edits, 10/10 cap preservation ---
          saveRoster({ activeId: null, chars: {} });
          appRole = "player";
          const stA = migrateState(Object.assign(newState(), { species: "human", career: "Soldier", name: "Aldric" }));
          rosterCreateNew(stA);
          const idA = rosterActiveId();
          for (let i = 0; i < 20; i++) {
            stA.name = "Aldric " + i;
            rosterSaveActiveState(stA);
          }
          const p01NoDupEdits = rosterEntries().length === 1 && rosterActiveId() === idA && loadRoster().chars[idA].name === "Aldric 19";

          const stB = migrateState(Object.assign(newState(), { species: "dwarf", career: "Slayer", name: "Brunhilde" }));
          rosterCreateNew(stB);
          const idB = rosterActiveId();
          // Simulate Tab A still pinned to idA while localStorage roster.activeId is idB
          setTabActiveCharId(idA);
          stA.name = "Aldric TabA";
          rosterSaveActiveState(stA);
          const afterTabSave = loadRoster();
          const p01MultiTabIsolation = rosterEntries().length === 2
            && afterTabSave.chars[idA]?.name === "Aldric TabA"
            && afterTabSave.chars[idB]?.name === "Brunhilde";

          // Fill roster to 10/10 and confirm create fails without replacing any character
          while (rosterEntries().length < MAX_CHARS_PER_ACCOUNT) {
            rosterCreateNew(migrateState(Object.assign(newState(), { species: "human", career: "Watchman", name: "Guard " + rosterEntries().length })));
          }
          const idsBefore10 = rosterEntries().map((e) => e.id).sort().join(",");
          let blocked11 = false;
          try { rosterCreateNew(newState()); } catch { blocked11 = true; }
          const idsAfter10 = rosterEntries().map((e) => e.id).sort().join(",");
          const p01TenCapNoReplace = blocked11 && rosterEntries().length === 10 && idsBefore10 === idsAfter10;

          // --- P0-2: Numeric validation across GM & Player inputs ---
          const numHero = migrateState(Object.assign(newState(), {
            species: "human", career: "Soldier", name: "Validator", charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
            wealth: { pennies: 240, text: "1 GC" },
          }));
          const numMaxW = derive(numHero).wounds;
          saveGmCampaigns([{
            id: "cmp_numtest1", name: "Num Test", gmUid: "gm1", gmUids: ["gm1"], gmName: "GM",
            inviteCode: "WFRP-NUMS-1111", memberUids: ["p1"], order: ["p1:char_num12345"],
            createdAt: 1000, updatedAt: Date.now(),
            party: [{ slotId: "p1:char_num12345", uid: "p1", memberUid: "p1", playerLabel: "P1", charId: "char_num12345", selectedCharId: "char_num12345", status: "synced", chars: [{ id: "char_num12345", name: "Validator", data: JSON.stringify(numHero) }] }],
            secrets: {}, hiddenTalents: {}, corruptionData: {}, gearData: {},
          }]);
          setActiveGmCampaignId("cmp_numtest1");
          appRole = "gm";
          gmUi.secretInputs["p1:char_num12345"] = "-5";
          ACTIONS.gmSecretApply("p1:char_num12345|dmg");
          const p02NegSecretDmgBlocked = getGmSecretDamage("p1:char_num12345") === 0;

          gmUi.secretInputs["p1:char_num12345"] = "2.5";
          ACTIONS.gmSecretApply("p1:char_num12345|dmg");
          const decDmgBlocked = getGmSecretDamage("p1:char_num12345") === 0;

          gmUi.secretInputs["p1:char_num12345"] = "100";
          ACTIONS.gmSecretApply("p1:char_num12345|dmg");
          const clampedAtZero = getGmSecretDamage("p1:char_num12345") === numMaxW;
          gmUi.secretInputs["p1:char_num12345"] = "1";
          ACTIONS.gmSecretApply("p1:char_num12345|heal");
          const healFromZeroWorks = getGmSecretDamage("p1:char_num12345") === numMaxW - 1;
          const p02HugeSecretDmgClampsNoDebt = clampedAtZero && healFromZeroWorks;

          gmUi.corrInputs["p1:char_num12345"] = { amt: "-3", note: "" };
          ACTIONS.gmCorrApply("p1:char_num12345|add");
          const negCorrBlocked = getGmCorruptionRecord("p1:char_num12345").secretOffset === 0;
          gmUi.corrInputs["p1:char_num12345"] = { amt: "1.7", note: "" };
          ACTIONS.gmCorrApply("p1:char_num12345|add");
          const decCorrBlocked = getGmCorruptionRecord("p1:char_num12345").secretOffset === 0;
          gmUi.corrInputs["p1:char_num12345"] = { amt: "5", note: "" };
          ACTIONS.gmCorrApply("p1:char_num12345|add");
          gmUi.corrInputs["p1:char_num12345"] = { amt: "20", note: "" };
          ACTIONS.gmCorrApply("p1:char_num12345|sub");
          const corrClampedZero = getGmCorruptionRecord("p1:char_num12345").secretOffset === 0;
          const p02NegCorrBlockedAndClamp = negCorrBlocked && decCorrBlocked && corrClampedZero;

          gmUi.gearInputs["p1:char_num12345"] = { name: "Bad Enc", enc: "1.5", loc: "Carried", note: "", coinGC: "50", coinSS: "0", coinDD: "0", coinNote: "", allowDebt: false };
          ACTIONS.gmGearAddSecret("p1:char_num12345");
          const gmDecEncBlocked = getGmGearRecord("p1:char_num12345").adds.length === 0;
          ACTIONS.gmGearCoinSecret("p1:char_num12345|sub");
          const gmOverPurseBlocked = getGmGearRecord("p1:char_num12345").coins.length === 0;
          gmUi.gearInputs["p1:char_num12345"].allowDebt = true;
          ACTIONS.gmGearCoinSecret("p1:char_num12345|sub");
          const gmDebtOverrideWorks = getGmGearRecord("p1:char_num12345").coins.length === 1;
          const p02OverPurseGmBlockedAndDebtOverride = gmDecEncBlocked && gmOverPurseBlocked && gmDebtOverrideWorks;

          // GM XP bounds
          gmUi.xpAmount = "9999999";
          gmUi.xpTarget = "all";
          ACTIONS.gmAwardXp();
          const gmHugeXpBlocked = JSON.parse(getActiveGmCampaign().party[0].chars[0].data).xp.total === 0;

          // Player-side numeric checks
          appRole = "player";
          S = migrateState(Object.assign(newState(), JSON.parse(JSON.stringify(numHero))));
          S._qGC = "50"; S._qSS = "0"; S._qDD = "0";
          ACTIONS.quickPurse("spend");
          const p02OverPursePlayerBlocked = purseTotal(S) === 240;
          S._qGC = "0"; S._qSS = "2.5"; S._qDD = "0";
          ACTIONS.quickPurse("add");
          const p02FractionalCoinsBlocked = purseTotal(S) === 240;
          S._xpAdd = "-50";
          ACTIONS.addXp();
          S._xpAdd = "25.5";
          ACTIONS.addXp();
          const p02XpNumericValidation = S.xp.total === 0 && gmHugeXpBlocked;
          S._cName = "Weird Stone"; S._cEnc = "1.5"; S._cGC = ""; S._cSS = ""; S._cDD = "";
          ACTIONS.addCustomItem();
          const playerDecEncBlocked = S.inventory.length === 0;
          // charOther decimal rejected via applyBind
          const fakeInp = document.createElement("input");
          fakeInp.dataset.bind = "charOther.WS";
          fakeInp.dataset.num = "";
          fakeInp.value = "1.5";
          applyBind(fakeInp);
          const p02DecimalsRejected = decDmgBlocked && decCorrBlocked && playerDecEncBlocked && S.charOther.WS === undefined;

          // --- P0-3: Stale / deleted GM campaign ID validation ---
          saveAuthSession({ uid: "gm1", email: "gm@test.com", displayName: "GM", idToken: "tok", refreshToken: "ref", expiresAt: Date.now() + 3600000 });
          saveGmCampaigns([{
            id: "cmp_ghost0001", name: "Deleted Ghost", gmUid: "gm1", gmUids: ["gm1"], gmName: "GM",
            inviteCode: "WFRP-GHST-1111", memberUids: [], order: [], createdAt: 1000, updatedAt: 1000,
            party: [], joinRequests: [], archives: [], secrets: {}, hiddenTalents: {}, corruptionData: {}, gearData: {},
          }]);
          setActiveGmCampaignId("cmp_ghost0001");
          window.fetch = async (url) => {
            if (String(url).includes(":runQuery")) return { ok: true, status: 200, json: async () => [] };
            return { ok: true, status: 200, json: async () => ({}) };
          };
          await syncGmCampaignsFromCloud();
          const p03DeletedCampaignCleared = getActiveGmCampaign() === null
            && safeSessionGet(GM_ACTIVE_CMP_KEY) === null
            && gmHubState.verified === true
            && gmHubState.activeInvalidated === true;

          // deleteGmCampaign clears GM_ACTIVE_CMP_KEY even when deleting the last campaign
          saveGmCampaigns([{
            id: "cmp_last00001", name: "Last Cmp", gmUid: "gm1", gmUids: ["gm1"], gmName: "GM",
            inviteCode: "WFRP-LAST-1111", memberUids: [], order: [], createdAt: 1000, updatedAt: 1000,
            party: [], joinRequests: [], archives: [], secrets: {}, hiddenTalents: {}, corruptionData: {}, gearData: {},
          }]);
          setActiveGmCampaignId("cmp_last00001");
          window.fetch = async () => ({ ok: true, status: 200, json: async () => ({}) });
          await deleteGmCampaign("cmp_last00001");
          const p03DeleteLastClearsSession = safeSessionGet(GM_ACTIVE_CMP_KEY) === null && getActiveGmCampaign() === null;
          window.fetch = origFetch;

          // --- P0-4: Blank hides Magic step + Wizard prunes stale spells on career/species change ---
          saveRoster({ activeId: null, chars: {} });
          appRole = "player";
          S = rosterCreateNew(newState());
          step = "species";
          navShowCompleted = false;
          render();
          const magicNavBtn = document.querySelector('#nav [data-act="go"][data-arg="magic"]');
          const toggleDoneBtn = document.querySelector('#nav [data-act="toggleNavDone"]');
          const p04BlankHidesMagic = !!magicNavBtn && magicNavBtn.classList.contains("step-hidden") && !toggleDoneBtn;

          const makeWiz = () => migrateState(Object.assign(newState(), {
            species: "human", career: "Wizard", name: "Merlin",
            careerTalent: "Petty Magic", careerTalentEntry: "Petty Magic",
            spells: ["Dart", "Light", "Magic Flame"],
          }));
          S = makeWiz();
          step = "career";
          render();
          const magicVisibleForWiz = !document.querySelector('#nav [data-act="go"][data-arg="magic"]')?.classList.contains("step-hidden");
          // Cancel keeps Wizard and all 3 spells
          window.confirm = () => false;
          ACTIONS.chooseCareer("Soldier");
          const cancelKeptSpells = S.career === "Wizard" && S.spells.length === 3;
          // Confirm switches to Soldier and prunes all 3 spells
          window.confirm = () => true;
          ACTIONS.chooseCareer("Soldier");
          const careerChangePruned = S.career === "Soldier" && S.spells.length === 0;
          // Species change to Dwarf also prunes all 3 spells
          S = makeWiz();
          ACTIONS.chooseSpecies("dwarf");
          const speciesChangePruned = S.species === "dwarf" && S.spells.length === 0;
          const p04WizardPrunesOnCareerChange = magicVisibleForWiz && cancelKeptSpells && careerChangePruned && speciesChangePruned;

          window.confirm = origConfirm;
          window.alert = origAlert;
          window.fetch = origFetch;
          return {
            p05WarHammerPresent,
            p01NoDupEdits,
            p01MultiTabIsolation,
            p01TenCapNoReplace,
            p02NegSecretDmgBlocked,
            p02HugeSecretDmgClampsNoDebt,
            p02NegCorrBlockedAndClamp,
            p02OverPursePlayerBlocked,
            p02OverPurseGmBlockedAndDebtOverride,
            p02FractionalCoinsBlocked,
            p02XpNumericValidation,
            p02DecimalsRejected,
            p03DeletedCampaignCleared,
            p03DeleteLastClearsSession,
            p04BlankHidesMagic,
            p04WizardPrunesOnCareerChange,
          };
        })()`);
        Object.entries(drop1Res).forEach(([k, v]) => {
          if (!v) failures.push(`drop1-p0: failed check ${k}`);
        });

        // Drop 2 (P1-1..P1-4, P3-4, P3-5) E2E regression tests
        const drop2Res = await w.eval(`(() => {
          // --- P1-1: Duplicate talents grouped with ×2 on desktop and mobile sheet ---
          appRole = "player";
          S = migrateState(Object.assign(newState(), {
            species: "human", career: "Soldier", name: "Gunther", charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
            careerTalent: "Strong Back", careerTalentEntry: "Strong Back",
            boughtTalents: ["Strong Back"],
          }));
          step = "sheet";
          sheetUi.mobileTab = "all";
          render();
          const deskCards = [...document.querySelectorAll(".sheet .talent-card")].filter((el) => el.textContent.includes("Strong Back"));
          const mobCards = [...document.querySelectorAll(".sheet-mobile .m-tal")].filter((el) => el.textContent.includes("Strong Back"));
          const p11DesktopMobileGroupedTalents = deskCards.length === 1 && deskCards[0].textContent.includes("×2")
            && mobCards.length === 1 && mobCards[0].textContent.includes("×2");

          // --- P1-2: Armour career/bonus trappings keep Armour category & Enc while Carried, and show in Armour table when Worn ---
          S = migrateState(Object.assign(newState(), {
            species: "human", career: "Soldier", careerMode: "first", name: "Otto", charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
            l2Trappings: ["Breastplate", "Helmet"],
            trappingChoice: { 2: "Hand Weapon" },
          }));
          const invBefore = inventoryItems(S);
          const lbIt = invBefore.find((x) => x.name === "Leather Breastplate");
          const bpIt = invBefore.find((x) => x.name === "Breastplate");
          const hmIt = invBefore.find((x) => x.name === "Helmet");
          const carriedAreArmour = !!lbIt && !!bpIt && !!hmIt
            && trappingCategory(S, lbIt) === "Armour" && itemEnc(lbIt) === 1
            && trappingCategory(S, bpIt) === "Armour" && itemEnc(bpIt) === 3
            && trappingCategory(S, hmIt) === "Armour" && itemEnc(hmIt) === 2;
          S.itemLoc = { [lbIt.key]: "Worn", [bpIt.key]: "Worn", [hmIt.key]: "Worn" };
          const armRows = armourByLocation(S).rows;
          const wornInArmourTable = armRows.some((r) => r.name === "Leather Breastplate" && parseInt(r.ap, 10) === 1)
            && armRows.some((r) => r.name === "Breastplate" && parseInt(r.ap, 10) === 2)
            && armRows.some((r) => r.name === "Helmet" && parseInt(r.ap, 10) === 2);
          const p12ArmourBonusTrapping = carriedAreArmour && wornInArmourTable;

          // --- P1-3: Soldier Melee (Any One) excludes already-listed Melee (Basic) and blocks duplicate entry ---
          step = "skills";
          render();
          const rcSol = resolvedCareerSkills(S);
          const anyMelee = rcSol.find((r) => r.entry.includes("Melee (Any"));
          const meleeInput = anyMelee && document.querySelector('input[data-bind="careerSkillChoice.' + anyMelee.index + '"]');
          const dlId = meleeInput?.getAttribute("list");
          const dlOpts = dlId ? [...document.querySelectorAll("#" + dlId + " option")].map((o) => o.value) : [];
          const datalistExcludesBasic = !!meleeInput && dlOpts.length > 0 && !dlOpts.includes("Basic");
          if (meleeInput) {
            meleeInput.value = "Basic";
            applyBind(meleeInput);
          }
          const manualDuplicateBlocked = !!anyMelee && !S.careerSkillChoice[anyMelee.index];
          const p13NoDuplicateCareerSkill = datalistExcludesBasic && manualDuplicateBlocked;

          // --- P1-4: Starting Human Wizard with Petty Magic sees Second Sight as muted hint, not error ---
          S = migrateState(Object.assign(newState(), {
            species: "human", career: "Wizard", name: "Alaric", charMethod: "P",
            points: { WS: 10, BS: 10, S: 10, T: 10, I: 10, Ag: 10, Dex: 10, Int: 10, WP: 10, Fel: 10 },
            careerTalent: "Petty Magic", careerTalentEntry: "Petty Magic",
            careerAdv: { "Language (Magick)": 1, "Channelling (Aqshy)": 1 },
            careerSkillChoice: { 0: "Channelling (Aqshy)" },
          }));
          step = "magic";
          render();
          const magicIssues = issues(S, "magic");
          const ssLi = [...document.querySelectorAll(".req li")].find((li) => li.textContent.includes("Second Sight"));
          const p14SecondSightHintAtCreation = !magicIssues.some((m) => m.includes("Second Sight"))
            && !!ssLi && ssLi.classList.contains("muted") && !ssLi.classList.contains("warn");

          // --- P3-4: Setup lock deferred until Step 7 (background / ambition) ---
          S = migrateState(Object.assign(newState(), {
            species: "human", career: "Soldier", name: "Hans", charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
            speciesSkills: [
              { opt: "Cool", name: "Cool" }, { opt: "Evaluate", name: "Evaluate" },
              { opt: "Gossip", name: "Gossip" }, { opt: "Leadership", name: "Leadership" },
              { opt: "Melee (Basic)", name: "Melee (Basic)" },
            ],
            speciesTalentChoice: {},
            randomTalents: [
              { roll: 1, name: "Acute Sense (Sight)", base: "Acute Sense (Sight)" },
              { roll: 2, name: "Coolheaded", base: "Coolheaded" },
              { roll: 3, name: "Marksman", base: "Marksman" },
              { roll: 4, name: "Sharp", base: "Sharp" },
            ],
            dooming: { roll: 1, text: "Doom of the North" },
            careerSkillChoice: { 7: "Melee (Cavalry)", 9: "Ranged (Bow)" },
            careerAdv: { "Melee (Basic)": 2, Dodge: 2, Endurance: 2, Perception: 2 },
            careerTalent: "Strong Back", careerTalentEntry: "Strong Back",
            trappingChoice: { 2: "Hand Weapon" },
            wealth: { pennies: 480, text: "2 GC" },
            ambition: "",
          }));
          const unlockedBeforeStep7 = !isCharSetupComplete(S);
          S.ambition = "Become Captain";
          const lockedAfterStep7 = isCharSetupComplete(S);
          const p34LockDeferredUntilStep7 = unlockedBeforeStep7 && lockedAfterStep7;

          // --- P3-5: All 8 copy & label fixes ---
          // (a) No "GM GM:" in XP audit log
          S.xp = { total: 100, log: [{ label: "GM: Survived ambush", award: 100, cost: 0, source: "gm", ts: Date.now() }] };
          step = "advance";
          render();
          const noDoubleGmPlayer = !document.getElementById("main").textContent.includes("GM: Survived ambush")
            && document.getElementById("main").textContent.includes("Survived ambush");
          // (b) Player drawer says "Joined Campaigns"
          syncState.drawerOpen = true;
          renderVaultDrawerIntoDom();
          const drawerSaysJoined = document.getElementById("vaultDrawer").textContent.includes("Joined Campaigns (")
            && !document.getElementById("vaultDrawer").textContent.includes("GM Campaigns (");
          syncState.drawerOpen = false;
          // (e) Step 4 says "D · 100-point buy"
          step = "chars";
          S.rollsA = [10, 10, 10, 10, 10, 10, 10, 10, 10, 10];
          render();
          const step4SaysD = document.getElementById("main").textContent.includes("D · 100-point buy")
            && !document.getElementById("main").textContent.includes("C · 100-point buy");
          // (f) Magic optional says "continue to Personality"
          step = "magic";
          render();
          const magicSaysPersonality = document.getElementById("main").textContent.includes("continue to Personality");
          // (g) Step 6 Rat Catcher heading includes Career + Level 1 title
          S.career = "Rat Catcher";
          step = "talents";
          render();
          const ratCatcherHeadingOk = document.getElementById("main").textContent.includes("Rat Catcher — Rat Hunter (Level 1)");
          // (c) & (d) GM Overview uses Mute/Unmute, GM XP has no "GM GM:", GM Campaigns has no "syncing…."
          saveAuthSession({ uid: "gm1", email: "gm@test.com", displayName: "GM", idToken: "tok", refreshToken: "ref", expiresAt: Date.now() + 3600000 });
          saveGmCampaigns([{
            id: "cmp_copy0001", name: "Copy Test", gmUid: "gm1", gmUids: ["gm1"], gmName: "GM",
            inviteCode: "WFRP-COPY-1111", memberUids: ["p1"], order: ["p1:char_copy1234"],
            createdAt: 1000, updatedAt: Date.now(),
            party: [{ slotId: "p1:char_copy1234", uid: "p1", memberUid: "p1", playerLabel: "P1", charId: "char_copy1234", selectedCharId: "char_copy1234", status: "synced", chars: [{ id: "char_copy1234", name: "Hans", data: JSON.stringify(S) }] }],
            secrets: {}, hiddenTalents: {}, corruptionData: {}, gearData: {},
          }]);
          setActiveGmCampaignId("cmp_copy0001");
          appRole = "gm";
          gmHubState.verified = true;
          gmHubState.status = "syncing";
          gmUi.showSwitcher = true;
          render();
          const noSyncingPeriod = document.getElementById("main").textContent.includes("syncing…")
            && !document.getElementById("main").textContent.includes("syncing….");
          gmHubState.status = "synced";
          gmUi.showSwitcher = false;
          gmUi.tab = "overview";
          render();
          const muteBtnOk = [...document.querySelectorAll(".gm-tal-hide-btn")].some((b) => b.textContent === "Mute")
            && ![...document.querySelectorAll(".gm-tal-hide-btn")].some((b) => b.textContent === "Hide");
          gmUi.tab = "xp";
          render();
          const noDoubleGmInGmXp = !document.getElementById("main").textContent.includes("GM GM:");
          // (h) Second Sight spelling
          const secondSightFixed = !/percieve/i.test(findTalent("Second Sight")?.desc || "");

          const p35CopyAndLabels = noDoubleGmPlayer && drawerSaysJoined && step4SaysD
            && magicSaysPersonality && ratCatcherHeadingOk && noSyncingPeriod
            && muteBtnOk && noDoubleGmInGmXp && secondSightFixed;

          return {
            p11DesktopMobileGroupedTalents,
            p12ArmourBonusTrapping,
            p13NoDuplicateCareerSkill,
            p14SecondSightHintAtCreation,
            p34LockDeferredUntilStep7,
            p35CopyAndLabels,
          };
        })()`);
        Object.entries(drop2Res).forEach(([k, v]) => {
          if (!v) failures.push(`drop2: failed check ${k}`);
        });

        // Drop 3 (P2-1..P2-9) responsive & layout DOM checks
        const drop3Res = await w.eval(`(() => {
          appRole = "player";
          S = migrateState(Object.assign(newState(), {
            species: "human", career: "Soldier", name: "A".repeat(200), charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
          }));
          step = "skills";
          render();
          const p22SingleColSkills = !!document.querySelector(".skills-cols") && !document.querySelector(".skills-cols.cols");
          const brandHasTitle = document.getElementById("brandTitle")?.getAttribute("title")?.includes("A".repeat(20));
          const landscapeSel = document.querySelector("#nav .landscape-step-select");
          const p27LandscapeSelectAndLookupAttr = !!landscapeSel && document.body.getAttribute("data-lookup-open") === "0";
          step = "gear";
          shopFilter.tab = "market";
          render();
          const gearPlaceholder = document.querySelector('input[data-shop="q"]')?.getAttribute("placeholder") || "";
          const p29ShortGearPlaceholder = gearPlaceholder === "Search gear, group, quality…";

          // P2-6 GM 4+More bottom bar
          saveAuthSession({ uid: "gm1", email: "gm@test.com", displayName: "GM", idToken: "tok", refreshToken: "ref", expiresAt: Date.now() + 3600000 });
          saveGmCampaigns([{
            id: "cmp_nav00001", name: "C".repeat(120), gmUid: "gm1", gmUids: ["gm1"], gmName: "GM",
            inviteCode: "WFRP-NAVS-1111", memberUids: ["p1"], order: ["p1:char_nav12345"],
            createdAt: 1000, updatedAt: Date.now(),
            party: [{ slotId: "p1:char_nav12345", uid: "p1", memberUid: "p1", playerLabel: "P1", charId: "char_nav12345", selectedCharId: "char_nav12345", status: "synced", chars: [{ id: "char_nav12345", name: S.name, data: JSON.stringify(S) }] }],
            secrets: {}, hiddenTalents: {}, corruptionData: {}, gearData: {},
          }]);
          setActiveGmCampaignId("cmp_nav00001");
          appRole = "gm";
          gmHubState.verified = true;
          gmHubState.status = "synced";
          gmUi.showSwitcher = false;
          gmUi.tab = "overview";
          gmUi.moreOpen = false;
          render();
          const gmNavBtns = [...document.querySelectorAll("#mobileBottomNav .mbn-btn")];
          const gmFiveTabs = gmNavBtns.length === 5 && gmNavBtns[4].textContent.includes("More");
          ACTIONS.gmToggleMore();
          render();
          const moreSheetOpen = document.querySelectorAll("#appModal .gm-more-item").length === 3;
          ACTIONS.gmTab("gear");
          render();
          const moreSheetClosedOnSelect = !document.querySelector("#appModal .gm-more-sheet") && gmUi.tab === "gear";
          const p26GmFourPlusMore = gmFiveTabs && moreSheetOpen && moreSheetClosedOnSelect;

          return { p22SingleColSkills, brandHasTitle, p27LandscapeSelectAndLookupAttr, p29ShortGearPlaceholder, p26GmFourPlusMore };
        })()`);
        Object.entries(drop3Res).forEach(([k, v]) => {
          if (!v) failures.push(`drop3: failed check ${k}`);
        });

        // Drop 4 (P3-1..P3-3, P3-6..P3-13) UX polish & routing regression tests
        const drop4Res = await w.eval(`(() => {
          const origConfirm = window.confirm;
          const origFetch = window.fetch;

          // --- P3-1: Character picker + confirm when moving character out of another campaign ---
          saveAuthSession({ uid: "u1", email: "u1@test.com", displayName: "Player1", idToken: "tok", refreshToken: "ref", expiresAt: Date.now() + 3600000 });
          saveRoster({ activeId: null, chars: {} });
          appRole = "player";
          S = rosterCreateNew(migrateState(Object.assign(newState(), { species: "human", career: "Soldier", name: "Dietrich" })));
          const id1 = rosterActiveId();
          const rTmp = loadRoster();
          rTmp.chars[id1].campaignId = "cmp_old00001";
          saveRoster(rTmp);
          savePlayerJoinedCampaigns([{ campaignId: "cmp_old00001", name: "Campaign Alpha", gmName: "GM1", inviteCode: "WFRP-ALPH-1111", charIds: [id1] }]);
          syncState.drawerOpen = true;
          syncState.inviteInput = "WFRP-BETA-2222";
          syncState.joinCharId = id1;
          render();
          const hasJoinCharPicker = !!document.querySelector('select[data-vault="joinChar"]');
          let confirmPrompt = "";
          let fetchCalled = false;
          window.confirm = (msg) => { confirmPrompt = String(msg || ""); return false; };
          window.fetch = async () => { fetchCalled = true; return { ok: true, status: 200, json: async () => ({}) }; };
          ACTIONS.playerJoinCmp();
          const p31JoinCharPickerAndConfirm = hasJoinCharPicker && confirmPrompt.includes("Campaign Alpha") && !fetchCalled;
          syncState.drawerOpen = false;
          syncState.inviteInput = "";

          // --- P3-2 & P3-3: Empty GM campaign keeps per-tab headings + accurate invite copy ---
          saveGmCampaigns([{
            id: "cmp_empty001", name: "Fresh Campaign", gmUid: "u1", gmUids: ["u1"], gmName: "GM1",
            inviteCode: "WFRP-EMPT-1111", memberUids: [], order: [], createdAt: 1000, updatedAt: Date.now(),
            party: [], joinRequests: [], archives: [], secrets: {}, hiddenTalents: {}, corruptionData: {}, gearData: {},
          }]);
          setActiveGmCampaignId("cmp_empty001");
          appRole = "gm";
          gmHubState.verified = true;
          gmHubState.status = "synced";
          gmUi.showSwitcher = false;
          gmUi.tab = "party";
          render();
          const emptyPartyHeading = document.querySelector("#main h1")?.textContent === "GM View — Party Overview"
            && !!document.querySelector('#main [data-act="gmTab"][data-arg="vaults"]');
          gmUi.tab = "combat";
          render();
          const emptyCombatHeading = document.querySelector("#main h1")?.textContent === "GM View — Combat";
          gmUi.tab = "vaults";
          render();
          const inviteCopyOk = document.getElementById("main").textContent.includes("approve every player");
          const p32EmptyGmTabHeadings = emptyPartyHeading && emptyCombatHeading && inviteCopyOk;

          // --- P3-6: Step 2 Roll All preserves typed name + live header update ---
          appRole = "player";
          S = migrateState(Object.assign(newState(), { species: "human", name: "" }));
          step = "appearance";
          render();
          const nameIn = document.querySelector('input[data-bind="name"]');
          nameIn.value = "Geralt";
          nameIn.dispatchEvent(new Event("input", { bubbles: true }));
          const liveBrandUpdated = document.getElementById("brandTitle").textContent.includes("Geralt");
          ACTIONS.rollAllAppearance();
          const rollAllKeptName = S.name === "Geralt" && !!S.appearance.age && !!S.appearance.height;
          const p36RollAllPreservesNameAndLiveHeader = liveBrandUpdated && rollAllKeptName;

          // --- P3-7: Next blocks blank Step 1 without species ---
          S = newState();
          step = "species";
          render();
          ACTIONS.nextStep("appearance");
          const blockedOnBlankSpecies = step === "species";
          S.species = "human";
          ACTIONS.nextStep("appearance");
          const advancedWithSpecies = step === "appearance";
          const p37NextBlocksMissingSpecies = blockedOnBlankSpecies && advancedWithSpecies;

          // --- P3-8: Age & Height validation ---
          step = "appearance";
          render();
          const ageIn = document.querySelector('input[data-bind="appearance.age"]');
          const hIn = document.querySelector('input[data-bind="appearance.height"]');
          ageIn.value = "-42.5"; applyBind(ageIn);
          const badAgeNegBlocked = S.appearance.age === "";
          ageIn.value = "1500"; applyBind(ageIn);
          const badAgeHighBlocked = S.appearance.age === "";
          ageIn.value = "28"; applyBind(ageIn);
          const goodAgeAccepted = S.appearance.age === "28";
          hIn.value = "999999.99 cm <b>"; applyBind(hIn);
          const badHeightBlocked = S.appearance.height === "";
          hIn.value = "5'10\\""; applyBind(hIn);
          const goodImpHeight = S.appearance.height === "5'10\\"";
          hIn.value = "178 cm"; applyBind(hIn);
          const goodCmHeight = S.appearance.height === "178 cm";
          S.appearance.heightFreeText = true;
          hIn.value = "Tall for a Halfling"; applyBind(hIn);
          const freeTextOk = S.appearance.height === "Tall for a Halfling";
          hIn.value = "<b>Tall</b>"; applyBind(hIn);
          const freeTextBlocksHtml = S.appearance.height === "Tall for a Halfling";
          const p38AgeHeightValidation = badAgeNegBlocked && badAgeHighBlocked && goodAgeAccepted && badHeightBlocked && goodImpHeight && goodCmHeight && freeTextOk && freeTextBlocksHtml;

          // --- P3-9: Manual 2d10 roll validation ---
          const rollEl = document.createElement("input");
          rollEl.dataset.bind = "rollsA.0";
          rollEl.value = "25"; applyBind(rollEl);
          const badRollHigh = S.rollsA[0] == null;
          rollEl.value = "10.5"; applyBind(rollEl);
          const badRollDec = S.rollsA[0] == null;
          rollEl.value = "14"; applyBind(rollEl);
          const p39ManualRollValidation = badRollHigh && badRollDec && S.rollsA[0] === 14;

          // --- P3-10: Vault Copy suffix always present ---
          saveRoster({ activeId: null, chars: {} });
          rosterCreateNew(migrateState(Object.assign(newState(), { name: "Hans" })));
          const copyNamed = rosterDuplicateById(rosterActiveId());
          rosterCreateNew(migrateState(Object.assign(newState(), { name: "" })));
          const copyUnnamed = rosterDuplicateById(rosterActiveId());
          const p310CopySuffixAlways = copyNamed?.name === "Hans (Copy)" && copyUnnamed?.name === "Unnamed (Copy)";

          // --- P3-11: Persistent Undo last XP across reloads ---
          saveRoster({ activeId: null, chars: {} });
          S = rosterCreateNew(migrateState(Object.assign(newState(), {
            species: "human", career: "Soldier", name: "UndoHero", charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
            xp: { total: 200, log: [] },
          })));
          const undoCid = rosterActiveId();
          undoStack.length = 0;
          spend(25, "WS +1", false);
          S.adv.chars.WS = (S.adv.chars.WS || 0) + 1;
          save();
          // Simulate page reload by wiping in-memory undoStack and reloading from storage
          undoStack.length = 0;
          loadUndoStackForChar(undoCid);
          const restoredUndoCount = undoStack.length;
          ACTIONS.undo();
          const p311PersistentXpUndo = restoredUndoCount === 1 && xpSpent(S) === 0 && !(S.adv.chars.WS > 0);

          // --- P3-12: Escape closes Share modal, Feedback modal, GM More sheet, Drawer, and Lookup ---
          const escKey = () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
          shareUi.open = true; escKey(); const escShare = !shareUi.open;
          feedbackUi.open = true; escKey(); const escFb = !feedbackUi.open;
          gmUi.moreOpen = true; escKey(); const escMore = !gmUi.moreOpen;
          syncState.drawerOpen = true; escKey(); const escDrawer = !syncState.drawerOpen;
          lookupFilter.open = true; escKey(); const escLookup = !lookupFilter.open;
          const p312EscapeClosesAllModals = escShare && escFb && escMore && escDrawer && escLookup;

          // --- P3-13: Hash URL routing ---
          appRole = "player";
          ACTIONS.go("gear");
          const hashGearOk = window.location.hash === "#player/gear";
          applyRouteFromHash("#gm/combat");
          const hashGmOk = appRole === "gm" && gmUi.tab === "combat";
          applyRouteFromHash("#player/skills");
          const hashPlayerOk = appRole === "player" && step === "skills";
          const p313HashRouting = hashGearOk && hashGmOk && hashPlayerOk;

          window.confirm = origConfirm;
          window.fetch = origFetch;
          return {
            p31JoinCharPickerAndConfirm,
            p32EmptyGmTabHeadings,
            p36RollAllPreservesNameAndLiveHeader,
            p37NextBlocksMissingSpecies,
            p38AgeHeightValidation,
            p39ManualRollValidation,
            p310CopySuffixAlways,
            p311PersistentXpUndo,
            p312EscapeClosesAllModals,
            p313HashRouting,
          };
        })()`);
        Object.entries(drop4Res).forEach(([k, v]) => {
          if (!v) failures.push(`drop4: failed check ${k}`);
        });

        // Drop 5 (P3-15) & Final Regression Checklist
        const drop5Res = await probe.w.eval(`(async () => {
          const origFetch = window.fetch;
          const origConfirm = window.confirm;
          window.confirm = () => true;

          // --- P3-15: GM Combat Round/Turn tracker, NPCs & Direct PC Condition Toggles ---
          let patchedChar = null;
          window.fetch = async (url, opts) => {
            if (opts && opts.method === "PATCH" && String(url).includes("/characters/")) {
              const body = JSON.parse(opts.body || "{}");
              const raw = body.fields?.data?.stringValue;
              if (raw) patchedChar = JSON.parse(raw);
            }
            return { ok: true, status: 200, json: async () => ({ fields: {} }) };
          };
          saveAuthSession({ uid: "gm5", email: "gm5@test.com", displayName: "GM5", idToken: "t", refreshToken: "r", expiresAt: Date.now() + 3600000 });
          const pcHero = migrateState(Object.assign(newState(), {
            species: "human", career: "Soldier", name: "Hans", charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
          }));
          const slotId = "p5:char_p5000001";
          saveGmCampaigns([{
            id: "cmp_d5000001", name: "Drop5Cmp", gmUid: "gm5", gmUids: ["gm5"], gmName: "GM5",
            inviteCode: "WFRP-DRP5-0001", memberUids: ["p5"], order: [slotId],
            createdAt: 1000, updatedAt: Date.now(),
            party: [{ slotId, uid: "p5", memberUid: "p5", playerLabel: "P5", charId: "char_p5000001", selectedCharId: "char_p5000001", status: "synced", chars: [{ id: "char_p5000001", name: "Hans", data: JSON.stringify(pcHero) }] }],
            secrets: {}, hiddenTalents: {}, corruptionData: {}, gearData: {},
            combatTracker: { round: 1, turnIdx: 0, npcs: [] },
          }]);
          setActiveGmCampaignId("cmp_d5000001");
          gmHubState.verified = true;
          gmHubState.status = "synced";
          appRole = "gm";
          gmUi.showSwitcher = false;
          gmUi.tab = "combat";
          render();
          const hasRoundBar = !!document.querySelector(".gm-round-bar") && document.querySelector(".gm-round-pill")?.textContent?.includes("Round 1");
          gmUi.npcDraft = { name: "Skaven Clanrat", init: "45", wounds: "10", tb: "3", note: "Rusty spear" };
          ACTIONS.gmNpcAdd();
          render();
          const tr1 = getGmCombatTracker();
          const ord1 = gmCombatTurnOrder();
          const npc = tr1.npcs[0];
          const npcAddedAndFirst = !!npc && ord1.length === 2 && ord1[0].kind === "npc" && ord1[0].name === "Skaven Clanrat";
          ACTIONS.gmCombatTurn("1");
          ACTIONS.gmCombatTurn("1");
          const trWrap = getGmCombatTracker();
          const wrappedToRound2 = trWrap.round === 2 && trWrap.turnIdx === 0;
          ACTIONS.gmCombatTurn("-1");
          const trPrev = getGmCombatTracker();
          const prevBackOk = trPrev.round === 1 && trPrev.turnIdx === 1;
          ACTIONS.gmCombatReset();
          const trReset = getGmCombatTracker();
          const resetOk = trReset.round === 1 && trReset.turnIdx === 0;
          ACTIONS.gmNpcHp(npc.id + "|-10");
          ACTIONS.gmNpcCond(npc.id + "|Bleeding");
          const npcDamagedAndCond = getGmCombatTracker().npcs[0]?.curW === 0 && getGmCombatTracker().npcs[0]?.conds?.Bleeding === 1;
          ACTIONS.gmNpcClearDead();
          const npcCleared = getGmCombatTracker().npcs.length === 0;
          // Direct PC condition toggle + stack + decrement
          ACTIONS.gmCombatCond(slotId + "|Bleeding");
          await new Promise((r) => setTimeout(r, 20));
          const condAdded = patchedChar?.conditions?.Bleeding === 1;
          ACTIONS.gmCombatCond(slotId + "|Bleeding|1");
          await new Promise((r) => setTimeout(r, 20));
          const condStacked = patchedChar?.conditions?.Bleeding === 2;
          ACTIONS.gmCombatCond(slotId + "|Bleeding|-1");
          await new Promise((r) => setTimeout(r, 20));
          const condDecr = patchedChar?.conditions?.Bleeding === 1;
          const p315GmCombatTrackerAndConds = hasRoundBar && npcAddedAndFirst && wrappedToRound2 && prevBackOk && resetOk && npcDamagedAndCond && npcCleared && condAdded && condStacked && condDecr;

          // --- Regression Checklist: Polish diacritics & emoji round-trip ---
          const plTxt = "Zażółć gęślą jaźń ⚔️🛡️";
          const plHero = migrateState(Object.assign(newState(), {
            species: "human", career: "Soldier", name: plTxt, charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
            appearance: { age: "24", height: "180 cm", eyes: "Brown", hair: "Black", desc: plTxt },
            ambition: plTxt,
            characterNotes: plTxt,
            customItems: [{ name: plTxt, enc: 1, category: "trap" }],
            xp: { total: 100, log: [{ label: plTxt, award: 100 }] },
            moneyAdded: [{ pennies: 12, note: plTxt }],
          }));
          const plParsed = validateCharacterJson(JSON.stringify(plHero));
          appRole = "player"; step = "sheet"; S = plParsed.state; render();
          const regPolishAndEmojiRoundTrip = plParsed.ok
            && plParsed.state.name === plTxt
            && plParsed.state.characterNotes === plTxt
            && plParsed.state.customItems[0].name === plTxt
            && document.getElementById("main").textContent.includes(plTxt);

          // --- Regression Checklist: XSS escaping across user inputs ---
          const xss = "<b>xss</b><script>window.__xssFired=1</script>";
          delete window.__xssFired;
          const xssHero = migrateState(Object.assign(newState(), {
            species: "human", career: "Soldier", name: xss, charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
            appearance: { age: "24", height: "180 cm", eyes: "Brown", hair: "Black", desc: xss },
            criticals: [xss],
            customItems: [{ name: xss, enc: 1, category: "trap" }],
            characterNotes: xss,
            xp: { total: 50, log: [{ label: xss, award: 50 }] },
            moneyAdded: [{ pennies: 12, note: xss }],
          }));
          S = xssHero;
          let xssInjected = false;
          for (const stp of ["sheet", "xp", "gear"]) {
            appRole = "player"; step = stp; render();
            const main = document.getElementById("main");
            if (main.querySelector("script")) xssInjected = true;
            if ([...main.querySelectorAll("b")].some((b) => b.textContent === "xss")) xssInjected = true;
          }
          // Check GM combat view with XSS in campaign name & NPC name
          const cmps = loadGmCampaigns();
          cmps[0].name = xss;
          cmps[0].combatTracker = { round: 1, turnIdx: 0, npcs: [{ id: "npc_xss1", name: xss, init: 40, maxW: 10, curW: 10, tb: 3, note: xss, conds: {} }] };
          saveGmCampaigns(cmps);
          appRole = "gm"; gmUi.showSwitcher = false; gmUi.tab = "combat"; render();
          const gmMain = document.getElementById("main");
          if (gmMain.querySelector("script")) xssInjected = true;
          if ([...gmMain.querySelectorAll("b")].some((b) => b.textContent === "xss")) xssInjected = true;
          const regXssEscapingEverywhere = !xssInjected && !window.__xssFired;

          // --- Regression Checklist: Legacy saved character JSON compatibility ---
          const legacyJson = JSON.stringify({
            version: 1, species: "human", career: "Soldier", name: "OldGuard",
            charMethod: "P",
            points: { WS: 10, BS: 10, S: 10, T: 10, I: 10, Ag: 10, Dex: 10, Int: 10, WP: 10, Fel: 10 },
          });
          const legacyRes = validateCharacterJson(legacyJson);
          appRole = "player"; step = "sheet"; S = legacyRes.state; render();
          const regLegacySaveCompat = legacyRes.ok
            && legacyRes.state.name === "OldGuard"
            && document.getElementById("main").textContent.includes("OldGuard");

          window.confirm = origConfirm;
          window.fetch = origFetch;
          return {
            p315GmCombatTrackerAndConds,
            regPolishAndEmojiRoundTrip,
            regXssEscapingEverywhere,
            regLegacySaveCompat,
          };
        })()`);
        Object.entries(drop5Res).forEach(([k, v]) => {
          if (!v) failures.push(`drop5: failed check ${k}`);
        });

        // 14-item Playtest Feedback Batch Checks
        const fb14Res = await probe.w.eval(`(async () => {
          const origFetch = window.fetch;
          const origConfirm = window.confirm;
          const origBridge = window.AndroidBridge;
          window.confirm = () => true;

          // #1 & #2 & #13: AndroidBridge saveJson, pickPortrait, #portraitIn outside .actions, Keep Awake
          const bridgeLog = [];
          window.AndroidBridge = {
            saveFile: (fn, mime, b64) => bridgeLog.push({ op: "saveFile", fn, mime, len: (b64 || "").length }),
            pickPortrait: () => bridgeLog.push({ op: "pickPortrait" }),
            setKeepScreenOn: (on) => bridgeLog.push({ op: "keepOn", on }),
          };
          appRole = "player"; step = "sheet";
          saveRoster({ activeId: null, chars: {} });
          S = rosterCreateNew(migrateState(Object.assign(newState(), {
            species: "human", career: "Soldier", name: "Dietrich", charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
            ambition: "Become Captain", partyAmbition: "Save Middenheim",
            inventory: [
              { name: "Riding Horse", price: 0, enc: "–", loot: true },
              { name: "Saddlebags", price: 0, enc: "4", loot: true },
              { name: "Rope", price: 0, enc: "1", loot: true },
            ],
            itemLoc: { "buy:1": "Riding Horse", "buy:2": "Saddlebags" },
          })));
          ACTIONS.saveJson();
          const saveCall = bridgeLog.find((x) => x.op === "saveFile");
          const fb1AndroidJsonNonEmpty = !!saveCall && saveCall.len > 40;

          const portraitOutsideActions = !document.querySelector(".actions #portraitIn") && !!document.getElementById("portraitIn");
          ACTIONS.uploadPortrait();
          const pickedNative = bridgeLog.some((x) => x.op === "pickPortrait");
          const sampleJpg = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==";
          window.__onNativePortraitPicked(sampleJpg, null);
          const fb2MobilePortraitFixed = portraitOutsideActions && pickedNative && S.portrait === sampleJpg;

          // #13: Keep Screen Awake toggle
          keepAwakeEnabled = false;
          ACTIONS.toggleKeepAwake();
          render();
          const wakeBtn = document.getElementById("wakeToggleBtn");
          const fb13KeepAwake = keepAwakeEnabled && wakeBtn?.getAttribute("aria-pressed") === "true" && bridgeLog.some((x) => x.op === "keepOn" && x.on === true);
          ACTIONS.toggleKeepAwake();

          // #4: Saddlebags on Horse in Gear Shop & Sheet
          step = "gear"; shopFilter.tab = "owned"; render();
          const sbSel = document.querySelector('select[data-act-change="setItemStorage"][data-arg="buy:1"]');
          const fb4SaddlebagsOnHorseUi = !!sbSel && [...sbSel.options].some((o) => o.value === "Riding Horse") && document.getElementById("main").textContent.toLowerCase().includes("on riding horse");

          // #5: Portrait Lightbox Modal instead of immediate file picker
          step = "sheet"; render();
          const pBtn = document.querySelector('.sheet button[data-act="openPortraitModal"]');
          if (pBtn) pBtn.click();
          const fb5PortraitLightbox = portraitModal.open && !!document.querySelector(".portrait-modal-card .portrait-modal-img");
          ACTIONS.closePortraitModal();

          // #14: Official Book-Style Print Sheet rendered in DOM
          const fb14PrintBookSheet = !!document.querySelector(".print-book-sheet .pb-page-1")
            && !!document.querySelector(".print-book-sheet .pb-page-2")
            && !!document.querySelector(".print-book-sheet .pb-char-tbl")
            && document.querySelector(".print-book-sheet").textContent.includes("HIT LOCATIONS");

          // #7: Synced / Account opens as fixed modal popup overlay
          ACTIONS.toggleVault();
          render();
          const fb7SyncedPopupModal = syncState.drawerOpen && !!document.querySelector("#vaultDrawer .vault-modal-backdrop");
          ACTIONS.toggleVault();

          // #9: Sync Conflict Stash on two-sided conflict
          saveSyncConflicts([]);
          const cid = rosterActiveId();
          const locRoster = loadRoster();
          locRoster.chars[cid].dirty = true;
          locRoster.chars[cid].syncedUpdatedAt = 1000;
          locRoster.chars[cid].updatedAt = 1500;
          saveRoster(locRoster);
          const remoteCopy = Object.assign({}, S, { name: "Dietrich Cloud", xp: { total: 100, log: [{ label: "GM: Boss", award: 100, source: "gm" }] }, curWounds: 8, corruption: 2 });
          saveAuthSession({ uid: "u9", email: "u9@test.com", displayName: "U9", idToken: "t", refreshToken: "r", expiresAt: Date.now() + 3600000 });
          window.fetch = async (url) => {
            if (String(url).includes("/characters?")) {
              return { ok: true, status: 200, json: async () => ({ documents: [{
                name: "projects/char-dkl22-vault/databases/(default)/documents/users/u9/characters/" + cid,
                fields: {
                  name: { stringValue: "Dietrich Cloud" },
                  species: { stringValue: "Human" },
                  career: { stringValue: "Soldier" },
                  campaignId: { stringValue: "" },
                  updatedAt: { integerValue: "2000" },
                  data: { stringValue: JSON.stringify(remoteCopy) },
                },
              }] }) };
            }
            if (String(url).includes(":runQuery")) return { ok: true, status: 200, json: async () => [] };
            return { ok: true, status: 200, json: async () => ({ fields: {} }) };
          };
          clearPlayerNotifs();
          await syncAccountNow({ onActiveUpdated: applySyncedActiveCharacter, onAnyUpdated: () => render() });
          const stashed = loadSyncConflicts();
          const fb9ConflictStash = stashed.length === 1 && stashed[0].charId === cid;
          const fb12GmNotifications = loadPlayerNotifs().length >= 1 && loadPlayerNotifs()[0].summary.includes("XP +100") && loadPlayerNotifs()[0].summary.includes("Wounds");
          const recov = restoreSyncConflict(stashed[0].id, "copy");
          const fb9RestoreWorks = recov.ok && loadSyncConflicts().length === 0;

          // #3: playerJoinCampaign pre-links campaignId on chosen unlinked character
          const joinCharId = rosterActiveId();
          const rJoin = loadRoster();
          rJoin.chars[joinCharId].campaignId = "";
          saveRoster(rJoin);
          window.fetch = async (url, opts) => {
            if (String(url).includes("/invites/WFRP-JOIN-1111")) {
              return { ok: true, status: 200, json: async () => ({
                name: "projects/char-dkl22-vault/databases/(default)/documents/invites/WFRP-JOIN-1111",
                fields: { campaignId: { stringValue: "cmp_join00001" }, name: { stringValue: "JoinTest" }, gmName: { stringValue: "GM" }, gmUid: { stringValue: "gmOther" }, createdAt: { integerValue: "1000" } },
              }) };
            }
            if (String(url).includes("/members/u9")) return { ok: false, status: 404, json: async () => ({}) };
            if (String(url).includes("/joinRequests/u9") && (!opts || !opts.method)) return { ok: false, status: 404, json: async () => ({}) };
            return { ok: true, status: 200, json: async () => ({ fields: {} }) };
          };
          await playerJoinCampaign("WFRP-JOIN-1111", joinCharId, "U9", "hi");
          const linkedImmediately = loadRoster().chars[joinCharId]?.campaignId === "cmp_join00001";
          await playerCancelJoinRequest("cmp_join00001");
          const unlinkedOnCancel = loadRoster().chars[joinCharId]?.campaignId === "";
          const fb3InstantJoinPrelink = linkedImmediately && unlinkedOnCancel;

          // #11: Campaign Party Mates modal
          savePlayerJoinedCampaigns([{
            campaignId: "cmp_party0001", name: "Reikland", gmName: "GM", inviteCode: "WFRP-PRTY-1111",
            charIds: [joinCharId], playerLabel: "U9", setupLocks: {}, unlockRequests: {},
            partyCards: [
              { charId: "ch_friend0001", ownerUid: "uFriend", playerLabel: "Anna", name: "Brigitte", species: "Human", career: "Witch Hunter", careerTitle: "Interrogator", status: "Silver 1", curWounds: 11, maxWounds: 14, ambition: "Burn Heretics", partyAmbition: "Save Middenheim", portrait: sampleJpg, updatedAt: 1000 },
            ],
          }]);
          ACTIONS.openPartyModal("cmp_party0001");
          render();
          const fb11CampaignFriends = !!document.querySelector(".party-modal-card .party-friend-card") && document.getElementById("appModal").textContent.includes("Brigitte");
          ACTIONS.closePartyModal();

          // #6 & #10: GM portrait left-alignment (.gm-head-id) + Ambitions in GM Party Overview
          saveGmCampaigns([{
            id: "cmp_gm140001", name: "GmCheck", gmUid: "u9", gmUids: ["u9"], gmName: "GM",
            inviteCode: "WFRP-GM14-0001", memberUids: ["p1"], order: ["p1:char_gm140001"],
            createdAt: 1000, updatedAt: Date.now(),
            party: [{ slotId: "p1:char_gm140001", uid: "p1", memberUid: "p1", playerLabel: "P1", charId: "char_gm140001", selectedCharId: "char_gm140001", status: "synced", chars: [{ id: "char_gm140001", name: "Dietrich", data: JSON.stringify(S) }] }],
            secrets: {}, hiddenTalents: {}, corruptionData: {}, gearData: {},
          }]);
          setActiveGmCampaignId("cmp_gm140001");
          gmHubState.verified = true;
          appRole = "gm"; gmUi.showSwitcher = false; gmUi.tab = "overview"; render();
          const fb6GmHeadIdConsistent = !!document.querySelector(".gm-card-head .gm-head-id .portrait-frame");
          gmUi.tab = "party"; render();
          const fb10GmPartyAmbitions = !!document.querySelector(".gm-party-amb-box") && document.getElementById("main").textContent.includes("Save Middenheim") && document.getElementById("main").textContent.includes("Become Captain");

          window.AndroidBridge = origBridge;
          window.confirm = origConfirm;
          window.fetch = origFetch;
          return {
            fb1AndroidJsonNonEmpty,
            fb2MobilePortraitFixed,
            fb3InstantJoinPrelink,
            fb4SaddlebagsOnHorseUi,
            fb5PortraitLightbox,
            fb6GmHeadIdConsistent,
            fb7SyncedPopupModal,
            fb9ConflictStash,
            fb9RestoreWorks,
            fb10GmPartyAmbitions,
            fb11CampaignFriends,
            fb12GmNotifications,
            fb13KeepAwake,
            fb14PrintBookSheet,
          };
        })()`);
        Object.entries(fb14Res).forEach(([k, v]) => {
          if (!v) failures.push(`fb14: failed check ${k}`);
        });

        // New Feedback Batch: Campaign second-char checkbox (fb_g6rv7r6fjx56) & Auto /errorLogs (fb_hy3bnt9tctt1)
        const fbNewRes = await probe.w.eval(`(async () => {
          const origFetch = window.fetch;
          const origConfirm = window.confirm;
          window.confirm = () => true;

          // 1. fb_g6rv7r6fjx56: Clicking second character checkbox inside Account modal fires change & adds char to campaign
          appRole = "player"; step = "sheet";
          saveRoster({ activeId: null, chars: {} });
          const c1 = rosterCreateNew(migrateState(Object.assign(newState(), { species: "human", career: "Soldier", name: "FirstHero" })));
          const id1 = rosterActiveId();
          const c2 = rosterCreateNew(migrateState(Object.assign(newState(), { species: "dwarf", career: "Slayer", name: "SecondHero" })));
          const id2 = rosterActiveId();
          S = c2;
          saveAuthSession({ uid: "uMulti", email: "m@test.com", displayName: "M", idToken: "t", refreshToken: "r", expiresAt: Date.now() + 3600000 });
          savePlayerJoinedCampaigns([{
            campaignId: "cmp_multi0001", name: "MultiCmp", gmName: "GM", inviteCode: "WFRP-MULT-1111",
            charIds: [id1], playerLabel: "M", setupLocks: {}, unlockRequests: {}, partyCards: [],
          }]);
          let patchedMemberIds = null;
          let pushedChar2 = false;
          window.fetch = async (url, opts) => {
            const u = String(url);
            if (u.includes("/members/uMulti") && (!opts || !opts.method)) {
              return { ok: true, status: 200, json: async () => ({
                name: "projects/char-dkl22-vault/databases/(default)/documents/campaigns/cmp_multi0001/members/uMulti",
                fields: {
                  uid: { stringValue: "uMulti" }, playerLabel: { stringValue: "M" },
                  charIds: { arrayValue: { values: [{ stringValue: id1 }] } },
                  inviteCode: { stringValue: "WFRP-MULT-1111" },
                  joinedAt: { integerValue: "1000" }, updatedAt: { integerValue: "1000" },
                },
              }) };
            }
            if (u.includes("/members/uMulti") && opts?.method === "PATCH") {
              const b = JSON.parse(opts.body || "{}");
              patchedMemberIds = (b.fields?.charIds?.arrayValue?.values || []).map((v) => v.stringValue);
              return { ok: true, status: 200, json: async () => b };
            }
            if (u.includes("/characters/" + id2) && opts?.method === "PATCH") {
              pushedChar2 = true;
              return { ok: true, status: 200, json: async () => ({ fields: {} }) };
            }
            if (u.includes(":runQuery")) return { ok: true, status: 200, json: async () => [] };
            return { ok: true, status: 200, json: async () => ({ fields: {} }) };
          };
          syncState.drawerOpen = true;
          render();
          const chk2 = document.querySelector('input[type="checkbox"][data-act-change="playerToggleCmpChar"][data-arg="cmp_multi0001|' + id2 + '"]');
          if (chk2) chk2.click();
          await new Promise((r) => setTimeout(r, 40));
          const fbCheckboxAddsSecondChar = !!chk2
            && Array.isArray(patchedMemberIds)
            && patchedMemberIds.includes(id1)
            && patchedMemberIds.includes(id2)
            && pushedChar2;
          syncState.drawerOpen = false;

          // 2. fb_hy3bnt9tctt1: Automatic error reporting to /errorLogs with redaction & dedup
          errorLogSession.seen.clear();
          errorLogSession.sent = 0;
          errorLogSession.lastAt = 0;
          errorLogSession.inFlight = false;
          const errPosts = [];
          window.fetch = async (url, opts) => {
            if (String(url).includes("/errorLogs/") && opts?.method === "PATCH") {
              errPosts.push({ url: String(url), body: JSON.parse(opts.body || "{}") });
            }
            return { ok: true, status: 200, json: async () => ({ fields: {} }) };
          };
          await reportAppError({
            source: "onerror",
            message: "TypeError for dekiel666@gmail.com?key=SECRET999",
            stack: "Error: boom at app.js:42",
            screen: "player:sheet",
            platform: "Android App",
          });
          // Same error again -> deduplicated!
          await reportAppError({
            source: "onerror",
            message: "TypeError for dekiel666@gmail.com?key=SECRET999",
            stack: "Error: boom at app.js:42",
            screen: "player:sheet",
            platform: "Android App",
          });
          const flds = errPosts[0]?.body?.fields || {};
          const fbAutoErrorLogs = errPosts.length === 1
            && errPosts[0].url.includes("/errorLogs/err_")
            && flds.source?.stringValue === "onerror"
            && flds.status?.stringValue === "open"
            && flds.message?.stringValue?.includes("[email]")
            && flds.message?.stringValue?.includes("key=[redacted]")
            && !flds.message?.stringValue?.includes("SECRET999");

          // Validation toast does NOT spam /errorLogs; real runtime error toast DOES
          errorLogSession.lastAt = 0;
          showToast("Enter a campaign name.", "error");
          await new Promise((r) => setTimeout(r, 25));
          const noValidationSpam = errPosts.length === 1;
          showToast("Failed to sync Wounds: HTTP 500", "error");
          await new Promise((r) => setTimeout(r, 25));
          const toastReportsRealErr = errPosts.length === 2 && errPosts[1].body?.fields?.source?.stringValue === "toast";

          window.confirm = origConfirm;
          window.fetch = origFetch;
          return { fbCheckboxAddsSecondChar, fbAutoErrorLogs, noValidationSpam, toastReportsRealErr };
        })()`);
        Object.entries(fbNewRes).forEach(([k, v]) => {
          if (!v) failures.push(`fbNew: failed check ${k}`);
        });

        // Multi-device anti-duplication & error-filter checks (fb_ikvjrpvxi5xm)
        const fbDupRes = await probe.w.eval(`(async () => {
          const origFetch = window.fetch;
          const origConfirm = window.confirm;
          window.confirm = () => true;

          // 1. syncedUpdatedAt is preserved across edits (rosterSaveActiveState)
          saveAuthSession({ uid: "uDup", email: "d@test.com", displayName: "D", idToken: "t", refreshToken: "r", expiresAt: Date.now() + 3600000 });
          const heroA = migrateState(Object.assign(newState(), { species: "human", career: "Soldier", name: "Dietrich" }));
          const heroDeleted = migrateState(Object.assign(newState(), { species: "dwarf", career: "Slayer", name: "DeletedOnPC" }));
          const heroDirtyDel = migrateState(Object.assign(newState(), { species: "elf", career: "Scout", name: "DirtyDeletedOnPC" }));
          const heroClone = migrateState(Object.assign(newState(), { species: "human", career: "Soldier", name: "Dietrich" }));
          const heroBlank = newState();
          saveSyncConflicts([]);
          saveRoster({
            activeId: "ch_keep000001",
            syncedUid: "uDup",
            lastSyncAt: 1000,
            chars: {
              ch_keep000001: { id: "ch_keep000001", name: "Dietrich", species: "Human", career: "Soldier", campaignId: "cmp_x0000001", ownerUid: "uDup", syncedUpdatedAt: 1000, createdLocallyAt: 0, updatedAt: 1000, dirty: false, deleted: false, data: JSON.stringify(heroA) },
              ch_zomb000001: { id: "ch_zomb000001", name: "DeletedOnPC", species: "Dwarf", career: "Slayer", campaignId: "", ownerUid: "uDup", syncedUpdatedAt: 1000, createdLocallyAt: 0, updatedAt: 1000, dirty: false, deleted: false, data: JSON.stringify(heroDeleted) },
              ch_zomb000002: { id: "ch_zomb000002", name: "DirtyDeletedOnPC", species: "Elf", career: "Scout", campaignId: "", ownerUid: "uDup", syncedUpdatedAt: 1000, createdLocallyAt: 0, updatedAt: 1200, dirty: true, deleted: false, data: JSON.stringify(heroDirtyDel) },
              ch_clon000001: { id: "ch_clon000001", name: "Dietrich", species: "Human", career: "Soldier", campaignId: "", ownerUid: "uDup", syncedUpdatedAt: 0, createdLocallyAt: 1500, updatedAt: 1500, dirty: true, deleted: false, data: JSON.stringify(heroClone) },
              ch_blnk000001: { id: "ch_blnk000001", name: "", species: "", career: "", campaignId: "", ownerUid: "uDup", syncedUpdatedAt: 0, createdLocallyAt: 1500, updatedAt: 1500, dirty: true, deleted: false, data: JSON.stringify(heroBlank) },
            },
          });
          setTabActiveCharId("ch_keep000001");
          S = heroA;
          S.ambition = "Stay unique";
          rosterSaveActiveState(S, { markDirty: false });
          const preservedSyncedAt = loadRoster().chars["ch_keep000001"]?.syncedUpdatedAt === 1000;

          // 2. syncAccountNow: NEVER resurrects remote-deleted chars, stashes dirty remote-deleted char, merges exact clone, drops blank placeholder -> 0 PATCH pushes!
          const pushedIds = [];
          window.fetch = async (url, opts) => {
            const u = String(url);
            if (u.includes("/characters?")) {
              return { ok: true, status: 200, json: async () => ({ documents: [{
                name: "projects/char-dkl22-vault/databases/(default)/documents/users/uDup/characters/ch_keep000001",
                fields: {
                  name: { stringValue: "Dietrich" }, species: { stringValue: "Human" }, career: { stringValue: "Soldier" },
                  campaignId: { stringValue: "cmp_x0000001" }, updatedAt: { integerValue: "1000" },
                  data: { stringValue: JSON.stringify(heroA) },
                },
              }] }) };
            }
            if (u.includes("/characters/") && opts?.method === "PATCH") {
              pushedIds.push(u.split("/characters/")[1].split("?")[0]);
            }
            if (u.includes(":runQuery")) return { ok: true, status: 200, json: async () => [] };
            return { ok: true, status: 200, json: async () => ({ fields: {} }) };
          };
          await syncAccountNow({ onActiveUpdated: applySyncedActiveCharacter, onAnyUpdated: () => render() });
          const afterR = loadRoster();
          const noZombieResurrect = !afterR.chars["ch_zomb000001"] && !afterR.chars["ch_zomb000002"] && !afterR.chars["ch_clon000001"] && !afterR.chars["ch_blnk000001"] && !!afterR.chars["ch_keep000001"] && !pushedIds.some((id) => id !== "ch_keep000001");
          const dirtyDelStashed = loadSyncConflicts().some((c) => c.charId === "ch_zomb000002");

          // 3. 1-click findRosterDuplicates + deduplicateRosterAndCloud keeps campaign-linked copy & deletes clones
          const deletedFromCloud = [];
          window.fetch = async (url, opts) => {
            if (String(url).includes("/characters/") && opts?.method === "DELETE") {
              deletedFromCloud.push(String(url).split("/characters/")[1].split("?")[0]);
            }
            return { ok: true, status: 200, json: async () => ({ fields: {} }) };
          };
          saveRoster({
            activeId: "ch_dup000002",
            syncedUid: "uDup",
            chars: {
              ch_dup000001: { id: "ch_dup000001", name: "Dietrich", species: "Human", career: "Soldier", campaignId: "cmp_x0000001", ownerUid: "uDup", syncedUpdatedAt: 1000, updatedAt: 1000, dirty: false, deleted: false, data: JSON.stringify(heroA) },
              ch_dup000002: { id: "ch_dup000002", name: "Dietrich (Copy)", species: "Human", career: "Soldier", campaignId: "", ownerUid: "uDup", syncedUpdatedAt: 1000, updatedAt: 1100, dirty: false, deleted: false, data: JSON.stringify(heroA) },
              ch_dup000003: { id: "ch_dup000003", name: "", species: "", career: "", campaignId: "", ownerUid: "uDup", syncedUpdatedAt: 1000, updatedAt: 1100, dirty: false, deleted: false, data: JSON.stringify(heroBlank) },
            },
          });
          const foundDups = findRosterDuplicates();
          const dedupeRes = await deduplicateRosterAndCloud();
          const dedupeOk = foundDups.duplicates.length === 2
            && dedupeRes.removed === 2
            && rosterEntries().length === 1
            && rosterEntries()[0].id === "ch_dup000001"
            && deletedFromCloud.includes("ch_dup000002")
            && deletedFromCloud.includes("ch_dup000003");

          // 4. Tightened /errorLogs validation filter skips numeric validation toasts
          const filterValidationOk = !shouldAutoReportToastError("Maximum allowed XP amount is 100000.")
            && !shouldAutoReportToastError("Must be at least 0.")
            && shouldAutoReportToastError("Failed to save character (HTTP 500)");

          window.confirm = origConfirm;
          window.fetch = origFetch;
          return { preservedSyncedAt, noZombieResurrect, dirtyDelStashed, dedupeOk, filterValidationOk };
        })()`);
        Object.entries(fbDupRes).forEach(([k, v]) => {
          if (!v) failures.push(`fbDup: failed check ${k}`);
        });

        // Android Phone UI/UX Review v3 (U0-U3) unit checks
        const uxV3Res = await probe.w.eval(`(async () => {
          // 1. U0-3: Step 4 partial manual 2d10 uncheck renders no "null" and exposes Roll remaining
          appRole = "player";
          S = newState();
          S.species = "human";
          S.career = "Soldier";
          step = "chars";
          render();
          const manChk = document.querySelector('input[data-bind="manualChars"]');
          manChk.checked = true;
          manChk.dispatchEvent(new Event("change", { bubbles: true }));
          const r0 = document.querySelector('input[data-bind="rollsA.0"]');
          r0.value = "12"; r0.dispatchEvent(new Event("change", { bubbles: true }));
          const r1 = document.querySelector('input[data-bind="rollsA.1"]');
          r1.value = "15"; r1.dispatchEvent(new Event("change", { bubbles: true }));
          const manChk2 = document.querySelector('input[data-bind="manualChars"]');
          manChk2.checked = false;
          manChk2.dispatchEvent(new Event("change", { bubbles: true }));
          const mainStep4 = document.getElementById("main").textContent;
          const u03NoNull = !/\\bnull\\b/.test(mainStep4);
          const rollRemBtn = document.querySelector('button[data-act="rollRemainingChars"]');
          const u03HasRollRem = !!rollRemBtn && /Roll remaining \\(8\\)/.test(rollRemBtn.textContent);
          if (rollRemBtn) rollRemBtn.click();
          const u03FilledAll = Array.isArray(S.rollsA) && S.rollsA.every((v) => Number.isFinite(v) && v >= 2 && v <= 20);

          // 2. U1-8 & U3-2: Sheet Story inline notes, aria-labels, NO dice roller
          S.name = "Dietrich";
          S.speciesSkills = SPECIES.human.skills.slice(0, 5).map((opt0) => ({ opt: opt0, name: parseChoice(opt0).fixed || "Lore (Reikland)" }));
          S.careerTalentEntry = findCareer("Soldier").levels[0].talents[0];
          S.careerTalent = S.careerTalentEntry;
          step = "sheet";
          sheetUi.mobileTab = "story";
          render();
          const u18NotesTa = !!document.querySelector('.sheet-mobile textarea[data-bind="characterNotes"]')
            && !!document.querySelector('.sheet textarea[data-bind="characterNotes"]')
            && !!document.querySelector('button[data-act="quickAppendNote"]');
          const u18NoDiceRoller = !document.querySelector('[data-act="rollSkillCheck"], .dice-roller-box');
          const swBtn = document.getElementById("switchRoleBtn");
          const fortPip = document.querySelector(".fort-pip");
          const corrBtns = [...document.querySelectorAll('button[data-act="adjCorruption"]')];
          const u32Aria = !!(swBtn && swBtn.getAttribute("aria-label"))
            && !!(fortPip && /Set Fortune to 1 of/.test(fortPip.getAttribute("aria-label") || ""))
            && corrBtns.length >= 2 && corrBtns.every((b) => !!(b.getAttribute("aria-label") || "").trim());

          // 3. U0-1: Overlay Back stack on Player Sheet -> Share
          ACTIONS.openSharePlayer();
          render();
          const u01ShareOpened = shareUi.open && overlayStack.includes("share");
          window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
          const u01BackClosedShare = !shareUi.open && appRole === "player" && step === "sheet";

          // 4. U0-4, U1-7, U2-3: GM Overview zero nested buttons, Combat sort + sticky bar, Gear split loot, Campaigns char+player count, Vaults Danger Zone
          const pc1 = Object.assign(newState(), { name: "Slow Hans", species: "human", career: "Soldier", charMethod: "P", points: { WS: 12, BS: 10, S: 12, T: 12, I: 6, Ag: 8, Dex: 10, Int: 10, WP: 10, Fel: 10 }, careerTalent: "Strike Mighty Blow", careerTalentEntry: "Strike Mighty Blow" });
          const pc2 = Object.assign(newState(), { name: "Fast Elsa", species: "human", career: "Soldier", charMethod: "P", points: { WS: 10, BS: 10, S: 10, T: 10, I: 16, Ag: 14, Dex: 10, Int: 8, WP: 6, Fel: 6 }, careerTalent: "Lightning Reflexes", careerTalentEntry: "Lightning Reflexes" });
          saveAuthSession({ uid: "gm_u3", email: "gm@test.dev", displayName: "GM", idToken: "t", refreshToken: "r", expiresAt: Date.now() + 3600000 });
          const cmpObj = {
            id: "cmp_ux3", name: "Reikland Watch", gmName: "GM", gmUids: ["gm_u3"], inviteCode: "WFRP-UX33",
            memberUids: ["p_one"],
            party: [
              { slotId: "p_one:c1", uid: "p_one", charId: "c1", playerLabel: "Player 1", selectedCharId: "c1", chars: [{ id: "c1", name: "Slow Hans", data: JSON.stringify(pc1) }] },
              { slotId: "p_one:c2", uid: "p_one", charId: "c2", playerLabel: "Player 1", selectedCharId: "c2", chars: [{ id: "c2", name: "Fast Elsa", data: JSON.stringify(pc2) }] },
            ],
            secretDamage: {}, hiddenTalents: {}, corruptionData: {}, gearData: {}, combatTracker: { round: 1, turnIdx: 0, npcs: [] },
          };
          saveGmCampaigns([cmpObj]);
          setActiveGmCampaignId("cmp_ux3");
          gmHubState.verified = true;
          gmHubState.status = "synced";
          appRole = "gm";
          gmUi.showSwitcher = false;
          gmUi.tab = "overview";
          render();
          const u04NoNested = document.querySelectorAll("button button, summary button").length === 0;

          // U0-1 nested GM overlays: View Sheet -> Share -> Back -> Back
          ACTIONS.gmInspectSlot("p_one:c1"); render();
          ACTIONS.openShareGm("p_one:c1"); render();
          window.dispatchEvent(new PopStateEvent("popstate", { state: { __overlay: "gmInspect" } }));
          const u01GmPop1 = !shareUi.open && gmUi.inspectSlotId === "p_one:c1" && appRole === "gm";
          window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
          const u01GmPop2 = !gmUi.inspectSlotId && appRole === "gm" && gmUi.tab === "overview";

          // U1-7 Combat Initiative Sort & Sticky Turn Bar & zero stray arrow
          gmUi.tab = "combat";
          render();
          const combatCardNames = [...document.querySelectorAll(".gm-combat-card .gm-title-name")].map((n) => n.textContent.trim());
          const u17CombatOk = !!document.querySelector(".gm-combat-sticky-bar")
            && document.querySelectorAll(".gm-init-arrow").length === 0
            && combatCardNames.length === 2
            && combatCardNames[0].includes("Fast Elsa");

          // U1-7 Party Coins Split Loot
          gmUi.tab = "gear";
          gmUi.partyLoot = { gc: "1", ss: "0", dd: "0", note: "Bandit chest", splitEqually: true };
          ACTIONS.gmGearStagePartyCoins();
          const r1g = getGmGearRecord("p_one:c1");
          const r2g = getGmGearRecord("p_one:c2");
          const u17SplitOk = r1g.coins.length === 1 && r1g.coins[0].deltaPennies === 120 && r2g.coins.length === 1 && r2g.coins[0].deltaPennies === 120;

          // U2-3 Danger Zone & Campaign character+player count
          gmUi.tab = "vaults";
          render();
          const u23DangerZone = !!document.querySelector("details.danger-zone button[data-act=gmDeleteCampaign]")
            && !!document.querySelector("details.danger-zone button[data-act=authSignOut]");
          gmUi.showSwitcher = true;
          render();
          const u23CmpCounts = /2 characters · 1 player\\b/.test(document.getElementById("main").textContent);

          return { u03NoNull, u03HasRollRem, u03FilledAll, u18NotesTa, u18NoDiceRoller, u32Aria, u01ShareOpened, u01BackClosedShare, u04NoNested, u01GmPop1, u01GmPop2, u17CombatOk, u17SplitOk, u23DangerZone, u23CmpCounts };
        })()`);
        Object.entries(uxV3Res).forEach(([k, v]) => {
          if (!v) failures.push(`uxV3: failed check ${k}`);
        });

        // Android UX Verification v4 follow-up checks (F0-1, F0-2, F1-1, F1-2, F2-2, F2-3)
        const uxV4Res = await probe.w.eval(`(async () => {
          const origFetch = window.fetch;
          // 1. F0-1: User-created blank character survives syncAccountNow() and uploads to cloud instead of being wiped
          const pushedIds = [];
          const existingHero = Object.assign(newState(), { species: "human", career: "Soldier", name: "Existing Hero" });
          const existingDoc = {
            name: "projects/char-dkl22-vault/databases/(default)/documents/users/u_f01/characters/ch_existing001",
            fields: {
              name: { stringValue: "Existing Hero" },
              species: { stringValue: "Human" },
              career: { stringValue: "Soldier" },
              campaignId: { stringValue: "" },
              updatedAt: { integerValue: "5000" },
              data: { stringValue: JSON.stringify(existingHero) },
            },
          };
          window.fetch = async (url, opts) => {
            const m = (opts && opts.method) || "GET";
            const u = String(url || "");
            if (m === "GET" && u.includes("/users/u_f01/characters")) {
              return { ok: true, status: 200, json: async () => ({ documents: [existingDoc] }) };
            }
            if (m === "PATCH" && u.includes("/users/u_f01/characters/")) {
              const cid = decodeURIComponent(u.split("/characters/")[1].split("?")[0]);
              pushedIds.push(cid);
              return { ok: true, status: 200, json: async () => ({ fields: {} }) };
            }
            return { ok: true, status: 200, json: async () => ({ documents: [] }) };
          };
          saveAuthSession({ uid: "u_f01", email: "f01@test.dev", displayName: "F01", idToken: "t", refreshToken: "r", expiresAt: Date.now() + 3600000 });
          saveRoster({
            activeId: "ch_existing001",
            syncedUid: "u_f01",
            chars: {
              ch_existing001: { id: "ch_existing001", name: "Existing Hero", species: "Human", career: "Soldier", campaignId: "", ownerUid: "u_f01", syncedUpdatedAt: 5000, updatedAt: 5000, dirty: false, deleted: false, data: JSON.stringify(existingHero) },
            },
          });
          initialSyncCompletedUid = "u_f01";
          appRole = "player"; step = "sheet"; syncState.drawerOpen = true;
          ACTIONS.rosterNew();
          render();
          const newId = rosterActiveId();
          const f01NavigatedToSpecies = step === "species" && !syncState.drawerOpen && newId !== "ch_existing001";
          await syncAccountNow();
          const afterEntries = rosterEntries();
          const f01SurvivedSync = afterEntries.some((c) => c.id === newId) && rosterActiveId() === newId && pushedIds.includes(newId);

          // 2. F0-2: #pick -> + New Character transitions cleanly to Step 1 with zero TypeError
          appRole = null;
          S = existingHero;
          render();
          ACTIONS.pickNewChar();
          render();
          const f02PickNewCharOk = appRole === "player" && step === "species" && !!S && typeof S.name === "string" && document.getElementById("main").textContent.includes("1. Species");

          // 3. F1-2: Step 3 Browse Careers starts collapsed even if old localStorage had career.browser=true
          localStorage.setItem(UI_OPEN_KEY, JSON.stringify({ "career.browser": true }));
          S.species = "human";
          careerFilter.open = false;
          step = "career";
          render();
          const browserDetails = document.querySelector("details.career-browser-sec");
          const f12BrowseCollapsed = !!browserDetails && !browserDetails.open;

          // 4. F1-1 & F2-2: GM Reveal All Pending updates ALL PCs in local GM state + Give Item to All Party
          const pcA = Object.assign(newState(), { name: "Alpha", species: "human", career: "Soldier", charMethod: "P", points: { WS: 12, BS: 10, S: 12, T: 12, I: 10, Ag: 10, Dex: 10, Int: 10, WP: 10, Fel: 4 } });
          const pcB = Object.assign(newState(), { name: "Beta", species: "human", career: "Soldier", charMethod: "P", points: { WS: 10, BS: 10, S: 10, T: 10, I: 12, Ag: 10, Dex: 10, Int: 10, WP: 10, Fel: 8 } });
          saveGmCampaigns([{
            id: "cmp_f11", name: "RevealAllCmp", gmName: "GM", gmUids: ["u_f01"], inviteCode: "WFRP-F111",
            memberUids: ["pA", "pB"],
            party: [
              { slotId: "pA:cA", uid: "pA", charId: "cA", playerLabel: "PA", selectedCharId: "cA", chars: [{ id: "cA", name: "Alpha", data: JSON.stringify(pcA) }] },
              { slotId: "pB:cB", uid: "pB", charId: "cB", playerLabel: "PB", selectedCharId: "cB", chars: [{ id: "cB", name: "Beta", data: JSON.stringify(pcB) }] },
            ],
            secretDamage: {}, hiddenTalents: {}, corruptionData: {}, gearData: {}, combatTracker: { round: 1, turnIdx: 0, npcs: [] },
          }]);
          setActiveGmCampaignId("cmp_f11");
          gmHubState.verified = true; gmHubState.status = "synced";
          appRole = "gm"; gmUi.showSwitcher = false; gmUi.tab = "gear";
          gmUi.partyLoot = { gc: "2", ss: "0", dd: "0", note: "Treasure", splitEqually: true, itemName: "Rope", itemEnc: "1", itemLoc: "Carried", itemNote: "50ft" };
          ACTIONS.gmGearStagePartyCoins();
          ACTIONS.gmGearStagePartyItem();
          ACTIONS.gmGearRevealAll();
          await new Promise((r) => setTimeout(r, 40));
          const rowsAfter = gmPartyRows();
          const f11BothUpdated = rowsAfter.length === 2
            && purseTotal(rowsAfter[0].st) === 240
            && purseTotal(rowsAfter[1].st) === 240
            && inventoryItems(rowsAfter[0].st).some((it) => it.name.includes("Rope"))
            && inventoryItems(rowsAfter[1].st).some((it) => it.name.includes("Rope"))
            && getGmGearRecord("pA:cA").adds.length === 0
            && getGmGearRecord("pB:cB").adds.length === 0;

          window.fetch = origFetch;
          return { f01NavigatedToSpecies, f01SurvivedSync, f02PickNewCharOk, f12BrowseCollapsed, f11BothUpdated };
        })()`);
        Object.entries(uxV4Res).forEach(([k, v]) => {
          if (!v) failures.push(`uxV4: failed check ${k}`);
        });

        // Multi-Session Sync Stress Test Checks (S0-1, S0-3, S1-1, S1-3, S1-4)
        const multiSyncRes = await probe.w.eval(`(async () => {
          const origFetch = window.fetch;
          // 1. S0-1: Simultaneous GM + Player non-overlapping edits 3-way merge cleanly with 0 lost edits
          const baseChar = migrateState(Object.assign(newState(), {
            name: "QA-SYNC-Char2", species: "human", career: "Soldier", charMethod: "P",
            points: { WS: 14, BS: 10, S: 14, T: 14, I: 10, Ag: 10, Dex: 8, Int: 8, WP: 6, Fel: 6 },
            wealth: { pennies: 480, text: "2 GC" },
          }));
          const baseJson = JSON.stringify(baseChar);
          // GM side: +50 XP, +10 XP, -3 HP (curWounds: 11), Bleeding, +7s 4d (88d), S1-SyncDagger
          const gmChar = migrateState(JSON.parse(baseJson));
          gmChar.xp.total += 60;
          gmChar.xp.log.push({ label: "Session XP", cost: 0, award: 50, source: "gm", ts: 1001 });
          gmChar.xp.log.push({ label: "Bonus", cost: 0, award: 10, source: "gm", ts: 1002 });
          gmChar.curWounds = 11;
          gmChar.conditions.Bleeding = 1;
          gmChar.moneyAdded.push({ pennies: 88, note: "GM: Party loot split" });
          gmChar.customItems.push({ name: "S1-SyncDagger", enc: 0, category: "weapon" });
          // Player side concurrently: Fortune -1, Stunned, buys Candle (dozen), Story Note
          const plChar = migrateState(JSON.parse(baseJson));
          plChar.fortuneSpent = 1;
          plChar.conditions.Stunned = 1;
          plChar.inventory.push({ name: "Candle (dozen)", price: 12, enc: 0 });
          plChar.characterNotes = "Player concurrent note";

          const m1 = mergeCharacterStates(baseJson, plChar, gmChar);
          const s01NonOverlapOk = m1.conflicts.length === 0
            && m1.merged.xp.total === 60
            && m1.merged.xp.log.length === 2
            && m1.merged.curWounds === 11
            && m1.merged.fortuneSpent === 1
            && m1.merged.conditions.Bleeding === 1
            && m1.merged.conditions.Stunned === 1
            && m1.merged.moneyAdded.some((m) => m.pennies === 88)
            && m1.merged.customItems.some((c) => c.name === "S1-SyncDagger")
            && m1.merged.inventory.some((it) => it.name === "Candle (dozen)")
            && m1.merged.characterNotes === "Player concurrent note";

          // 2. S0-1: True same-field conflict (both change curWounds + characterNotes) -> Conflict Stash + non-green status!
          const tabA = migrateState(JSON.parse(baseJson));
          tabA.curWounds = 8; tabA.characterNotes = "Tab A note";
          const tabB = migrateState(JSON.parse(baseJson));
          tabB.curWounds = 10; tabB.characterNotes = "Tab B note";
          const m2 = mergeCharacterStates(baseJson, tabA, tabB);
          const s01ConflictDiffOk = m2.conflicts.length === 2
            && m2.conflicts.some((c) => /Wounds: yours 8 vs remote 10/.test(c))
            && m2.conflicts.some((c) => /Character Notes edited in both/.test(c));

          // 3. S0-1 End-to-End syncAccountNow(): remote GM doc + dirty local player conflict stashes with conflict status
          saveSyncConflicts([]);
          const remCloudDoc = {
            name: "projects/char-dkl22-vault/databases/(default)/documents/users/u_ms/characters/ch_ms0000001",
            fields: {
              name: { stringValue: "QA-SYNC-Char2" }, species: { stringValue: "Human" }, career: { stringValue: "Soldier" },
              campaignId: { stringValue: "" }, updatedAt: { integerValue: "9000" },
              data: { stringValue: JSON.stringify(tabB) },
            },
          };
          window.fetch = async (url, opts) => {
            const m = (opts && opts.method) || "GET";
            const u = String(url || "");
            if (m === "GET" && u.includes("/users/u_ms/characters?")) return { ok: true, status: 200, json: async () => ({ documents: [remCloudDoc] }) };
            if (m === "GET" && u.includes("/ch_ms0000001")) return { ok: true, status: 200, json: async () => remCloudDoc };
            return { ok: true, status: 200, json: async () => ({ fields: {} }) };
          };
          saveAuthSession({ uid: "u_ms", email: "ms@test.dev", displayName: "MS", idToken: "t", refreshToken: "r", expiresAt: Date.now() + 3600000 });
          saveRoster({
            activeId: "ch_ms0000001", syncedUid: "u_ms",
            chars: {
              ch_ms0000001: {
                id: "ch_ms0000001", name: "QA-SYNC-Char2", species: "Human", career: "Soldier",
                campaignId: "", ownerUid: "u_ms", syncedUpdatedAt: 5000, updatedAt: 7000,
                dirty: true, deleted: false, baseData: baseJson, data: JSON.stringify(tabA),
              },
            },
          });
          setTabActiveCharId("ch_ms0000001");
          await syncAccountNow();
          const stashed = loadSyncConflicts();
          const s01SyncConflictStashed = stashed.length >= 1
            && /Wounds: yours 8 vs remote 10/.test(stashed[0].reason)
            && syncState.status === "conflict";

          // 4. S0-3: Actionable Reload toast on dirty player tab & suppressed on GM View
          appRole = "gm"; toastState.msg = "";
          window.__onCrossTabRosterChange({ type: "char-updated", charId: "ch_ms0000001", sameChar: true, updatedAt: 99999 });
          const s03SuppressedInGm = toastState.msg === "";
          appRole = "player"; step = "sheet";
          S = migrateState(JSON.parse(baseJson));
          S.name = "Dirty In-Memory";
          window.__onCrossTabRosterChange({ type: "char-updated", charId: "ch_ms0000001", sameChar: true, updatedAt: 99999 });
          const s03ReloadToastBtn = !!document.querySelector('#toastHost button[data-act="reloadActiveChar"]');

          // 5. S1-1: Rapid double-click on + Award XP preserves custom reason and awards once
          const xpPc = migrateState(JSON.parse(baseJson));
          saveGmCampaigns([{
            id: "cmp_s11", name: "RapidXpCmp", gmName: "GM", gmUids: ["u_ms"], inviteCode: "WFRP-S111",
            memberUids: ["p1"],
            party: [{ slotId: "p1:c1", uid: "p1", charId: "c1", playerLabel: "P1", selectedCharId: "c1", chars: [{ id: "c1", name: "QA-SYNC-Char2", data: JSON.stringify(xpPc) }] }],
            secretDamage: {}, hiddenTalents: {}, corruptionData: {}, gearData: {}, combatTracker: { round: 1, turnIdx: 0, npcs: [] },
          }]);
          setActiveGmCampaignId("cmp_s11");
          gmHubState.verified = true; gmHubState.status = "synced";
          appRole = "gm"; gmUi.showSwitcher = false; gmUi.tab = "xp";
          gmUi.xpTarget = "all"; gmUi.xpAmount = "10"; gmUi.xpNote = "S1 rapid"; gmUi.xpBusy = false;
          ACTIONS.gmAwardXp();
          ACTIONS.gmAwardXp(); // immediate rapid second click!
          await new Promise((r) => setTimeout(r, 40));
          const xpRow = gmPartyRows()[0];
          const s11RapidXpOk = !!xpRow && xpRow.st.xp.total === 10
            && xpRow.st.xp.log.length === 1
            && xpRow.st.xp.log[0].label === "S1 rapid";

          // 6. S1-3: Copy does NOT trigger Duplicate Character Detected warning
          const copyState = rosterDuplicateById("ch_ms0000001");
          const dupAfterCopy = findRosterDuplicates();
          const s13CopyNoDupWarn = !!copyState && dupAfterCopy.duplicates.length === 0;

          // 7. S1-4: Gear Shop purchase appears in Purse & Log Cash Log without double-deducting purse
          appRole = "player"; step = "gear"; shopFilter.tab = "purse";
          S = migrateState(JSON.parse(baseJson));
          S.inventory.push({ name: "Candle (dozen)", price: 12, enc: 0 });
          render();
          const purseVal = purseTotal(S);
          const cashLogHtml = document.getElementById("main").textContent;
          const s14ShopCashLogOk = purseVal === 468 && cashLogHtml.includes("Bought Candle (dozen)");

          // 8. Party button on mobile Character Sheet + vault -> party overlay swap stays open without auto-closing!
          const partyCid = rosterActiveId();
          savePlayerJoinedCampaigns([{
            campaignId: "cmp_mpty0001", name: "Reikland Party", gmName: "GM", inviteCode: "WFRP-MPTY-1111",
            charIds: [partyCid], playerLabel: "P1", setupLocks: {}, unlockRequests: {},
            partyCards: [{ charId: partyCid, ownerUid: "u_ms", playerLabel: "P1", name: "QA-SYNC-Char2", species: "Human", career: "Soldier", curWounds: 12, maxWounds: 14, updatedAt: 1000 }],
          }]);
          appRole = "player"; step = "sheet";
          render();
          const mobilePartyBtnOk = !!document.querySelector('.sheet-mobile button[data-act="openPartyModal"]');
          // Open Account modal first, then click Party from inside Account modal — Party modal MUST stay open!
          ACTIONS.toggleVault(); render();
          const vaultBtnInModal = document.querySelector('#vaultDrawer button[data-act="openPartyModal"]');
          if (vaultBtnInModal) vaultBtnInModal.click();
          await new Promise((r) => setTimeout(r, 30));
          const partySwapStayedOpen = partyUi.open && !syncState.drawerOpen && !!document.querySelector("#appModal .party-modal-card");
          ACTIONS.closePartyModal(); render();

          // 9. Archived & Departed Characters on #gm/overview stays open across live re-renders!
          saveGmCampaigns([{
            id: "cmp_arc01", name: "ArcCmp", gmName: "GM", gmUids: ["u_ms"], inviteCode: "WFRP-ARC1",
            memberUids: ["p1"],
            party: [{ slotId: "p1:c1", uid: "p1", charId: "c1", playerLabel: "P1", selectedCharId: "c1", chars: [{ id: "c1", name: "QA-SYNC-Char2", data: baseJson }] }],
            archives: [{ charId: "c_old", name: "Departed Hero", species: "Human", career: "Soldier", playerLabel: "P1", reason: "left", archivedAt: 1000, data: baseJson }],
            secretDamage: {}, hiddenTalents: {}, corruptionData: {}, gearData: {}, combatTracker: { round: 1, turnIdx: 0, npcs: [] },
          }]);
          setActiveGmCampaignId("cmp_arc01");
          gmHubState.verified = true; gmHubState.status = "synced";
          gmUi.openBoxes = {};
          appRole = "gm"; gmUi.showSwitcher = false; gmUi.tab = "overview";
          render();
          const arcDet = document.querySelector("details.gm-archive-box");
          let gmArchiveStaysOpen = false;
          if (arcDet && !arcDet.open) {
            arcDet.open = true;
            arcDet.dispatchEvent(new Event("toggle"));
            render();
            gmArchiveStaysOpen = !!document.querySelector("details.gm-archive-box")?.open;
          }

          window.fetch = origFetch;
          return { s01NonOverlapOk, s01ConflictDiffOk, s01SyncConflictStashed, s03SuppressedInGm, s03ReloadToastBtn, s11RapidXpOk, s13CopyNoDupWarn, s14ShopCashLogOk, mobilePartyBtnOk, partySwapStayedOpen, gmArchiveStaysOpen };
        })()`);
        Object.entries(multiSyncRes).forEach(([k, v]) => {
          if (!v) failures.push(`multiSync: failed check ${k}`);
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
