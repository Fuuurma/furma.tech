# DESIGN.md — furma.tech

> Hard contract for every page except `/v2`, which has
> [its own notes](DESIGN-V2.md).

## Direction

**Quiet mono editorial (v1 public home)** — Instrument Sans / Cormorant /
JetBrains Mono, B/W. `/v2` Workshop (cream + orange) is an alternate concept,
not the default public face until a deliberate cutover.

### References
- gionatannese.com — nerdy details, restraint
- Experimental Jetset — identity systems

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
- The index runs on its own clock. The wave, the changing word and the objects'
  random turns ignore the hand; touching an object moves that object only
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
- A project's screen is large, whole (520:340) and runs off one edge of the
  page. No frame, no mount. It prints itself from dots into colour once, and
  the hand turns it back into dots for a moment
- One object crosses the whole tour. It leaves its seat on the index, melts
  into the next product at each step, and is the envelope at Contact. It is
  never two objects fading past each other
- Contact is the letter itself, written on the water in the site's large type,
  with the envelope big beside it. No card, no boxes, no form beside a heading
- What the letter is about is a row of visible words, never a dropdown. Choosing
  a product melts the envelope into its object
- The envelope leaves only when the provider has confirmed the message. Then a
  postcard from Sitges comes back
- Contact speaks as one person, informally: "Hey Furma," and "Got it!"
- While a menu is open, or over a list that scrolls, the wheel never moves the
  tour
- Going to a product page carries the name, and the Next block grows into the
  page it opens. Only these two travel; everything else crossfades
- Changing the theme pours ink out of the switch until the sheet is full, then
  opens it on the new theme. Light drains back into the switch. Under 1.5s
- There is no page that collects the products' demos or films. Each product
  shows itself on its own page (Furma, 2027-01-02)
- Motion never holds a page back: an arrival ends within 1.5s, input works
  during it, and reduced motion shows the finished page at once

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

The first viewport is one centred line on the wave: the studio's name alone,
with no line under it (Furma, 2027-01-02), and the two ways in at the foot of the plate — See projects
and Contact, right aligned over a hairline. No project shares the opening; the
work begins one section later, in the index. The wave stays the
picture, and the swell still waits for an idle reader. The entry is a scroll
region, so a swipe that begins inside it scrolls the entry instead of advancing
the tour. V1 motion reads media preference through the SSR-safe hook so server
markup and the first client render agree.

### Why

The reasoning, measurements and rejected attempts behind these rules are in
[DESIGN-NOTES.md](DESIGN-NOTES.md). Read the matching section before
reopening one.
