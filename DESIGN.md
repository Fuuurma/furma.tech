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
- Amber→orange→pink utility copy in AGENTS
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
- The page is monochrome; the product keeps its colours inside its own
  picture
- The chrome carries no hue: no colour literal in a component rule, and
  none in a house file. The theme's own warm dark paper is the exception,
  and it is a theme, not a hue on the page
- The hero carries no scroll cue — no label, no rule. The wave is the cue.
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

### Public opening

The first viewport is one centred line on the wave: the studio's name, the kind
of studio under it, and the two ways in at the foot of the plate — See projects
and Contact, right aligned over a hairline. No project shares the opening; the
work begins one section later, in the contents index. The wave stays the
picture, and the swell still waits for an idle reader. The entry is a scroll
region, so a swipe that begins inside it scrolls the entry instead of advancing
the tour. V1 motion reads media preference through the SSR-safe hook so server
markup and the first client render agree.

## The type is self-hosted, and the sans face has to finish (2026-11-21)

The v1 chrome is set in Instrument Sans (sans), Cormorant (serif, normal and
italic) and JetBrains Mono; v2 adds Archivo (display, width axis), Source
Serif 4 and Geist Mono. The sans role previously belonged to Syne, whose `g`
has a severed descender by design — the Google Fonts original draws it the
same way, so what looked like a rendering bug was the typeface, and at any
size it read as an unfinished letter. The 2026-10-27 call: every letter has
to finish, so the faces were replaced.

All faces ship as committed latin woff2 files under `src/app/fonts/` and load
through `next/font/local`. Builds must not fetch fonts at build time: the
merge gate cannot reach fonts.googleapis.com, so a build-time fetch turns
every offline build into a hard failure. The files are the same latin
variable-font subsets Google serves, so rendering is unchanged, and Archivo
declares `font-stretch: 62% 125%` because v2.css asks for 125%. Italic
Cormorant is declared with `preload: false`: only the brand and styleguide
routes use it, and preloading it from every page would spend the global
preload budget on a face most pages never need.

## The root share card is the designed asset (2026-11-21)

The share card at the site root is `public/og.png` — the 1200x630 render of
the real hero, not a generated image. The dynamic `/og` route stays for
per-title cards (product pages, Aitlas); the root card must not re-render the
retired "Digital Venture Studio" template (F99).

Re-render it when the hero's look changes: `pnpm build && pnpm start`, then
in headless Chromium (Playwright, kept out of the dependencies) open
http://127.0.0.1:3080 at a 1200×630 viewport, deviceScaleFactor 1, with
`prefers-reduced-motion: reduce` emulated and `furma-theme=dark` in
localStorage before load; inject `.plastic-entry-theme` and
`.plastic-entry-foot` as `display: none`, wait ~800 ms, nudge the viewport one
pixel and back so the wave's still frame repaints against the settled type,
and screenshot the viewport to `public/og.png` — a 1200×630 PNG under
600,000 bytes — then pin its sha256 in `tests/share-image.test.ts`.

## The JSON-LD payload is escaped to unicode sequences (2026-11-21)

The `application/ld+json` payload in the root layout is rewritten to
`\\u0026`, `\\u003c` and `\\u003e` before it is inlined. `JSON.stringify` is
not HTML-safe: a `<` in the data could close the script tag from inside.
Escaping to JSON unicode sequences keeps the parsed payload identical while
making the inline text unable to break out of the tag.

## The way in — plate, contents, address (2026-10-26)

A look at the live home, section by section, found five things the contract
already promised and the page did not do.

**1. The plate is the picture's own box.** The cover gave each concept visual a
frame the size of the room it sat in, and the 520:340 drawing letterboxed
inside it: a grey bar down two sides on a desk, a grey slab above and below on
a phone, and a caption half-hidden behind the picture ("CONCEP"). That is the
"thumbnail in a frame" the index rule forbids. The plate is now sized from the
picture's ratio with container-query units, and the sheet (`--mount`) is its
border, so the paper is one even margin on all four sides. The caption sits
under the plate on the black ground. The pictures are lifted
(`brightness(1.6)`): they were drawn at 4–8% white and read as a dark
rectangle. `tests/project-plate.test.ts` fails if a picture leaves 520:340.

**2. One layout fewer.** The `overlay` layout set a title and a paragraph over
the picture's lower half, on a gradient. It is gone; its two projects take
`editorial-right` and `visual-heavy`, and nothing in the slides sets type over a
picture now.

