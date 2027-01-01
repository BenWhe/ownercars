import { registerHooks } from "node:module";

// The app's "@/…" imports, for Node.
registerHooks({
  resolve: (name, context, next) =>
    next(name.startsWith("@/") ? new URL(`../${name.slice(2)}.ts`, import.meta.url).href : name, context),
});
const { validateBuyerSignup } = await import("../lib/buyers/rules.ts");

const good = { firstName: "Ben", lastName: "Wheeler", email: "ben@example.org", postcode: "EX13 7RA", password: "longenough1" };
let failed = 0;
function expect(name: string, change: Partial<typeof good>, keys: string[]) {
  const r = validateBuyerSignup({ ...good, ...change });
  const got = r.ok ? [] : Object.keys(r.errors).sort();
  if (got.join() !== keys.join()) { failed++; console.error(`FAIL ${name}: expected [${keys}], got [${got}]`); }
}
// Each name problem belongs under its own box.
expect("all fine", {}, []);
expect("symbols in first name", { firstName: "ben+3" }, ["firstName"]);
expect("symbols in surname", { lastName: "wheeler3" }, ["lastName"]);
expect("symbols in both", { firstName: "ben+3", lastName: "w33ler" }, ["firstName", "lastName"]);
expect("no first name", { firstName: " " }, ["firstName"]);
expect("no surname", { lastName: "" }, ["lastName"]);
expect("initials", { firstName: "B", lastName: "W" }, ["firstName", "lastName"]);
expect("accents, hyphen, apostrophe", { firstName: "Zoë-Mae", lastName: "O’Brien" }, []);
expect("looks made up: allowed, held for review later", { firstName: "Test", lastName: "User" }, []);
expect("long first name", { firstName: "a".repeat(41) }, ["firstName"]);
if (failed) process.exit(1);
console.log("buyer rules: all checks passed");
