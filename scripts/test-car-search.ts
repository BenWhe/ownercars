// Run: npm run test:search — what buyers' searches find on DealerYard.
import { roughMiles } from "../lib/geocode/distance.ts";
import { ANY_CAR, filterCount, readSearch, runSearch, searchHref, type Search, type SearchRow } from "../lib/stock/search.ts";

let fail = 0;
const same = (what: string, got: unknown, want: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) { fail++; console.log(`FAIL ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); }
};
const car = (id: string, year: number, make: string, model: string, price: number, mileage: number, rest: Partial<SearchRow> = {}): SearchRow => ({
  id, year, make, model, price, mileage, fuel_type: "Petrol", gearbox: "Manual", body_type: "Hatchback", colour: "Blue",
  nearest_town: "Exeter", latitude: 50.72, longitude: -3.53, published_at: `2027-01-0${id}T09:00:00Z`, dealer: "Example Motors", ...rest,
});
const rows = [
  car("1", 2019, "VOLKSWAGEN", "Golf", 13995, 41200),
  car("2", 2018, "Volkswagen", "Golf GTE", 16450, 58900, { fuel_type: "Hybrid", gearbox: "Automatic" }),
  car("3", 2016, "BMW", "3 Series", 11250, 84100, { fuel_type: "Diesel", body_type: "Saloon", dealer: "Smith & Sons", nearest_town: "Leeds", latitude: 53.8, longitude: -1.55 }),
  car("4", 2020, "Honda", "CR-V", 21000, 30000, { body_type: "SUV", latitude: null, longitude: null }),
  car("5", 2021, "Renault", "Mégane Coupé", 9000, 12000, { body_type: "Coupe", mileage: null }),
];
const find = (s: Partial<Search>, buyer: { latitude: number; longitude: number } | null = null) =>
  runSearch(rows, { ...ANY_CAR, ...s }, buyer && ((row) => roughMiles(buyer, row))).matches.map((m) => m.row.id).join("");

same("everything, newest first", find({}), "54321");
same("make in any capitals", find({ make: "volkswagen" }), "21");
same("model is exact", find({ make: "Volkswagen", model: "Golf" }), "1");
same("price range includes its ends", find({ minPrice: "11250", maxPrice: "13995" }), "31");
same("unknown mileage isn't claimed to be low", find({ maxMileage: "50000" }), "41");
same("filters combine", find({ fuel: "Hybrid", gearbox: "Automatic", minYear: "2018" }), "2");
same("words in any order", find({ q: "automatic golf" }), "2");
same("vw", find({ q: "vw" }), "21");
same("no hyphen needed", find({ q: "honda crv" }), "4");
same("no accent needed", find({ q: "megane coupe" }), "5");
same("filler words ignored", find({ q: "used cars for sale in Leeds" }), "3");
same("dealer name with &", find({ q: "Smith & Sons" }), "3");
same("no match", find({ q: "ferrari" }), "");
same("only symbols is no search", find({ q: "%_*'" }), "54321");
same("cheapest first", find({ sort: "price-low" }), "53124");
same("dearest first", find({ sort: "price-high" }), "42135");
same("lowest mileage, unknown last", find({ sort: "mileage" }), "41235");
const exeter = { latitude: 50.72, longitude: -3.53 };
same("nearest, unknown last", find({ sort: "nearest" }, exeter), "52134");
same("within", find({ within: "25" }, exeter), "521");
same("one spelling per make", runSearch(rows, ANY_CAR, null).makes, ["BMW", "Honda", "Renault", "Volkswagen"]);
same("models only for the make", runSearch(rows, { ...ANY_CAR, make: "VOLKSWAGEN" }, null).models, ["Golf", "Golf GTE"]);

const back = readSearch({ make: "Ford", model: "Fiesta", maxPrice: "10000", postcode: "ex13 7ra", within: "50", sort: "nearest", page: "3" });
same("address round trip", searchHref(back.search, back.page), "/browse?make=Ford&model=Fiesta&maxPrice=10000&postcode=EX13+7RA&within=50&sort=nearest&page=3");
same("filters counted", filterCount(back.search), 4);
const odd = readSearch({ maxPrice: "1e9", minYear: "-1", model: "Golf", within: "10", sort: "constructor", page: "0", q: ["a", "b"], other: "x" });
same("rubbish dropped", [searchHref(odd.search, odd.page)], ["/browse?q=a"]);

if (fail) { console.log(`\n${fail} failure(s)`); process.exit(1); }
console.log("car search: all checks passed");
