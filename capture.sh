#!/usr/bin/env bash
set -euo pipefail

run() { /usr/bin/time -p "$@"; }
: "${RUNTIME_DIR:?RUNTIME_DIR must be set}"
: "${CAPTURE_URL:?CAPTURE_URL must be set}"
: "${CAPTURE_DIR:?CAPTURE_DIR must be set}"
run mkdir -p "$CAPTURE_DIR"
CAPTURE_STRICT=1 CAPTURE_READY_SELECTOR=canvas run node "$RUNTIME_DIR/scripts/default-capture.mjs"
