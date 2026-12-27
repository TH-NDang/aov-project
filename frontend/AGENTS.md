<!-- intent-skills:start -->
## Skill Loading

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before editing files for a substantial task:
- Run `pnpm exec intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `pnpm exec intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.
<!-- intent-skills:end -->

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

# Frontend engineering rules

These rules supplement "Frontend conventions" in the repository `AGENTS.md`. They apply to new and touched code;
existing code is brought in line when its feature is reworked, not in bulk.

`pnpm lint` checks what it can of them: ESLint (`frontend/eslint.config.mjs`: rules of hooks, hook dependencies,
promises nobody awaits) and each package's source rules in `lint/`. An `eslint-disable` comment says why after ` -- `.
An allow list in a lint rule holds only code that existed when the rule came, and it only shrinks.

## Data layer

- One `*-api.ts` per feature declares every endpoint of that feature. A component never contains a URL.
- No app calls `fetch` outside its API client: `@/lib/api` in Admin, `src/lib/wiki-api.ts` in the Wiki and
  `src/lib/api-client.ts` in Stream, which calls both services. A failed call throws the client's error type, which
  keeps the HTTP status and the problem `code`; a screen branches on the code, never on the message.
- One `xKeys` object per feature builds every query key (`heroKeys.detail(id)`). No inline key arrays; reads and
  invalidation use the same object.
- A screen picks a translation of catalog content with `pickTranslation` (`@aov/ui/lib/translation-fallback`): the
  requested locale, then en-US, then vi-VN, then the first by locale tag, the same order as the backend.
- A query keeps its last answer in the browser (IndexedDB, `@aov/ui/lib/stored-answers`, connected once in each
  public app's `main.tsx`) only when it opts in with `meta: { storedAnswer: "<app>-<kind>@<version>" }`. Opt in public
  catalog answers that change rarely; never an answer about the signed-in reader or one that changes while it is read,
  such as live scores. Bump the version when the shape of the answer changes.
- Writes go through `useMutation`. An error is shown once: by the global toast, or inline when the mutation sets
  `meta: { silent: true }`.
- Response types come from the generated OpenAPI file where one exists (`pnpm generate:hero-api` writes
  `apps/admin-aov/src/features/publishing/generated/hero-api.d.ts`). Do not redeclare them by hand.

## Structure

- A feature folder with more than about 25 files is split into `pages/`, `components/`, `model/` (no React, no DOM)
  and `api/`. File names say the role: `*-page.tsx`, `*-model.ts`, `*-api.ts`, `use-*.ts`.
- A component stays under about 300 lines and one screen. Split by responsibility before adding to a larger one.
- Code used by two apps lives in `packages/ui`; code used by two features lives in `src/components` or `src/lib`.
  Do not leave a re-export file behind after moving code.
- When a screen or component is replaced, delete the old files, their tests, their CSS and the paragraphs of the docs
  that describe them in the same change.
- A page under another one has a single way back to it, in its own head: no breadcrumb trail. It goes back through
  the history when the reader came down from that page, so a list returns with its filters and scroll
  (`@aov/ui/lib/page-trail`; `WikiWayUp` in the Wiki, `WayBackLink` in Admin).
- Stream is the exception: "‹" there always means the page before, never the page above. On a computer that is the
  browser's own Back, so no page draws an arrow; a page whose place the main tabs do not show names it as a plain link
  (`PlaceLink`: a match its tournament), in a line the head has. A phone's "‹" (`PageBar`, `PhoneBack`) goes to the page
  the reader came from.
- Never branch on display text. Values are codes (`"OWN" | "CAPTURED"`); labels live in a lookup table.
- Interface words of the Wiki, Stream and `packages/ui` keep their English beside the Vietnamese: `text("…", "…")`,
  a row `[vietnamese, english]` or an object `{ vi, en }` / `{ label, english }`, never in a second table elsewhere.
  `pnpm lint` reads them with `packages/ui/lint/ui-text.ts` and fails on new Vietnamese without English; Vietnamese
  that is not interface text (game text matched, song titles) gets a `// vi-only: <why>` comment above it (ADR-048).

## Stylesheets

- A layout switch is written exactly as `@media (max-width: 899.98px)` (compact) or `@media (min-width: 900px)`
  (wide), the same boundary as `usePageLayout`. Other widths only adjust proportions inside one layout.
- One stylesheet per component, imported by that component. A sheet never restyles a class owned by another sheet,
  and a rule is changed where it is declared, not by appending a second declaration. A variation is a prop or a
  modifier class set by the owning component; the restyles that predate the rule are listed in `lint/known-restyles.ts`.
- Class names carry the app or feature prefix (`wiki-`, `hub-`, `cp-`, `esp-`).
- A card never says what it is with a coloured stripe down one side (the owner's rule, 2026-12-10): no one-sided
  border of 2px or more, no inset shadow pushed to one side, no thin `::before`/`::after` bar at an edge, in CSS or in
  Tailwind classes. Show a state with a chip, a word or an icon in the content; a team's side with a small dot by its
  name or a ring around its logo; the current page of a menu with a tinted row and accent text; a quote or a note as a
  plain soft panel with even corners. `packages/ui/lint/side-stripes.ts` fails on a new stripe; lines that run
  through a drawing on purpose (timelines, arrows, today on a map) are listed there.
- `:has()` only on the element the rule styles (`.a:has(.b) { … }`), never ahead of it (`.a:has(.b) .c`,
  `:not(:has(+ .x)) > y`, Tailwind `group-has-*` / `peer-has-*`). Chrome cannot narrow a `:has()` placed ahead of
  the styled element, so every change of an attribute or class named inside any `:has()` of the sheet (an image's
  `data-state`, `aria-expanded`, `open`) restyles the whole page: 120-160ms per change on the Wiki hero list
  (measured 2026-12-20), felt as stalls while scrolling a phone. Put the `:has()` on the element itself and hand the
  value down as a custom property, or set a data attribute from React. `packages/ui/lint/has-ahead.ts` fails on a new
  one; the ones that predate the rule are listed there.
- Font weights are 400, 500, 600 or 700, in CSS and in Tailwind classes: the only ones the font files provide.
