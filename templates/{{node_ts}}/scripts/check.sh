#!/usr/bin/env bash
# Run the static checks, then the tests. --static or --tests runs only that part.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

case "${1:-}" in
  "" | --static | --tests) ;;
  *)
    echo "Usage: check.sh [--static | --tests]" >&2
    exit 1
    ;;
esac

if [ "${1:-}" != --tests ]; then
  # Unlike --all-files, this list includes new files that are not staged yet.
  git ls-files -z --cached --others --exclude-standard |
    xargs -0 pre-commit run --show-diff-on-failure --files
fi

if [ "${1:-}" != --static ]; then
  npm test
  npm run build
fi
