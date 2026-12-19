#!/usr/bin/env node
// Reads in-app Bug Reports & Improvement Ideas from Firestore `/feedback`.
// Usage:
//   node scripts/read_feedback.js           # open reports only
//   node scripts/read_feedback.js --all     # all reports (open + resolved)
//   node scripts/read_feedback.js --json    # machine-readable JSON output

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

async function main() {
  const res = await fetch(`${BASE}?pageSize=50`);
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
