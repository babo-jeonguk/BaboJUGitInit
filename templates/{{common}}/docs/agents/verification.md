# Verification

What a change needs before it can merge.

```bash
scripts/check.sh            # static checks, then tests
scripts/check.sh --static   # static checks only
```

- Product behavior changes need tests, and a product bug fix needs a regression test. A fix to test code needs neither.
- Commit the lockfile with every dependency change. CI installs exactly what it lists.
- CI runs the same checks on every pull request, and checks that links between documents work. All of them must pass before merging.
