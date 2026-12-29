import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { HOME_PROJECTS, ARCHIVED_PROJECTS } from "../src/lib/home-projects.ts";
import {
  buildProductJsonLd,
  buildStudioJsonLd,
  serializeJsonLd,
} from "../src/lib/structured-data.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const BASE = "https://furma.tech";

function collectKeys(value: unknown, keys: Set<string> = new Set()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, keys);
    return keys;
  }
  if (value && typeof value === "object") {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      keys.add(key);
      collectKeys(nested, keys);
    }
  }
  return keys;
}

function graphNodes(graph: unknown): Record<string, unknown>[] {
  assert.ok(graph && typeof graph === "object");
  const nodes = (graph as { "@graph"?: unknown })["@graph"];
  assert.ok(Array.isArray(nodes));
  return nodes as Record<string, unknown>[];
}

test("graph includes Organization, WebSite, and ItemList", () => {
  const nodes = graphNodes(buildStudioJsonLd(BASE));
  const types = nodes.map((node) => node["@type"]);
  assert.deepEqual(types, ["Organization", "WebSite", "ItemList"]);

  const org = nodes[0];
  assert.equal(org["@id"], "https://furma.tech/#org");
  assert.equal(org.name, "Furma.tech OÜ");
  assert.equal(org.url, "https://furma.tech");
  assert.equal(org.logo, "https://furma.tech/logo.svg");
  assert.equal(typeof org.description, "string");
  assert.ok((org.description as string).length > 0);

  const site = nodes[1];
  assert.equal(site["@id"], "https://furma.tech/#site");
  assert.equal(site.url, "https://furma.tech");
  assert.equal(site.name, "Furma.tech");
  assert.deepEqual(site.publisher, { "@id": "https://furma.tech/#org" });

  const list = nodes[2];
  assert.equal(list["@id"], "https://furma.tech/#products");
  assert.equal(list.numberOfItems, HOME_PROJECTS.length);
});

test("ItemList contains every HOME_PROJECTS entry in order with matching fields", () => {
  const nodes = graphNodes(buildStudioJsonLd(BASE));
  const list = nodes.find((node) => node["@type"] === "ItemList");
  assert.ok(list);
  const items = list.itemListElement as Record<string, unknown>[];
  assert.equal(items.length, HOME_PROJECTS.length);

  items.forEach((entry, index) => {
    const project = HOME_PROJECTS[index];
    assert.equal(entry["@type"], "ListItem");
    assert.equal(entry.position, index + 1);

    const app = entry.item as Record<string, unknown>;
    assert.equal(app["@type"], "SoftwareApplication");
    assert.equal(app.name, project.name);
    assert.equal(app.description, project.description);
    assert.equal(app.applicationCategory, project.category);
    assert.equal(app.url, `https://furma.tech${project.href}`);
    assert.deepEqual(app.creator, { "@id": "https://furma.tech/#org" });
  });
});

test("archived projects never appear in structured data", () => {
  const serialized = serializeJsonLd(buildStudioJsonLd(BASE));
  for (const project of ARCHIVED_PROJECTS) {
    assert.ok(!serialized.includes(project.name), project.name);
    assert.ok(!serialized.includes(project.href), project.href);
  }
});

test("sameAs is present only for projects with a live URL", () => {
  const nodes = graphNodes(buildStudioJsonLd(BASE));
  const list = nodes.find((node) => node["@type"] === "ItemList") as Record<string, unknown>;
  const items = list.itemListElement as Record<string, unknown>[];

  items.forEach((entry, index) => {
    const project = HOME_PROJECTS[index];
    const app = entry.item as Record<string, unknown>;
    if (project.live) {
      assert.equal(app.sameAs, project.live);
    } else {
      assert.equal(Object.hasOwn(app, "sameAs"), false, project.name);
    }
  });

  const withSameAs = items
    .map((entry) => (entry.item as Record<string, unknown>).name)
    .filter((_, index) => HOME_PROJECTS[index].live);
  assert.deepEqual(withSameAs, [
    "Tic-Tac-Toe",
    "Gambit Deck",
    "QArt",
    "Puta Renfe",
  ]);
});

test("structured data contains no fabricated commercial or rating fields", () => {
  const keys = collectKeys(buildStudioJsonLd(BASE));
  for (const forbidden of ["aggregateRating", "review", "offers", "price"]) {
    assert.equal(keys.has(forbidden), false, forbidden);
  }
});

