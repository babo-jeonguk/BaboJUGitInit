"""Reject comments and docstrings that record work history or run too long."""

import ast
import io
import math
import re
import sys
import tokenize
import tomllib
from collections.abc import Callable
from pathlib import Path
from typing import NamedTuple

# Another repository's issue (`owner/repo#1`), a URL fragment and a color with letters are not
# history; a color of digits only counts as history.
HISTORY_MARKER = re.compile(r"(?<![\w/])#\d+(?!\w)|\bPR ?#?\d|\d+ ?회차|\bround \d+", re.IGNORECASE)
# An `owner/repo` right before the mark.
REPOSITORY_BEFORE = re.compile(r"(?<![\w.-])[\w.-]+/[\w.-]+$")

MAX_COMMENT_LINES = 3
# Formatters do not wrap comments, so a long line counts once per this many characters.
COMMENT_LINE_WIDTH = 120

# Comments that lint, type checkers, coverage and the shell read. The check leaves them alone.
DIRECTIVE_COMMENT = re.compile(r"#(!|\s*(type:|noqa|ruff:|fmt:|mypy:|pyright:|pragma:))")


class Comment(NamedTuple):
    line: int
    end_line: int
    before: str
    mark: str
    text_lines: list[str]


class Run(NamedTuple):
    line: int
    end_line: int
    text_lines: int


def comments_in(source: str) -> list[Comment]:
    """Read `#` comments and docstrings in source order."""
    comments = [
        Comment(
            token.start[0],
            token.end[0],
            token.line[: token.start[1]],
            "#",
            [token.string.removeprefix("#")],
        )
        for token in tokenize.generate_tokens(io.StringIO(source).readline)
        if token.type == tokenize.COMMENT and not DIRECTIVE_COMMENT.match(token.string)
    ]
    for node in ast.walk(ast.parse(source)):
        if not isinstance(node, ast.Module | ast.ClassDef | ast.FunctionDef | ast.AsyncFunctionDef):
            continue
        docstring = ast.get_docstring(node)
        if docstring is not None:
            first = node.body[0]
            end_line = first.end_lineno or first.lineno
            comments.append(Comment(first.lineno, end_line, "", "", docstring.split("\n")))
    return sorted(comments)


def work_history_in(repository: str | None) -> Callable[[str], bool]:
    """Issues of `repository` itself count as history too, as `owner/repo#1` or as a URL."""
    if repository is None:
        return lambda text: HISTORY_MARKER.search(text) is not None
    name = re.escape(repository)
    own = re.compile(
        rf"(?<![\w.-]){name}#\d+(?!\w)|github\.com/{name}/(?:issues|pull)/\d+", re.IGNORECASE
    )
    return lambda text: HISTORY_MARKER.search(text) is not None or own.search(text) is not None


def history_comments(source: str, repository: str | None) -> list[Comment]:
    """Read the text with its mark, except after another repository's `owner/repo`."""
    is_history = work_history_in(repository)

    def reading(comment: Comment) -> str:
        text = "\n".join(comment.text_lines)
        named = REPOSITORY_BEFORE.search(comment.before)
        if named and named.group().lower() != (repository or "").lower():
            return text
        return comment.mark + text

    return [comment for comment in comments_in(source) if is_history(reading(comment))]


def github_repository(pyproject: str) -> str | None:
    """Read `owner/repo` from `project.urls.Repository`, which a new project does not have yet."""
    url = tomllib.loads(pyproject)["project"].get("urls", {}).get("Repository")
    if url is None:
        return None
    match = re.fullmatch(r"https://github\.com/([\w.-]+/[\w.-]+?)(?:\.git)?", url)
    if match is None:
        raise ValueError("project.urls.Repository must be https://github.com/<owner>/<repo>")
    return match.group(1)


def long_comment_runs(source: str) -> list[Run]:
    """Count comments on consecutive lines as one run. Blank lines count as zero."""
    runs: list[Run] = []
    for comment in comments_in(source):
        count = sum(
            math.ceil(len(line.strip()) / COMMENT_LINE_WIDTH) for line in comment.text_lines
        )
        if runs and comment.line <= runs[-1].end_line + 1:
            runs[-1] = Run(runs[-1].line, comment.end_line, runs[-1].text_lines + count)
        else:
            runs.append(Run(comment.line, comment.end_line, count))
    return [run for run in runs if run.text_lines > MAX_COMMENT_LINES]


def main(paths: list[str]) -> int:
    failed = False
    repository = github_repository(Path("pyproject.toml").read_text(encoding="utf-8"))
    for path in paths:
        source = Path(path).read_text(encoding="utf-8")
        for comment in history_comments(source, repository):
            failed = True
            print(
                f"{path}:{comment.line}: This comment records work history (an issue or PR "
                "number, a review round). Git and the PR keep it: remove it and keep only the "
                "reason the code cannot show. Write another repository's issue as "
                "`owner/repo#number` (docs/agents/CODING_STANDARDS.md#comments)."
            )
        for run in long_comment_runs(source):
            failed = True
            print(
                f"{path}:{run.line}: This run of comments takes {run.text_lines} lines "
                f"(at most {MAX_COMMENT_LINES}; a long line counts once per "
                f"{COMMENT_LINE_WIDTH} characters). Put what a type or function promises into "
                "types and names, tests or docs, and keep only the reason the code cannot show "
                "(docs/agents/CODING_STANDARDS.md#comments)."
            )
    return int(failed)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
