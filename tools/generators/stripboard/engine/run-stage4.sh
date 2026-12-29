#!/bin/sh
# The stage 4 acceptance run: all 36 test projects through the engine.
# The projects, expect files and reference nets live outside the repo (internal, never published);
# STAGE4 points at them.  The fixture is rebuilt on every run and is git-ignored.
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
STAGE4="${STAGE4:-$HOME/claude-work/40 Website/site-audit-2027/stage4}"
cd "$(dirname "$0")" || exit 1
python3 - "$STAGE4" > .stage4-fixture.js <<'PY' || exit 1
import glob, json, os, sys
s4 = sys.argv[1]
out = []
for f in sorted(glob.glob(os.path.join(s4, "projects", "*.json")), key=lambda p: (os.path.basename(p)[0], int(os.path.basename(p)[1:-5]))):
    c = os.path.basename(f)[:-5]
    out.append({"copy": c, "project": json.load(open(f, encoding="utf8")),
                "expect": json.load(open(os.path.join(s4, "expect", c + ".json"), encoding="utf8")),
                "ref": json.load(open(os.path.join(s4, "ref-nets", c + ".json"), encoding="utf8"))})
print("var STAGE4 = " + json.dumps(out) + ";")
PY
EXTRA=""
[ -f sbd-project-checks.js ] && EXTRA="sbd-project-solve.js sbd-project-checks.js"
exec "$JSC" sbd-engine.js sbd-project.js $EXTRA .stage4-fixture.js stage4-tests.js