test("serializeJsonLd escapes script-breaking characters", () => {
  const serialized = serializeJsonLd({
    amp: "a&b",
    lt: "a<b",
    gt: "a>b",
    combo: "</script><script>alert('x')&go",
  });

  assert.ok(!serialized.includes("<"));
  assert.ok(!serialized.includes(">"));
  assert.ok(!serialized.includes("&"));
  assert.ok(serialized.includes("\\u0026"));
  assert.ok(serialized.includes("\\u003c"));
  assert.ok(serialized.includes("\\u003e"));
});

test("layout builds JSON-LD through the structured-data module", () => {
  const layout = read(
    "src/app/layout.tsx",
  );
  assert.match(
    layout,
    /import\s*\{[^}]*\bbuildStudioJsonLd\b[^}]*\bserializeJsonLd\b[^}]*\}\s*from\s*["']@\/lib\/structured-data["']/,
  );
  assert.match(layout, /serializeJsonLd\(buildStudioJsonLd\(configuredOrigin\)\)/);
});

test("buildProductJsonLd carries catalogue fields for every advertised product", () => {
  assert.equal(HOME_PROJECTS.length, 9);
  for (const project of HOME_PROJECTS) {
    const node = buildProductJsonLd(project, BASE);
    assert.equal(node["@context"], "https://schema.org", project.id);
    assert.equal(node["@type"], "SoftwareApplication", project.id);
    assert.equal(node["@id"], `${BASE}${project.href}#product`, project.id);
    assert.equal(node.name, project.name, project.id);
    assert.equal(node.description, project.description, project.id);
    assert.equal(node.applicationCategory, project.category, project.id);
    assert.equal(node.url, `${BASE}${project.href}`, project.id);
    assert.deepEqual(node.creator, { "@id": `${BASE}/#org` }, project.id);
    assert.equal(Array.isArray(node), false, project.id);
    assert.equal(Object.hasOwn(node, "@graph"), false, project.id);
  }
});

test("buildProductJsonLd sameAs is present exactly for the open products", () => {
  const withSameAs: string[] = [];
  for (const project of HOME_PROJECTS) {
    const node = buildProductJsonLd(project, BASE);
    if (project.live !== undefined) {
      assert.equal(node.sameAs, project.live, project.id);
      withSameAs.push(project.id);
    } else {
      assert.equal(Object.hasOwn(node, "sameAs"), false, project.id);
    }
  }
  assert.deepEqual(withSameAs, [
    "tic-tac-toe",
    "gambit-deck",
    "qart",
    "putarenfe",
  ]);
});

test("buildProductJsonLd invents no commercial, rating or version fields", () => {
  for (const project of HOME_PROJECTS) {
    const keys = collectKeys(buildProductJsonLd(project, BASE));
    for (const forbidden of [
      "aggregateRating",
      "review",
      "offers",
      "price",
      "softwareVersion",
      "downloadCount",
      "interactionStatistic",
    ]) {
      assert.equal(keys.has(forbidden), false, `${project.id}: ${forbidden}`);
    }
  }
});

test("buildProductJsonLd rejects a blank or non-string base URL and trims trailing slashes", () => {
  const project = HOME_PROJECTS[2];
  for (const blank of ["", "   ", "\t\n"]) {
    assert.throws(
      () => buildProductJsonLd(project, blank),
      (error: unknown) =>
        error instanceof TypeError && /explicit base URL/.test(error.message),
    );
  }
  assert.throws(
    () => buildProductJsonLd(project, undefined as unknown as string),
    (error: unknown) => error instanceof TypeError,
  );
  assert.throws(
    () => buildProductJsonLd(project, null as unknown as string),
    (error: unknown) => error instanceof TypeError,
  );
  const trimmed = buildProductJsonLd(project, `${BASE}///`);
  assert.equal(trimmed["@id"], `${BASE}${project.href}#product`);
  assert.equal(trimmed.url, `${BASE}${project.href}`);
  assert.deepEqual(trimmed.creator, { "@id": `${BASE}/#org` });
  const padded = buildProductJsonLd(project, `  ${BASE}/  `);
  assert.equal(padded.url, `${BASE}${project.href}`);
});

test("structured data uses an explicit base URL and carries no default host", () => {
  const origin = "https://furma-tech.example.workers.dev";
  const serialized = serializeJsonLd(buildStudioJsonLd(origin));
  assert.ok(serialized.includes(origin));
  assert.ok(!serialized.includes("furma.tech"));
  assert.throws(() => buildStudioJsonLd(undefined as unknown as string), /explicit base URL/);
});
