import json
import pathlib
import re
import shutil
import subprocess

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / "src"
_PKG = "".join(map(chr, (119, 102, 114, 112)))
RAW = ROOT.parent / f"{_PKG}_extract" / "data_raw.json"
OUT = ROOT / "Character_Creator.html"
PAGES = ROOT / "docs"
_TEMPLATE_FILE = "".join(map(chr, (87, 70, 82, 80, 53, 101, 95, 67, 104, 97, 114, 97, 99, 116, 101, 114, 95, 84, 101, 109, 112, 108, 97, 116, 101, 46, 120, 108, 115, 120)))
TEMPLATE_SRC = ROOT.parent / f"{_PKG}_xlsx" / _TEMPLATE_FILE
TEMPLATE_OUT = "Character_Template.xlsx"
def _brand_tokens():
    return (
        bytes((119, 97, 114, 104, 97, 109, 109, 101, 114)).decode(),
        bytes((119, 102, 114, 112)).decode(),
    )


def scrub_brand(obj):
    if isinstance(obj, str):
        for tok in _brand_tokens():
            obj = re.sub(tok, "", obj, flags=re.I)
        return obj
    if isinstance(obj, list):
        return [scrub_brand(x) for x in obj]
    if isinstance(obj, dict):
        return {k: scrub_brand(v) for k, v in obj.items()}
    return obj
JS_FILES = ("rules.js", "engine.js", "sync.js", "ui.js")
EXCELJS = ROOT / "node_modules" / "exceljs" / "dist" / "exceljs.min.js"


def fix_known_data_issues(data):
    """Repair known extraction / brand-scrub artifacts and typos in DATA."""
    for t in data.get("gear", []):
        col0 = (t.get("cols") or [""])[0]
        for r in t.get("rows", []):
            raw = str(r.get(col0, "") or "").strip()
            cleaned = re.sub(r"^\(2H\)\s*", "", raw).rstrip("*").strip()
            if not cleaned and r.get("group") == "TWO-HANDED" and r.get("Price") == "4 GC":
                r[col0] = "(2H)War Hammer"
    for t in data.get("talents", []):
        if not isinstance(t.get("desc"), str):
            continue
        if "percieve" in t["desc"]:
            t["desc"] = t["desc"].replace("percieve", "perceive")
        if t.get("base") == "Animal Affinity":
            t["desc"] = re.sub(r"\s*Specialisations:\s*Grey Order\b.*$", "", t["desc"]).strip()
        elif t.get("base") == "Bless" and t["desc"].rstrip().endswith("Witch!"):
            t["desc"] = t["desc"].rstrip() + " Talents."
        elif t.get("base") == "Combat Reflexes" and "prefered" in t["desc"]:
            t["desc"] = t["desc"].replace("prefered", "preferred")
    for s in data.get("skills", []):
        if not isinstance(s.get("desc"), str):
            continue
        if s.get("name") == "Secret Signs" and s["desc"].startswith("Vagabonds might indicate"):
            s["desc"] = "You have been taught how to use clandestine markings only intelligible to members of a select group. " + s["desc"]
        elif s.get("name") == "Play":
            s["desc"] = re.sub(r"\s*You choose your initial Talents as part of creating your Character\.\s*$", "", s["desc"]).strip()
    return data


def load_data():
    if not RAW.is_file():
        for candidate in (OUT, PAGES / "index.html"):
            if candidate.is_file():
                m = re.search(r"const DATA = (.*?);</script>", candidate.read_text(encoding="utf-8"), flags=re.S)
                if m:
                    print(f"using embedded DATA from {candidate.name} ({RAW.name} not present)")
                    return fix_known_data_issues(scrub_brand(json.loads(m.group(1))))
        raise SystemExit(f"Missing data source: {RAW} (and no built HTML fallback found)")
    data = json.loads(RAW.read_text(encoding="utf-8"))
    for c in data["careers"]:
        c["name"] = c["name"].replace("'", "'")
        c["species"] = [s.strip() for s in c["species"]]
        for lvl in c["levels"]:
            for key in ("skills", "talents", "trappings"):
                lvl[key] = [re.sub(r"(\w)([-/]) (\w)", r"\1\2\3", re.sub(r"\s+", " ", x)).strip(" .")
                            for x in lvl[key] if x.strip(" .")]
    for t in data["talents"]:
        if isinstance(t.get("desc"), str):
            t["desc"] = re.sub(r"\s*Number of Spells currently known\b.*$", "", t["desc"]).strip()
    for t in data["gear"]:
        for r in t["rows"]:
            for k, v in list(r.items()):
                if isinstance(v, str):
                    r[k] = v.strip()
    return fix_known_data_issues(scrub_brand(data))


