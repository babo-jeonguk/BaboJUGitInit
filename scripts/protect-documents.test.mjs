import test from "node:test";
import assert from "node:assert/strict";
import { decide } from "../templates/{{common}}/scripts/protect-documents.mjs";

const protectedPaths = ["AGENTS.md", "CLAUDE.md", "CONTRIBUTING.md", "docs/agents/triage.md",
  "docs/agents/CODING_STANDARDS.md", "packages/app/AGENTS.md",
  "/work/repo/CLAUDE.md", "/work/repo/docs/agents/new.md", "docs/research/../agents/triage.md"];
const openPaths = ["README.md", "docs/research/agents.md", "docs/agents-notes.md", "MY_AGENTS.md",
  "AGENTS.md.jinja", "package.json", "scripts/check.sh"];

const codex = (...lines) => decide("codex", { tool_name: "apply_patch",
  tool_input: { command: ["*** Begin Patch", ...lines, "*** End Patch"].join("\n") } });
const antigravity = Path => decide("antigravity",
  { toolCall: { name: "edit_file", args: { Path } } });

test("Codex denies a patch to a protected document and says which one", () => {
  for (const path of protectedPaths) {
    for (const action of ["Add", "Update", "Delete"]) {
      const { hookSpecificOutput: output } = codex("*** " + action + " File: " + path);
      assert.equal(output.hookEventName, "PreToolUse");
      assert.equal(output.permissionDecision, "deny");
      assert.ok(output.permissionDecisionReason.includes(path));
    }
  }
});

test("Codex denies a patch that reaches a protected document after another file or by a move", () => {
  assert.ok(codex("*** Update File: README.md", "@@", "-a", "+b", "*** Update File: AGENTS.md"));
  assert.ok(codex("*** Update File: notes.md", "*** Move to: docs/agents/notes.md"));
});

test("Codex leaves other files alone, even when their content names a protected document", () => {
  for (const path of openPaths) assert.equal(codex("*** Update File: " + path), undefined);
  assert.equal(codex("*** Update File: README.md", "@@", "+*** Update File: AGENTS.md"), undefined);
});

test("Antigravity always asks before a protected document and says which one", () => {
  for (const path of protectedPaths) {
    const output = antigravity(path);
    assert.equal(output.decision, "force_ask");
    assert.ok(output.reason.includes(path));
  }
});

test("Antigravity leaves other files alone", () => {
  for (const path of openPaths) assert.equal(antigravity(path), undefined);
});
