# furma.tech

The showcase of Furma's own products (an Estonian OÜ, no outside money). Its job
is to make a stranger want to open one of them. It does not sell building work.
Nothing on it is invented: no numbers, no claims, no door that does not open.

Not online yet, on purpose: Furma reviews it locally first. Do not deploy it or
work on the domain until Furma says so.

**Stack:** Next.js App Router, React 19, TypeScript strict, Tailwind v4,
Zod, Base UI, `node:test`. pnpm only. No database.

## Catalogue

The product catalogue is `src/lib/home-projects.ts`. `tests/guide-catalogue.test.ts`
fails when this list drifts from it.

**Advertised products (`HOME_PROJECTS`):**
- **Tic-Tac-Toe** — Vanishing-move strategy game (Beta)
- **Gambit Deck** — Guest-first card game, no account to play (Beta)
- **Burned** — Your year with AI, read on your own computer (In Development)
- **Benxer** — AI models ranked from published benchmarks (In Development)
- **Triail** — Which AI gets your own questions right (In Development)
- **QArt** — QR codes drawn into pictures that still scan (In Development)
- **Bloxs** — React components you copy and own (Prototype)
- **LinkUp** — Conversations with strangers, with consent first (In Development)
- **Puta Renfe** — How late Renfe trains run, from official data (In Development)

**Archived (`ARCHIVED_PROJECTS`, reachable, not advertised):** Pond, Aitlas, restauManager, GuideTours, FinanceHub, PicksTracker, OneToMany, OpenGovern.

## Map

| Path | Holds |
|---|---|
| `src/app/` | Routes: `/`, `/portfolio`, `/portfolio/[project]`, `/showcase`, `/privacy`, `/brand`, `/styleguide`. `/v2` is a separate concept with its own layout |
| `src/components/home/` | The home tour. `portfolio/` holds case pages and the try-it examples |
| `src/components/peek/` | The product pages: one scene each, one shared frame |
| `src/lib/` | Pure logic behind each example, the contact boundary, SEO and the ink effects |
| `src/app/globals.css` | Tailwind setup and design tokens |
| `tests/` | Contract tests: they import `src/lib` or read component source |

## Commands

- `pnpm dev`: http://127.0.0.1:3080
- `pnpm lint && pnpm exec tsc --noEmit && pnpm test`: the merge gate. Lint
  includes a comment ratchet, so do not add code comments. Comments and docs
  describe the present: no history, dates or task ids.
- `pnpm build`, `pnpm start`, then `pnpm test:smoke`: the built site. Run it when
  a route, metadata or the contact form changes.

## Rules

- **Say "sent" only on the provider's acknowledgment.** Every other outcome shows
  the direct email address. [README.md](README.md#contact-provider) has the
  contract.
- **The page is monochrome.** Colour lives only inside a product's own picture.
  Use tokens and the four type steps; no colour literals.
- **Import Next.js types with `import type`**, or the Node test runner crashes.
- **Tests import `src/lib` directly**, so keep that code free of JSX and use the
  `.ts` extension in its relative imports.
- Examples on case pages are illustrative: they store nothing and say so.
- Use `@/` imports in the app and named exports for components.
- Honour reduced motion wherever something moves.

## Landing

The default branch is **`master`**. Work in a worktree from fetched
`origin/master`; other agents land here constantly. Run the gate, stage exact
files, and land on `origin/master`. Tasks live in the Software Factory queue,
project `furma.tech`; its milestone defines finished.

## Read when

- Planning or judging scope: [PRODUCT-SPEC.md](PRODUCT-SPEC.md)
- Changing anything visible: [DESIGN.md](DESIGN.md)
- Changing the hero, footer, index, contact letter or type ladder: the matching
  section of [DESIGN-NOTES.md](DESIGN-NOTES.md), which says why each rule holds
- Working on `/v2`: [DESIGN-V2.md](DESIGN-V2.md)
- Placing a module: [ARCHITECTURE.md](ARCHITECTURE.md)

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Principles and goals

Settle product trade-offs with the shared `design-principles` skill and this project's `owner-direction` pin, measure progress with `project-goals` (`pnpm goals` + active milestone), and test non-trivial changes with `empirical-research`.
