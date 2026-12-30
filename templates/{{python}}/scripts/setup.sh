#!/usr/bin/env bash
# Install the locked dependencies and the commit hooks.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

uv sync --locked --extra dev

# Worktrees share the hooks of the main checkout, and a hook installed from a
# worktree stops working when that worktree is deleted.
if [ "$(git rev-parse --absolute-git-dir)" = "$(cd "$(git rev-parse --git-common-dir)" && pwd -P)" ]; then
  uv run pre-commit install
fi
