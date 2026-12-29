# AGENTS.md

Instructions for any agent (or human) working in this repository.

## What this is

A client-side, local-processing web app for batch image compression, resizing, format conversion and
single-image cropping. No server, no accounts — everything happens in the browser. See
`docs/functional-design.md` for the full product spec.

## Read these first, in order

1. `docs/functional-design.md` — requirements (`R-xx` IDs), UI behaviour, principles.
2. `docs/technical-design.md` — architecture, stack, module structure.
3. `docs/assumptions.md` — the Assumptions Register (`A1`, `B4`, `D7`, ...). Anything below 75%
   confidence has a fallback documented against it.

`docs/tasks.md` and `docs/task-notes/` are the history of how the first release was built. Do not
plan work from them, add to them or write handover notes. Read a note when a code comment cites it.
If a change makes an entry there misleading, add a one-line "Changed later" pointer under it and
leave the original text alone.

## Documenting new work

- Most changes need no document: the code, its comments and its tests are the reference.
- Correct any line in the design documents that a change makes untrue.
- A new feature whose decisions a later change could undo by accident gets its own document under
  `docs/`, as `docs/hide-faces.md` does, or its own folder if it needs more than one.

## Rules (do not weaken these)

- **The UI mockup is a reference, not a spec.** `docs/sample_design/` (see its README) is a click-through
  prototype made early, with simulated compression, that predates and does not fully track
  `docs/functional-design.md` / `docs/technical-design.md`. Use it for layout, colour, type, spacing and
  interaction behaviour where the design docs are silent, but where it conflicts with them — including
  changes made to the design docs after the mockup was created — the design docs win.
- **Do not invent requirements.** If the design documents don't answer a question, that's not yours to
  decide silently. Mention small implementation choices when you hand the work over. Anything that
  changes user-visible behaviour is a blocker: stop and ask.
- **When measurement contradicts the Assumptions Register, update it.** It's a living document — change
  the entry in place and record new confidence and evidence. If a failed assumption invalidates a
  Technical Design decision, say so rather than quietly working around it.
- **Principles outrank requirements** (Functional Design §1.4). A requirement that conflicts with a
  principle is wrong — flag it, don't implement it.
- **Tests are part of the change, not a later one.** A change that adds a pure function adds its unit
  tests.

## Keeping `content/en/faq.md` current

`content/en/faq.md` is the end-user FAQ, served as the public `/faq` page (and the
fallback for any locale with no translated file of its own — see
`docs/technical-design.md` §12.4). It documents *actual current behaviour*, including
known gaps, not just what the design docs intend — so a change to behaviour can
silently make an answer wrong.

After any change that touches user-visible behaviour, re-read `content/en/faq.md` and
check whether an existing answer no longer matches what the app does.

- Correct any answer the change falsified, with the smallest edit that makes it true again.
- **Do not add a new question without the user's permission.** Adding Q&A entries is the user's call;
  if a change introduces behaviour no existing answer covers, say so and propose the question rather
  than writing it in.
- Keep the register: plain language for non-technical readers, no requirement IDs, task numbers, file
  paths or code identifiers in the FAQ itself.
- Where a behaviour is deliberately unfinished or undecided, the answer says so plainly rather than
  describing the intended end state as though it already works.
- Write the support email, source URL, desktop download URL and legal name in `content/` as
  `{{supportEmail}}`, `{{sourceUrl}}`, `{{desktopDownloadUrl}}` and `{{legalName}}`, never literally. A
  unit test fails on a literal copy outside Terms sections 10 and 11.
- This rule covers the English source only. Keeping a locale's translated FAQ file in
  sync with a behaviour change is a translation task, not an engineering one, and does
  not block this rule.

## Changing interface text

A change to an English text in `src/i18n/en/messages.json` updates its note in `src/i18n/context.json`
and every translation in the same change. `docs/lang/README.md` says how. The consistency test catches
a missing key, note or placeholder, but not a translation that no longer matches changed English text.

