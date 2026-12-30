#!/usr/bin/env bash
# Install the locked dependencies and the commit hooks.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

npm ci
pre-commit install
