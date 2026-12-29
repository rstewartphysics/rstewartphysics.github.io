#!/bin/sh
# The project checks' own tests: one good and one faulty board per check, plus the cross-board tests.
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
cd "$(dirname "$0")" || exit 1
exec "$JSC" sbd-engine.js sbd-project.js sbd-project-solve.js sbd-project-checks.js sbd-project-render.js project-tests.js
