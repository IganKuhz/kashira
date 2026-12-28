#!/usr/bin/env bash
# Local GTK tests need a graphical Wayland session and Blur My Shell installed.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TEST_TMP="${KASHIRA_TEST_TMPDIR:-/tmp/opencode}"
if [[ ! -d "$TEST_TMP" ]]; then
    TEST_TMP="${XDG_RUNTIME_DIR:-${TMPDIR:-/tmp}}"
fi
STAGE="$(mktemp -d "$TEST_TMP/kashira-test.XXXXXXXX")"
trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$STAGE/config" "$STAGE/tests"
cp "$ROOT"/*.js "$STAGE/"
cp -r "$ROOT/themes" "$ROOT/schemas" "$STAGE/"
cp "$ROOT"/tests/*.mjs "$STAGE/tests/"
glib-compile-schemas --strict "$STAGE/schemas"
for file in "$ROOT"/*.js; do node --input-type=module --check < "$file"; done
for test in "$STAGE"/tests/*.mjs; do
    GSETTINGS_BACKEND=memory XDG_CONFIG_HOME="$STAGE/config" gjs -m "$test"
done
