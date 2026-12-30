import console from "node:console";
import { posix } from "node:path";
import process from "node:process";
import { json } from "node:stream/consumers";
import { pathToFileURL } from "node:url";

const names = new Set(["AGENTS.md", "CLAUDE.md", "CONTRIBUTING.md"]);

function isProtected(file) {
  const segments = posix.normalize(file).split("/");
  return (
    names.has(segments.at(-1)) ||
    segments.some(
      (segment, index) =>
        segment === "docs" && segments[index + 1] === "agents" && index + 2 < segments.length,
    )
  );
}

export function decide(client, input) {
  if (client === "codex") {
    const prefixes = ["*** Add File: ", "*** Update File: ", "*** Delete File: ", "*** Move to: "];
    const paths = input.tool_input.command
      .split("\n")
      .flatMap((line) => {
        const prefix = prefixes.find((prefix) => line.startsWith(prefix));
        return prefix ? [line.slice(prefix.length)] : [];
      })
      .filter(isProtected);
    if (!paths.length) return undefined;
    return {
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          "Protected document: " +
          paths.join(", ") +
          ". This document is protected; do not change it another way. Report what should change and why to the maintainer.",
      },
    };
  }
  if (client === "antigravity") {
    const target = input.toolCall.args.Path;
    if (!isProtected(target)) return undefined;
    return {
      decision: "force_ask",
      reason:
        "Protected document: " +
        target +
        ". This document is protected and needs the maintainer's approval.",
    };
  }
  return undefined;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = decide(process.argv[2], await json(process.stdin));
  if (output) console.log(JSON.stringify(output));
}
