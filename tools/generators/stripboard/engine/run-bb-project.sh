#!/bin/sh
# Breadboard projects: good boards, one fault per check, the real board's holes and the physical fit.
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
cd "$(dirname "$0")" || exit 1
"$JSC" sbd-engine.js sbd-project.js sbd-project-solve.js sbd-project-checks.js bb-project-tests.js || exit 1
exec "$JSC" sbd-engine.js sbd-render.js sbd-project.js sbd-project-solve.js sbd-project-checks.js sbd-project-render.js bb-render-tests.js
