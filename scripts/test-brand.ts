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
// 3. Every brand colour (--accent…, --tint…) has a value for each site.
// 4. Brand colours are only ever used by name. Writing OwnerCars' blue out in
//    a rule would show it on DealerYard too.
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
const KNOWN_MISSING = new Set(["--border", "--blue"]);

const components = walk(join(root, "app"), /\.tsx?$/).map((f) => readFileSync(f, "utf8")).join("\n");
const setInComponents = new Set([...components.matchAll(/["'](--[\w-]+)["']\s*:/g)].map((m) => m[1]));

let checked = 0;
const defined = new Set<string>();
const sheets: { name: string; css: string; lineOf: (i: number) => number }[] = [];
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

  for (const m of css.matchAll(/(--[\w-]+)\s*:/g)) defined.add(m[1]);
  sheets.push({ name, css, lineOf });
}

for (const { name, css, lineOf } of sheets) {
  for (const m of css.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) {
    checked++;
    if (!defined.has(m[1]) && !setInComponents.has(m[1]) && !KNOWN_MISSING.has(m[1])) {
      problem(`${name}:${lineOf(m.index)} uses ${m[1]}, which isn't defined.`);
    }
  }
}

// ---- 3 and 4. Brand colours ------------------------------------------------------
const brandColours = (block: string) =>
  new Map([...block.matchAll(/(--(?:accent|tint)[\w-]*)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim().toLowerCase()]));
const main = sheets.find((s) => s.name.endsWith("globals.css"));
const ownerBlock = main?.css.match(/:root\s*\{[^}]*\}/)?.[0] ?? "";
const dealerBlock = main?.css.match(/html\[data-site="dealeryard"\]\s*\{[^}]*\}/)?.[0] ?? "";
const owner = brandColours(ownerBlock);
const dealer = brandColours(dealerBlock);
if (!owner.size || !dealer.size) problem("couldn't find both sites' brand colours in globals.css");
for (const key of owner.keys()) if (!dealer.has(key)) problem(`${key} has no DealerYard value.`);
for (const key of dealer.keys()) if (!owner.has(key)) problem(`${key} has no OwnerCars value.`);

const written = new Map<string, string>(); // colour as "r g b" → its name
for (const [key, value] of owner) {
  const hex = value.match(/^#([0-9a-f]{6})$/)?.[1];
  const rgb = hex ? [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ") : value;
  if (/^\d+ \d+ \d+$/.test(rgb) && !key.endsWith("-rgb")) written.set(rgb, key);
}
for (const { name, css, lineOf } of sheets) {
  const body = css.replace(ownerBlock, (b) => b.replace(/[^\n]/g, " "));
  const flag = (rgb: string, at: number, text: string) => {
    checked++;
    const key = written.get(rgb);
    if (key) problem(`${name}:${lineOf(at)} writes OwnerCars' ${text} out. Use var(${key}).`);
  };
  for (const m of body.matchAll(/#([0-9a-fA-F]{6})\b/g)) {
    flag([0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).join(" "), m.index, m[0]);
  }
  for (const m of body.matchAll(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/g)) {
    flag(`${+m[1]} ${+m[2]} ${+m[3]}`, m.index, `${m[0]}…)`);
  }
}

if (!checked) problem("found no stylesheet to check");
if (fail) {
  console.log(`\n${fail} failure(s)`);
  process.exit(1);
}
console.log(`brand: all checks passed (${checked} rules checked)`);
