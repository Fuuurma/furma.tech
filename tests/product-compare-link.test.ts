import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";
import {
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
} from "../src/lib/home-projects.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("./") && !/\.[a-zA-Z]+$/.test(specifier)) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const {
  COMPARE_HASH_PREFIX,
  encodeCompareHash,
  decodeCompareHash,
  compareLetterHref,
} = await import("../src/lib/product-compare-link.ts");
const { shortlistLetterHref } = await import(
  "../src/lib/try-shortlist-letter.ts"
);
const { COMPARE_LIMIT } = await import("../src/lib/product-compare.ts");

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

const componentSource = read("src/components/portfolio/ProductCompare.tsx");
const ADVERTISED = HOME_PROJECTS.map((project) => project.id);
const ARCHIVED = ARCHIVED_PROJECTS.map((project) => project.id);

test("the hash prefix is the compare fragment", () => {
  assert.equal(COMPARE_HASH_PREFIX, "#compare=");
  assert.equal(COMPARE_LIMIT, 3);
});

test("encode and decode round-trip one, two and three picks", () => {
  for (const count of [1, 2, 3]) {
    const ids = ADVERTISED.slice(0, count);
    const encoded = encodeCompareHash(ids);
    assert.equal(encoded, `#compare=${ids.map(encodeURIComponent).join(",")}`);
    assert.deepEqual(decodeCompareHash(encoded!), ids);
  }
  const spread = [ADVERTISED[0], ADVERTISED[3], ADVERTISED[5]];
  assert.deepEqual(decodeCompareHash(encodeCompareHash(spread)!), spread);
});

test("encoding normalizes to catalogue order and deduplicates", () => {
  assert.equal(
    encodeCompareHash([ADVERTISED[2], ADVERTISED[0], ADVERTISED[2]]),
    `#compare=${ADVERTISED[0]},${ADVERTISED[2]}`,
  );
  assert.deepEqual(
    decodeCompareHash(`#compare=${ADVERTISED[2]},${ADVERTISED[0]}`),
    [ADVERTISED[0], ADVERTISED[2]],
  );
  assert.deepEqual(decodeCompareHash(`#compare=${ADVERTISED[1]},${ADVERTISED[1]}`), [
    ADVERTISED[1],
  ]);
  assert.deepEqual(
    decodeCompareHash(
      `https://example.test/portfolio#compare=${ADVERTISED[4]},${ADVERTISED[1]}`,
    ),
    [ADVERTISED[1], ADVERTISED[4]],
  );
});

test("more than the compare limit is rejected on both sides", () => {
  const four = ADVERTISED.slice(0, COMPARE_LIMIT + 1);
  assert.equal(encodeCompareHash(four), null);
  assert.equal(encodeCompareHash([...four].reverse()), null);
  assert.equal(
    decodeCompareHash(`#compare=${four.join(",")}`),
    null,
  );
  assert.equal(compareLetterHref(four), null);
});

test("empty selections encode to nothing wherever they arrive", () => {
  assert.equal(encodeCompareHash([]), null);
  assert.equal(compareLetterHref([]), null);
  assert.equal(decodeCompareHash(""), null);
  assert.equal(decodeCompareHash("#compare="), null);
});

test("unknown and archived ids are rejected, never dropped quietly", () => {
  assert.equal(encodeCompareHash(["bogus"]), null);
  assert.equal(encodeCompareHash([ADVERTISED[0], "bogus"]), null);
  assert.equal(decodeCompareHash("#compare=bogus"), null);
  assert.equal(
    decodeCompareHash(`#compare=${ADVERTISED[0]},bogus`),
    null,
  );
  for (const archived of ARCHIVED) {
    assert.equal(encodeCompareHash([archived]), null);
    assert.equal(decodeCompareHash(`#compare=${archived}`), null);
    assert.equal(compareLetterHref([archived]), null);
  }
  assert.equal(decodeCompareHash("#compare=POND"), null);
});

test("malformed hashes decode to null", () => {
  const malformed = [
    "#shortlist=pond",
    "#compare",
    "compare=pond",
    "#compare=pond,,qart",
    "#compare=pond,",
    "#compare=,pond",
    "#compare=pond qart",
    "#compare=pond;qart",
    "#compare=pond&x=1",
    "#compare=pond#frag",
    "#compare=%ZZ",
    "#compare=%20",
    "#compare=pond,%",
    `#compare=${"p".repeat(300)}`,
  ];
  for (const hash of malformed) {
    assert.equal(decodeCompareHash(hash), null, `${hash} must not decode`);
  }
  for (const notString of [null, undefined, 42, [ADVERTISED[0]]]) {
    assert.equal(
      decodeCompareHash(notString as unknown as string),
      null,
    );
  }
});

test("compareLetterHref seeds the studio letter for one, two and three picks", () => {
  const [first, second, third] = ADVERTISED;
  assert.equal(
    compareLetterHref([first]),
    `/#contact?interest=${first}&shortlist=${first}`,
  );
  assert.equal(
    compareLetterHref([second, first]),
    `/#contact?interest=all&shortlist=${first},${second}`,
  );
  assert.equal(
    compareLetterHref([third, first, second]),
    `/#contact?interest=all&shortlist=${first},${second},${third}`,
  );
  for (const ids of [[first], [first, second], [first, second, third]]) {
    assert.equal(compareLetterHref(ids), shortlistLetterHref(ids));
  }
  assert.equal(compareLetterHref(["bogus"]), null);
  assert.equal(compareLetterHref([ADVERTISED[0], "bogus"]), null);
});

test("ProductCompare wires the hash, the copy handoff and the letter door", () => {
  assert.match(componentSource, /decodeCompareHash\(window\.location\.hash\)/);
  assert.match(componentSource, /createTryLinkCopyHandoff/);
  assert.match(componentSource, /compareLetterHref\(selected\)/);
  assert.match(componentSource, /Copy comparison link/);
  assert.match(componentSource, /Write about \$\{singleRow\.name\}/);
  assert.match(componentSource, /Write about these \$\{selected\.length\} products/);
  assert.match(componentSource, /aria-live="polite"/);
  assert.match(componentSource, /readOnly/);
  assert.match(componentSource, /selected\.length > 0/);
  assert.match(componentSource, /href=\{COMPARE_CONTACT_HREF\}/);
  assert.doesNotMatch(componentSource, /trackEvent/);
});
