"""List every LLM model name in a codebase that has an announced retirement date.

Usage: python check_retirements.py [path]   (defaults to the current folder)
Dates come from AgentCost's public catalog (https://agentcost.tech). No key needed.
Exits with status 1 when it finds anything, so it can fail a scheduled CI job.
"""
import json, os, re, sys, urllib.request
from datetime import date

ROOT = sys.argv[1] if len(sys.argv) > 1 else "."
EXTS = {".py", ".ts", ".tsx", ".js", ".mjs", ".json", ".yaml", ".yml", ".toml", ".env", ".md"}


def wanted(name):
    # splitext(".env") is (".env", ""), so env files are matched by name:
    # .env, .env.local, .env.production, prod.env ...
    return os.path.splitext(name)[1] in EXTS or name == ".env" or name.startswith(".env.")
SKIP = {"node_modules", ".git", ".venv", "venv", "dist", "build", ".next", "__pycache__"}

req = urllib.request.Request("https://api.agentcost.tech/v1/pricing", headers={"User-Agent": "retirement-check"})
catalog = json.load(urllib.request.urlopen(req, timeout=30))["pricing"]
retiring = {name: m["deprecation_date"] for name, m in catalog.items() if m.get("deprecation_date")}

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
    print("No retiring model names found.")
for model in sorted(hits, key=lambda k: retiring[k]):
    when = retiring[model]
    status = "ALREADY RETIRED" if when < today else f"retires {when}"
    print(f"{model}  ({status})")
    for loc in hits[model][:5]:
        print(f"    {loc}")
    if len(hits[model]) > 5:
        print(f"    ...and {len(hits[model]) - 5} more")

sys.exit(1 if hits else 0)
