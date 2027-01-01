// Run: npm run test:csv — reading stock lists as dealers really save them.
import { COLUMNS, decodeFile, niceName, parseCsv, readStockList } from "../lib/stock/csv.ts";

let fail = 0;
const same = (what: string, got: unknown, want: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) { fail++; console.log(`FAIL ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); }
};
const bytes = (s: string) => new TextEncoder().encode(s);
const text = (b: Uint8Array) => { const r = decodeFile(b); return r.ok ? r.text : `! ${r.error}`; };
const one = (csv: string) => { const r = readStockList(csv); if (!r.ok) throw new Error(r.error); return r.cars[0].car; };
const error = (csv: string) => { const r = readStockList(csv); return r.ok ? null : r.error; };

same("quotes, commas and line breaks", parseCsv('a,b\r\n"1,2","say ""hi""\nthere"\r\n'), [["a", "b"], ["1,2", 'say "hi"\nthere']]);
same("semicolons", parseCsv("a;b\n1,5;2"), [["a", "b"], ["1,5", "2"]]);
same("tabs", parseCsv("a\tb\n1\t2"), [["a", "b"], ["1", "2"]]);
same("blank lines skipped, empty cells kept", parseCsv("a,b,c\n,,\n\n1,,3\n"), [["a", "b", "c"], ["1", "", "3"]]);
same("old Mac line ends", parseCsv("a,b\r1,2"), [["a", "b"], ["1", "2"]]);
same("inch mark inside a value", parseCsv('a,b\n18" alloys,2'), [["a", "b"], ['18" alloys', "2"]]);
same("£ from older Excel", text(new Uint8Array([0xa3, 0x31])), "£1");
same("£ in UTF-8", text(bytes("£1")), "£1");
same("UTF-16 from Excel", text(new Uint8Array([0xff, 0xfe, 0x61, 0, 0x2c, 0])).replace(/^\uFEFF/, ""), "a,");
same("an Excel workbook is explained", text(new Uint8Array([0x50, 0x4b, 3, 4])).includes("Save As"), true);

const messy = one(
  '\uFEFFVRM,Odometer,Retail Price,Transmission,Body Style,No. of Doors,Seats,Insurance Category,Advert Text,Manufacturer,Model,Year,Fuel Type,Color,CC,Stock No\n' +
  'ab12 cde,"41,200 miles","£13,995.00",6 Speed Auto,5dr Hatchback,5dr,5,Cat N,"Lovely, FSH",VOLKSWAGEN,Golf,01/03/2019,Petrol Plug-in Hybrid,Blue,1498cc,A17\n'
);
same("a dealer system's export", messy, {
  registration: "AB12 CDE", make: "VOLKSWAGEN", model: "Golf", year: "2019", mileage: "41,200", price: "£13,995.00", fuelType: "Hybrid",
  gearbox: "Automatic", bodyType: "Hatchback", colour: "Blue", doors: "5", seats: "5", engineSize: "1498", writtenOff: "Yes",
  description: "Lovely, FSH\n\nPreviously written off: Category N.",
});
const field = (heading: string, value: string, key: keyof typeof messy) => one(`Reg,${heading}\nAB12CDE,${value}`)[key];
same("written off: n means no", field("Written off", "N", "writtenOff"), "No");
same("written off: blank is never assumed", field("Written off", "", "writtenOff"), "");
same("written off: unclear is left for the dealer", field("Written off", "unknown", "writtenOff"), "");
same("written off: a bare N in a category column isn't guessed", field("Insurance category", "N", "writtenOff"), "");
same("written off: none in a category column", field("Insurance category", "None", "writtenOff"), "No");
same("written off: S", field("Written off", "Category S", "writtenOff"), "Yes");
same("category not repeated", one('Reg,Written off,Description\nAB12CDE,Cat S,"Cat S, repaired"').description, "Cat S, repaired");
same("heavy oil", field("Fuel", "HEAVY OIL", "fuelType"), "Diesel");
same("petrol/electric", field("Fuel", "Petrol/Electric", "fuelType"), "Hybrid");
same("unknown fuel left blank", field("Fuel", "LPG", "fuelType"), "");
same("semi-auto isn't automatic", field("Gearbox", "Semi-Auto", "gearbox"), "Semi-automatic");
same("cabriolet", field("Body", "Cabriolet", "bodyType"), "Convertible");
same("4x4", field("Body", "4x4", "bodyType"), "SUV");
same("coupé", field("Body", "Coupé", "bodyType"), "Coupe");
same("POA stays as written, to be refused", field("Price", "POA", "price"), "POA");

same("extra columns reported", (() => { const r = readStockList("Reg,Stock No,Reg\nA1,2,3"); return r.ok && r.ignored; })(), ["Stock No", "Reg"]);
same("no headings", error("AB12CDE,1000\n")?.includes("Registration column"), true);
same("headings only", error("Registration,Price\n"), "There are no cars under the headings.");
same("empty", error(""), "That file is empty.");
same("101 cars", error(`Reg\n${"AB12CDE\n".repeat(101)}`)?.includes("101"), true);
same("the template's own headings all work", (() => { const r = readStockList(`${COLUMNS.map((c) => c.heading).join(",")}\n${COLUMNS.map(() => "x").join(",")}`); return r.ok && r.ignored; })(), []);
same("names", ["VOLKSWAGEN", "BMW", "GRAND C-MAX", "CR-V", "MERCEDES-BENZ", "320D", "iX3", null].map(niceName), ["Volkswagen", "BMW", "Grand C-MAX", "CR-V", "Mercedes-Benz", "320D", "iX3", ""]);

if (fail) { console.log(`\n${fail} failure(s)`); process.exit(1); }
console.log("stock lists: all checks passed");
