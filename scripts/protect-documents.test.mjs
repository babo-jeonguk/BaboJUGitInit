import test from "node:test";
import assert from "node:assert/strict";
import { decide } from "../templates/{{common}}/scripts/protect-documents.mjs";
import plugin from "../templates/{{common}}/.opencode/plugins/protect-documents.js";

const protectedPaths = ["AGENTS.md", "CLAUDE.md", "CONTRIBUTING.md", "docs/agents/triage.md",
  "docs/agents/CODING_STANDARDS.md", "packages/app/AGENTS.md",
  "/work/repo/CLAUDE.md", "/work/repo/docs/agents/new.md", "docs/research/../agents/triage.md"];
const openPaths = ["README.md", "docs/research/agents.md", "docs/agents-notes.md", "MY_AGENTS.md",
  "AGENTS.md.jinja", "package.json", "scripts/check.sh"];

const patch = (...lines) => decide("codex", { tool_name: "apply_patch",
  tool_input: { command: ["*** Begin Patch", ...lines, "*** End Patch"].join("\n") } });

async function opencode(action, ...resources) {
  let evaluate;
  await plugin.setup({ permission: { hook: async (name, callback) => {
    assert.equal(name, "evaluate");
    evaluate = callback;
  } } });
  const event = { action, resources, effect: "allow" };
  await evaluate(event);
  return event.effect === "deny" ? event.message : undefined;
}

const reasonOf = output => output?.hookSpecificOutput.permissionDecisionReason;
const clients = {
  "Claude Code": file => reasonOf(decide("claude", { tool_name: "Edit", tool_input: { file_path: file } })),
  Codex: file => reasonOf(patch("*** Update File: " + file)),
  Antigravity: file => decide("antigravity", { toolCall: { name: "edit_file", args: { Path: file } } })?.reason,
  OpenCode: file => opencode("edit", file),
};

for (const [client, reasonFor] of Object.entries(clients)) {
  test(client + " denies a protected document, names it and asks for a report", async () => {
    for (const file of protectedPaths) {
      const reason = await reasonFor(file);
      assert.ok(reason.includes(file));
      assert.match(reason, /finish the rest of the task/);
      assert.match(reason, /report/);
    }
  });

  test(client + " leaves other files alone", async () => {
    for (const file of openPaths) assert.equal(await reasonFor(file), undefined);
  });
}

test("each hook answers with the decision its client reads", () => {
  for (const output of [decide("claude", { tool_input: { file_path: "AGENTS.md" } }),
    patch("*** Update File: AGENTS.md")]) {
    assert.equal(output.hookSpecificOutput.hookEventName, "PreToolUse");
    assert.equal(output.hookSpecificOutput.permissionDecision, "deny");
  }
  assert.equal(decide("antigravity", { toolCall: { args: { Path: "AGENTS.md" } } }).decision, "deny");
});

test("Codex finds a protected document anywhere in a patch, but not in its content", () => {
  for (const action of ["Add", "Update", "Delete"]) assert.ok(patch("*** " + action + " File: AGENTS.md"));
  assert.ok(patch("*** Update File: README.md", "@@", "-a", "+b", "*** Update File: AGENTS.md"));
  assert.ok(patch("*** Update File: notes.md", "*** Move to: docs/agents/notes.md"));
  assert.equal(patch("*** Update File: README.md", "@@", "+*** Update File: AGENTS.md"), undefined);
});

test("OpenCode finds a protected document among several files and leaves other actions alone", async () => {
  assert.ok(await opencode("edit", "README.md", "AGENTS.md"));
  assert.equal(await opencode("read", "AGENTS.md"), undefined);
});
