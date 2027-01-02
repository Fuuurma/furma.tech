# furma.tech: product spec

Intent only. [DESIGN.md](DESIGN.md) owns the look, and `src/lib/home-projects.ts`
owns what is advertised.

## 1. Target user

Someone who followed a link and has never heard of these products. They give the
page a minute. The site does not sell building work to clients.

## 2. Core value

A showcase of Furma's own products. Each has a page that is a sneak peek, not a
full landing page: one idea, in motion, that makes them want to open the real
thing. It says plainly when the product is not public yet, and links it when it is.

- Open today: Tic-Tac-Toe (`tic-tac-toe`, tic-tac-toe-1ou.pages.dev), Gambit
  Deck (`gambit-deck`, gambit-deck.pages.dev), QArt
  (`qart`, qart.sergiformatjer1999.workers.dev) and Puta Renfe (`putarenfe`,
  puta-renfe.sergiformatjer1999.workers.dev)
- In development: Burned (`burned`), Benxer (`benxer`), Triail (`triail`),
  LinkUp (`linkup`)
- Prototype: Bloxs (`bloxs`)

## 3. Key journeys

1. **Arrive.** `/` says who this is in one line and leads to the products.
2. **Meet a product.** Play with its peek in under a minute, then open the live
   product if there is one.
3. **Write.** `/#contact` is a short contact form. It claims delivery only on a
   receipt, and never loses their words.
4. **Pass it on.** Send someone the link to one product.

## 4. UX bar

A quiet, monochrome editorial page. One public home; `/v2` stays a concept. It
reads well on a phone, and everything works without motion.

## 5. Simplify before add

- There is no `/portfolio` list. The landing and one page per project are the site;
  `/portfolio` redirects to `/#projects`. Do not bring a second list back.
- The nine products are the content. A new widget must make a stranger more likely
  to open a product or to write; otherwise leave it out.
- No link that does not open, no invented number, no advertised paused work.
  Archived projects keep their pages but leave the catalogue and the sitemap.