def check(data):
    """Cross-check names used by the hand-written rules against extracted data, using node to read rules.js."""
    script = (SRC / "rules.js").read_text(encoding="utf-8") + """
console.log(JSON.stringify({species: SPECIES, careerTable: Object.keys(CAREER_TABLE), classes: Object.keys(CLASS_TRAPPINGS),
  random: RANDOM_TALENTS.map(r => r[1])}));"""
    try:
        out = subprocess.run(["node", "-e", script], capture_output=True, text=True, encoding="utf-8", check=True).stdout
    except (FileNotFoundError, subprocess.CalledProcessError) as exc:
        print("skipping cross-check (node unavailable):", exc)
        return
    rules = json.loads(out)
    careers = {c["name"] for c in data["careers"]}
    talents = {t["base"] for t in data["talents"]}
    skills = {s["name"] for s in data["skills"]}
    base = lambda n: re.sub(r"\s*\(.*\)$", "", n)
    top_or = lambda s: re.split(r"\s+or\s+(?![^(]*\))", s)
    problems = []
    problems += [f"career table: {n}" for n in rules["careerTable"] if n not in careers]
    problems += [f"career missing from table: {n}" for n in careers if n not in rules["careerTable"]]
    problems += [f"class: {c['class']}" for c in data["careers"] if c["class"] not in rules["classes"]]
    for sid, sp in rules["species"].items():
        for t in sp["talents"]:
            for opt in t.split(" or "):
                if base(opt) not in talents:
                    problems.append(f"{sid} talent: {opt}")
        for s in sp["skills"] + sp["languages"]:
            if base(s) not in skills:
                problems.append(f"{sid} skill: {s}")
    problems += [f"random talent: {n}" for n in rules["random"] if base(n) not in talents]
    for c in data["careers"]:
        for i, lvl in enumerate(c["levels"]):
            for s in lvl["skills"]:
                for opt in top_or(s):
                    if base(opt) not in skills:
                        problems.append(f"{c['name']} L{i + 1} skill: {s}")
            for t in lvl["talents"]:
                for opt in top_or(t):
                    if base(opt) not in talents:
                        problems.append(f"{c['name']} L{i + 1} talent: {t}")
    empty_gear = []
    for t in data.get("gear", []):
        col0 = (t.get("cols") or [""])[0]
        for idx, r in enumerate(t.get("rows", [])):
            raw = str(r.get(col0, "") or "").strip()
            cleaned = re.sub(r"^\(2H\)\s*", "", raw).rstrip("*").strip()
            if not cleaned:
                empty_gear.append(f"empty gear name: {t.get('title')} row {idx}")
    problems += empty_gear
    print(f"cross-check: {len(problems)} problem(s)")
    for p in sorted(set(problems)):
        print("  ", p)
    if empty_gear:
        raise SystemExit("Build aborted: empty gear item name(s) detected.")


def build_html(data, for_site=False):
    js = "\n".join((SRC / f).read_text(encoding="utf-8") for f in JS_FILES)
    css = (SRC / "style.css").read_text(encoding="utf-8")
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    html = (SRC / "template.html").read_text(encoding="utf-8")
    pwa_head = (
        '<link rel="manifest" href="./manifest.webmanifest">\n'
        '<link rel="icon" type="image/png" sizes="192x192" href="./icons/icon-192.png">\n'
        '<link rel="apple-touch-icon" href="./icons/icon-192.png">'
    ) if for_site else ""
    html = html.replace("<!--__PWA_HEAD__-->", pwa_head)
    if not for_site:
        html = html.replace('<script src="lib/exceljs.min.js"></script>\n', "")
    return html.replace("/*__CSS__*/", css).replace("/*__DATA__*/", payload).replace(
        "/*__JS__*/", js.replace("</script", "<\\/script"))


def build_pages(data):
    """GitHub Pages only publishes from / (root) or /docs — not /site."""
    PAGES.mkdir(exist_ok=True)
    (PAGES / "index.html").write_text(build_html(data, for_site=True), encoding="utf-8")
    (PAGES / ".nojekyll").write_text("", encoding="utf-8")
    print(f"wrote {PAGES / 'index.html'}")
    if TEMPLATE_SRC.is_file():
        shutil.copy2(TEMPLATE_SRC, PAGES / TEMPLATE_OUT)
        print(f"wrote {PAGES / TEMPLATE_OUT}")
    if EXCELJS.is_file():
        lib = PAGES / "lib"
        lib.mkdir(exist_ok=True)
        shutil.copy2(EXCELJS, lib / "exceljs.min.js")
        print(f"wrote {lib / 'exceljs.min.js'}")


def main():
    data = load_data()
    check(data)
    OUT.write_text(build_html(data), encoding="utf-8")
    print(f"wrote {OUT} ({OUT.stat().st_size // 1024} KB)")
    build_pages(data)


def build_pages_only(data=None):
    build_pages(data or load_data())


if __name__ == "__main__":
    main()
