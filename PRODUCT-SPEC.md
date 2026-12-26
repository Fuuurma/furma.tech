# PRODUCT-SPEC.md — furma.tech

The planning contract for this site: audience, value, journeys and design
bar, written once so a planning pass reads this instead of re-deriving the
product from DESIGN.md's change history. DESIGN.md stays the authority on
the visual contract; `src/lib/home-projects.ts` (`HOME_PROJECTS`) stays the
authority on what is advertised — `tests/product-spec.test.ts` holds this
file to that catalogue.

## 1. Target user

Prospective clients of a bootstrapped Estonian software studio — an OÜ, 0%
VC, profitable before flashy, "build software that works". They are hiring
proof, not promises: the studio's own products are the evidence, and the
site's job is to get a stranger to open them and then to write.

## 2. Core value

Proof the studio ships working software. Every advertised product is real
enough to inspect, and each is evidenced from its own project record — the
`/portfolio/[project]` case page, plus the live deployment where a stranger
can open it today.

- Playable betas: Tic-Tac-Toe (`tic-tac-toe`, tic-tac-toe-1ou.pages.dev)
  and Gambit Deck (`gambit-deck`, gambit-deck.pages.dev).
- In development: Pond (`pond`), QArt (`qart`), Renfe (`putarenfe`).
- Prototype: Bloxs (`bloxs`).

## 3. Key journeys

- **Entry** — `/` opens on one centred line: the studio's name, "Digital
  studio" beneath it, and the two ways in at the foot of the plate — See
  projects (the tour) and Contact (the form).
- **Work** — the contents index states what the studio builds, project
  slides carry each product's plate, `/portfolio` lists the catalogue, and
  `/portfolio/[project]` is the case page. `/portfolio#examples` offers six
  local examples in catalogue order — Tic-Tac-Toe, Gambit Deck, Pond, QArt,
  Bloxs and Renfe — and each case page continues to the next, with Renfe
  returning to that index. The examples are not live products and persist
  nothing. If a stranger can open the product, the page's action opens it. The `/portfolio` fit check starts from the visitor's need and names one first proof; the recommendation also mounts that product's example inline on `/portfolio` so the visitor can finish the try without leaving the page. When the job is none of the six, it hands the named need to the commissioning brief, framed by the closest proof.
  On the Tic-Tac-Toe case page, one prepared fourth move lets a visitor
  feel the vanish rule locally before opening the live beta, with a full
  pass-and-play game below it. On the Gambit
  Deck case page, one local example lets a visitor draw a card and play
  the one chess move it allows; the live beta below is the full game. On
  the Pond case page, one local example lets a visitor save a sample note,
  read it in the library, move it between days and download the plan as a
  calendar file, and a visitor can capture their own note, find it by searching the library, and give it a day; the example is illustrative and does not persist. On the
  QArt case page, one local print-size check takes real module counts and
  widths, does the arithmetic against the scannability bar and copies a
  sizing note for the printer — arithmetic only, with no decode claim. On
  the Bloxs case page, one illustrative sample lets a visitor inspect a
  piece's provenance record; nothing is saved. On the Renfe case page, one
  local arrival check compares a scheduled and an observed time, then
  withdraws the observation to show why the delay becomes unknown, and a visitor can check their own scheduled and observed times for the honest delay verdict; that verdict can be carried into the editable studio letter. It uses
  no live feed, makes no service claim and persists nothing. Where an example earns it, the case page offers a take-home artifact — a handout, a rule sheet, a piece source — so the rule outlives the tab. The ticked `/portfolio` shortlist is kept browser-locally and can be sent as one link that reopens the same picks; nothing about it is stored on Furma's side. A ticked shortlist can seed one editable letter in `/#contact` listing the ticked products in catalogue order, removable without touching the visitor's own words. A visitor can carry their own verdicts (Renfe budget, Pond note/day, QArt label, Gambit note, ticked picks) as one link that reopens side-by-side on /portfolio and seeds the studio letter; it persists nothing besides the URL and makes no live-feed or pricing claim.
- **Contact** — `/#contact` is the letter form; success is claimed only on
  the provider's receipt, never before. If delivery fails, the latest letter
  — with later edits and the current topic — can be sent by email or copied
  as plain text, without a retry or a delivery claim; a copy is acknowledged
  only when it completes, and a second copy cannot overlap the first. The
  writing-about line lets the visitor switch or clear the topic in place
  without retyping the letter. A commissioning brief builder lets a visitor turn the job they are hiring for, in their own words and framed by the closest proof, into an editable letter. A longer brief can be pasted into the picker beside the goal: the source stays in this tab, and only the passages the visitor ticks enter the letter.
- **Films** — `/showcase` plays the recorded product films.
- **Privacy** — `/privacy` states what the site collects.

## 4. UX bar

The DESIGN.md hard contract in brief: quiet mono editorial (Instrument
Sans / Cormorant / JetBrains Mono, B/W). One home direction on `/`; `/v2`
is an alternate concept, not the public face, and each work row there carries a try door to that product's tryable example. Monochrome chrome — colour
lives only inside a product's own picture. All chrome type comes from the
four-step ladder (`--text-label`, `--text-meta`, `--text-small`,
`--text-body`). Reduced motion is honoured wherever motion exists.

## 5. Simplify before add

No dual public identity; no door that does not open (no live link, no Play button); no invented numbers or claims; no advertised paused work — archived projects keep their pages but leave the catalogue, the footers and the sitemap.
