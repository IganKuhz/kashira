#!/usr/bin/env bash
# Build <uuid>.shell-extension.zip from the project sources, keeping the
# directory layout (themes/, schemas/). Compiled schemas are not packed:
# GNOME compiles them on install.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$ROOT/dist}"
UUID="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["uuid"])' "$ROOT/metadata.json")"
ZIP="$OUT/$UUID.shell-extension.zip"

cd "$ROOT"
for f in *.js; do node --input-type=module --check < "$f"; done
glib-compile-schemas --strict --targetdir="$(mktemp -d)" schemas

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
cp -r metadata.json LICENSE README.md ./*.js themes schemas "$STAGE/"
rm -f "$STAGE/schemas/gschemas.compiled"

mkdir -p "$OUT"
rm -f "$ZIP"
(cd "$STAGE" && zip -qr "$ZIP" .)
echo "$ZIP"
