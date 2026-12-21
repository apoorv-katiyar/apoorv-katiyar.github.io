// Verifies that every local href/src in dist/*.html and every CSS url() points to a real file.
// No dependencies. Usage: node scripts/check-links.js   (run after `npm run build`)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), "../dist");
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]
  );

if (!fs.existsSync(DIST)) {
  console.error("dist/ not found - run `npm run build` first");
  process.exit(1);
}

const external = /^(https?:|mailto:|tel:|data:|javascript:|\/\/)/;
const problems = [];
let checked = 0;
const check = (from, ref) => {
  const clean = ref.split("#")[0].split("?")[0];
  if (!clean || external.test(ref)) return;
  checked++;
  if (!fs.existsSync(path.resolve(path.dirname(from), decodeURIComponent(clean)))) {
    problems.push(`${path.relative(DIST, from)} -> ${ref}`);
  }
};

for (const file of walk(DIST)) {
  const text = file.endsWith(".html") || file.endsWith(".css") ? fs.readFileSync(file, "utf8") : "";
  if (file.endsWith(".html")) {
    for (const m of text.matchAll(/\b(?:href|src)="([^"]*)"/g)) check(file, m[1]);
    // same-page anchors must exist
    for (const m of text.matchAll(/\bhref="#([^"]+)"/g)) {
      if (!new RegExp(`\\bid="${m[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`).test(text)) {
        problems.push(`${path.relative(DIST, file)} -> #${m[1]} (no element with that id)`);
      }
    }
  } else if (file.endsWith(".css")) {
    for (const m of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) check(file, m[1]);
  }
}

if (problems.length) {
  console.error(`Broken references (${problems.length}):\n  ` + problems.join("\n  "));
  process.exit(1);
}
console.log(`✓ ${checked} local references OK`);
