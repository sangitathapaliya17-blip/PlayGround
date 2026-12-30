#!/usr/bin/env bash
set -euo pipefail

run() { /usr/bin/time -p "$@"; }

PROJECT_DIR="$(run realpath "${PROJECT_DIR:-$(dirname "$0")}")"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
export PORT
: "${OPENCODE_WEB_DIR:?OPENCODE_WEB_DIR must be set}"

run test -f "$PROJECT_DIR/index.html"
if [[ -f "$PROJECT_DIR/package.json" ]]; then
  if [[ -f "$PROJECT_DIR/package-lock.json" ]]; then
    run npm ci --no-audit --no-fund
  else
    run npm install --no-audit --no-fund
  fi
  run npm run build --if-present
fi

build_dir="$PROJECT_DIR"
if [[ -f "$PROJECT_DIR/dist/index.html" ]]; then
  build_dir="$PROJECT_DIR/dist"
fi
build_dir="$(run realpath "$build_dir")"
run mkdir -p "$OPENCODE_WEB_DIR"
run node -e 'const fs=require("node:fs"); const path=require("node:path"); const [project,directory,metadata]=process.argv.slice(1); fs.writeFileSync(path.join(metadata,"deployment-output.json"), JSON.stringify({project,directory}));' "$PROJECT_DIR" "$build_dir" "$OPENCODE_WEB_DIR"

run python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$build_dir"
