// Run with: npm run test:places
//
// "Near …" must name a place buyers know, never a council ward. The samples
// are real postcodes.io answers from 29 Dec 2026, cut down to the fields used.
import { placeName, type PostcodePlace } from "../lib/geocode/placeName.ts";

const cases: [what: string, answer: PostcodePlace & { admin_ward?: string }, want: string | null][] = [
  ["Luton, where the ward is Sundon Park", { country: "England", parish: "Luton, unparished area", admin_ward: "Sundon Park", admin_district: "Luton", bua: "Luton", ttwa: "Luton" }, "Luton"],
  ["Croydon, ward Fairfield", { country: "England", parish: "Croydon, unparished area", admin_ward: "Fairfield", admin_district: "Croydon", bua: "Croydon" }, "Croydon"],
  ["Bromley, ward Bromley Town", { country: "England", parish: "Bromley, unparished area", admin_ward: "Bromley Town", admin_district: "Bromley", bua: "Bromley" }, "Bromley"],
  ["Dagenham, ward Whalebone", { country: "England", parish: "Barking and Dagenham, unparished area", admin_ward: "Whalebone", admin_district: "Barking and Dagenham", bua: "Barking and Dagenham" }, "Barking and Dagenham"],
  ["Cardiff, where the community is Fairwater", { country: "Wales", parish: "Fairwater", admin_ward: "Fairwater", admin_district: "Cardiff", bua: "Cardiff" }, "Cardiff"],
  ["Cwmbran, also Fairwater", { country: "Wales", parish: "Fairwater", admin_ward: "Fairwater", admin_district: "Torfaen", bua: "Cwmbrân" }, "Cwmbrân"],
  ["Milton Keynes, parish Central Milton Keynes", { country: "England", parish: "Central Milton Keynes", admin_district: "Milton Keynes", bua: "Milton Keynes" }, "Milton Keynes"],
  ["Telford, parish Great Dawley", { country: "England", parish: "Great Dawley", admin_district: "Telford and Wrekin", bua: "Telford" }, "Telford"],
  ["Bournemouth, not its three-town council", { country: "England", parish: null, admin_ward: "Bournemouth Central", admin_district: "Bournemouth, Christchurch and Poole", bua: "Bournemouth" }, "Bournemouth"],
  ["Loughton", { country: "England", parish: "Loughton", admin_ward: "Loughton St John's", admin_district: "Epping Forest", bua: "Loughton" }, "Loughton"],
  ["Axminster", { country: "England", parish: "Axminster", admin_district: "East Devon", bua: "Axminster", ttwa: "Sidmouth" }, "Axminster"],
  ["Kilmington", { country: "England", parish: "Kilmington", admin_ward: "Newbridges", admin_district: "East Devon", bua: "Kilmington" }, "Kilmington"],
  ["Enborne: countryside, so the parish", { country: "England", parish: "Enborne", admin_ward: "Hungerford & Kintbury", admin_district: "West Berkshire", bua: null }, "Enborne"],
  ["Sennen: countryside, so the parish", { country: "England", parish: "Sennen", admin_ward: "Land's End", admin_district: "Cornwall", bua: null }, "Sennen"],
  ["Swindon, without the official suffix", { country: "England", parish: "South Swindon", admin_district: "Swindon", bua: "Swindon (Swindon)" }, "Swindon"],
  ["Newport, Isle of Wight", { country: "England", parish: "Newport and Carisbrooke", admin_district: "Isle of Wight", bua: "Newport (Isle of Wight)" }, "Newport"],
  ["Westminster", { country: "England", parish: "Westminster, unparished area", admin_ward: "West End", admin_district: "Westminster", bua: "City of Westminster" }, "Westminster"],
  ["Inverness, not Highland", { country: "Scotland", parish: null, admin_ward: "Inverness Millburn", admin_district: "Highland", bua: null, ttwa: "Inverness" }, "Inverness"],
  ["Glasgow, not Glasgow City", { country: "Scotland", parish: null, admin_district: "Glasgow City", bua: null, ttwa: "Glasgow" }, "Glasgow"],
  ["Edinburgh", { country: "Scotland", parish: null, admin_ward: "City Centre", admin_district: "City of Edinburgh", bua: null, ttwa: "Edinburgh" }, "Edinburgh"],
  ["Enniskillen, not Fermanagh and Omagh", { country: "Northern Ireland", parish: null, admin_district: "Fermanagh and Omagh", bua: null, ttwa: "Enniskillen" }, "Enniskillen"],
  ["Bristol, if the built-up area is ever missing", { country: "England", parish: "Bristol, City of, unparished area", admin_ward: "Hotwells and Harbourside", admin_district: "Bristol, City of", bua: null, ttwa: "Bristol" }, "Bristol"],
  ["a ward and nothing else: no name rather than the ward", { country: "England", admin_ward: "Poets" }, null],
];

let failed = 0;
for (const [what, answer, want] of cases) {
  const got = placeName(answer);
  if (got !== want) {
    failed++;
    console.error(`FAIL ${what}: expected ${want}, got ${got}`);
  }
}
if (failed) {
  console.error(`place names: ${failed} of ${cases.length} failed`);
  process.exit(1);
}
console.log(`place names: all ${cases.length} passed`);
