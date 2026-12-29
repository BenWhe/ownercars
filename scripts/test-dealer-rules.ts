// Run: npm run test:dealer — dealer sign-up field rules, company numbers,
// name matching and which admin decisions are allowed.
import {
  DEALER_TRANSITIONS,
  formatUkPhone,
  namesMatch,
  normaliseCompanyNumber,
  normaliseUkPhone,
  normaliseWebsite,
  validateDealerSignup,
} from "../lib/dealers/rules.ts";

let fail = 0;
const expect = (label: string, got: unknown, want: unknown) => {
  if (got !== want) { fail++; console.log(`FAIL ${label}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); }
};

// ---- Company numbers -----------------------------------------------------------
expect("8 digits", normaliseCompanyNumber("17257243"), "17257243");
expect("spaces", normaliseCompanyNumber(" 1725 7243 "), "17257243");
expect("short padded", normaliseCompanyNumber("1234567"), "01234567");
expect("scottish", normaliseCompanyNumber("sc123456"), "SC123456");
expect("llp", normaliseCompanyNumber("OC 301234"), "OC301234");
expect("too long", normaliseCompanyNumber("123456789"), null);
expect("letters only", normaliseCompanyNumber("ABCDEFGH"), null);
expect("empty", normaliseCompanyNumber(""), null);

// ---- Phones ---------------------------------------------------------------------
expect("landline", normaliseUkPhone("01392 949008"), "01392949008");
expect("+44", normaliseUkPhone("+44 7700 900123"), "07700900123");
expect("0044", normaliseUkPhone("0044 20 7946 0000"), "02079460000");
expect("+44 (0)", normaliseUkPhone("+44 (0)1392 949008"), "01392949008");
expect("too short", normaliseUkPhone("01392 94"), null);
expect("not uk", normaliseUkPhone("+1 415 555 0100"), null);
expect("format landline", formatUkPhone("01392949008"), "01392 949008");
expect("format london", formatUkPhone("02079460000"), "020 7946 0000");
expect("format mobile", formatUkPhone("07700900123"), "07700 900123");

// ---- Websites -------------------------------------------------------------------
expect("blank", normaliseWebsite(""), null);
expect("adds https", normaliseWebsite("www.example.co.uk"), "https://www.example.co.uk");
expect("keeps http", normaliseWebsite("http://example.com/stock"), "http://example.com/stock");
expect("no dot", normaliseWebsite("localhost"), "invalid");
expect("js scheme", normaliseWebsite("javascript:alert(1)"), "invalid");
expect("credentials", normaliseWebsite("https://a:b@example.com"), "invalid");

// ---- Name matching (advisory) ---------------------------------------------------
expect("same with Ltd", namesMatch("Smith Motors", "SMITH MOTORS LIMITED"), true);
expect("ampersand", namesMatch("Smith & Sons Cars", "SMITH AND SONS CARS LTD"), true);
expect("trading is part", namesMatch("Exeter Car Centre", "EXETER CAR CENTRE (SOUTH WEST) LTD"), true);
expect("different", namesMatch("Budget Wheels", "J SMITH AUTOS LTD"), false);
expect("empty", namesMatch("", "X LTD"), false);

// ---- Whole form ------------------------------------------------------------------
const good = {
  firstName: "Jane", lastName: "Smith", email: "Jane@Example.co.uk", password: "longenough",
  businessType: "company", companyNumber: "1725 7243", legalName: "", tradingName: "Smith Motors",
  addressLine1: "1 High Street", addressLine2: "", town: "Exeter", postcode: "ex1 1aa",
  phone: "01392 949008", website: "smithmotors.co.uk",
};
const r1 = validateDealerSignup(good);
expect("good form ok", r1.ok, true);
if (r1.ok) {
  expect("email lowercased", r1.value.email, "jane@example.co.uk");
  expect("company number cleaned", r1.value.companyNumber, "17257243");
  expect("legal name null for company", r1.value.legalName, null);
  expect("postcode upper", r1.value.postcode, "EX1 1AA");
  expect("website https", r1.value.website, "https://smithmotors.co.uk");
  expect("line2 null", r1.value.addressLine2, null);
}
const r2 = validateDealerSignup({ ...good, businessType: "sole_trader", companyNumber: "", legalName: "" });
expect("sole trader needs legal name", !r2.ok && !!r2.errors.legalName, true);
const r3 = validateDealerSignup({ ...good, businessType: "sole_trader", companyNumber: "junk", legalName: "Jane Smith" });
expect("sole trader ignores company number", r3.ok && r3.value.companyNumber, null);
const r4 = validateDealerSignup({ ...good, companyNumber: "" });
expect("company needs number", !r4.ok && !!r4.errors.companyNumber, true);
const r5 = validateDealerSignup({ ...good, password: "short" });
expect("short password", !r5.ok && !!r5.errors.password, true);
const r6 = validateDealerSignup({ ...good, businessType: "trust" });
expect("unknown business type", !r6.ok && !!r6.errors.businessType, true);
const r7 = validateDealerSignup({ ...good, postcode: "EXETER" });
expect("bad postcode", !r7.ok && !!r7.errors.postcode, true);
const r8 = validateDealerSignup({ ...good, phone: "12345" });
expect("bad phone", !r8.ok && !!r8.errors.phone, true);
const r9 = validateDealerSignup({});
expect("empty form fails", r9.ok, false);

// ---- Admin decisions --------------------------------------------------------------
expect("approve from pending", DEALER_TRANSITIONS.approve.from.includes("pending"), true);
expect("can't approve rejected", DEALER_TRANSITIONS.approve.from.includes("rejected"), false);
expect("suspend only approved", DEALER_TRANSITIONS.suspend.from.join(","), "approved");
expect("reinstate → approved", DEALER_TRANSITIONS.reinstate.to, "approved");

if (fail) { console.log(`\n${fail} failed`); process.exit(1); }
console.log("All dealer rule checks passed.");
