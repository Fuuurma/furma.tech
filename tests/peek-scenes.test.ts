import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PICTURES,
  currentPaintPicture,
  initialPaintLayers,
} from "../src/lib/paint-scene.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const styles = read("src/components/peek/peek.css");

test("the QArt scene opens on a credited painted working code", () => {
  const scene = read("src/components/peek/scenes/PaintScene.tsx");

  assert.deepEqual(PICTURES, [
    { id: "fuji", title: "South Wind, Clear Sky", artist: "Hokusai" },
    {
      id: "shower",
      title: "Sudden Shower over Shin-Ōhashi Bridge",
      artist: "Hiroshige",
    },
    { id: "adeline", title: "Adeline Ravoux", artist: "Van Gogh" },
  ]);

  const opening = currentPaintPicture(initialPaintLayers());
  assert.equal(opening.id, "fuji");
  assert.equal(
    PICTURES.filter((picture) => picture.id === opening.id).length,
    1,
    "one choice is pressed when the scene opens",
  );

  assert.ok(
    scene.includes('from "@/lib/paint-scene"'),
    "the scene takes its pictures and transitions from the lib",
  );
  assert.ok(
    scene.includes(
      "aria-label={`Working QR code drawn into ${current.title} by ${current.artist}. It opens github.com/Fuuurma.`}",
    ),
    "the code announces the open painting and where it leads",
  );
  assert.ok(
    scene.includes("aria-label={`${picture.title}, ${picture.artist}`}"),
    "each choice is labelled with its credit",
  );
  assert.ok(scene.includes("aria-pressed={current.id === picture.id}"));
  assert.ok(scene.includes("PICTURES.map((picture)"));
  assert.ok(scene.includes("src={`/peek/qart-${id}.webp`}"));
  assert.ok(scene.includes("src={`/peek/thumb-${picture.id}.webp`}"));
  assert.ok(scene.includes('clipPath: "circle(75% at 50% 50%)"'));
  assert.doesNotMatch(scene, /qart-plain/);
});

test("the QArt peek lets a phone take the painting it cannot scan", () => {
  const scene = read("src/components/peek/scenes/PaintScene.tsx");

  assert.equal(
    currentPaintPicture(initialPaintLayers()).id,
    "fuji",
    "the take block opens on the first painting",
  );
  const save = scene.match(/<a[^>]*className="paint__save"[^>]*>/)?.[0] ?? "";
  assert.ok(save, "the take block carries a save link");
  assert.ok(
    save.includes("href={`/peek/qart-${current.id}.webp`}"),
    "the download follows the chosen painting",
  );
  assert.match(save, /\bdownload\b/);
  assert.ok(scene.includes("Save painting"));

  assert.ok(scene.includes("Point your phone at it. It works."));
  assert.ok(
    scene.includes("This phone cannot scan its own screen"),
    "the phone instruction names the real limit",
  );
  assert.match(scene, /or open the\s+studio/);

  const mobileStart = styles.indexOf("@media (max-width: 860px)");
  const mobileEnd = styles.indexOf("@media (max-height:");
  const mobile = styles.slice(mobileStart, mobileEnd);
  assert.match(mobile, /\.paint__scan\s*\{[^}]*display:\s*none/);
  assert.match(mobile, /\.paint__take\s*\{[^}]*display:\s*flex/);

  const base = styles.slice(0, mobileStart);
  assert.match(base, /\.paint__take\s*\{[^}]*display:\s*none/);
});

