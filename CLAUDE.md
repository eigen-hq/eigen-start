# CLAUDE.md

Instructions for coding agents in this repo. Codex reads the same file as `AGENTS.md`.

This is the page for people who work at a company, not for those who run its IT. The product, its
principles and its guardrails are in eigen-platform's `CLAUDE.md`; they hold here too.

## What this page is

- **For someone without IT knowledge.** They want their apps, an answer, or something done. Everything
  else stays away. What only an admin could need belongs in the console.
- **A laptop.** Its screen holds apps and answers, its edge says how the computer is, its back what to
  do about it. Something new finds its place in this picture, or it is not needed.
- **Never a wall of text.** In seconds it is clear what this is about and what to do; the rest waits one press
  away. Show the thing instead of describing it (eigen-platform, `docs/voice.md`).
- **One line for everything.** No second search, no chat window beside it, no menu of functions.
- **The assistant's page is the exception.** `src/mate` has an address of its own and room: conversations,
  its computer, and what it does, keeps and remembers. What the laptop needs stays in the laptop.

## Rules

- **Only the platform's API.** No server of its own, no storage but the browser's, no key. If the API
  lacks something, add it in eigen-platform, for every client, never around it.
- **Every word is in `src/lib/words`**, in German and English. No status codes, field names or product
  internals; a failure says what is, why, and what helps (`lib/fault.ts`).
- **Look and shared parts come from `@cell/ui`.** An icon or a base style that is missing goes there.
  `src/ds` holds only what this page alone has.
- **Technical names stay neutral** ("start"); the product's name is in `src/brand.ts` only.
- **Everybody can use it** (WCAG 2.2 AA). Sizes are in `rem`, so larger letters in the browser make all of
  the page larger; only hairlines and shadows are in `px`. What happens without a new page is said
  (`say` of `@cell/ui/keyboard`), a pull also goes with taps, and a new place or state gets a line in
  `tests/a11y.spec.ts` (the assistant's page: `tests/mate.spec.ts`).
- **The page's security policy allows no inline styles or scripts and no data: addresses.** Set a style
  with `style:`, never with `style="..."`.
- Language of code, docs and commits: English. Commits: Conventional Commits.

## Before you hand over

`npm run check`, then look at what you changed in `npm run dev`: light and dark, on a desk and at 390 px,
and in every scene it touches (`?scene=`, see README). It stands still with reduced motion and works with
the keyboard alone.
