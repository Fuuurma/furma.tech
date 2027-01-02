# Furma.tech — Architecture

Marketing and portfolio site for the Furma.tech studio. Next.js
App Router, React, strict TypeScript, Tailwind, dev on
`http://127.0.0.1:3080`. No database: the only writes are contact
submissions through server actions to a configured provider, with a
truthful non-success when no provider is configured. See `DESIGN.md` for
the visual contract.

## Modules

- `src/app/` — routes: `/` (composition root over `PlasticHome`), one page
  per project at `/portfolio/[project]`, `/privacy`, `/brand`, `/showcase`, `/styleguide`, `/v2` (self-contained
  "Workshop" concept: own layout, fonts, CSS), `sitemap.ts` + `robots.ts`;
  API routes: `/api/health`, `/api/events` (same-origin product-event intake
  writing one point per event to the `furma_site_events` Analytics Engine
  dataset through the `FURMA_EVENTS` binding)
- `src/components/` — `LayoutChrome.tsx` (v1 nav/footer; bypassed by v2 via
  `isV2`), `ThemeProvider.tsx`, `ThemeToggle.tsx`, `home/`, `heroes/`,
  `portfolio/`, `studio/`, `motion/`, `v2/`, `ui/` (primitives)
- `src/lib/` — `server-actions.ts` (contact truthfulness contract:
  validate, rate-limit, success only on provider receipt — never fabricated),
  `contact-provider.ts`, `contact-idempotency.ts` (deterministic send key),
  `rate-limit.ts` (in-memory sliding window, fails closed; the
  local and outside-the-Worker path), `worker-rate-limit.ts` (in the
  deployed Worker the contact throttles and the public event throttle run
  through Cloudflare `ratelimits` bindings — approximate and per-location,
  not a strict global limit; a missing binding inside the Worker fails
  closed), `analytics-events.ts` (the event contract: the tracked-name
  catalogue, body validation and the fixed Analytics Engine point),
  `track-event.ts` (client fire-and-forget POST to `/api/events` via
  `navigator.sendBeacon` or a keepalive fetch; no cookies, no visitor id),
  `schemas.ts` (Zod), `metadata.ts`, `home-projects.ts`, `v2-projects.ts`,
  `halftone.ts` (the house screen: the ordered threshold, the ink ceiling,
  the measured dot radii, the reserve model),
  `wave-field.ts` (the index's wave: a warped, ridged noise field),
  `swell.ts` (the opening's sea and its floating letters), `dot-sheet.ts` (prints a
  grid of tones as dots, for the opening and the footer),
  `shore.ts` (the footer's landscape: sea, sky, boats and everything that
  answers the hand, as one grid of tones) `sitges.ts` (its town),
  `beach.ts` (its day beach) and `type-clearing.ts` (keeps ink off letters),
  `screen-reserves.ts` (reads the blocks of type the ink
  must avoid), `use-reduced-motion.ts` (SSR-stable reduced-motion
  preference)
- `src/components/home/` — `PlasticHome.tsx` (the immersive section home)
- `src/components/dither-wave-tw.tsx` — the index's screen: a wave printed on
  a fine screen of dots (React Bits Pro `Dither Wave`, prop API verbatim)
- `src/components/studio/ShoreScene.tsx` — the footer's screen: prints
  `shore.ts` in dots and reads the pointer, touch and keyboard
- `src/hooks/` — `useScroll.ts`
- `scripts/smoke.mjs` — post-build smoke check
