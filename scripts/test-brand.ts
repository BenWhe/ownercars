// Run: npm run test:brand — keeps one site's branding out of the other.
//
// OwnerCars and DealerYard share one stylesheet. In December 2026 DealerYard
// showed "OwnerCars.co.uk" on phones because the phone header painted the
// name on from the stylesheet, and the phone menu had a white-on-white button
// because its colour variable didn't exist. This catches both kinds of slip:
//
// 1. No words in CSS `content`. Wording belongs in the components, where
//    lib/site/brand.ts supplies it per site.
// 2. Every colour variable the stylesheet uses is defined (or has a fallback).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = join(import.meta.dirname, "..");
let fail = 0;
const problem = (msg: string) => { fail++; console.log(`FAIL ${msg}`); };

const walk = (dir: string, ext: RegExp, out: string[] = []): string[] => {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, ext, out);
    else if (ext.test(name)) out.push(p);
  }
  return out;
};

// Variables that are missing today and have no visible effect worth changing
// in passing. Remove a line when its rule is fixed; don't add to this list.
const KNOWN_MISSING = new Set(["--background", "--border", "--blue"]);

const components = walk(join(root, "app"), /\.tsx?$/).map((f) => readFileSync(f, "utf8")).join("\n");
const setInComponents = new Set([...components.matchAll(/["'](--[\w-]+)["']\s*:/g)].map((m) => m[1]));

let checked = 0;
for (const file of walk(join(root, "app"), /\.css$/)) {
  const name = relative(root, file);
  // Blank out comments but keep line numbers.
  const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  const lineOf = (i: number) => css.slice(0, i).split("\n").length;

  for (const m of css.matchAll(/\bcontent\s*:\s*(["'])((?:\\.|(?!\1).)*)\1/g)) {
    checked++;
    if (/[A-Za-z]{2,}/.test(m[2].replace(/\\[0-9a-fA-F]{1,6}\s?/g, ""))) {
      problem(`${name}:${lineOf(m.index)} has wording in CSS content: "${m[2]}". Put it in the component.`);
    }
  }

  const defined = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
  for (const m of css.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) {
    checked++;
    if (!defined.has(m[1]) && !setInComponents.has(m[1]) && !KNOWN_MISSING.has(m[1])) {
      problem(`${name}:${lineOf(m.index)} uses ${m[1]}, which isn't defined.`);
    }
  }
}

if (!checked) problem("found no stylesheet to check");
if (fail) {
  console.log(`\n${fail} failure(s)`);
  process.exit(1);
}
console.log(`brand: all checks passed (${checked} rules checked)`);
