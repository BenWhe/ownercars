// Turns a dealer's stock list into cars. Pure (no runtime imports), so
// scripts/test-stock-csv.ts can run it directly with node. Real files come
// from Excel, dealer systems and hand-typing, so headings and values are read
// generously; anything unclear is left blank for the dealer to fill in, and
// never guessed.
import type { CarInput } from "./rules";

export const MAX_ROWS = 100;
export const MAX_BYTES = 2_000_000;

/** Columns in the template, in order, with what to tell the dealer about each. */
export const COLUMNS: { key: keyof CarInput; heading: string; help: string; lookup?: boolean }[] = [
  { key: "registration", heading: "Registration", help: "AB12 CDE" },
  { key: "mileage", heading: "Mileage", help: "41200" },
  { key: "price", heading: "Price", help: "13995, including VAT and every compulsory charge" },
  { key: "gearbox", heading: "Gearbox", help: "Manual, Automatic or Semi-automatic" },
  { key: "bodyType", heading: "Body type", help: "Hatchback, Saloon, SUV, Estate, Coupe, Convertible, MPV, Pickup, Van or Other" },
  { key: "doors", heading: "Doors", help: "5" },
  { key: "seats", heading: "Seats", help: "5" },
  { key: "writtenOff", heading: "Written off", help: "No, or the category, such as Cat N" },
  { key: "description", heading: "Description", help: "Your advert wording" },
  { key: "make", heading: "Make", help: "Volkswagen", lookup: true },
  { key: "model", heading: "Model", help: "Golf", lookup: true },
  { key: "year", heading: "Year", help: "2019", lookup: true },
  { key: "fuelType", heading: "Fuel", help: "Petrol, Diesel, Electric or Hybrid", lookup: true },
  { key: "colour", heading: "Colour", help: "Blue", lookup: true },
  { key: "engineSize", heading: "Engine size", help: "1498", lookup: true },
];

const HEADINGS: Record<keyof CarInput, string[]> = {
  registration: ["registration", "reg", "regno", "regnumber", "registrationnumber", "vrm", "vehiclereg", "vehicleregistration", "numberplate", "plate"],
  mileage: ["mileage", "miles", "currentmileage", "odometer", "odometerreading"],
  price: ["price", "retailprice", "askingprice", "advertprice", "advertisedprice", "saleprice", "sellingprice", "retail", "pricegbp", "forecourtprice"],
  gearbox: ["gearbox", "transmission", "gearboxtype", "transmissiontype"],
  bodyType: ["bodytype", "body", "bodystyle", "bodyshape"],
  doors: ["doors", "numberofdoors", "nodoors", "noofdoors", "doorcount"],
  seats: ["seats", "numberofseats", "noseats", "noofseats", "seatcount"],
  writtenOff: ["writtenoff", "writeoff", "previouslywrittenoff", "everwrittenoff", "insurancecategory", "insurancewriteoff", "writeoffcategory"],
  description: ["description", "adverttext", "advertdescription", "vehicledescription", "fulldescription", "advert", "comments"],
  make: ["make", "manufacturer", "brand"],
  model: ["model", "modelname"],
  year: ["year", "modelyear", "registrationyear", "yearofmanufacture", "regyear", "yearofregistration"],
  fuelType: ["fuel", "fueltype"],
  colour: ["colour", "color", "exteriorcolour", "paint", "paintcolour"],
  engineSize: ["enginesize", "cc", "enginecc", "enginecapacity", "engine", "enginesizecc"],
};

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Excel on Windows often saves "£" in an older encoding; either is read correctly. */
export function decodeFile(bytes: Uint8Array): { ok: true; text: string } | { ok: false; error: string } {
  if (bytes.length > MAX_BYTES) return { ok: false, error: "That file is too big. Split it into smaller files." };
  const excel = (bytes[0] === 0x50 && bytes[1] === 0x4b) || (bytes[0] === 0xd0 && bytes[1] === 0xcf);
  if (excel) return { ok: false, error: "That's an Excel file. In Excel, choose Save As, pick “CSV”, then upload the new file." };
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return { ok: true, text: new TextDecoder("utf-16le").decode(bytes) };
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder("windows-1252").decode(bytes);
  }
  if (text.includes("\u0000")) return { ok: false, error: "We couldn't read that file. Save your stock list as a CSV file and try again." };
  return { ok: true, text };
}

/** Comma, semicolon or tab separated, with quoted values that may span lines. */
export function parseCsv(text: string): string[][] {
  const s = text.replace(/^\uFEFF/, "").replace(/^sep=.\r?\n/i, "");
  // The separator is whichever appears most in the heading line, outside quotes.
  const first = s.slice(0, s.search(/[\r\n]/) < 0 ? s.length : s.search(/[\r\n]/)).replace(/"[^"]*"/g, "");
  const separator = [",", ";", "\t"].reduce((a, b) => (first.split(b).length > first.split(a).length ? b : a));

  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') value += c;
      else if (s[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && !value.trim()) {
      value = "";
      quoted = true;
    } else if (c === separator) {
      row.push(value);
      value = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      rows.push([...row, value]);
      row = [];
      value = "";
    } else value += c;
  }
  if (value || row.length) rows.push([...row, value]);
  return rows.map((r) => r.map((v) => v.trim())).filter((r) => r.some(Boolean));
}

