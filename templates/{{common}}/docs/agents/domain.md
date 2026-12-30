# Domain Docs

## Before exploring

1. Read [GLOSSARY-MAP.md](../../GLOSSARY-MAP.md). It lists every context and links its `GLOSSARY.md`.
2. Read the `GLOSSARY.md` of each context relevant to the topic.
3. Read the ADRs that touch the area you are about to work in: `docs/adr/` for system-wide decisions, `src/<context>/docs/adr/` for decisions scoped to one context.

A missing ADR directory means no decision has been recorded yet; proceed silently. `mattpocock-skills:/domain-modeling` creates glossary entries and ADRs as terms and decisions are settled.

## Vocabulary

Name domain concepts with the glossary's term everywhere: issue titles, proposals, hypotheses, code, and test names. Replace synonyms listed under _Avoid_ with the term they belong to.

When a concept is missing from the glossary, first look for an existing term that covers it. If none does, report the gap for `mattpocock-skills:/domain-modeling`.

When sources disagree on a term, surface the competing meanings and ask.

## ADR conflicts

When your output contradicts an ADR, name the ADR and say why the decision is worth reopening.