**3. The intro is a contents page.** *(Superseded 2026-10-27 — see "The index is
one sentence" below.)* "10 products across…" opens on a lead
headline and ten hairline rows (number, name, status) that jump the tour to a
project. The tour had a way to start and no way to choose; the reel bar only
appears after the first project. The rows run down the column first (01–05,
06–10) and are real buttons with a 44px target.

**4. The hero's way in is a button.** *(Superseded 2026-10-27 — see "The entry
is one line" below.)* "See projects" is the one solid action on
the black plate, in the plate's own two tones; Contact and Full index stay
quiet underlines at the small step. A mono line sets the studio's local time
(`Europe/Madrid`, rendered after hydration, kept to the minute) at the foot of
the plate — a real fact about where the studio is, not a claim.

**5. The address is the contact.** `hello@furma.tech` is set at headline size
with a Copy control; the fields are the body step on a desk and 16px on a touch
screen (anything smaller makes iOS zoom the page on focus); a label lights with
its field. The panel centres with `min-h-full`, not `items-center` on the
scroller, which clipped the top of the form on a short screen.

**Fixed on the way: `/#contact` opened the hero.** On mount the effect that
syncs the hash saw section 0 and stripped `#contact` before the effect that
reads an incoming hash ran, so a fresh load of the site's contact address — and
the portfolio's "Get in touch" — never reached the form. The read now runs
first; a test holds the order.

References (with why):
- **gionatannese.com** — nerdy, true details. Why: the local-time line is the
  kind of thing that says where the studio is without a sentence.
- **Experimental Jetset** — one structure, many members. Why: ten products
  share one plate instead of each arranging its picture its own way.
- **The Swiss contents page** — number, title, status, hairline. Why: a list
  of ten that reads as an index and asks nothing but a click.

Craft move: **the sheet is the border.** The paper margin is not a wrapper
with padding around a picture that may not fill it; it is the picture's own
edge, so the two can never disagree about their size.

Catalog pick: **none.** Container-query units and `aspect-ratio`.

Rules:
- A picture's plate takes the picture's ratio. A new picture is drawn at
  520:340, or the plate changes for all of them.
- No slide sets type over a picture.
- A form field is 16px or more on a touch screen.
- Anything that reads `location.hash` on mount runs before anything that writes it.

## Care for the hand that is not a mouse (2026-10-27)

Owner's brief: *accessibility, layout, responsive — the index projects are
hoverable, on mobile that effect is lost, and like that with more.*

**The audit first.** axe-core (WCAG 2 A/AA, 2.1 A/AA) over `/`, `/portfolio`,
`/portfolio/gambit-deck` and `/#contact` at 1440×900 and 390×844: **zero
violations** at both widths. The gaps were not detectable by a rule engine —
they were interaction and material gaps.

**What was wrong, and is now fixed:**

- **The list was a black page in both themes.** `.portfolio-list-page__list`
  was `background: #000; color: #fff` with `rgba(255,255,255,…)` ink. It reads
  from `--background` / `--foreground` now, like every other plate.
- **The list's pictures were hover-only.** A desktop reader who hovers sees the
  project; a thumb got nothing. On `(hover: none)` each row now carries a static
  thumbnail (the same visual the reveal uses), sized by the row, no motion.
- **Touch targets.** Anything meant to be pressed is 44px on `(pointer: coarse)`:
  the theme switch's two buttons (40×40), every footer link, the chromes'
  actions, the corner play door, the letter's "write another".
- **The footer's sun sat under the project links on a phone.** The sky's body is
  now smaller and lower below 760px (sun radius 0.055 at rise 0.4, moon 0.07 at
  1.7) so the picture stays in its own zone.
- **The hero's wave was chunky on a phone.** The lattice scale drops from 5 to
  3.4 below 760px — the same drawing at a finer screen, not a different one.
- **The footer claimed a landmark it could not have.** `role="contentinfo"` on a
  footer nested inside `main` is a violation; the element is a plain `<footer>`
  and the rule is gone.

**What still needs a human:** VoiceOver/TalkBack passes on a real device, 200%
text zoom, and the touch gestures on the canvas (the wave answers a finger, but
nothing here was tested on hardware).

Rules:
- A hover-only affordance needs a second life on `(hover: none)`. If the hover
  gave information, the touch version shows it without asking.
- 44px on coarse pointers, always — including a 26px icon inside a pill.
- A picture that shares space with type moves out of it on a phone; it does not
  get smaller in the same place.

## Two themes, on every plate (2026-10-27)

Owner's read: *the hero is always dark — two themes, white and black, as the
whole app. Also check the icon, it feels backwards.*

- **The hero follows the theme.** Its wave takes `--background` / `--foreground`
  through the `--entry-*` tokens, so light is white paper with black marks and
  dark is the reverse. The tokens live on `:root`, not on the plate: the wave
  resolves colours through a probe in the body, and a token scoped to the frame
  resolved to the fallback (a black hero in light mode).
- **Every other plate follows too**: the portfolio band, the case-study cover
  and the project covers are `bg-background`; the closing CTA lost its black
  band; the footer keeps its own painted plate (sunset on paper, moon on black).
- **The switch is a pair, not a mystery icon.** It was one icon showing the
  theme you would get, which reads backwards as often as forwards. It is now two
  named states — sun = light, moon = dark — with the one you are in inked, and
  it appears on the hero too (the entry carries no chrome, so it lives in the
  top-right corner).
- **A theme change is a change of paper**: surfaces carry the colour across in
  260ms, and reduced motion drops the transition.

**One bug worth the note:** the tour's viewport was `overflow-hidden`, which is
still a scroll container. Focusing the new theme control in the hero scrolled
that box 401px and the whole page slid out of place. It is `overflow-clip` now —
a clipped box cannot be scrolled by a focus ring.

Rules:
- A plate that follows the theme takes its paper and ink from the page's tokens,
  never from a literal.
- One control, both states named. An icon that means "the other one" is a coin
  flip for the reader.
- Tokens that the canvas resolves must live where the probe can see them: the
  root.

## The lens was tried and dropped — the reserve is better (2026-10-27)

Owner's read after the glass went in: *what a weird effect… it doesn't feel like
it… also the dither still hurts the title and subtitle.* Both true, for the same
reason.

**Why the glass read as a card.** A lens has nothing to show unless the thing
behind it has structure. `glisse` refracts the live backdrop faithfully, and on
this plate the backdrop under the pill was near-black: the result was a dark
lozenge with a bright rim — a card wearing a glass costume. Over a photograph or
a dense field it would read; here it could not. It was removed, and the library
came out of `package.json` with it.

**Readability is the reserve's job, and it was doing it.** The title and the
small step under it now share **one** `data-screen-reserve` block, so the wave
thins behind both as a single soft halo instead of a small box behind a label —
the box was what looked broken, not the thinning. Measured with the swell
crossing the name: the dots fall away under the words and return around them
without an edge you can point at.

Rules:
- A material needs a picture to work on. Glass over a black field is a border.
- One reserve per block of type, sized to the block, never per element.
- If type stops reading, fix the ink around it; do not put a surface under it.

## The entry is one line — the project leaves the opening (2026-10-27)

Owner's read of the landed opening: *the right side is all off — the Aitlas
project; it was only centred: furma.tech, two buttons bottom right, contact and
projects, and the background and effects were the same. Way more minimalistic.*

The 2026-10-04 pass had put one project's plate beside the name so the first
viewport showed work as well as claim. On the real page that made a two-column
opening whose second column carried a caption, a concept label, a category, a
status and a link — five pieces of furniture around the name, and the name
pushed left off centre. The opening is not the place to prove the work; the
contents index one section later does that in ten rows.

What the opening is now:

- the name, centred, at the title step on the wave — no override shrinks it
  back to a two-column size;
- one small step under it, "Digital studio";
- a hairline at the foot of the plate with the two ways in right aligned:
  **See projects** (the tour) and **Contact** (the form). Both are quiet
  outlines; the solid fill, the third link and the local-time line are gone.

Removed with it: `AitlasEntryVisual`, `.plastic-entry-project*`,
`.plastic-entry-preview*`, `.plastic-entry-layout`, `.plastic-entry-copy`,
`.plastic-entry-premise`, the `plastic-cta--primary` fill and the
`plastic-cta__arrow`. The wave, its two lobes, the idle swell and the hand are
untouched — the effects were the part that worked.

Rules:
- The opening carries the name and the two ways in. Nothing else.
- A change to the first viewport keeps the name centred; a second column in
  the entry is not a design option.
- The project's plate, its caption and its ratio belong to the project slides,
  not to the hero.

## The index is one sentence (2026-10-27)

Owner's read of the tour's first panel: *this section now. we gonna change it a
lot. the main text about what we build. rotating text, animated. it will be
changing between the different types so no x,y,z. center it. get rid of all the
other text on that section/screen.*

The panel had grown into a page: two labels at the left ("Portfolio", "Guided
tour"), a lead sentence listing four kinds, a "Start with Aitlas" button, a skip
link to the full index, and ten hairline rows of the work. Every one of those was
a different idea competing for the same screen.

What the panel is now — one word, centred, set as the page's title:

- **AI**, **SaaS**, **games**, **civic tech** in the page's biggest type
  (`clamp(56px, 19vw, 190px)`), changing every 2.6s with a 0.36s roll (`y`
  0.35em → 0, opacity 0 → 1, `EASE_OUT_EXPO`, the old kind leaves first);
- nothing else — no count line, no labels, no buttons, no list, no link. The
  "10 products across" frame the first pass kept was removed on sight: the
  rotating word is the title.

**The slot is sized by its longest word.** `.plastic-index__type` is an
`inline-grid` with one grid area; an invisible sizer holds the longest kind and
the moving word shares its cell, so the centred word does not shift sideways
when "AI" becomes "civic tech". Measured: the word's centre is the viewport's
centre for all four, at 1440, 390 and 320.

**Nothing is clipped.** The first cut masked the roll with `overflow: hidden`,
and at 190px Syne's ink reaches past the line box, so the tops of `f` and the
tails of `g` were cut at the mask edge. The mask is gone: the word rises 0.35em
and fades, which reads as a roll without a hard edge crossing a glyph.

**The kinds are read once, not four times.** The moving copy is `aria-hidden`;
the headline carries the list in one `sr-only` string. Under
`prefers-reduced-motion` the word does not move and the four kinds are set once,
allowed to wrap.

Checked the component libraries before writing it: Magic UI's `word-rotate`,
KokonutUI's `dynamic-text` and react-bits' `RotatingText` are all the same shape
— `AnimatePresence` + a keyed `motion.span` with `y`/`opacity` — and we already
ship `framer-motion` 12. Copying one would have added a dependency and a second
motion idiom for the same twenty lines, so the component lives in
`PlasticHome.tsx` on the house's own tokens.

Rules:
- The index states the claim once, centred. A second column, a list or a CTA on
  this panel is a regression.
- Anything that changes on a timer sizes its slot from its longest value.
- A moving word is decoration: the same words are readable once in text.
- The motion stops when the panel is not active and when the reader asked for
  less motion.

## The field of windows — five projects float behind the title (2026-10-27)

Owner's call, after the index settled on one rotating word: *3dcard — make the bg
to have floating 3dcards. lets start with 5.*

The index panel's background is now a field of five project windows around the
centred type: name, kind, status, hairline on paper, each at its own depth. It
is the first slice of the project showcase; five is the smallest number that
reads as a field rather than a stack.

**The windows are the way into the work.** Each one is a real button: the
pointer lifts it, an `Open →` line appears once it has actually come forward,
and activating it walks the tour to that project's panel (`navigate` — the same
move the old "Start with…" button made). The keyboard reaches them in reading
order, and a focused window comes forward exactly as a hovered one does. The
stage around them still takes no pointer events, so the wave keeps the plate
between the windows, and the field still carries no wheel or touch handler, so
the tour keeps every gesture.

**Something happens before the pointer.** Until a pointer is seen — a touch
screen, or a visitor who has not moved yet — the field offers one window at a
time (3.6s each), so the interaction is discoverable rather than waiting to be
guessed. Any real pointer takes over from the offer.

**The title keeps the middle.** A card whose home is close to the centre of the
plate answers less (`clearance`, down to 0.45), so a lift never grows into the
word. Measured: the two outer windows answer at full strength, the centre-bottom
one at about half.

**Each card answers alone.** The field is not one board that tilts. Every card
measures the pointer's distance to *its own* centre and answers on its own
spring: the nearer it is, the more it lifts on `z` (up to +260px), the more it
turns toward the pointer (up to 30° at the edge of its reach) and the more it
drifts toward it (up to 44px). Its edge lights before it moves — the glow is
full at about three-fifths of the way in — so an approach is legible even when
the pointer is only passing by.

Reach and strength differ per card (440–620px, 0.62–1.0), and so do stiffness
and damping, so a sweep strings them out instead of arriving as one block:
measured mid-sweep, the near card sat at `z 167` fully lit while the next was
33% lit, the third 12%, and the two furthest were still asleep.

**Depth is printed, not only placed.** A window further back is set lighter
(`opacity` falls to about 0.66 on the deepest card), so the field reads as depth
at rest, before the pointer moves anything. The field fades in, card by card,
when the panel becomes active.

**The springs run in unit space.** `−1…1` across a card's reach and `0…1` near,
never on raw pointer pixels: a spring over a coordinate that starts offscreen
spends a second travelling in from 10,000px, which reads as a card that ignores
the pointer entirely. The tilt itself is still the studied `furma.bloxs`
`3d-card` mechanic — an offset from the centre is a degree of rotation per 25px
under a 1000px perspective — folded into that unit-space answer.

**One card wins.** The falloff is cubed, not squared: the nearest window is
clearly forward and the others trail well behind, so the field never has two of
them shouting at once. The invitation line waits for 62% of the glow, so a card
merely within reach keeps a lit edge and nothing else.

**Five becomes three on a phone.** Below 760px the two furthest windows are
dropped, the status line goes with them, and the remaining three move inside the
frame — a card half off the glass reads as a bug, not as depth.

Rules:
- A window that looks pressable is pressable: every card in the field is a
  button that opens its project. A field that lifts and does nothing is the
  defect this record exists to prevent.
- The field breathes, it does not bounce: one slow cycle per card, `easeInOut`,
  staggered, and nothing that repeats faster than ten seconds.
- A phone keeps three windows and moves them inside the frame; a card half off
  the glass reads as a bug, not as depth.
- Two cards never share a spring. If a change makes them move as one, it is the
  wrong change.
- Depth is one 3D stage. A card's size comes from its `z`, never from a scale
  typed next to it.
- Reduced motion stops the breath and the tilt; the cards stay where they are.
- The title keeps the centre. A card that covers the word is a placement bug.

## The catalogue is what is real (2026-10-27)

Owner's call, after the field landed: *there's gotta be less and new ones … i got
most of this stopped. some are even in beta now in public — tic-tac-toe, gambit.*

The site listed ten products, six of which were paused, retired or a roadmap
line, and it did not mention the one that is actually playable in public. The
catalogue is now the six that are real:

| Project | Kind | State |
|---|---|---|
| Tic-Tac-Toe | Games | **Beta** — live at `tic-tac-toe-1ou.pages.dev` |
| Gambit Deck | Games | **Beta** — live at `gambit-deck.pages.dev` |
| Pond | Productivity | In Development |
| QArt | Marketing | In Development |
| Bloxs | Design Tools | Prototype |
| Renfe | Civic Tech | In Development |

`HOME_PROJECTS` is that list: the home tour, the field, the portfolio index, the
footers, the sitemap and every count derive from it, so a paused project can no
longer advertise itself as current work. The eight that are paused, retired or
roadmapped moved to `ARCHIVED_PROJECTS`: their pages stay reachable for anyone
holding a link, and they are no longer listed, linked, counted or submitted.

**Two live projects, and they say so.** A card may carry a `live` URL only when
a stranger can open it today; Tic-Tac-Toe and Gambit Deck carry one and read
"Beta" — the game works, and it can change between sessions.

**New case pages.** Gambit Deck, Pond, Bloxs and Renfe each got a page written
from the project's own record (its SF state and its repo README), with a
bespoke 520:340 concept visual and the same "concept visual" caption as the
rest.

**The rotating word follows the catalogue.** It was "AI, SaaS, games, civic
tech" while the site showed those; it is now **games, tools, civic tech**,
because those are the kinds of work the six are.

Rules:
- A project is listed only while someone is working on it. Paused is not a
  status a public catalogue needs; it is a status the owner needs.
- A `live` link is a promise that a stranger can open it. No link, no promise.
- "Beta" means playable and changing. It does not mean finished, and the page
  says as much in its own words.
- A new project enters the catalogue with a page, a visual and a description
  written from evidence, never from ambition.

## The contact is a letter (2026-10-27, second cut)

First cut was facts on the left and a form on the right. Owner: *still slop.*
Fair — it was the stock two-column contact with better manners.

The panel is now one letter, 880px wide, in one column. The question sits in
the margin as a mono label; the answer is written on the rule beside it, at
reading size in the page's own face. Three questions, one action, and the two
other ways to reach a person under the last rule. No boxes, no table, no second
column to fill.

- **Who is writing** · **Where to write back** · **What are we making** — the
  labels are questions, because a label is a question the reader answers.
- The answer is type, not a control: the field has no box, only the rule under
  it, and the rule is part of the row.
- **Send message** is the last rule: full width, inverting on hover.
- Errors: said once where the mistake is, once above the action.
- Sent: the form is replaced by "Thank you", the address it came from, and when
  the reply arrives, with one way back. Success is still only claimed when the
  provider acknowledged it.

Rules:
- A contact page is one column. Two columns is a form beside a text block, and
  the reader has to choose which one to read first.
- The question lives in the margin; the answer is type on the page, not an
  input box.
- The action is a rule, not a slab.

## A case page is a shop window; the door is the product (2026-10-27)

Owner's read: *it's only a marketing page — they should land on the project if
they want to see it.*

A case page exists to convince someone the thing is worth opening, so the thing
itself has to be reachable from it, in two places and without a hunt:

- **In the hero**, under the description, the first action is the product —
  `Play it — beta` / `Play it — early build`, a rule button pointing outward.
  Not a mailing list, not "get updates": if a stranger can open it today, the
  page's action is to open it.
- **In the corner**, a small fixed `Play ↗` (`.plastic-live`), so a reader who
  is already convinced at any scroll depth never has to scroll back.

A page with no live product gets no door: the button is absent, not disabled,
and the closing call to action asks for an address instead. `ProjectLayout`
takes `live={{ href, label }}` and renders the corner door only when it is given
one.

The status follows the product, not the ambition: Tic-Tac-Toe was still labelled
"In Dev" while it had been playable in public for weeks. It reads **Beta** now,
like Gambit Deck, and its closing action is the game.

Rules:
- If a stranger can open it, the page's primary action opens it.
- The corner door is the only fixed element on the site; it stays small.
- Never advertise a door that does not open: no live link, no Play button.

## The footer: a sunset on paper, a moon on black (2026-10-27)

The plate was painted black in both themes. Owner: *the light theme is the
sunset — it should be whitish and not black; on dark where it's the moonlight,
that's good, no change there.*

The footer now reads two tokens — `--plate-paper` and `--plate-ink` — and the
screen resolves them, so the same solver draws both plates. On the dark theme
they are the black plate and white ink, and the moon (unchanged). On the light
theme they are a warm paper (`oklch(0.965 0.008 88)`) and near-black ink, and
the sun sits low on the right at radius 0.115 — a sunset printed on paper.

**Two inks, because one cannot be both.** On paper the sun and the sea need
different weights: a tone faint enough to read as water is too faint to read as
a sun. The screen paints two atlases — `skyInk` for everything above the
horizon, `color` for the sea — so the sun prints solid and the sea prints as a
wash. `--plate-water` is the ink at 76% transparency on paper and the full ink
on black; `--plate-ink` is the sun (and the moon) and the type.

**A sunset is characters, not a drawing.** Round two of this plate put a hairline
vector circle in for the sun. Owner's read: *supposed to be ASCII — wtf is there
a full circle for the sun.* Correct: this plate is a character screen, and a
vector shape in it is a different medium wearing its clothes. The sun is back to
what the first cut had — a disc of the heaviest marks, half-set on the horizon,
its light falling away through a halo of lighter marks, and its reflection
breaking up on the water. No `arc`, no ring style, no vector stroke anywhere in
the picture; a test holds the screen to it.

What the second cut keeps from the work after it, because those parts were
sound: **two inks** (the sun solid, the sea a wash at 72%), the day's own
numbers — radius 0.1, half-set (`rise` 0.62), halo 0.16, haze 0.03 — and the
finer lattice (`cellSize` 13). The night path is untouched: white marks, the
moon, the stars, the full-tone sea.

**The sea is a wash, not a field.** `--plate-water` is the ink at 72% on paper;
the water's own surface is the horizon, so no rule is drawn there.

**The tokens live on the root, not on the plate.** The screen resolves a colour
by probing a detached element in the body, so a token scoped to the footer
resolved to the fallback (black) and the light plate stayed black. And the
screen is remounted on a theme switch (`key={theme}`): its inks are resolved
when it mounts, and a fresh mount is cheaper than proving every repaint path.

Rules:
- A plate that is painted has its own tokens; it does not borrow the page's
  foreground.
- The light plate is a sunset, the dark plate is a night; both are the same
  drawing with the paper and ink swapped.
- Water is never heavier than the type it sits under.

## The horizon is Sitges (2026-12-24)

Owner: *I little hint I'm from Sitges, an easter egg; I want more like Sitges
on that design — add the església, or change it a bit like the beach.*

**Two themes, two real views.** The church stands on a headland between two
beaches, and the footer already had two skies. The dark plate is the view from
La Ribera: the facade floodlit, the clock tower and its iron belfry left of the
tall octagonal tower, palms and lamps on the promenade, their light in the
water. The light plate is the view from Sant Sebastià, behind the headland: the
towers change sides, the tall one meets the open sea, white houses run to the
right and the sun goes down over the coast to the left. On black, ink is light;
on paper, ink is shadow. `src/lib/sitges.ts` is the drawing, and it is plain
arithmetic with no image in it.

**Edges by shape, walls by weight.** The ramp picks a mark by how much ink it
lays, which is right for water and wrong for a roof line. A cell crossed by an
edge now takes the mark whose ink falls where the edge does (`/`, `\`, `|`,
`_`); a flat wall still goes through the house ramp and dither. The first cut
matched every cell by shape, and the walls came out as brackets and bars.
`src/lib/glyph-shape.ts`.

**The sea gives it back.** The town is mirrored in the water and broken by the
same waves the hand makes. At sunset one small sail works the bay; it stands on
the solver's own surface, so a hand in the sea rocks it.

**The easter egg.** The colophon carries the church's coordinates. They are a
button: they ring the bell, and rings of characters leave the tower. A click on
the bell tower does the same. With reduced motion it is one still ring, then
gone. There is no sound.

**What moved to make room.** The moon is smaller and higher, clear of the
cross. The lattice went from 13 to 11 pixels, so the belfry has windows. On a
phone the type fills the sky, so the plate gives the town 104px of shore above
the sea, and the sea is a little shallower. The type's halo is worked out once
when the type is read and not for every cell on every frame, which pays for the
rest: a frame at 1910×990 costs no more than it did.

References (with why):
- **Sitges itself, from its two beaches** — the owner's photographs. Why: the
  order of the towers says which beach you are standing on, and only someone
  from there would check.
- **ASCII engraving (the `figlet` and BBS tradition)** — a slope is a slash.
  Why: at eleven pixels a cell, the shape of a mark is most of the resolution.

Craft move: **the theme switch walks you around the headland.**

Catalog pick: **none.** House code on the existing lattice.

Rules:
- The two views stay true: a change to one tower's place is a change to both.
- Nothing else joins the horizon. The church leads; the town stays under it.

## Softer screens — a plate for a footer, and no black boxes (2026-10-21)

The owner's second look at the landed pass: *the effect is an improvement; the
footer is not*; *there is a big, visible black box behind the text — good for
readability, bad UI/UX, maybe a mix*; and *on the portfolio page use only the
effect: cut the text, cut the height by half, so the list is clear and
scrollable*. Also: the studio is a **digital studio**, not a digital venture
studio.

**1. The type thins the ink; it does not cut a hole in it.** `screenReserve`
cleared a rectangle to zero and eased back over 36px, and a clean rectangle
reads as a black box — the eye caught the box, not the words. The ink now
falls to a floor (`RESERVE_FLOOR`, 14%) behind the words and eases back over a
72px margin on a smoother-than-smoothstep curve. The picture stays one picture
with a faint stipple showing through the type's ground, and the halo is round
(distance is Euclidean). `tests/screen-reserve.test.ts` holds it: some ink
remains behind the words, nothing changes far from them, the return has no
step larger than 5% a pixel, and a corner is thinned exactly as a side is.

**2. The footer is one plate.** The old footer was a type block with a band of
characters stuck on its foot. It is now a single picture: the whole panel is
printed in characters, with a **sky** behind the type, a **sun** low on the
right (a dome of the heaviest marks, with a halo and a haze along the
horizon), and the **sea** in a zone at the foot, where the colophon is set. The
sun's path on the water breaks up on the waves. The type is set in the sky
and thins the ink around itself. The hand writes in the sky with ink, and
moves the water only when it is at the sea. Forms thrown by a release are half
the hero's size, so they open without crossing the words. `LiquidAscii` gains
three house props: `zoneRef` (the sea's box), `sun`, and `ink`.

**By day a sunset, by night a moon.** The plate is black in both themes, but
what hangs in its sky follows the theme: the sun in the light theme, and in the
dark theme a waxing moon with a scatter of single-dot stars and a narrower,
fainter path on the water. The sky is printed again when the theme changes, and
the water is not reset by it.

The sun is generated, not a photograph: no image library was found on this
machine (`~/Projects/images` does not exist), and generating one costs
quota. The plate takes any tone field, so a photograph or a plate made for
the footer can replace the sun and sea later without changing the footer.

**3. The portfolio page opens on the effect and nothing else.** The hero keeps
the tide and loses its words and half its height (`min(40svh, 380px)`). The
page's name survives as an `sr-only` heading inside it. The list starts calm:
every row is collapsed and at rest, and nothing opens until the reader hovers,
focuses or clicks it.

**4. "Venture" is gone.** The studio is a *digital studio*: the hero, the page
titles, the footer's statement, every description and keyword, the privacy
policy, the share image, the README and the agent notes all say so. The one
"venture" left is "venture capital" in the v2 concept's "0% VC" stat, which is
the ethos and not the descriptor.

**5. The bookends are black in both themes.** The footer and the case-study
call-to-action band were painted with the theme's foreground, so the dark
theme turned each into a white sheet on a dark page — and the band's link,
fixed white, vanished on it. Both are painted black outright now, like the
hero. Small inverse callouts (a privacy-policy box, the contact form's button)
still invert with the theme; they are emphasis, not a plate. The screens'
paper and ink are literal black and white, so no theme reaches them.

**6. Small screens.** Checked at 320×568, 360×740, 390×844, 430×932, 768×1024
and 844×390 landscape, on all seventeen pages. The first pass compared the page
to the width the phone emulator had already widened it to, and reported no
overflow while the page was 414px wide on a 390px phone. Corrected, it found two
real defects, both fixed:

- The header's three cells (brand, portfolio menu, views) need 414px at their
  desk padding, so the theme button fell off the screen's edge. Below 430px
  the cells give back their padding; below 360px the menu keeps only its
  arrow, with `aria-label="Portfolio"` so it still has a name.
- Seven pages carried a `grid-cols-12 gap-8`: eleven gaps are 352px before a
  column is laid, so the grid stayed 352px wide on a 320px phone and dragged
  the page sideways — the portfolio's closing section, every case study's
  call to action, the privacy policy, the 404. The gap now starts at `md:`.
  `tests/phone-grids.test.ts` holds it, and fails on the old source.

On a short screen (under 700px tall) the footer compacts: the description and
the two section labels go, the gaps tighten, the sea shrinks to 88px, and a
wide short screen sets the two columns side by side. A horizontal swipe in the
band draws; a vertical swipe scrolls the page.

**7. A touch screen has no cursor to invite the hand.** The hero and the
portfolio band throw one small form, once, about a second and a half after they
are first seen, on a device with no hover. Under reduced motion they throw
nothing, and a hand that has already arrived cancels it.

**8. Cost.** Profiled under a drag, the home hero spent 48% of its time idle,
29% in the browser's own rasterising, and its largest piece of our own code was
the type's halo, worked out for every cell on every frame. It is now worked out
into a map when the type is read (every sixth frame) and looked up per cell; the
wave is only sampled where a lobe has light; and a screen nobody is touching
prints at 30 frames a second, 60 when a hand is on it. At 4× CPU throttle the
home hero's idle frame went from 55ms to 28ms and a drag's long tasks from 171
to 8.

**9. A shared link has a picture.** The share metadata named no image, the
helper pointed at a file that did not exist, and the only image on disk was an
SVG, which social platforms do not render: every shared link was a bare title.
`public/og.png` is a 1200×630 PNG rendered from the real hero — the wordmark,
the line under it, the two lobes in dither — with the controls taken off, so
the card is the page and not a screenshot of it. The root layout names it for
Open Graph and Twitter (with a `metadataBase`), and `tests/share-image.test.ts`
holds the format, the size and the wiring. Re-render it from the hero if the
hero's look changes.

References (with why):
- **Printed halftone, the dot-gain edge** — a screened tone fades; it does not
  stop. Why: the black box was a tone that stopped.
- **ASCII-art sunsets (the BBS tradition)** — a sun is a disc of the heaviest
  characters and everything else is gradation. Why: it is the one picture the
  character set draws well, and it is what a footer in characters should hold.
- **The studio's own location** — a studio in Sitges, on the Mediterranean,
  closes its page on a dawn over the sea.

Craft move: **the plate is the footer.** The picture is not under the content
or beside it; the content is set in the picture's quiet part, and the picture
makes room for it by thinning, not by clearing.

Catalog pick: **no library.** The sky is thirty lines on the existing
character lattice, and the water is the house's shallow-water solver.

Rules:
- Type thins the ink; it never clears a rectangle. A new screen uses
  `screenReserve`, and its tests assert a floor above zero.
- The footer's picture is printed across the whole plate; the water stands in
  its own zone, and the sea's reach is the zone's, not the panel's.
- A hand in the sky writes in the sky; only a hand at the sea moves the water.
- The portfolio page's head is the effect alone. Words there are `sr-only`.

## The hand — the screens answer the reader (2026-10-21)

The brief: the hero is good; let the reader interact with the ASCII and the
dither — hover, click, drag — more fluid, even abstract forms. "The two
initial lobes are nice, but the user can modify them with actions." Same for
the footer, a hero on the portfolio page, and the same idea on other sections.

**1. One hand, two screens.** `src/lib/ink-field.ts` is the field the reader
writes into: a coarse grid of ink, a flow that carries it, and a push that
leans the picture. It is a tone field like the wave and the water, so the
hero's dots and the footer's characters print it through the same ordered
threshold and ink ceiling. It has no DOM and no randomness; the same hand on
the same screen prints the same thing.

| Gesture | The screen |
|---|---|
| hover | a faint wake that fades in under a second; the picture leans |
| drag | a stroke that is carried by the hand's own motion and lingers ~2 s |
| hold | a metaball with three satellites swells under the hand |
| release | a form — ring, square, diamond, plus, lens, triangle — opens from the hand, echoed inside itself, and fades. A click is a hold of no length: a small form |

The repertoire cycles with every throw, so the screen has six forms and no
dice. A drag throws none: the ink it laid is its mark.

**2. The lobes are things you can take.** `src/lib/lobes.ts`. A hover leans a
lobe toward the hand and a drag that starts inside one takes it; the lobe
follows the hand, swells, and on release swings back past its corner on an
underdamped spring and settles inside six seconds. A strike near a lobe
knocks it away. A press that has not moved is a click and does not take a
lobe. The bottom-left lobe still prints the top-right lobe's field, mirrored:
one plate, printed twice.

**3. The footer's water gathers.** A held hand lifts the water into a mound
under it, deeper the longer it rests, and the release lets it go as a wave.
The hand's ink is printed over the water in characters. The band is taller
(30% of the panel, 190–360px; 240–320px in a page's flow) because a form
needs room to open. Volume drift stays inside the 0.2% the water is held to.

**4. The portfolio page has a hero again.** *(Revised the same day: see "Softer
screens" above — the hero keeps the tide and loses its words.)* The previous pass removed the
intro and left an `sr-only` heading; the owner asked for a hero. It is the
home's black plate with a *tide* — light that rises from the foot of the
panel, its crest a slow swell of two waves — and a visible `<h1>`, set large.
The type sits in the top half and the tide owns the bottom half: the hand
needs open ground, and a headline set over the tide would knock the light out
around itself. The page now begins in a wave and ends in water.

**5. Other sections.** `DitherWave` has three compositions: `corners` (the
home), `horizon` (the portfolio's tide) and `field`, a quiet ground at low
gain where only the wave's crests carry ink. The home's portfolio-index slide
uses `field`, printed in the page's own paper and ink so it follows the theme.

References (with why):
- **Bencho Lab's ASCII wake** — the characters are the water, so a hand in the
  water is a hand in the characters. The footer's ink is characters.
- **Pavel Dobryakov's WebGL fluid** — the hand's motion carries the ink. A
  drag swirls rather than smears because the flow is the hand's own velocity.
- **Lucas Pope's ordered dither (*Return of the Obra Dinn*)** — the threshold
  stays fixed while the tone moves, so interaction reads as print, not glow.

Craft move: **the hand leaves a mark, and the mark ages.** Every gesture
deposits into a field that decays, and every field is printed through the
house screen. Nothing the reader does introduces a second visual language.

Catalog pick: **no library.** The engine is ~800 lines of house code, and the
licensed Liquid ASCII / Dither Wave prop APIs are unchanged: `interactive`,
`composition` and `ink` are house additions.

Rules:
- The hand's ink goes through `screenReserve`: it keeps off the type like the
  wave does. A press that starts on a link or a button belongs to the link.
- A press suppresses text selection for its length, so a drag draws and does
  not select the words it passes over. Touch scrolls vertically and draws
  horizontally (`touch-action: pan-y`).
- Reduced motion binds no pointer and runs no field: the screens are the
  still frame they already were.
- `cursor: crosshair` is the only invitation. The hero carries no label.

Smoke (Playwright, 1440×900 and 390×844 touch, light and dark; `/` and
`/portfolio`): no console errors on any of the eight; 0 chroma pixels on the
first screen of each; the page does not scroll sideways at 1440; a drag
changes ~53,000 px on the home hero and ~33,000 px on the portfolio tide; the
wheel still scrolls the page over the portfolio hero; the home's "See
projects" still navigates; under `prefers-reduced-motion` the screens are
identical 900 ms apart and a drag plus a click change nothing; the rAF
interval under a drag is p50 13 ms / p95 26 ms in software-rendered headless
Chromium. 66/66 tests (ink field 8, lobes 12, water 8), typecheck clean,
lint clean, build clean.

## The index is the width of the screen (2026-10-20)

The brief: put the site's footer on the portfolio page; make the section of
the ten projects full page width; delete the intro block; and give a hovered
project more room for its work to show.

**1. The footer is the site's, not the home's.** The plate the home closes
on — the studio statement, the connect block, the project index, the
colophon, and the body of water at the foot — is now one component
(`StudioWaterFooter`) that closes whichever page ends in water. It has two
shapes and one content: `panel`, the home's full-height closing section, and
`section`, the same plate set in a page's own flow. The portfolio page takes
the section. The alternative was a second copy of the plate, which would have
drifted from the first on the first change to either.

**2. The index is the width of the screen, and the work stays stacked top to
bottom.** The lines that separate the ten projects were the width of a
1280px column, so the rules stopped short of the screen and the list read as
a panel floating in the page. The rules are now the page's own: they run edge
to edge, and the rows keep the page's margin inside them. The order is
untouched — the ten projects still read top to bottom, which is the order
the work wants and the one the eye already knows.

**3. The page has no headline.** *(Superseded 2026-10-21 by "The hand" above: the
index now opens on a hero with a visible `<h1>`.)* The intro block ("Portfolio / Index 00 / 10
products / Bootstrapped from Sitges…") is gone. It was a caption for the
list, and the list is the page. The heading survives as `sr-only`, so the
page still names itself to a reader who arrives by search or by a link, and
the chrome's "Index" label carries the visible identity.

**4. The shot fills its mount.** The row opened on a thumbnail in a frame:
the mount was cut to 16/10 and the picture was capped at 200px inside it, so
the work was shown small inside a shape that was mostly mount. The mount is
now cut to the field the heroes are actually drawn on — **520 × 340** — and
takes the column's width, so the picture fills it edge to edge.

| | before | after |
|---|---|---|
| the separator rules | 1280px, inset 80px each side | 1440px, edge to edge |
| the opened row's mount | 450px wide, 16/10 | 605px wide, 520:340 |
| the shot itself | ≈400 × 200 | 542 × 354 (2.4× the area) |
| the page's head | an intro block | the work |

References (with why):
- **Vignelli's Unigrid for the National Park Service (1977)** — the grid's
  rules are the page's structure, not the column's decoration. The
  separators here are the page's rules, so they belong to the page's width.
- **The printed catalogue raisonné** — a list of works where each entry is
  a rule-separated line, and the plate opens beside the entry that is being
  read. The row's own line is the index; the picture is the work.
- **The photographic contact sheet** — the index of a shoot is made of
  pictures, not of captions. A project is worth a frame of its own, and the
  frame's size is the project's size, not the index's.

Craft move: **the shot is the reason the row opens, so the shot fills the
mount.** The old mount was a 16/10 box with the picture capped inside it —
a thumbnail in a frame, which is the same mistake as the hero's copy under
the wave: the frame is a shape, and the work is what is in it. The mount is
now cut to the field the heroes are drawn on and the picture fills it.

Catalog pick: **no library.** The list and the footer are house code: the
water is the house's shallow-water solver under the house's ink ceiling, and
the mount's ratio is the heroes' own drawing field. The licensed React Bits
Pro water can replace the water at the call site unchanged — the prop API is
theirs — but the house additions (`surfaceRef`, `maxFPS`, `pauseWhenOffscreen`,
`cell`, `idleCue`, `damping`) and the solver underneath are the house's and
would have to be carried over.

Smoke (Playwright, 1440×900 and 390×844):
- the rules measure the full width of the screen at both widths;
- the opened row's shot measures 542 × 354 inside a 605px mount, against
  ≈400 × 200 before;
- the order of the ten projects is unchanged, top to bottom;
- the portfolio page ends in the water: `footer[role=contentinfo]` with a
  live canvas, and no intro block in the document;
- 44/44 tests, typecheck clean, lint clean (one pre-existing warning),
  build clean, the black-box smoke gate green against the production server.

## Home hero + footer — the wave crosses, and the water answers (2026-10-20)

The brief: the hero is good and can be better; the footer is horrible and its
water "disappears the design"; keep the water, and let the reader put a hand
in it.

**1. The hero carries no scroll cue.** No label, no rule, no pulse. A label
is a sentence about the page, and the page does not need to be told what it
is. The wave says it instead: after five seconds of an idle reader a swell
crosses the panel from the top right to the bottom left, the ink deepening as
it passes and a faint band of it showing in the quiet middle. The cue is the
one thing the reader is already looking at, so nothing is added to the page to
point at the page.

**2. One plate, printed twice.** The wave was held to the top-right corner.
It is now held to two opposite corners — the top right and the bottom left —
and the bottom-left lobe prints the same field *mirrored*. Measured at
1440×900: the two corners carry the same ink, 13.8% and 13.7% of their
pixels lit. The page's composition is light at the ends of the diagonal and
quiet through the middle, and the copy that used to sit in the bottom left is
gone, so the wave fills the space the words were in rather than arguing with
them.

**3. The footer's water has a band of its own.** *(Superseded 2026-10-21 by "Softer
screens": the whole footer is the plate now.)* The water used to be printed
behind the whole footer, and the type was reversed out of it — so the type sat
on a screen and the screen read as a foreign object pasted over the page.
Now the type is set on clean paper and the water has a band at the foot of the
page: **the page ends in a body of water.** The band is the only place on the
page that is a screen, which is what makes it read as a print rather than as
noise.

**4. The water is a body of water, and it answers the reader.** The particle
fluid that was there lost **94% of its volume in five seconds** and collapsed
into a sliver on the floor: the water in the picture was not the water in the
simulation, and the footer read as a smear. The house solver is now a row of
columns of shallow water — one column per character — and the rule it keeps is
that the body keeps its volume. Measured: **0.00% drift** across resting,
pressing, dragging and striking.

- a pointer held over the water presses the surface down under it, and the
  water closes over the hollow;
- a pointer dragged through the water pulls it along, and the wake keeps
  sloshing after the hand is lifted;
- a click strikes it, and the strike throws a crown that the wave then carries
  away across the panel.

| Panel | Screen | Lattice | Ink |
|---|---|---|---|
| hero | dots | 7 × 7 px | the hero's fixed white on black |
| footer | characters | the face's advance × 16 px | `--screen-ink` on `--screen-paper` |

Both screens obey one rule: **a mark's area is the share of its cell the
tone asks for**, and no mark covers more than `INK_CEILING` (0.2189) of its
cell. The footer's tone is read from the water's own level rather than from
the row the mark sits in, so the body fades smoothly instead of in bands, and
the deep water prints as a stipple rather than a wall of characters.

References (with why):
- **Bencho Lab's ASCII wake** — a body of water drawn in characters is not a
  picture of water; the characters *are* the water. The footer's columns are
  the characters' own cells, so the waterline is quantised to the type.
- **Tufte's data-ink ratio** — the water carries the page's picture, so it
  has to earn its ink. The deep water is a stipple at the ink ceiling, not a
  field of glyphs, and the type around it keeps clean paper.
- **chafa / libcaca tone rendering** — tone is a *share of the cell*, and a
  screen is a lattice plus a rule. The hero grades a dot's area; the footer
  grades a character's coverage. Same weight of paper, two frequencies.

Craft move: **the swell is the scroll cue.** The hero had a rule with a word
on it, and the rule was a foreign object on a page whose whole idea is that
a wave is drawn on a screen. The swell replaces it: the same wave, sent
across the diagonal on its own, so the reader learns the page continues by
watching the picture continue.

Catalog pick: **no library.** The two screens are house code because the
house's ink ceiling, its reserve knock-out and its token-driven palette are
the contract, and a component that draws its own halftone cannot be held to
them. The licensed React Bits Pro files can replace both components at the
call site unchanged — the prop API is theirs — but the house additions
(`surfaceRef`, `maxFPS`, `pauseWhenOffscreen`, `cell`, `idleCue`) and the
solver underneath are the house's, and a licensed install would need them
carried over.

Smoke (Playwright, 1440×900 and 390×844, light and dark):
- the hero's two corners measure the same ink (13.8% / 13.7%);
- the hero's ink moves from 3.9% to 6.1% and back as the swell crosses, and
  does not move at all under `prefers-reduced-motion`;
- the footer's band answers a hover (the surface dips), a drag (a wake is
  pulled across the panel) and a click (a crown is thrown, at the struck
  column, within 260 ms);
- the footer's type is set on clean paper: no ink is printed behind it;
- 43/43 tests, typecheck clean, lint clean, build clean.

## The v1 pages — the rule gets teeth (2026-10-20)

The mount pass wrote a rule: *the page is monochrome, and the product keeps
its colours inside its own picture.* Nothing enforced it, and one thing
broke it.

The portfolio's status tag was green for "In Development" and amber for
"Roadmap" — `#0a5c36` and `#5c3d0a`, the only two colour literals in the
entire component layer. The shadcn floor underneath had already been
re-skinned to greys, so the tag was the one hand-written exception on the
page. And the state was already on the page twice over in words: the row's
tag column reads "AI INFRASTRUCTURE · IN DEVELOPMENT" and the chip beside
the description reads "IN DEVELOPMENT". The colour was ink that carried no
information.

The tag is now one treatment for every state: a hairline frame, the word,
and nothing else to read. The per-state modifiers are gone, and so is the
helper that chose between them — a chip that is the same for every state
does not need a tone.

Measured, on the rendered page with a row expanded: the chroma on
`/portfolio` fell from **3,907 pixels to 631**, and the 631 that are left
are the product's own picture — the blue and purple nodes in the Aitlas
artifact — which is exactly where the rule says a colour may live.
`/portfolio/aitlas` did not move, because all of its chroma was always the
artifact.

The rule now has a test. `tests/monochrome-chrome.test.ts` walks the
stylesheet's rules, skips the token blocks, and fails on any colour literal
whose channels are not equal; it does the same for the house's own files.
The theme's warm dark paper and the shadcn floor's own tokens are the
exemptions, and they are exemptions because they are *themes*, not hues on
the page.

References (with why):
- **Experimental Jetset** (house catalogue) — identity systems where colour
  is a system with a few members, each used with purpose. Why: the shadcn
  floor here was already re-skinned to greys, and the status tag was the one
  thing that had opted out of the system.
- **Vignelli's Unigrid** — a system is a set of decisions, not a set of
  exceptions. Why: two colour literals in a whole stylesheet is how a system
  stops being a system. The tag was the only thing left to decide.
- **Tufte's data-ink ratio** — ink that carries no information should not be
  printed. Why: the state was on the page twice over in words, so the
  colour was decoration by another name.

Craft move: **the tag is a tag.** A hairline frame and the word, in the
house's own vocabulary — the same frame, the same hairline weight and the
same corner radius the rest of the page's marks use. Nothing to decode.

Catalog pick: **no library.** A stylesheet rule, a deleted helper, and a
test. The measurement is the house's own: count the channels of the
rendered page and see what is left.

Rules:
- The chrome carries no hue. A colour literal in a component rule is a bug.
- The state is in the word, always. A tag never needs a colour to be read.
- A product's colour lives inside the artifact's own frame. The chips, the
  washes, the accents — all of them are the product's, and they stay
  inside the picture.
- The theme's warm dark paper is a theme, not a hue on the page. The screens
  still drop it, and the rest of the page keeps it.

## The v1 pages — one type ladder, and a legible smallest step (2026-10-20)

The chrome's small type carried ten sizes between 8px and 17px — 8, 9, 10,
10.4, 11, 12, 13, 14, 16 and 17 — most of them a pixel apart, and two of them
below the floor a label can be read at. The house measure tool named sixteen
runs of 9px on `/portfolio` alone. It is now four steps:

| step | size | the job |
|---|---|---|
| `--text-label` | 10px | the mono meta label — the house's smallest mark |
| `--text-meta` | 11px | small meta, links, CTAs, form fields |
| `--text-small` | 13px | the smallest step still read as text |
| `--text-body` | 15px | small body copy |

They live in one `@theme` block, so the `text-label` / `text-meta` /
`text-small` / `text-body` utilities reference the token rather than freezing
its value at build time. Every one of the 27 hardcoded small sizes in
`globals.css` and all 75 arbitrary Tailwind sizes in the v1 house files now
come from the ladder. Measured on the rendered pages: **the smallest chrome
type is 10px, and there is no sub-10px chrome text on any v1 page, at
1440×900 or 390×844.** The only text left below 10px is inside the product
artifacts — a mockup's own labels, which belong to the picture.

**The merge had to be taught.** tailwind-merge reads any `text-*` class it
does not recognise as a *colour*, so `text-meta` and `text-background` landed
in the same group and the earlier one was dropped: the size silently
disappeared from every element that also set a text colour, and the element
fell back to the browser's 16px. The contact form's submit button was one —
it said 16px where it said 11px. `src/lib/utils.ts` now extends the merge
with the four steps, and a test holds it there.

**The smallest step has to be legible.** The band that was left had run down
into the floor: the slide separators were at 30% of the foreground (2.12:1 on
white), the portfolio's feature tags at 45% (3.36:1), the footer's dim
labels at 40% of white on black (3.66:1), the hero's scroll marker at 50%
(3.98:1). All of them are now at 55–60% of the opposite colour, which clears
4.5:1 on a black ground and on a white one — the floors are written into the
tests, because a surface that inverts with the theme has to clear both.

The inverse ladder got the same treatment. The three inverse steps were 55%,
40% and 30% of the opposite colour, and the lower two failed AA on either
ground; they are now 65%, 60% and 55%, the same three steps the page's own
surface uses. The one thing allowed to go lower is the ghost numeral on
tic-tac-toe, and only because it says `aria-hidden` and repeats the heading
beside it.

References (with why):
- **Vignelli's Unigrid** — a system of very few steps, each with exactly one
  job, used without exception. Why: the ladder's four steps replace a dozen,
  and every one of them has a single job. A size that does two jobs is two
  sizes wearing one coat.
- **Jan Tschichold's "Die neue Typographie"** (1928) — hierarchy built from a
  scale rather than from decoration; the typographic architect sets the order
  of the page in type sizes before anything else is chosen. Why: the page's
  hierarchy is a ladder, and the sizes now say which thing outranks which.
- **WCAG 2.2 SC 1.4.3 and 1.4.11** — 4.5:1 for text, 3:1 for a meaningful
  graphic. Why: the smallest step is where the contract bites, and the
  floors are written down so the next pass does not have to rediscover them.

Craft move: **one mark, one weight.** The meta label is now a single pair —
10px at 62% of the foreground — and it is the same mark in the nav, on the
slides, in the portfolio's tags and in the footer. Before, the same label
appeared at four different sizes and four different opacities in four
different places, so the page's smallest type read as a set of near-misses
rather than as a register.

Catalog pick: **no library.** The ladder is four custom properties in the
stylesheet's own `@theme` block, and the utilities come from Tailwind's
existing `text-*` namespace. The one thing the pass had to reach for was
tailwind-merge's own configuration API — the merge had to be taught the four
steps, and that is the choice that made the difference.

Rules:
- The ladder is the only source of a small size. A size that is not on the
  ladder is a bug, in the stylesheet and in a Tailwind arbitrary value.
- The ladder is declared once, in `@theme`, so a utility and a rule can
  never disagree about what a step is.
- `cn()` has to know the four steps are sizes, not colours.
- No text below 55% of the opposite colour; no text below 60% of the
  theme's foreground.
- The shadcn floor in `src/components/ui/` and the `/v2` concept are their
  own contexts and are not on the ladder. The floor is the floor; `/v2` is
  a different design and will be cut over deliberately.

## The v1 pages — one neutral mount (2026-10-20)

The two screens are black and white. The ten product slides that follow the
hero were not: each one sat on its own pastel wash, and the result was a page
that read as three worlds — a black-and-white wave, ten coloured cards, and a
black-and-white body of water.

The washes carried a hue the studio's brand does not have. They ignored the
theme, they carried no information, and they were a per-project value, so
every product had to be re-tinted to keep the family feeling related. The rule
that replaces them is one line:

> **The page is monochrome; the product keeps its colours inside its own
> picture.**

The product's accent belongs to the product. It is the one thing on the page
that is allowed to be in colour, and it is allowed to be in colour because it
is inside the artifact — the amber table, the blue chart, the green node, the
purple MCP node. Outside that picture, the page is black, white, and the greys
between.

**The mount** is the sheet a product's picture is printed on. It is now one
token, `--mount`, defined once in `:root` at `oklch(0.92 0 0)` — a neutral
plate, painted at rgb(228, 228, 228) with zero chroma pixels in the margin
around every picture.

Three decisions sit behind that value:

- **It is not an alias of the grey scale.** The grey steps flip in the dark
  theme (`--grey-200` becomes a warm 0.18), so an alias would both invert the
  plate and give it the theme's hue. The plate sits on a black ground in both
  themes — measured: rgb(0, 0, 0) either side of the frame — so it must not
  move when the theme does. It is its own token for that reason.
- **It keeps the value the washes had.** The ten washes ran OKLCH lightness
  0.879 to 0.939, mean 0.918. 0.92 is the house's own `--grey-200` step, so
  the sheet is the lightness it already was and no product's picture changes
  contrast against it. The value was computed from the ten hexes, not chosen
  by eye.
- **It is a plate, not a card.** It has no radius, no shadow and no border.
  It is the paper, and the picture is printed on it.

**The marker** in the portfolio panel used to be a 3px chip in the project's
own colour. It is now a 1px line in the panel's own hairline vocabulary: an
inactive project paints at rgb(56, 56, 56), the project you are on at
rgb(231, 231, 231). It says where you are without spending a colour the
studio does not have.

References (with why):
- **Tufte's data-ink ratio** — ink that carries no information should not be
  printed. Why: the ten washes were decoration, and decoration is the one
  thing a monochrome page cannot afford. The rule that follows from it is
  where a colour may live: inside the picture, where it means something.
- **The press proof** — a proof pull on plain stock: the paper carries no
  colour of its own, the image carries all of it. Why: the mount is a sheet,
  not a card. One neutral plate for ten products, so the home reads as one
  printed artifact instead of a swatch book.
- **Experimental Jetset** (house catalogue) — identity systems where colour
  is a system with few members, each used with purpose. Why: this studio has
  no hue in its identity, so it does not invent one per product. The accent
  belongs to the product.

Craft move: **the marker joins the panel's hairline vocabulary.** The chip
was a second, louder pen in a panel that is otherwise drawn entirely in 1px
lines. Replacing it with a line of the same weight and the same family makes
"you are here" read as part of the drawing rather than as a badge bolted onto
it.

Catalog pick: **none needed.** The pass is a token and a stylesheet; the one
judgement in it — the plate's lightness — was settled by computing the ten
washes' OKLCH lightness and taking their mean, not by a tool's default.

Rules:
- The mount is `--mount` and only `--mount`. No per-project colour, no inline
  `backgroundColor` on a frame, no second plate.
- A product's colour lives inside its picture. If a colour appears outside
  the artifact's own frame, it is a bug.
- The plate does not invert with the theme, because it sits on a black ground
  in both themes.
- The marker is a hairline in the panel's vocabulary, not a colour chip.
- The plate is the paper: no radius, no shadow, no border, no gradient.

## Home hero + footer — a wave and a body of water (2026-10-20, superseded)

Superseded by "the wave crosses, and the water answers" above, which keeps
this section's print idiom — one model, two screens, one ink ceiling — and
replaces its single corner with the diagonal, its particle fluid with a body
of water that keeps its volume, and its pointer that stirs with a hand that
presses, pulls and strikes.

The landing hero and the closing footer carry two black-and-white screens,
and they are the same kind of thing: **a tone field, printed as marks.**

The hero prints a **wave** — a noise field, warped by a second noise field
and ridged, so the crests catch the light and the troughs stay dark. The
field is held to the top-right corner and falls away from it, so the page
keeps its composition (light in one corner, quiet everywhere else) while the
picture inside that light now moves.

The footer prints a **body of water** that sloshes. A body of water is not a
picture of water, it is a thing with mass, so the footer simulates one: a
PIC/FLIP particle fluid on the character's own lattice, and the ASCII picture
is the water itself rather than a caption of it. The surface of the water is
the picture — lit from above, fading with the depth beneath it, brightened
by the motion. The pointer stirs it.

| Panel | Screen | Lattice | Ink |
|---|---|---|---|
| hero | dots | 7 × 7 px | the hero's fixed white on black |
| footer | characters | the face's advance × 16 px | `--screen-ink` on `--screen-paper` |

Both screens obey one rule: **a mark's area is the share of its cell the
tone asks for**, and no mark on this page covers more than `INK_CEILING`
(0.2189) of its cell. The hero reaches that ceiling with a dot whose area is
graded to the tone; the footer reaches it with the heaviest character it is
allowed to print. Measured on the rendered page, the hero's darkest dot
covers 18.5% of its cell and the footer's heaviest character 20.3% — the
same weight of paper, two screen frequencies.

The other measure is hue. Counting the channels of the rendered page, the
hero is neutral to the bit (0 of 4.8M pixels carry a colour) and the
footer's panel is neutral too; the only channel difference left anywhere in
either screen is 1/255, which is the browser's own rounding on antialiased
edges. The dark theme's own paper is a warm off-white, and before the
screen tokens the footer printed it verbatim — a cream panel spread over
4.6M pixels, a difference of 5/255 that no eye would ever see and no
measurement would let pass.

The wordmark and the copy are untouched. Where the type meets the ink it
reverses out of it — the print idiom of type knocked out of a screened block.

References (with why):
- **newsprint halftone (45 lpi screen)** — a halftone is an ordered
  threshold with ink; printing the picture as marks makes the page read as a
  printed artifact rather than as an interface.
- **chafa / libcaca tone rendering** — the same continuous tone resolved on
  a coarse grid of characters, where the character carries the tone instead
  of a pixel.
- **Bencho Lab's ASCII wake** (vendored in `furma.bloxs-v2`) — the closest
  precedent for the coarse screen: a grid of numbers, and a number picks a
  character off a ramp, lightest to densest. That is the whole effect, and it
  is the model both screens here run on — a tone field, printed as marks.
  Its one idea that does not travel is the shimmer, where the live part of
  the field flickers between neighbouring characters the way a terminal
  redraws. Here the field is printed, not redrawn, so the ordered threshold
  is the point: a random mix would turn the depth ramp into noise.
- **Radium Coders' Evil Buttons `DitherButton`** (vendored in
  `furma.bloxs-v2`, Apache-2.0) — a proven canvas dither on a 4px grid; the
  fine screen inherits house craft instead of a tutorial.
- **React Bits Pro `Dither Wave` and `Liquid Ascii`** — the briefs for the
  two screens. The components in `src/components/dither-wave-tw.tsx` and
  `src/components/liquid-ascii-tw.tsx` carry their prop API verbatim, so the
  licensed files can replace them without the call site changing. The
  registry is configured in `components.json`; the key is a credential and
  never enters the tree (`launchctl setenv REACTBITS_LICENSE_KEY <key>`,
  then `npx shadcn@latest add @reactbits-starter/dither-wave-tw`).

Craft move: **each screen measures its own marks.** A rasterised dot does
not cover quite the area its radius asks for, and a canvas rasterises a
glyph about a third heavier than the DOM does — so the fine screen draws
each radius on a cell-sized canvas, reads it back and corrects it, and the
coarse screen measures its ladder of characters the same way. The ceiling is
shared; the measurement is local, because the medium that prints a mark is
the only thing that can say what it prints.

Rules:
- One model, two screens: hero = dots, footer = characters. No variant
  switch, no second design.
- No chroma, no gradient fills, no shadow depth.
- Reduced motion gets one still frame: the wave at rest, the water caught
  mid-slosh. Nothing may put either screen back in motion.
- The artwork is decorative — a real `<h1>` carries the name for assistive
  technology.
- The screens print in `--screen-paper` and `--screen-ink`, not in
  `--foreground` and `--background`. The page's tokens may carry a hue — the
  dark theme's paper is a warm off-white — and a screen that prints a token
  verbatim prints that hue with it, so a cream panel got into a black-and-
  white footer. The screen tokens keep the token's lightness and drop its
  hue, and a browser without relative colour syntax falls back to the token
  itself.
- The footer's canvas prints its panel in `--screen-paper` and its marks in
  `--screen-ink`, so the panel still inverts with the theme: the dark footer
  is a light sheet with dark type. The hero is painted black outright and
  keeps fixed white.
- A screen that is off the page stops: neither of them runs a loop the
  reader cannot see.

## Home hero + footer — one halftone plate, two screens (2026-10-19, superseded)

The landing hero and the closing footer carried one black-and-white
treatment: a single continuous-tone picture — a disc of light in the
top-right corner — printed twice, on a coarse screen of characters in the
hero and a fine screen of dots in the footer. The two screens were
calibrated by cell coverage, and the calibration was measured at both ends.

That treatment is superseded by the two screens above, which keep its
calibration and its knock-out, and give each panel a subject that moves.
The wordmark, the copy, the tokens and the reserve model are unchanged.