## Repository layout

```
content/
  en/                  public site pages — FAQ, Privacy, Terms, Desktop — one markdown
                        file per page; English is the fallback for any locale with no
                        file (docs/technical-design.md §12.4)
  ja/, zh-Hans/, ru/, fr/, de/, pt-BR/, es/
                        translated FAQ and Desktop page; Privacy and Terms are English on purpose
                        (docs/lang/README.md)
docs/
  functional-design.md
  technical-design.md
  assumptions.md
  hide-faces.md         one feature's decisions and why they were made
  lang/                 languages: README.md says what is where, how a page's language is chosen, how
                        to change interface text and how to make a review sheet
  culture-specific/     number formats, number entry and file names across languages: README.md has the
                        rules and why, future_notes.md what is still open
  tasks.md              history: the plan the first release was built from
  task-notes/           history: T01.md, T02.md, ... — one handover note per task
  sample_design/        imported Claude Design prototype — visual/interaction reference only, see its README
3rd_party_licenses/    one directory per bundled component (populated by T06)
3rd_party_builds/      build scripts for WASM we compile ourselves; each fetches its upstream source at a
                        pinned commit, and the built output is committed under src/
src/                   application code — see docs/technical-design.md §2 for the module structure
  i18n/                 interface text: <language>/messages.json, and context.json with a note per key
  config/site.ts        canonical base URL, supported locales (config/locales.ts) and default locale — single source of truth (T31);
                        also the `operator` block (legal name, support email, source and desktop URLs) that
                        the footer, credits page and content/ `{{tokens}}` read (T51-B)
verification/          Phase 0 throwaway harnesses (T01, T02, T03), each its own package.json
tests/                 permanent browser/e2e test suite, added from T05 onward
  e2e/webkit-platform.ts  which WebKit tests only hold on macOS, and why — not a test file itself
  e2e/journeys/           whole-run journeys through the real interface, Share stubbed (T51)
  e2e-site/               public pages, sitemap.xml and robots.txt, against a production build (T51)
README.md              what the project is, formats, features, how it is built
CONTRIBUTING.md        contributor guide: what to run, what a green run proves, AI use, forking
.github/
  pull_request_template.md  the PR form, including the required "which OS did you test on"
LICENSE                AGPL v3 (added by T06)
```

## Stack

TypeScript (`strict`, `noUncheckedIndexedAccess`), Vue 3 (`<script setup>`), Vite, Pinia, Vitest,
Playwright (Chromium/Firefox/WebKit), Prettier, ESLint, `vue-tsc`. Full rationale in
`docs/technical-design.md` §1.

**Package manager: pnpm.** Not specified by the design docs (they only name npm-style script names like
`npm run check` as the Done-when check, which any package manager satisfies) — this is a project
convention, not a requirement. Use `pnpm` for the root project and for each `verification/*` throwaway
project alike; keep script names generic (`check`, `test`) so the literal command works under either
`pnpm <script>` or `npm run <script>`.

Two rules specific to Vue, load-bearing throughout the codebase (technical-design.md §1.1):
- Binary data (`File`, `Blob`, `ArrayBuffer`, `ImageBitmap`) never enters a reactive Pinia store — keep
  it in a plain module-scope `Map`, or wrap with `markRaw`.
- Component boundaries follow the stage modes (Gallery/Preview/Edit/Processing); they're mounted
  exclusively so leaving a mode unmounts its state.

## Code comments

Only two kinds of comment earn a place in this codebase:

- **Mechanism explanation** — how something non-obvious works, when the code's own structure and
  naming can't say it: an invariant, a data-shape constraint, a required call order, a library or
  browser quirk.
- **Caution against an "obvious" but wrong fix** — tells a future maintainer that something which
  looks removable, redundant or buggy is deliberate and tested, and states what breaks if it's
  "fixed" anyway.

