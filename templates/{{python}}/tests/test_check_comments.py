import pytest

from check_comments import history_comments, long_comment_runs

LINE = "# a line\n"


@pytest.mark.parametrize(
    "source",
    [
        LINE * 4,
        f"# {'a' * 400}\n",
        '"""1\n2\n3\n4\n"""\n',
        f"a = 1  # a line\n{LINE * 3}",
    ],
)
def test_rejects_a_run_over_three_lines(source: str) -> None:
    assert [run.line for run in long_comment_runs(source)] == [1]


@pytest.mark.parametrize(
    "source",
    [
        LINE * 3,
        f"{LINE * 3}a = 1\n{LINE * 3}",
        f"{LINE * 2}\n{LINE * 2}",
        f"# {'a' * 360}\n",
        '"""1\n\n2\n3\n"""\n',
    ],
)
def test_accepts_a_run_within_three_lines(source: str) -> None:
    assert long_comment_runs(source) == []


@pytest.mark.parametrize(
    "source",
    [
        "# Takes 30 seconds (#270).\n",
        "#270\n",
        "# Moved in PR 5b.\n",
        "# Changed in PR #12.\n",
        "# 외부 리뷰 2회차 지적.\n",
        "# Fixed in review round 2.\n",
        "# See acme/app#270.\n",
        "# See https://github.com/acme/app/pull/12.\n",
        '"""Saves the order (#270)."""\n',
    ],
)
def test_rejects_work_history(source: str) -> None:
    assert [comment.line for comment in history_comments(source, "acme/app")] == [1]


@pytest.mark.parametrize(
    "source",
    [
        "# The background is #fff.\n",
        "# There is no openat (nodejs/node#31110).\n",
        "# See https://github.com/nodejs/node/issues/31110.\n",
        "# See https://example.com/guide#3.\n",
        "# Uses two PRNG 2 seeds.\n",
        'LABEL = "#270"\n',
    ],
)
def test_accepts_other_numbers(source: str) -> None:
    assert history_comments(source, "acme/app") == []
