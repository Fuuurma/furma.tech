# Design notes

Why the rules in [DESIGN.md](DESIGN.md) hold, and what was tried and rejected.
Read the matching section before you reopen one. DESIGN.md wins on any conflict.
When a decision changes, edit its section; do not append a new one.

## Type

- **Every letter has to finish.** The sans is Instrument Sans. Syne was dropped
  because its `g` has a cut descender by design and read as a rendering bug.
- **Fonts are committed** under `src/app/fonts/` and loaded with
  `next/font/local`. The merge gate has no network, so a build-time fetch fails.
- **Four small sizes, each with one job:** `--text-label` for mono labels,
  `--text-meta` for links and fields, `--text-small` for the smallest text that
  is read, `--text-body` for small copy. They sit in a plain `@theme` block so the
  utilities reference the token.
- **`tailwind-merge` must know the ladder.** It takes an unknown `text-*` class
  for a colour and silently drops the size. `src/lib/utils.ts` teaches it.
- **Dim text has to clear 4.5:1 on paper and on ink**, because plates invert with
  the theme. That is where the 55% and 60% floors come from.

## Colour and theme

- **A state is a word, never a colour.** Green and amber status tags repeated
  what the word beside them said. `tests/monochrome-chrome.test.ts` fails on a
  colour literal in the chrome.
- **Painted plates read their own tokens, declared on `:root`.** The canvas
  resolves a colour through a probe element in the body, so a token scoped to the
  plate falls back to black.
- **The theme switch shows both states by name.** One icon for "the other theme"
  reads backwards half the time.

- **The theme change is one sheet of dots** (`src/lib/theme-turn.ts`). The old ink
  becomes the new paper, so the sheet keeps its colour while the page changes
  under it. Reading the new paper too early flashed the whole screen.

## The screens: wave, water and ink

- **One printing rule.** A mark's area is the share of its cell that the tone asks
  for, never above `INK_CEILING`. Everything goes through it, including what the
  reader's hand writes. That is why interaction looks printed and not lit.
- **Type thins the ink; it never clears a rectangle.** A clean hole reads as a
  black box. `screenReserve` falls to `RESERVE_FLOOR` and eases back over a wide
  margin. Use one reserve per block of type, not one per element.
- **If type stops reading, fix the ink around it.** Do not put a surface under it.
  Glass was tried: over a black field it has nothing to refract and looks like a
  card.
- **Cost.** The reserve is worked out into a map when the type is read, not for
  every cell on every frame. An untouched screen prints at 30 frames a second.
- **Gestures.** Hover leaves a wake, drag a stroke, hold a growing form, release a
  shape. A press that starts on a link belongs to the link. Touch draws sideways
  and scrolls vertically.

## The opening

- **The name, a small step under it, and two ways in.** A project beside the name
  brought five pieces of furniture with it and pushed the name off centre.
- **The wave is the scroll cue.** After five idle seconds a swell crosses the
  plate. A label would be a sentence about the page.
- **The tour's frame is `overflow-clip`.** `overflow-hidden` still scrolls when
  something inside takes focus, and the whole page slid out of place.

## The index

- **One word, centred.** It says the kinds of work in turn and takes the name of
  the object being touched. Lists, buttons and counts on this panel each competed
  with it.
- **A value that changes on a timer sizes its slot from its longest form**, so the
  centred word does not shift. Do not mask the roll: large type has ink outside
  its line box.
- **The word never appears, it regroups.** Its dots drift from one word to the next
  (`src/lib/ink-word.ts`) and turn into type once they rest. A rise-and-fade in
  0.4s felt like a jump scare (Furma, 2027-01-02). It changes every 5.6s, waits
  190ms before following a hover, and keeps the name 900ms after.
- **The wave keeps one clearing behind the word.** A clearing cut to each word
  jumped with it.
- **The moving word is decoration.** The same words are readable once as text.
- **Products are objects in the wave's own dots, not cards.** Furma called the
  cards horrible. `src/lib/ink-figures.ts` holds the shapes. Each is a button with
  its name always visible. Furma chose the robot, the card and the bricks.
- **On dark, the lit faces carry the ink**, because there ink is light.
- **A pointer that has not moved chooses nothing**, so arriving does not open
  whatever sits under the cursor.
- **A hover used to move everything**: the wave bent, every object turned, eight
  shrank and the word rolled. It read as the page restarting (Furma, 2027-01-02).
- **An object is at most 300px.** Cost follows its area.

## The travelling object

- **Shapes are distances, so two products can be mixed.** `src/lib/ink-traveller.ts`
  blends both distances. The seven films Furma picked share this idea: one thing
  stays on screen and changes its job.
- **One canvas lies over every panel.** An object inside a panel would leave with it.
- **Each panel only marks the place** with `data-ink-stand`. A stand under 40px means
  no object, and it scatters away.
- **Empty 4x4 blocks are skipped with one wide ray**, which cut the cost at rest by
  about a third. The test proves that no dot is lost.
- **A page travels with the View Transitions API** (`TravelLink`). Scroll returns to
  the top before the new page is photographed; otherwise the picture shows its foot.

## Pictures

- **The screen runs off the page, without a frame.** Nine small screenshots in
  grey mounts dropped the site's material for most of the tour (2027-01-02).
