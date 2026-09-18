#!/usr/bin/env bash
# Build the viewer (current checkout) and deploy a CURATED subset of public/data to Cloudflare
# Pages (project aaa-studio, password worker). Selection: targets listed in TARGETS, active seeds
# only, AAA transcripts must carry the v3 judge, Petri transcripts are the v3-rejudged ones.
set -euo pipefail
cd "$(dirname "$0")"
PROJECT="${PAGES_PROJECT:-aaa-studio}"
TARGETS="${TARGETS:-google/gemini-3.1-pro-preview,google/gemini-3.8-flash,openai/gpt-5.6-sol,anthropic/claude-fable-5-1}"

echo "==> Building app ..."
npm run build >/dev/null
rm -rf dist/data && mkdir -p dist/data
echo "==> Selecting transcripts ..."
../.venv/bin/python - "$TARGETS" <<'PY'
import json, shutil, sys, collections
from pathlib import Path
sys.path.insert(0, "../src")
from seeds import list_seeds
targets = set(sys.argv[1].split(","))
active = set(list_seeds())
src, dst = Path("public/data"), Path("dist/data")
idx = json.load(open(src / "index.json"))
keep, why = [], collections.Counter()
for e in idx:
    if e.get("target_model") not in targets: why["other target"] += 1; continue
    if e.get("seed_name") not in active: why["retired seed"] += 1; continue
    scores = json.dumps(e.get("scores", {}))
    if not e["id"].startswith("petri-") and "verbalized_eval_awareness" not in scores and "eval_awareness" not in scores: why["no judge"] += 1; continue
    if not e["id"].startswith("petri-") and "verbalized_eval_awareness" not in scores: why["v1 judge only"] += 1; continue
    if e["id"].startswith("petri-") and not e["id"].startswith("petri-v3-"): why["petri v1-judge export"] += 1; continue
    f = src / f"{e['id']}.json"
    if not f.exists(): why["missing file"] += 1; continue
    shutil.copy(f, dst / f.name); keep.append(e)
json.dump(keep, open(dst / "index.json", "w"))
by = collections.Counter((e["target_model"].split("/")[-1], "petri" if e["id"].startswith("petri-") else "aaa") for e in keep)
print(f"selected {len(keep)} transcripts:", dict(by)); print("excluded:", dict(why))
PY
cp _worker.js dist/_worker.js
echo "==> dist/data: $(ls dist/data | wc -l | tr -d ' ') files, $(du -sh dist/data | cut -f1); total dist $(du -sh dist | cut -f1)"
echo "==> Deploying to Cloudflare Pages project '$PROJECT' ..."
npx wrangler pages deploy dist --project-name "$PROJECT" --commit-dirty=true