Both describe a fact about the outside world the code can't express by itself — never a fact
about how the change came to be. An `R-xx` or `T<nn>` tag may ride along as a pointer to the
spec, but it must never be the comment's only substance — a comment whose entire content is "this
exists because of R-xx" or "per T<nn>'s decision" is decision-journal narration, not a mechanism
or a caution, and belongs in the commit message or the feature's document instead. A tag attached to a comment is also a claim that it was
traced correctly — a wrong one (citing a requirement that actually governs something else
entirely) is worse than no tag, because it misleads anyone later auditing requirement coverage.

If removing the comment would lose nothing a maintainer needs, delete it.

## Licensing

AGPL v3. Every bundled/statically-linked third-party component needs its own directory under
`3rd_party_licenses/` with real upstream licence text (T06). Don't add a dependency that can't be
licensed this way without flagging it first.

## Test/verification photo fixtures

Real photographs used for verification and testing (e.g. T02's twenty real photographs, other tasks'
fixture sets) live **outside the repo**, on disk at a path given by the user. The path is read from a
`.env` file at the repo root (gitignored, never committed) — see `.env.example` for the variable name.

- **Never modify, move, rename or delete anything in that directory.** Treat it as strictly read-only
  source material. Copy files out of it if a task needs to place a fixture somewhere in-repo; never
  write into it or run tools against it in place with `--fix`/in-place-edit flags.
  If a fixture set is being assembled into the repo (e.g. under a `verification/t02-.../fixtures/`
  copy), copy from that directory rather than referencing it directly, so the verification project
  doesn't depend on a path that only exists on one machine.
- **Never commit the directory itself, its path, or its contents.** The `.env` file that holds the path
  is gitignored. Don't hardcode the absolute path in committed source, scripts, or handover notes.

## Version control — do not commit

Agents working in this repo **do not run `git commit`, `git add`/`git stage` (or `git push`)**, even
when the work is complete. Leave changes as working-tree edits and tell the user what's ready;
the user stages and commits manually. This holds regardless of general instructions elsewhere that
assume staging/committing is fine once approved — in this repo it isn't, unless the user explicitly
says so for that specific action in the moment.

Instead, once the changes are ready for review, propose a short commit message (don't commit)
following `docs/commit-guide.md`, so the user can verify the implementation and commit it themselves
if it looks good. Keep it to the one-line `type: Short description` form unless the change genuinely
needs the longer body format.

## Pull requests, and saying which platform you tested on

`CONTRIBUTING.md` is the contributor-facing guide to this repository — what to run, and how
platform differences affect what a green run actually proves. Read its "Platform coverage" section
before reporting that tests pass. `.github/pull_request_template.md` is the form those answers go
into.

**When you hand work over, state the operating system you ran the tests on.** This is not
bookkeeping. CI runs on Linux, where Playwright's `webkit` project is not Safari: it has no system
share sheet and renders animated images as blank pixels. Twelve browser tests are therefore scoped
to macOS (`skipWebKitOutsideMac()` in `tests/e2e/webkit-platform.ts`), so **a green run on Linux has
not exercised animated-image frame output or the Web Share path at all.** Saying "all tests pass"
without naming the platform overstates what was verified.

So, when summarising a change for the user or writing a pull-request description:

- Name the commands you ran and the platform you ran them on.
- Name anything you could not run, and why. "Could not verify on macOS WebKit" is a useful
  sentence; silence is not.
- If a test failed, say whether it also fails on `main`, whether it fails on only one engine or
  only one OS, and whether it passes when run alone — the three questions `CONTRIBUTING.md` lists.
  A failure that reproduces on `main` is not yours; one that appears only in a full parallel run is
  usually memory pressure on the machine.
- Never weaken or delete an assertion to get a green run without saying so explicitly and
  explaining what changed in the application to make it stale. Tests in this repository have drifted
  behind the code before, and the only defence is that each such change is argued rather than
  assumed.

## English variant to use in documentation and code
Use US English in code and documentation.

## CLAUDE.md

`CLAUDE.md` just points here — this file is the single source of truth for agent instructions.
