import { ESLint } from "eslint";
import { expect, it } from "vitest";

const repository = "acme/app";
const eslint = new ESLint({
  overrideConfig: {
    rules: {
      "comments/no-history-comment": ["error", { repository }],
      "comments/no-history-title": ["error", { repository }],
    },
  },
  ruleFilter: ({ ruleId }) => ruleId.startsWith("comments/"),
});

async function reported(code: string): Promise<string[]> {
  const results = await eslint.lintText(code, { filePath: "eslint.config.js" });
  return results.flatMap(({ messages }) =>
    messages.map(({ ruleId, line, message }) => `${ruleId ?? message} ${String(line)}`),
  );
}

const run = (count: number): string => "// a line\n".repeat(count);

it.each([
  run(4),
  `// ${"a".repeat(400)}\n`,
  "/**\n * 1\n * 2\n * 3\n * 4\n */\n",
  `const a = 1; // a line\n${run(3)}`,
])("rejects a run of comments over three lines: %j", async (code) => {
  expect(await reported(code)).toEqual(["comments/max-comment-lines 1"]);
});

it.each([
  run(3),
  `${run(3)}const a = 1;\n${run(3)}`,
  `${run(2)}\n${run(2)}`,
  `// ${"a".repeat(360)}\n`,
  "/**\n * 1\n *\n * 2\n * 3\n */\n",
])("accepts a run of comments within three lines: %j", async (code) => {
  expect(await reported(code)).toEqual([]);
});

it.each([
  "Takes 30 seconds (#270).",
  "Moved in PR 5b.",
  "Changed in PR #12.",
  "외부 리뷰 2회차 지적.",
  "Fixed in review round 2.",
  "See acme/app#270.",
  "See https://github.com/acme/app/pull/12.",
])("rejects work history in a comment: %s", async (text) => {
  expect(await reported(`// ${text}\n`)).toEqual(["comments/no-history-comment 1"]);
});

it.each([
  "// The background is #fff.\n",
  "// There is no openat (nodejs/node#31110).\n",
  "// See https://github.com/nodejs/node/issues/31110.\n",
  "// See https://example.com/guide#3.\n",
  "// Uses two PRNG 2 seeds.\n",
  'export const label = "#270";\n',
])("accepts a color, another repository's issue or a plain string: %j", async (code) => {
  expect(await reported(code)).toEqual([]);
});

it.each([
  'test("saves (#270)", () => {});',
  'test.skip("saves (PR #12)", () => {});',
  "test(`saves ${name} (#270)`, () => {});",
  'describe("saving, review round 2", () => {});',
  'it.each([1])("stores %s (#159)", () => {});',
])("rejects work history in a test title: %s", async (code) => {
  expect(await reported(`${code}\n`)).toEqual(["comments/no-history-title 1"]);
});

it.each([
  'test("paints #fff", () => {});',
  'test("works around nodejs/node#31110", () => {});',
  'await save("#270");',
  '/#\\d+/.test("#270");',
  'test.name.includes("#270");',
])("accepts numbers in other titles and calls: %s", async (code) => {
  expect(await reported(`${code}\n`)).toEqual([]);
});
