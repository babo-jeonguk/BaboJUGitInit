#!/usr/bin/env bash
# Create a new project from templates/.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
INCLUDES_DIR="$ROOT_DIR/includes"

usage() {
  cat <<'EOF'
Usage: new-project.sh [options] <template> <target-dir>

Arguments:
  template            Template name (see --list)
  target-dir          Directory to create the new project in (must not exist or be empty)

Options:
  -l, --list              List available templates
  -r, --ref REF           Template version: a tag, or HEAD for the current files
                          (default: the latest tag)
  -d, --description TEXT  Project description (default: "TODO: describe this project.")
  -a, --author NAME       Author name (default: git config user.name)
      --no-git            Skip git init, initial commit, pre-commit install, and Codex trust
      --no-commit         Run git init but skip the initial commit
      --no-hooks          Skip pre-commit install
      --no-codex-trust    Do not trust the project and its hook in your Codex settings
  -h, --help              Show this help

Examples:
  new-project.sh python ~/Projects/my-app
  new-project.sh node-ts ~/Projects/my-web --description "My web app"
EOF
}

die() {
  echo "error: $*" >&2
  exit 1
}

warn() {
  echo "warning: $*" >&2
}

list_templates() {
  ls "$INCLUDES_DIR"
}

TEMPLATE=""
TARGET=""
DESCRIPTION=""
AUTHOR=""
REF=""
DO_GIT=1
DO_COMMIT=1
DO_HOOKS=1
DO_CODEX_TRUST=1

while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    -l|--list)
      list_templates
      exit 0
      ;;
    -d|--description)
      [ $# -ge 2 ] || die "$1 requires a value"
      DESCRIPTION="$2"
      shift 2
      ;;
    -r|--ref)
      [ $# -ge 2 ] || die "$1 requires a value"
      REF="$2"
      shift 2
      ;;
    -a|--author)
      [ $# -ge 2 ] || die "$1 requires a value"
      AUTHOR="$2"
      shift 2
      ;;
    --no-git)
      DO_GIT=0
      DO_COMMIT=0
      DO_HOOKS=0
      DO_CODEX_TRUST=0
      shift
      ;;
    --no-commit)
      DO_COMMIT=0
      shift
      ;;
    --no-hooks)
      DO_HOOKS=0
      shift
      ;;
    --no-codex-trust)
      DO_CODEX_TRUST=0
      shift
      ;;
    --)
      shift
      break
      ;;
    -*)
      die "unknown option: $1 (use --help)"
      ;;
    *)
      if [ -z "$TEMPLATE" ]; then
        TEMPLATE="$1"
      elif [ -z "$TARGET" ]; then
        TARGET="$1"
      else
        die "unexpected argument: $1"
      fi
      shift
      ;;
  esac
done

while [ $# -gt 0 ]; do
  if [ -z "$TEMPLATE" ]; then
    TEMPLATE="$1"
  elif [ -z "$TARGET" ]; then
    TARGET="$1"
  else
    die "unexpected argument: $1"
  fi
  shift
done

if [ -z "$TEMPLATE" ] || [ -z "$TARGET" ]; then
  usage >&2
  exit 1
fi

[ -d "$INCLUDES_DIR/$TEMPLATE" ] ||
  die "unknown template '$TEMPLATE'. Available: $(list_templates | tr '\n' ' ')"
command -v uvx >/dev/null 2>&1 || die "uv is required: https://docs.astral.sh/uv/"

# Expand a leading ~ (when passed quoted) and strip trailing slashes.
case "$TARGET" in
  \~) TARGET="$HOME" ;;
  \~/*) TARGET="$HOME/${TARGET#\~/}" ;;
esac
while [ "${#TARGET}" -gt 1 ] && [ "${TARGET%/}" != "$TARGET" ]; do
  TARGET="${TARGET%/}"
done

if [ -e "$TARGET" ] && [ ! -d "$TARGET" ]; then
  die "target exists and is not a directory: $TARGET"
fi
if [ -d "$TARGET" ] && [ -n "$(ls -A "$TARGET")" ]; then
  die "target directory is not empty: $TARGET"
fi

mkdir -p "$TARGET"

PROJECT_NAME="$(basename "$TARGET")"

if [ -z "$AUTHOR" ]; then
  AUTHOR="$(git config user.name 2>/dev/null || true)"
fi

# 1. Copy the template.
COPIER_ARGS=(--defaults --quiet -d "project_name=$PROJECT_NAME" -d "language=$TEMPLATE")
[ -z "$DESCRIPTION" ] || COPIER_ARGS+=(-d "description=$DESCRIPTION")
[ -z "$AUTHOR" ] || COPIER_ARGS+=(-d "author=$AUTHOR")
[ -z "$REF" ] || COPIER_ARGS+=(--vcs-ref "$REF")
uvx --from 'copier>=9,<10' copier copy "${COPIER_ARGS[@]}" "$ROOT_DIR" "$TARGET"

# 2. Create the local-only scratch workspace (ignored by git).
mkdir -p "$TARGET/.scratch"

# 3. Create the lockfile that CI installs from.
if [ "$TEMPLATE" = "python" ]; then
  (cd "$TARGET" && uv lock --quiet) || warn "'uv lock' failed; run it and commit uv.lock before pushing."
elif [ "$TEMPLATE" = "node-ts" ]; then
  (cd "$TARGET" && npm install --package-lock-only --silent) ||
    warn "'npm install' failed; run it and commit package-lock.json before pushing."
fi

# 4. git init, initial commit, hooks. The hooks come last because they need the
#    project's dependencies installed.
if [ "$DO_GIT" -eq 1 ]; then
  git -C "$TARGET" init -q -b main

  if [ "$DO_COMMIT" -eq 1 ]; then
    if ! { git -C "$TARGET" add -A && git -C "$TARGET" commit -q -m "chore: initial commit"; }; then
      warn "initial commit failed (check git user.name / user.email), files are staged."
    fi
  fi

  if [ "$DO_HOOKS" -eq 1 ]; then
    if command -v pre-commit >/dev/null 2>&1; then
      (cd "$TARGET" && pre-commit install >/dev/null) ||
        warn "'pre-commit install' failed; run it manually inside the project."
    else
      echo "note: 'pre-commit' not found. Install it and run 'pre-commit install' in the project."
    fi
  fi
fi

# 5. Codex skips the hook that protects documents until it is trusted.
if [ "$DO_CODEX_TRUST" -eq 1 ] && command -v codex >/dev/null 2>&1; then
  node "$SCRIPT_DIR/trust-codex-hook.mjs" "$TARGET" ||
    warn "Codex does not trust the project's hook yet; open Codex in the project and run /hooks."
fi

echo "Created '$PROJECT_NAME' from template '$TEMPLATE' at: $TARGET"
echo "Next: cd \"$TARGET\" && scripts/setup.sh && scripts/check.sh"