// ── Reading values the way dealers write them ───────────────────────────────

function fuel(v: string): string {
  const s = v.toLowerCase();
  if (/hybrid|phev|mhev|\bhev\b/.test(s) || (/electric/.test(s) && /petrol|diesel/.test(s))) return "Hybrid";
  if (/electric|\bev\b|\bbev\b/.test(s)) return "Electric";
  if (/diesel|heavy oil/.test(s)) return "Diesel";
  if (/petrol|unleaded/.test(s)) return "Petrol";
  return "";
}
function gearbox(v: string): string {
  const s = v.toLowerCase();
  if (/semi/.test(s)) return "Semi-automatic";
  if (/auto|dsg|cvt|tiptronic|s[- ]?tronic|pdk/.test(s)) return "Automatic";
  if (/^man/.test(s)) return "Manual";
  return "";
}
function body(v: string): string {
  const s = v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const found: [RegExp, string][] = [
    [/convertible|cabrio|roadster|soft ?top/, "Convertible"],
    [/pick[- ]?up/, "Pickup"],
    [/suv|4 ?x ?4|crossover|off[- ]?road/, "SUV"],
    [/estate|tourer|touring/, "Estate"],
    [/coupe/, "Coupe"],
    [/hatch/, "Hatchback"],
    [/saloon|sedan/, "Saloon"],
    [/mpv|people carrier/, "MPV"],
    [/\bvan\b/, "Van"],
    [/^other$/, "Other"],
  ];
  return found.find(([r]) => r.test(s))?.[1] ?? "";
}
/** Never assumed: blank stays blank. The category, when given, goes in the description too. */
function writtenOff(v: string, heading: string): { answer: string; category: string | null } {
  const s = v.toLowerCase().trim();
  // In an "Insurance category" column a bare "N" could be Category N or "no".
  if (s === "n" && /category/i.test(heading)) return { answer: "", category: null };
  if (/^(n|no|none|never|false|clear|not written off)$/.test(s)) return { answer: "No", category: null };
  const category = s.match(/^(?:cat(?:egory)?\.?\s*)?([abcdsn])$/)?.[1]
  if (category) return { answer: "Yes", category: category.toUpperCase() };
  if (/^(y|yes|true)$/.test(s)) return { answer: "Yes", category: null };
  return { answer: "", category: null };
}
const digits = (v: string) => v.replace(/\s*(miles|mi|cc|doors?|dr|seats?|gbp)\.?$/i, "").trim();
const year = (v: string) => v.match(/\b(19|20)\d{2}\b/)?.[0] ?? v;

export type CsvCar = { line: number; car: CarInput };
export type CsvResult =
  | { ok: true; cars: CsvCar[]; ignored: string[] }
  | { ok: false; error: string };

export function readStockList(text: string): CsvResult {
  const [headings, ...rows] = parseCsv(text);
  if (!headings) return { ok: false, error: "That file is empty." };

  const columns = new Map<keyof CarInput, number>();
  const ignored: string[] = [];
  headings.forEach((heading, i) => {
    const key = (Object.keys(HEADINGS) as (keyof CarInput)[]).find((k) => HEADINGS[k].includes(squash(heading)));
    if (key && !columns.has(key)) columns.set(key, i);
    else if (heading) ignored.push(heading);
  });
  if (!columns.has("registration")) {
    return { ok: false, error: "We couldn't find a Registration column. The first row of the file needs to be the column headings." };
  }
  if (!rows.length) return { ok: false, error: "There are no cars under the headings." };
  if (rows.length > MAX_ROWS) {
    return { ok: false, error: `That file has ${rows.length.toLocaleString("en-GB")} cars. Upload up to ${MAX_ROWS} at a time.` };
  }

  const cars = rows.map((row, i) => {
    const get = (key: keyof CarInput) => (columns.has(key) ? row[columns.get(key)!] ?? "" : "");
    const off = writtenOff(get("writtenOff"), headings[columns.get("writtenOff") ?? -1] ?? "");
    let description = get("description");
    if (off.category && !new RegExp(`\\bcat(egory)?\\.?\\s*${off.category}\\b`, "i").test(description)) {
      description = `${description}\n\nPreviously written off: Category ${off.category}.`.trim();
    }
    const car: CarInput = {
      registration: get("registration").toUpperCase(),
      make: get("make"),
      model: get("model"),
      year: year(get("year")),
      mileage: digits(get("mileage")),
      price: digits(get("price")),
      fuelType: fuel(get("fuelType")),
      gearbox: gearbox(get("gearbox")),
      bodyType: body(get("bodyType")),
      colour: get("colour"),
      doors: digits(get("doors")),
      seats: digits(get("seats")),
      engineSize: digits(get("engineSize")),
      writtenOff: off.answer,
      description,
    };
    return { line: i + 2, car };
  });
  return { ok: true, cars, ignored };
}

/** DVSA's capitals, made readable: VOLKSWAGEN → Volkswagen, GRAND C-MAX → Grand C-MAX. */
export function niceName(v: string | null | undefined): string {
  const s = (v ?? "").trim();
  if (s !== s.toUpperCase()) return s;
  return s.replace(/[^\s-]+/g, (w) => (w.length <= 3 || /\d/.test(w) ? w : w[0] + w.slice(1).toLowerCase()));
}
