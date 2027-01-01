"""List every LLM model name in a codebase that has an announced retirement date.

Usage: python check_retirements.py [path] [--within DAYS]
  path            folder to scan (default: the current folder)
  --within DAYS   only report models already retired or retiring in the next
                  DAYS days, so CI fails on what is urgent, not on everything
                  with a date a year away

Dates come from AgentCost's public catalog (https://agentcost.tech). No key needed.
Exits with status 1 when it reports anything, so it can fail a CI job. Inside
GitHub Actions it also marks each line on the pull request.
"""
import argparse, json, os, re, sys, urllib.request
from datetime import date, timedelta

parser = argparse.ArgumentParser(description="Find retiring LLM model names in a codebase.")
parser.add_argument("path", nargs="?", default=".")
parser.add_argument("--within", type=int, metavar="DAYS",
                    help="only report models retired or retiring within DAYS days")
args = parser.parse_args()
ROOT = args.path
EXTS = {".py", ".ts", ".tsx", ".js", ".mjs", ".json", ".yaml", ".yml", ".toml", ".env", ".md"}


def wanted(name):
    # splitext(".env") is (".env", ""), so env files are matched by name:
    # .env, .env.local, .env.production, prod.env ...
    return os.path.splitext(name)[1] in EXTS or name == ".env" or name.startswith(".env.")
SKIP = {"node_modules", ".git", ".venv", "venv", "dist", "build", ".next", "__pycache__"}

req = urllib.request.Request("https://api.agentcost.tech/v1/pricing", headers={"User-Agent": "retirement-check"})
catalog = json.load(urllib.request.urlopen(req, timeout=30))["pricing"]
cutoff = (date.today() + timedelta(days=args.within)).isoformat() if args.within is not None else None
retiring = {
    name: m["deprecation_date"]
    for name, m in catalog.items()
    if m.get("deprecation_date") and (cutoff is None or m["deprecation_date"] <= cutoff)
}

# Longest names first, so a "-mini" variant wins over its base name.
names = sorted(retiring, key=len, reverse=True)
pattern = re.compile(r"(?<![\w.\-/])(" + "|".join(map(re.escape, names)) + r")(?![\w.\-])")

today = date.today().isoformat()
hits = {}
for folder, dirs, files in os.walk(ROOT):
    dirs[:] = [d for d in dirs if d not in SKIP]
    for f in files:
        if not wanted(f):
            continue
        path = os.path.join(folder, f)
        try:
            text = open(path, encoding="utf-8", errors="ignore").read()
        except OSError:
            continue
        for n, line in enumerate(text.splitlines(), 1):
            for m in pattern.finditer(line):
                hits.setdefault(m.group(1), []).append(f"{path}:{n}")

if not hits:
    print("No retiring model names found" + (f" (next {args.within} days)." if cutoff else "."))
for model in sorted(hits, key=lambda k: retiring[k]):
    when = retiring[model]
    status = "ALREADY RETIRED" if when < today else f"retires {when}"
    print(f"{model}  ({status})")
    for loc in hits[model][:5]:
        print(f"    {loc}")
    if len(hits[model]) > 5:
        print(f"    ...and {len(hits[model]) - 5} more")

if os.environ.get("GITHUB_ACTIONS") == "true":
    # GitHub shows at most 10 of these per step, so the most urgent go first.
    for model in sorted(hits, key=lambda k: retiring[k]):
        for loc in hits[model]:
            path, line = loc.rsplit(":", 1)
            path = os.path.relpath(path).replace(os.sep, "/")
            for raw, escaped in (("%", "%25"), ("\r", "%0D"), ("\n", "%0A"), (":", "%3A"), (",", "%2C")):
                path = path.replace(raw, escaped)
            verb = "was retired" if retiring[model] < today else "retires"
            print(f"::error file={path},line={line},title=Retiring model::{model} {verb} {retiring[model]}")

sys.exit(1 if hits else 0)
