// Run: npm run test:site — keeps OwnerCars and DealerYard adverts apart.
//
// 1. Site config: unset means OwnerCars; unknown values fail.
// 2. Every query on the adverts table must either filter by site
//    (.eq("site", SITE_ID)), set it on insert (site: SITE_ID), or carry a
//    "// site-scope:" comment on the line above explaining why it doesn't need
//    to (e.g. it acts on one advert by id after an ownership or payment check).
//    A new query without one fails this test, so it gets a conscious decision.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { resolveSiteId, SITES } from "../lib/site/config.ts";
import { decideEligibility } from "../lib/site/eligibilityRules.ts";

let fail = 0;
const expect = (label: string, got: unknown, want: unknown) => {
  if (got !== want) { fail++; console.log(`FAIL ${label}: got ${String(got)}, want ${String(want)}`); }
};

// ---- 1. Config ---------------------------------------------------------------
expect("unset → ownercars", resolveSiteId(undefined), "ownercars");
expect("empty → ownercars", resolveSiteId(""), "ownercars");
expect("dealeryard", resolveSiteId("dealeryard"), "dealeryard");
expect("case and spaces", resolveSiteId(" DealerYard "), "dealeryard");
let threw = false;
try { resolveSiteId("dealer-yard"); } catch { threw = true; }
expect("unknown value throws", threw, true);
expect("ownercars is private-only", SITES.ownercars.sellerType, "private");
expect("dealeryard is trade-only", SITES.dealeryard.sellerType, "trade");

// ---- 2. Who may list where ----------------------------------------------------
const OC = SITES.ownercars, DY = SITES.dealeryard;
const ok = (r: { ok: boolean }) => r.ok;
expect("OC: legacy account_type ignored", ok(decideEligibility(OC, { seller_type: null }, null, false)), true);
expect("OC: private seller", ok(decideEligibility(OC, { seller_type: "private" }, null, false)), true);
expect("OC: no profile row yet", ok(decideEligibility(OC, null, null, false)), true);
expect("OC: lookup failed still lists", ok(decideEligibility(OC, null, null, true)), true);
expect("OC: dealer refused", ok(decideEligibility(OC, { seller_type: "trade" }, { status: "approved" }, false)), false);
expect("DY: private refused", ok(decideEligibility(DY, { seller_type: "private" }, null, false)), false);
expect("DY: no profile refused", ok(decideEligibility(DY, null, null, false)), false);
expect("DY: pending dealer refused", ok(decideEligibility(DY, { seller_type: "trade" }, { status: "pending" }, false)), false);
expect("DY: suspended dealer refused", ok(decideEligibility(DY, { seller_type: "trade" }, { status: "suspended" }, false)), false);
expect("DY: dealer with no details refused", ok(decideEligibility(DY, { seller_type: "trade" }, null, false)), false);
expect("DY: lookup failed refused", ok(decideEligibility(DY, { seller_type: "trade" }, { status: "approved" }, true)), false);
expect("DY: approved dealer", ok(decideEligibility(DY, { seller_type: "trade" }, { status: "approved" }, false)), true);

// ---- 3. Every adverts query is scoped ----------------------------------------
const root = join(import.meta.dirname, "..");
const files: string[] = [];
const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(name)) files.push(p);
  }
};
walk(join(root, "app"));
walk(join(root, "lib"));

let queries = 0;
for (const file of files) {
  const src = readFileSync(file, "utf8");
  const lines = src.split("\n");
  const re = /\.from\("adverts"\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    queries++;
    const lineNo = src.slice(0, m.index).split("\n").length; // 1-based
    // The query chain runs from here to the end of the statement.
    const end = src.indexOf(";", m.index);
    const chain = src.slice(m.index, end === -1 ? undefined : end);
    // Look a few lines up for an explanatory comment (chains often start
    // with `await admin` on the line before `.from`).
    const above = lines.slice(Math.max(0, lineNo - 4), lineNo).join("\n");
    const scoped =
      /\.eq\(\s*"site"\s*,\s*SITE_ID\s*\)/.test(chain) ||
      /\bsite:\s*SITE_ID\b/.test(src.slice(Math.max(0, m.index - 2000), m.index)) && /\.insert\(/.test(chain) ||
      /\/\/ site-scope:/.test(above);
    if (!scoped) {
      fail++;
      console.log(`FAIL unscoped adverts query: ${relative(root, file)}:${lineNo}`);
    }
  }
}
expect("found adverts queries to check", queries > 0, true);

if (fail) {
  console.log(`\n${fail} failure(s)`);
  process.exit(1);
}
console.log(`site scope: all checks passed (${queries} adverts queries checked)`);
