import { readMotRecord, sameMake } from "../lib/mot/record.ts";
import { slugFor, validateForecourt } from "../lib/forecourt/rules.ts";
let failed = 0;
function is(name: string, got: unknown, want: unknown) {
  if (JSON.stringify(got) !== JSON.stringify(want)) { failed++; console.error(`FAIL ${name}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); }
}
const pass = (date: string, expiry: string, extra = {}) => ({ completedDate: `${date}T10:00:00.000Z`, testResult: "PASSED", expiryDate: expiry, odometerValue: "41200", odometerUnit: "MI", odometerResultType: "READ", defects: [], ...extra });
const r = readMotRecord({ motTests: [
  pass("2024-03-10", "2025-03-13"),
  { ...pass("2026-03-12", ""), testResult: "FAILED", expiryDate: undefined, defects: [{ text: "Tyre  below limit", type: "MAJOR", dangerous: false }, { text: "Oil leak", type: "ADVISORY", dangerous: false }] },
  pass("2026-03-14", "2027-03-13", { defects: [{ text: "Brake pads wearing thin", type: "ADVISORY" }, { text: "Loose bracket", type: "MINOR" }] }),
  pass("2025-03-11", "2026-03-13", { odometerValue: "100000", odometerUnit: "KM" }),
  { completedDate: "2023-01-01", testResult: "ABANDONED" },
] });
is("newest first", r.tests.map((t) => t.date), ["2026-03-14", "2026-03-12", "2025-03-11", "2024-03-10"]);
is("until the latest pass runs out", [r.until, r.firstDue], ["2027-03-13", false]);
is("faults and advisories kept apart", [r.tests[1].faults, r.tests[1].advisories], [["Tyre below limit"], ["Oil leak"]]);
is("minor defects aren't called faults", [r.tests[0].faults.length, r.tests[0].advisories.length], [0, 2]);
is("kilometres become miles", r.tests[2].miles, 62137);
is("unread odometer", readMotRecord({ motTests: [pass("2024-01-01", "2025-01-01", { odometerResultType: "NO_ODOMETER" })] }).tests[0].miles, null);
is("new car", readMotRecord({ motTestDueDate: "2029-03-01" }), { until: "2029-03-01", firstDue: true, tests: [] });
is("old date style", readMotRecord({ motTests: [pass("2024-01-01", "2025.01.02")] }).until, "2025-01-02");
is("nothing known", readMotRecord(null), { until: null, firstDue: true, tests: [] });
is("only failures", readMotRecord({ motTests: [{ completedDate: "2026-01-01", testResult: "FAILED" }] }).until, null);
is("same makes", [sameMake("MERCEDES-BENZ", "Mercedes"), sameMake("VOLKSWAGEN", "VW"), sameMake("BMW", "bmw")], [true, true, true]);
is("different makes", [sameMake("FORD", "BMW"), sameMake("", "BMW")], [false, false]);
is("addresses", ["Trade Link (Devon) Ltd", "Smith & Son's Cars", "Café Motors Limited", "***"].map(slugFor), ["trade-link-devon", "smith-and-sons-cars", "cafe-motors", "dealer"]);
is("bad colour refused", validateForecourt({ colour: "constructor" }).ok, false);
if (failed) process.exit(1);
console.log("MOT history and dealer page rules: all checks passed");
