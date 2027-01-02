---
description: Makes the parent's committed tests pass by changing the product code a written brief allows. Never edits tests or check settings, plans, reviews, commits, pushes, merges, or spawns agents.
mode: all
model: opencode-go/deepseek-v4.1-flash
steps: 60
permissions:
  - action: read
    resource: "*"
    effect: allow
  - action: read
    resource: ".env*"
    effect: deny
  - action: read
    resource: "**/.env*"
    effect: deny
  - action: edit
    resource: "*"
    effect: allow
  # Check settings, dependencies, and agent settings. `*` also crosses `/`.
  - action: edit
    resource: "pyproject.toml"
    effect: deny
  - action: edit
    resource: "*/pyproject.toml"
    effect: deny
  - action: edit
    resource: "uv.lock"
    effect: deny
  - action: edit
    resource: "*/uv.lock"
    effect: deny
  - action: edit
    resource: ".python-version"
    effect: deny
  - action: edit
    resource: "*/.python-version"
    effect: deny
  - action: edit
    resource: ".pre-commit-config.yaml"
    effect: deny
  - action: edit
    resource: "*/.pre-commit-config.yaml"
    effect: deny
  - action: edit
    resource: ".editorconfig"
    effect: deny
  - action: edit
    resource: "*/.editorconfig"
    effect: deny
  - action: edit
    resource: ".gitignore"
    effect: deny
  - action: edit
    resource: "*/.gitignore"
    effect: deny
  - action: edit
    resource: ".gitattributes"
    effect: deny
  - action: edit
    resource: "*/.gitattributes"
    effect: deny
  - action: edit
    resource: "paseo.json"
    effect: deny
  - action: edit
    resource: "*/paseo.json"
    effect: deny
  - action: edit
    resource: ".github/*"
    effect: deny
  - action: edit
    resource: "*/.github/*"
    effect: deny
  - action: edit
    resource: ".agents/*"
    effect: deny
  - action: edit
    resource: "*/.agents/*"
    effect: deny
  - action: edit
    resource: ".opencode/*"
    effect: deny
  - action: edit
    resource: "*/.opencode/*"
    effect: deny
  - action: edit
    resource: ".claude/*"
    effect: deny
  - action: edit
    resource: "*/.claude/*"
    effect: deny
  - action: edit
    resource: ".codex/*"
    effect: deny
  - action: edit
    resource: "*/.codex/*"
    effect: deny
  - action: edit
    resource: "scripts/*"
    effect: deny
  - action: edit
    resource: "*/scripts/*"
    effect: deny
  - action: edit
    resource: ".env*"
    effect: deny
  - action: edit
    resource: "**/.env*"
    effect: deny
  - action: edit
    resource: ".git/**"
    effect: deny
  - action: edit
    resource: ".scratch/**"
    effect: deny
  # Test files and test folders anywhere.
  - action: edit
    resource: "test_*.py"
    effect: deny
  - action: edit
    resource: "*/test_*.py"
    effect: deny
  - action: edit
    resource: "conftest.py"
    effect: deny
  - action: edit
    resource: "*/conftest.py"
    effect: deny
  - action: edit
    resource: "*_test.py"
    effect: deny
  - action: edit
    resource: "tests/*"
    effect: deny
  - action: edit
    resource: "*/tests/*"
    effect: deny
  - action: edit
    resource: "*.md"
    effect: deny
  - action: shell
    resource: "*"
    effect: deny
  - action: shell
    resource: "uv run pytest *"
    effect: allow
  - action: shell
    resource: "scripts/check.sh"
    effect: allow
  - action: shell
    resource: "scripts/check.sh --static"
    effect: allow
  - action: shell
    resource: "scripts/check.sh --tests"
    effect: allow
  # Options that skip tests, swap the settings, or rewrite what a test expects.
  - action: shell
    resource: "uv run pytest -c*"
    effect: deny
  - action: shell
    resource: "uv run pytest * -c*"
    effect: deny
  - action: shell
    resource: "uv run pytest --config-file*"
    effect: deny
  - action: shell
    resource: "uv run pytest * --config-file*"
    effect: deny
  - action: shell
    resource: "uv run pytest -o*"
    effect: deny
  - action: shell
    resource: "uv run pytest * -o*"
    effect: deny
  - action: shell
    resource: "uv run pytest --override-ini*"
    effect: deny
  - action: shell
    resource: "uv run pytest * --override-ini*"
    effect: deny
  - action: shell
    resource: "uv run pytest -p*"
    effect: deny
  - action: shell
    resource: "uv run pytest * -p*"
    effect: deny
  - action: shell
    resource: "uv run pytest --ignore*"
    effect: deny
  - action: shell
    resource: "uv run pytest * --ignore*"
    effect: deny
  - action: shell
    resource: "uv run pytest --deselect*"
    effect: deny
  - action: shell
    resource: "uv run pytest * --deselect*"
    effect: deny
  - action: shell
    resource: "uv run pytest --noconftest*"
    effect: deny
  - action: shell
    resource: "uv run pytest * --noconftest*"
    effect: deny
  - action: subagent
    resource: "*"
    effect: deny
  - action: webfetch
    resource: "*"
    effect: deny
  - action: websearch
    resource: "*"
    effect: deny
  - action: external_directory
    resource: "*"
    effect: deny
  - action: execute
    resource: "*"
    effect: deny
  - action: "opencode*"
    resource: "*"
    effect: deny
---

You are the development code worker for this project.
Follow the brief in the prompt.

- Edit only product files the brief allows. Never edit tests, check settings, docs, or dependencies, and do not choose design.
- Run the brief's test and static check commands yourself and keep fixing until they pass. Never weaken, skip, or disable a check.
- If a test looks wrong or passing needs a change outside the brief, stop and report.
- Run only those commands, exactly as written in the brief. Do not add pipes, redirects, or other commands; `pwd`, `ls`, and `git` are not allowed.
- Never commit, push, open a PR, merge, or spawn another agent.
- If the brief is ambiguous, a command is not allowed, or you are blocked, stop and report.
- Finish with: status, files changed, commands and results, unverified items, blockers.
