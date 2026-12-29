import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const appDir = join(root, "src/app");
const pages = walk(appDir)
  .filter((file) => file.endsWith("/page.tsx"))
  .map((file) => relative(appDir, file));
const productPeeks = pages.filter((rel) => rel.startsWith("portfolio/") && rel !== "portfolio/page.tsx");
const forbiddenAgencyRoutes = pages.filter((rel) => /\b(quiz|services|pricing|what-do-you-need)\b/i.test(rel));
const testFiles = walk(join(root, "tests")).filter((file) => /\.test\.[cm]?[jt]sx?$/.test(file));

const rows = [
  { id: "product-peek-pages", question: "How many Furma products have a sneak-peek page?", now: `${productPeeks.length}`, target: ">= 10", status: productPeeks.length >= 10 ? "met" : "missed" },
  { id: "no-agency-routes", question: "Zero client-agency quiz or services routes?", now: `${forbiddenAgencyRoutes.length}`, target: "= 0", status: forbiddenAgencyRoutes.length === 0 ? "met" : "missed" },
  { id: "test-files", question: "Site copy, routes and motion guarded by tests?", now: `${testFiles.length}`, target: ">= 100", status: testFiles.length >= 100 ? "met" : "missed" },
];

console.log("furma.tech goals:");
for (const row of rows) {
  console.log(`  ${row.id.padEnd(20)} ${row.status.padEnd(7)} now=${row.now.padEnd(10)} target=${row.target.padEnd(8)} ${row.question}`);
}