- **It prints with the 2080px masters in `public/peek`.** The 1040px files blur at
  this size.
- **Colour dots are cut from a copy at the shown size.** A canvas pattern uses the
  file's real pixels while `naturalWidth` is corrected by `srcset`, so the print
  appeared zoomed in and then jumped.
- **Product pictures cannot be dragged.**
- **A dot needs a radius over 0.71 of its cell to close the sheet**, so colour dots
  grow to 0.75 and the real image takes over without a jump.
- **No type over a picture.** An overlay layout was removed for it.
- **The list's rules run the width of the screen**, so the list is the page and
  not a panel floating in it.

## Touch and small screens

- **What hover shows, touch shows without asking.** Each row of the list carries a
  still picture on `(hover: none)`.
- **44px on a coarse pointer, and 16px in a form field.** iOS zooms the page for
  anything smaller.
- **A picture that shares space with type moves out of its way on a phone.** It
  does not shrink in the same place.
- **`grid-cols-12` with a wide gap overflows a phone**: eleven gaps alone take
  352px. Start the gap at `md:` (`tests/phone-grids.test.ts`).
- **Measure overflow against the device's width**, not the page's. An emulator
  widens the page first and then reports that it fits.

## The contact letter

- **The page is the letter.** A form beside a heading was disliked. A bordered
  postcard was better, but it was the only box on the tour and made the envelope
  a small stamp; Furma wanted the big envelope back, informal words and a page that
  belongs to the site (2027-01-02). The reader now finishes "Hey Furma, … I'm …"
- **The topics were a dropdown.** Its list was not a scroll region, so the wheel
  moved the tour to the footer. Ten short names fit in two lines and need no menu.
- **No ink at all behind the letter** (`data-screen-reserve="clear"`). At the usual
  floor the dots ran through the small text. The edge stays soft, so no box shows.
- **The envelope's place is read from layout, not from the screen**, so the panel
  can slide and scroll without losing it.
- **The effect that reads `location.hash` on mount runs before any that writes
  it.** Otherwise `/#contact` opens the hero.

## The catalogue

- **A product is listed while someone works on it.** Paused is for us to know; the
  page leaves it out. `ARCHIVED_PROJECTS` keeps old links working.
- **A live link is a promise that a stranger can open it.** With no live product
  there is no door, not a disabled one.
- **"Beta" means playable and changing.**

## The footer

- **It was drawn in characters** on cream paper, under a grid of labelled links.
  Furma liked the view but it was the one picture not made of the site's dots
  (2027-01-02). It is now `src/lib/shore.ts`, printed by `ShoreScene`.
- **Two real views of Sitges.** Night looks from La Ribera and day from Sant
  Sebastià, so the church's towers change sides. Someone from there would check. A
  change to one tower is a change to both views (`src/lib/sitges.ts`).
- **Drawn from photographs.** From the front: the clock tower with its iron
  belfry, the wavy façade, the octagonal tower with a statue on top, palms before
  the wall. From behind: the town stacked on the rock, the Maricel tower and palace
  to the right of the church. The far view draws the church larger than it is, so
  it stays the thing you recognise.
- **More ink than the other screens** (`DEPTH`). The ceiling protects type printed
  over ink, and here every word has its own clearing. At the normal ceiling the town
  was one grey slab.
- **The easter eggs:** the bell rings, and the third ring brings the fireworks of
  the Festa Major. The third splash brings dolphins. Stars link near the hand.
  Windows switch. Boats can be pulled or blown. There is no sound.
- **Only changed dots are drawn.** Each frame compares every cell with the last
  printed level, so a full panel costs about 3 ms to work out.
- **Words clear the ink letter by letter** (`src/lib/type-clearing.ts`). The letters
  are drawn on a hidden sheet and the ink fades in by distance from them. A box per
  line read well but left the words on a blank patch beside the picture. Gaps between
  small words are cleared too, or stray dots read as colons.
- **Day is the Sant Sebastià beach** (`src/lib/beach.ts`). Night was the stronger view
  because it had more in it. Sand takes drawings and the waves erase them, a tap throws
  the ball for the dog, parasols fold, the kite can be flown. A phone gets a smaller
  cast: with the full one the figures were unreadable.
- **Gulls land on the headline** at either time of day and leave when the hand comes near.
- **The sun and the bell are also keyboard buttons**, visible on focus.

## The opening

- **The name is the picture.** Before, a wave in two corners left the name on a blank
  patch, and it was the only screen with nothing to touch.
- **Solid letters on a dotted sea.** Dotted letters were lost in the swell.
- **No horizon.** A skyline left an empty band above it and repeated the footer.
- **The sea starts at a calm moment** (`CALM` in `src/lib/swell.ts`). Reduced motion and
  the share card show that frame, and at a steep one the letters touch.

## The share card

`public/og.png` is a picture of the real hero, 1200×630 and under 600,000 bytes.
To make it again when the hero changes:

1. `pnpm build && pnpm start`.
2. In headless Chromium open http://127.0.0.1:3080 at 1200×630, scale 1, with
   reduced motion on and `furma-theme=dark` in localStorage.
3. Hide every `.plastic-entry-theme` and `.plastic-entry-foot` with `display: none`.
4. Save the screenshot and pin its sha256 in `tests/share-image.test.ts`.

The `/og` route makes the cards for single titles.
