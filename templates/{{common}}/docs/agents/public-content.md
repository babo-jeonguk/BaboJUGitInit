# Public Content

Issues, pull requests, comments, commits, and code are read by people who have only the repository. Write them in English, and make them complete for that reader.

- Keep credentials, tokens, account data, and local absolute paths out of everything you publish, documents included.
- `.scratch/` is a local workspace ignored by Git. Copy the relevant content instead of linking to files under it.

## Commits and branches

Follow [Conventional Commits](https://www.conventionalcommits.org/). A hook checks the first line and lists the allowed types when it rejects one.

- Keep one logical change per commit.
- Write the subject in the imperative mood, with no trailing period.
- Name the branch `<type>/<short-description>`, with the type of its main change.
