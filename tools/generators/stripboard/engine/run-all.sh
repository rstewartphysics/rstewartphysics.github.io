#!/bin/sh
# The engine stage end gate: every test once.  The hole check and the stage 4 files live outside
# the repo (internal, never published); STAGE4 points at them.
STAGE4="${STAGE4:-$HOME/claude-work/40 Website/site-audit-2027/stage4}"
cd "$(dirname "$0")" || exit 1
bad=0
for t in run.sh run-bb.sh run-verify.sh run-project.sh run-planner-parts.sh run-stage4.sh; do
  out=$(./$t 2>&1) || bad=1
  printf '%-16s %s\n' "$t" "$(printf '%s\n' "$out" | grep -v '^ *$' | tail -1 | sed 's/^ *//')"
done
export SBD_ENGINE="${SBD_ENGINE:-$PWD}"        # the drawing check reads this checkout's engine, not the shared one
out=$(python3 "$STAGE4/tools/hole_check.py" 2>&1) || bad=1
printf '%-16s %s\n' "hole_check.py" "$(printf '%s\n' "$out" | tail -1)"
exit $bad
