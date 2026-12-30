#!/usr/bin/env bash
# Generate a project from the current files, set it up, and run its checks.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
[ $# -eq 1 ] || { echo "Usage: test-template.sh <template>" >&2; exit 1; }

node --test "$ROOT_DIR/scripts/protect-documents.test.mjs"

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "${WORK_DIR:?}"' EXIT
"$ROOT_DIR/scripts/new-project.sh" --ref HEAD --no-hooks --no-codex-trust "$1" "$WORK_DIR/test-app"
cd "$WORK_DIR/test-app"

# Some templates expect pre-commit to be installed already.
export UV_TOOL_DIR="$WORK_DIR/tools" UV_TOOL_BIN_DIR="$WORK_DIR/bin" PATH="$WORK_DIR/bin:$PATH"
uv tool install --quiet pre-commit

scripts/setup.sh
scripts/check.sh
