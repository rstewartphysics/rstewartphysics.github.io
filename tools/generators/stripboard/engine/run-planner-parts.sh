#!/bin/sh
# The Board Planner's parts list: every part has a hole pattern and a drawing, and draws at every turn.
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
cd "$(dirname "$0")" || exit 1
exec "$JSC" sbd-engine.js sbd-render.js sbd-project.js sbd-project-solve.js sbd-project-checks.js sbd-project-render.js planner-parts-tests.js
