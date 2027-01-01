// Run: npm run test:stock — what dealers can save, and what each stock button does.
import {
  ACTION_FROM, cleanReg, displayReg, isStockAction, LIVE_CAP, planAction, resultMessage, validateCar, wholeNumber, type StockRow,
} from "../lib/stock/rules.ts";

let fail = 0;
const same = (what: string, got: unknown, want: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) { fail++; console.log(`FAIL ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); }
};

same("number with £ and comma", wholeNumber("£12,995"), 12995);
same("number with pence", wholeNumber("12995.00"), 12995);
same("not a number", wholeNumber("POA"), null);
same("negative", wholeNumber("-5"), null);
same("odd pence refused, not rounded", wholeNumber("12995.50"), null);
same("reg tidied", cleanReg(" ab12-cde "), "AB12CDE");
same("private plate", cleanReg("1 ABC"), "1ABC");
same("not a reg", cleanReg("HELLO"), null);
same("reg shown", displayReg("AB12CDE"), "AB12 CDE");
same("older reg left alone", displayReg("P123ABC"), "P123ABC");

const good = {
  registration: "AB12CDE", make: "Ford", model: "Fiesta", year: "2012", mileage: "52,300", price: "£4,995", fuelType: "Petrol",
  gearbox: "Manual", bodyType: "Hatchback", colour: "Blue", doors: "5", seats: "5", engineSize: "", writtenOff: "No", description: "Tidy.\r\n\r\n\r\n\r\nFSH.",
};
const ok = validateCar(good, 2026);
same("good car accepted", ok.ok, true);
if (ok.ok) {
  same("title built", ok.value.title, "2012 Ford Fiesta");
  same("price is a number", ok.value.price, 4995);
  same("blank lines tidied", ok.value.description, "Tidy.\n\nFSH.");
}
const smuggled = validateCar({ ...good, status: "published", seller_id: "x", site: "ownercars" } as never, 2026);
same("extra fields never saved", smuggled.ok && Object.keys(smuggled.value).some((k) => ["status", "seller_id", "site"].includes(k)), false);
const bad = (change: object) => { const r = validateCar({ ...good, ...change }, 2026); return r.ok ? [] : Object.keys(r.errors); };
same("empty form names every box", bad(Object.fromEntries(Object.keys(good).map((k) => [k, ""]))).length, 14);
same("free car", bad({ price: "0" }), ["price"]);
same("future year", bad({ year: "2030" }), ["year"]);
same("next year is fine", bad({ year: "2027" }), []);
same("zero miles is fine", bad({ mileage: "0" }), []);
same("made-up fuel", bad({ fuelType: "Steam" }), ["fuelType"]);
same("written off not said", bad({ writtenOff: "" }), ["writtenOff"]);
same("description too long", bad({ description: "x".repeat(4001) }), ["description"]);
same("wrong types don't crash", bad({ make: { a: 1 }, price: [], description: 4 }), ["make", "price", "description"]);

const row = (id: string, status: string, photos = 1, messages = 0): StockRow => ({ id, status, photos, messages });
same("publish", planAction("publish", [row("a", "draft"), row("b", "draft", 0), row("c", "published"), row("d", "paused"), row("e", "sold")], 0),
  { apply: ["a", "d", "e"], skipped: [{ id: "b", why: "photo" }, { id: "c", why: "status" }] });
same("limit counts cars already live", planAction("publish", [row("a", "draft"), row("b", "draft")], LIVE_CAP - 1),
  { apply: ["a"], skipped: [{ id: "b", why: "limit" }] });
same("over the limit already", planAction("publish", [row("a", "draft")], LIVE_CAP + 3).apply, []);
same("limit doesn't stop pausing", planAction("pause", [row("a", "published")], LIVE_CAP).apply, ["a"]);
same("delete keeps live cars and conversations", planAction("delete", [row("a", "published"), row("b", "sold", 1, 2), row("c", "draft")], 1),
  { apply: ["c"], skipped: [{ id: "a", why: "status" }, { id: "b", why: "messages" }] });
same("an advert waiting for payment is never published", ACTION_FROM.publish.includes("pending_payment"), false);
same("unknown action", ["publish", "toString", "refund", null].map(isStockAction), [true, false, false, false]);

same("message: mixed", resultMessage("publish", 1, [{ why: "photo" }, { why: "photo" }], "c@x"), "1 car now live. 2 cars need at least one photo first.");
same("message: limit gives a way out", resultMessage("publish", 0, [{ why: "limit" }], "c@x").includes("c@x"), true);

if (fail) { console.log(`\n${fail} failure(s)`); process.exit(1); }
console.log("stock rules: all checks passed");
