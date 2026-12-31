# DESIGN.md — furma.tech

> Hard contract. Authority: this file > `.impeccable.md` (v2 notes) > `AGENTS.md`.

## Direction

**Quiet mono editorial (v1 public home)** — Instrument Sans / Cormorant /
JetBrains Mono, B/W. `/v2` Workshop (cream + orange) is an alternate concept,
not the default public face until a deliberate cutover.

### References
- gionatannese.com — nerdy details, restraint
- Experimental Jetset — identity systems
- `.impeccable.md` — v1 vs v2 already written

### NEVER
- Dual public identities without a chosen `/`
- `.gradient-text` / `.glow-mono` leftovers vs the stated principles
- Default shadcn zinc

### MUST
- One home direction on `/`
- Tokens only; hairlines; reduced-motion
- Inverse surfaces own their text colour (`--inverse` tokens, not
  `text-white` utilities — the unlayered `plastic-*` rules win otherwise)
- The chrome's type is the ladder: `--text-label` / `--text-meta` /
  `--text-small` / `--text-body`. No other small size, in CSS or in a
  Tailwind arbitrary value.
- No text below 55% of the opposite colour. No text below 60% of the
  theme's foreground, because that colour has to clear both surfaces.
- The studio is monochrome; the product keeps its colours inside its own
  picture. A product page is that picture: it wears the product's palette and
  display face, and the chrome above it stays the studio's
- The chrome carries no hue: no colour literal in a component rule, and
  none in a house file. The theme's own warm dark paper is the exception,
  and it is a theme, not a hue on the page
- The opening hero carries no scroll cue: the wave is the cue. The project index
  does carry one, "Scroll to see each one" (Furma, 2026-12-31)
- Projects on the index are objects printed in the wave's own dots, never cards,
  boxes or thumbnails. The big word names the one being touched
- Full-bleed plates follow the theme: the hero, the case-study cover and the
  index are paper and ink (white/black in light, black/white in dark); the
  footer is the one painted plate, a sunset on paper or a moon on black
- The footer is one plate: a sky behind the type, a sun, and a sea at the foot
  that the reader can put a hand in. The type thins the ink around itself; it
  does not cut a hole in it
- The screens answer the hand — hover, drag, hold, release — and everything
  the hand writes is printed through the same ordered threshold and ink
  ceiling as the picture: printed, never glowed. Reduced motion has no hand
  at all.
- The water keeps its volume. A body of water that drains is a puddle
- The footer's horizon is Sitges: the church on La Punta from La Ribera at
  night and from Sant Sebastià at sunset. It is printed in characters, picked
  by shape at its edges and by weight on its walls. It never stands behind the
  type: on a phone it has a shore of its own
- The footer is the site's, not a page's: one component, one plate. The home
  closes on it; the pages in the flow carry it
- The index is the width of the screen: the rules that separate the work run
  edge to edge, and the work stays stacked top to bottom
- The shot fills its mount. A picture shown as a thumbnail inside a frame is
  a caption with a picture attached. The home's plate is the picture's own box
  (520:340) with one even margin of paper; no bar on any side
- Invoke `design-arsenal` + `impeccable` on UI passes

### Product pages

A product page is a sneak peek, not a landing page. It has one stage where the
product's own idea performs and the reader can touch it, the real screen
growing into view on the smooth scroll, and the next product. Text is the
name, one line, one sentence on where the product is, and one door. A live
product's door opens it; the others ask for an early look. Never add feature
grids, second sections or a second call to action. A scene plays once and then
waits for the reader; nothing loops. A scene that shows invented data says so.
The palettes live in `src/components/peek/peek.css`.

### Public opening

The first viewport is one centred line on the wave: the studio's name, the kind
of studio under it, and the two ways in at the foot of the plate — See projects
and Contact, right aligned over a hairline. No project shares the opening; the
work begins one section later, in the contents index. The wave stays the
picture, and the swell still waits for an idle reader. The entry is a scroll
region, so a swipe that begins inside it scrolls the entry instead of advancing
the tour. V1 motion reads media preference through the SSR-safe hook so server
markup and the first client render agree.

### Why

The reasoning, measurements and rejected attempts behind these rules are in
[DESIGN-NOTES.md](DESIGN-NOTES.md). Read the matching section before
reopening one.
