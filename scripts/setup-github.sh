#!/usr/bin/env bash
# Apply the GitHub settings the templates expect to a pushed repository.
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: setup-github.sh <owner/repo>

Run once after pushing `main`. Needs the GitHub CLI (`gh`) and admin access.

  1. Creates the missing triage labels.
  2. Turns on private vulnerability reporting (public repositories only).
  3. Protects `main`: changes need a pull request with passing `test` and
     `checks` CI jobs, for administrators too.
  4. Turns on CodeQL code scanning (public repositories only).

Existing labels and an existing protection of `main` are left as they are.
USAGE
}

die() {
  echo "error: $*" >&2
  exit 1
}

case "${1:-}" in
  -h|--help)
    usage
    exit 0
    ;;
esac
if [ $# -ne 1 ]; then
  usage >&2
  exit 1
fi
command -v gh >/dev/null 2>&1 || die "the GitHub CLI (gh) is required"

REPO="$1"
VISIBILITY="$(gh repo view "$REPO" --json visibility --jq .visibility)"

# The names and descriptions come from the label tables in the template.
LABELS_DOC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/templates/{{common}}/docs/agents/triage-labels.md"
# shellcheck disable=SC2016 # the backticks are Markdown in the table, not a command
LABELS="$(sed -nE 's/^\| `([^`]+)` *\| (.*[^ ]) *\|$/\1|\2/p' "$LABELS_DOC")"
[ -n "$LABELS" ] || die "no labels found in $LABELS_DOC"

color_of() {
  case "$1" in
    bug) echo d73a4a ;;
    enhancement) echo a2eeef ;;
    refactor) echo 5319e7 ;;
    documentation) echo 0075ca ;;
    research) echo 0052cc ;;
    maintenance) echo c2e0c6 ;;
    needs-triage) echo fbca04 ;;
    needs-info) echo d4c5f9 ;;
    ready-for-agent) echo 0e8a16 ;;
    ready-for-human) echo 1d76db ;;
    wontfix) echo ffffff ;;
    *) echo ededed ;;
  esac
}

EXISTING="$(gh label list --repo "$REPO" --limit 1000 --json name --jq '.[].name')"
while IFS='|' read -r name description; do
  if grep -Fxiq -- "$name" <<<"$EXISTING"; then
    echo "label exists: $name"
  else
    gh label create "$name" --repo "$REPO" --color "$(color_of "$name")" --description "$description" </dev/null >/dev/null
    echo "label created: $name"
  fi
done <<<"$LABELS"

if [ "$VISIBILITY" = "PUBLIC" ]; then
  gh api --method PUT "repos/$REPO/private-vulnerability-reporting" --silent
  echo "private vulnerability reporting: on"
else
  echo "private vulnerability reporting: skipped, only public repositories have it"
fi

if gh api "repos/$REPO/branches/main/protection" --silent 2>/dev/null; then
  echo "main: already protected, left as it is"
else
  # app_id 15368 is GitHub Actions, so no other app can report these checks.
  gh api --method PUT "repos/$REPO/branches/main/protection" --input - --silent <<'JSON'
{
  "required_status_checks": {
    "strict": true,
    "checks": [
      { "context": "test", "app_id": 15368 },
      { "context": "checks", "app_id": 15368 }
    ]
  },
  "required_pull_request_reviews": { "required_approving_review_count": 0 },
  "required_conversation_resolution": true,
  "enforce_admins": true,
  "restrictions": null
}
JSON
  echo "main: protected"
fi

if [ "$VISIBILITY" = "PUBLIC" ]; then
  gh api --method PATCH "repos/$REPO/code-scanning/default-setup" -f state=configured --silent
  echo "CodeQL: on"
else
  echo "CodeQL: skipped, only public repositories have it for free"
fi
