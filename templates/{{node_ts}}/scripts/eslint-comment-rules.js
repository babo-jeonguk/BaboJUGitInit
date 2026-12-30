// Another repository's issue (`owner/repo#1`), a URL fragment and a color with letters are not history; a color of digits only counts as history.
const historyMarker = /(?<![\w/])#\d+(?!\w)|\bPR ?#?\d|\d+ ?회차|\bround \d+/iu;
const regexText = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The `owner/repo#1` form and the issue and PR URLs of `repository` itself count as history too. */
function workHistoryIn(repository) {
  if (repository === undefined) return (text) => historyMarker.test(text);
  const name = regexText(repository);
  const own = new RegExp(
    `(?<![\\w.-])${name}#\\d+(?!\\w)|github\\.com/${name}/(?:issues|pull)/\\d+`,
    "iu",
  );
  return (text) => historyMarker.test(text) || own.test(text);
}

/** Reads `owner/repo` from the `repository` field of package.json, which a new project does not have yet. */
export function githubRepository(repository) {
  if (repository === undefined) return undefined;
  const name = /^(?:git\+)?https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)\.git$/u.exec(
    repository.url,
  )?.[1];
  if (name === undefined)
    throw new Error(
      "package.json repository must be { url: https://github.com/<owner>/<repo>.git }",
    );
  return name;
}

const repositoryOption = {
  type: "object",
  properties: { repository: { type: "string", pattern: "^[\\w.-]+/[\\w.-]+$" } },
  additionalProperties: false,
};

const maxCommentLines = 3;
// Formatters do not wrap comments, so a long line counts once per this many characters.
const commentLineWidth = 120;

// Comments that lint, TypeScript, test runners and bundlers read. The rules leave them alone.
const directiveComment =
  /^\s*(eslint|globals? |exported |@ts-|[vc]8 ignore|istanbul |prettier-ignore|@vitest-environment|\/ *<|[@#]__PURE__)/;

function proseComments(sourceCode) {
  return sourceCode
    .getAllComments()
    .filter((comment) => comment.type !== "Shebang" && !directiveComment.test(comment.value));
}

/** The text lines of a comment, without the marks that open a block and its lines. */
const textLines = (comment) =>
  comment.value
    .split("\n")
    .map((line, index) =>
      comment.type === "Block" ? line.replace(index === 0 ? /^[*!]/u : /^\s*\*/u, "") : line,
    );

/** Counts comments on consecutive lines as one run, placed at its first comment. Blank lines count as zero. */
function longCommentRuns(comments) {
  const runs = [];
  for (const comment of comments) {
    const count = textLines(comment).reduce(
      (sum, line) => sum + Math.ceil(line.trim().length / commentLineWidth),
      0,
    );
    const last = runs.at(-1);
    if (last && comment.loc.start.line <= last.end + 1) {
      last.count += count;
      last.end = comment.loc.end.line;
    } else runs.push({ at: comment, count, end: comment.loc.end.line });
  }
  return runs.filter((run) => run.count > maxCommentLines);
}

const noHistoryComment = {
  meta: {
    type: "suggestion",
    docs: { description: "keep work history such as issue and PR numbers out of comments" },
    schema: [repositoryOption],
    defaultOptions: [{}],
    messages: {
      history:
        "This comment records work history (an issue or PR number, a review round). Git and the PR keep it: remove it and keep only the reason the code cannot show. Write another repository's issue as `owner/repo#number` (docs/agents/CODING_STANDARDS.md#comments).",
    },
  },
  create(context) {
    const [{ repository }] = context.options;
    const isHistory = workHistoryIn(repository);
    return {
      Program() {
        for (const comment of proseComments(context.sourceCode))
          if (isHistory(textLines(comment).join("\n")))
            context.report({ loc: comment.loc, messageId: "history" });
      },
    };
  },
};

const maxCommentLinesRule = {
  meta: {
    type: "suggestion",
    docs: { description: `keep a run of comments within ${maxCommentLines} lines` },
    schema: [],
    messages: {
      tooLong: `This run of comments takes {{count}} lines (at most ${maxCommentLines}; a long line counts once per ${commentLineWidth} characters). Put what a type or function promises into types and names, tests or docs, and keep only the reason the code cannot show (docs/agents/CODING_STANDARDS.md#comments).`,
    },
  },
  create(context) {
    return {
      Program() {
        for (const { at, count } of longCommentRuns(proseComments(context.sourceCode)))
          context.report({ loc: at.loc, messageId: "tooLong", data: { count: String(count) } });
      },
    };
  },
};

const testFunctions = new Set(["test", "it", "describe", "suite"]);
const titleModifiers = new Set(["only", "skip", "todo", "each", "step"]);

/** Whether a call takes a title: `test(…)`, `test.skip(…)` or `test.each(…)(…)`, but not `test.name.includes(…)`. */
function takesTitle(callee) {
  let at = callee.type === "CallExpression" ? callee.callee : callee;
  while (at.type === "MemberExpression" && titleModifiers.has(at.property.name)) at = at.object;
  return at.type === "Identifier" && testFunctions.has(at.name);
}

// An interpolation reads as a space: a number it makes (`#${n}`) is not seen, and a number after an interpolated repository counts as history.
// Joined strings, a title in a variable and the reason of a `test.skip` are not read.
function titleText(node) {
  if (node?.type === "Literal" && typeof node.value === "string") return node.value;
  if (node?.type === "TemplateLiteral")
    return node.quasis.map((quasi) => quasi.value.raw).join(" ");
  return undefined;
}

const noHistoryTitle = {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "keep work history such as issue and PR numbers out of test, group and step titles",
    },
    schema: [repositoryOption],
    defaultOptions: [{}],
    messages: {
      history:
        "This test, group or step title records work history (an issue or PR number, a review round). Let it state the behavior the test guards; git and the PR keep the history. Write another repository's issue as `owner/repo#number` (docs/agents/CODING_STANDARDS.md#comments).",
    },
  },
  create(context) {
    const [{ repository }] = context.options;
    const isHistory = workHistoryIn(repository);
    return {
      CallExpression(node) {
        const title = titleText(node.arguments[0]);
        if (title !== undefined && isHistory(title) && takesTitle(node.callee))
          context.report({ node: node.arguments[0], messageId: "history" });
      },
    };
  },
};

export default {
  rules: {
    "no-history-comment": noHistoryComment,
    "max-comment-lines": maxCommentLinesRule,
    "no-history-title": noHistoryTitle,
  },
};
