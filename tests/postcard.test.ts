import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const home = read("src/components/home/PlasticHome.tsx");
const traveller = read("src/components/home/InkTraveller.tsx");

test("the envelope leaves and the postcard comes back only after the provider confirmed", () => {
  const submit = home.slice(home.indexOf("async function handleSubmit"));
  const refused = submit.indexOf("if (!result.success)");
  const posted = submit.indexOf("setPosted(true)");
  const flown = submit.indexOf("ENVELOPE_FLIGHT");
  const sent = submit.indexOf('setStatus("sent")');
  assert.ok(refused > 0 && refused < posted && posted < flown && flown < sent);
  assert.match(home, /status === "sent" \? \(\s*<Postcard \/>/);
});

test("the letter's object is the chosen product, and always the envelope when it is sent", () => {
  assert.match(home, /figure: post !== "open" \|\| interest === "all" \? "letter" : interest/);
});

test("the envelope finds its place while the panel is still moving", () => {
  const stand = traveller.slice(
    traveller.indexOf("function standIn"),
    traveller.indexOf("function seatOf"),
  );
  assert.doesNotMatch(stand, /getBoundingClientRect/);
  assert.match(stand, /scrollTop/);
  assert.match(traveller, /addEventListener\("scroll", settle/);
});

test("a direct link to Contact waits for the panel to open before it takes focus", () => {
  const wait = home.slice(home.indexOf("function focusOnceOpen"));
  assert.ok(wait.indexOf('closest("[inert]")') < wait.indexOf(".focus("));
  assert.match(home, /focusOnceOpen\(messageField\)/);
});
