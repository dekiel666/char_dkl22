#!/usr/bin/env node
// Reads in-app Bug Reports & Improvement Ideas from Firestore `/feedback`.
// Authenticates with the local Firebase CLI OAuth token (or FIREBASE_ACCESS_TOKEN env var).
// Usage:
//   node scripts/read_feedback.js           # open reports only
//   node scripts/read_feedback.js --all     # all reports (open + resolved)
//   node scripts/read_feedback.js --json    # machine-readable JSON output

const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const PROJECT_ID = "char-dkl22-vault";
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/feedback`;

const args = new Set(process.argv.slice(2));
const showAll = args.has("--all");
const asJson = args.has("--json");

function str(fields, key) {
  return fields?.[key]?.stringValue ?? "";
}
function num(fields, key) {
  const v = fields?.[key]?.integerValue;
  return v != null ? Number(v) : 0;
}

function readCliAccessToken() {
  if (process.env.FIREBASE_ACCESS_TOKEN) return process.env.FIREBASE_ACCESS_TOKEN;
  const cfgPath = path.join(os.homedir(), ".config", "configstore", "firebase-tools.json");
  const loadTok = () => {
    const j = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    return { token: j?.tokens?.access_token || "", expiresAt: Number(j?.tokens?.expires_at || 0) };
  };
  let cur = { token: "", expiresAt: 0 };
  try { cur = loadTok(); } catch { /* not logged in */ }
  if (cur.token && cur.expiresAt > Date.now() + 60_000) return cur.token;
  // Trigger firebase CLI token refresh cleanly
  try {
    const cmd = process.platform === "win32" ? "firebase.cmd" : "firebase";
    execFileSync(cmd, ["projects:list", "--non-interactive"], { stdio: "ignore", timeout: 20_000 });
    cur = loadTok();
    if (cur.token) return cur.token;
  } catch { /* fall through */ }
  if (cur.token) return cur.token;
  throw new Error("No Firebase CLI credentials found. Run `firebase login` first or set FIREBASE_ACCESS_TOKEN.");
}

async function main() {
  const token = readCliAccessToken();
  const res = await fetch(`${BASE}?pageSize=50`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Firestore read failed (HTTP ${res.status}): ${await res.text()}`);
  }
  const body = await res.json();
  const items = (body.documents || [])
    .map((doc) => {
      const f = doc.fields || {};
      const id = String(doc.name || "").split("/").pop();
      return {
        id,
        kind: str(f, "kind") || "bug",
        title: str(f, "title"),
        details: str(f, "details"),
        authorLabel: str(f, "authorLabel"),
        screen: str(f, "screen"),
        platform: str(f, "platform"),
        status: str(f, "status") || "open",
        resolution: str(f, "resolution"),
        createdAt: num(f, "createdAt"),
        updatedAt: num(f, "updatedAt"),
      };
    })
    .filter((r) => showAll || r.status === "open")
    .sort((a, b) => b.createdAt - a.createdAt);

  if (asJson) {
    console.log(JSON.stringify(items, null, 2));
    return;
  }
  if (!items.length) {
    console.log(showAll ? "No feedback reports found." : "No open feedback reports.");
    return;
  }
  console.log(`Found ${items.length} ${showAll ? "" : "open "}feedback report(s):\n`);
  items.forEach((r, i) => {
    const tag = r.kind === "idea" ? "IDEA" : "BUG";
    const when = r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 16).replace("T", " ") : "unknown";
    console.log(`${i + 1}. [${tag}] (${r.status}) ${r.title}`);
    console.log(`   ID: ${r.id} | By: ${r.authorLabel || "Anonymous"} | When: ${when} UTC`);
    console.log(`   Context: ${r.screen || "—"} | ${r.platform || "—"}`);
    console.log(`   Details: ${r.details.replace(/\r?\n/g, "\n            ")}`);
    if (r.resolution) console.log(`   Resolution: ${r.resolution}`);
    console.log("");
  });
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
