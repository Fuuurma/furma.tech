# The `/v2` concept: "The Workshop"

An alternate concept that lives only at `/v2`. [DESIGN.md](DESIGN.md) rules every
other page.

## Direction
**Warm industrial editorial** — the studio as a software workshop/forge. Brand words: *warm, mechanical, opinionated*. Deliberate counterpoint to v1's cold monochrome.

## Palette (OKLCH)
- Warm cream paper `oklch(0.958 0.012 88)`, warm ink `oklch(0.19 0.018 68)`
- Signature accent: international orange `oklch(0.62 0.19 46)` ("furma" = forge)
- Dark sections: deep warm brown-black `oklch(0.165 0.014 66)`
- Each product owns a signature color (see `src/lib/v2-projects.ts`)

## Typography
- Display: **Archivo** variable (uses `wdth` axis — 125% stretch, 800 weight, tight caps)
- Accent: **Source Serif 4** italic (single italic words inside display lockups)
- Data/labels: **Geist Mono** (uppercase, tracked)

## Signatures
- "WE BUILD ✳ / SOFTWARE (outline) / that WORKS." lockup; spinning ✳ mark; rotated orange "stickers"
- Blueprint grid backgrounds, film grain, orange scroll-progress bar
- Work index: the advertised products (`V2_PROJECTS` mirrors `HOME_PROJECTS`, pinned by `tests/v2-catalogue.test.ts`) — rows fill with the project's color (text flips to `--row-on`), floating preview card follows cursor with spring + velocity tilt
- Scroll-driven word-by-word creed reveal, marquee ticker, animated counters, custom cursor with contextual labels, Lenis smooth scroll

## Traps
- `v2.css` is **unlayered** → it beats Tailwind's layered utilities on the same element. Property conflicts (display, color, line-height) must be defined in `v2.css` (e.g. `.v2-display--relaxed`, `.v2-navlink`, `.v2-pill--row` at (0,2,0)).
- Everything is scoped under `.v2-root`; route bypasses v1 chrome via `isV2` in `LayoutChrome.tsx`.
- All motion respects `prefers-reduced-motion` (Lenis, cursor, marquee, reveals disabled).
