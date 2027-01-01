// DealerYard's car search. Pure (no runtime imports), so scripts/test-car-search.ts can run it directly with node.
//
// The whole search lives in the web address: it can be shared, bookmarked and
// stepped back through.

export const PAGE_SIZE = 24;
export const PRICES = [1000, 2000, 3000, 5000, 7500, 10000, 12500, 15000, 20000, 25000, 30000, 40000, 50000, 75000, 100000];
export const MILEAGES = [10000, 20000, 30000, 50000, 75000, 100000, 150000];
export const DISTANCES = [10, 25, 50, 100, 200];
export const SORTS = {
  newest: "Newest first",
  "price-low": "Price: low to high",
  "price-high": "Price: high to low",
  mileage: "Lowest mileage",
  nearest: "Nearest first",
} as const;
export type Sort = keyof typeof SORTS;

/** Everything as text, exactly as the form and the address hold it. Empty means any. */
export type Search = {
  q: string;
  make: string;
  model: string;
  minPrice: string;
  maxPrice: string;
  minYear: string;
  maxMileage: string;
  fuel: string;
  gearbox: string;
  body: string;
  postcode: string;
  within: string;
  sort: string;
};

export const ANY_CAR: Search = {
  q: "", make: "", model: "", minPrice: "", maxPrice: "", minYear: "", maxMileage: "",
  fuel: "", gearbox: "", body: "", postcode: "", within: "", sort: "",
};
const NUMBERS: readonly (keyof Search)[] = ["minPrice", "maxPrice", "minYear", "maxMileage", "within"];
const KEYS = Object.keys(ANY_CAR) as (keyof Search)[];

export function readSearch(params: Record<string, string | string[] | undefined>): { search: Search; page: number } {
  const text = (k: string) => {
    const v = params[k];
    return ((Array.isArray(v) ? v[0] : v) ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  };
  const search = { ...ANY_CAR };
  for (const key of KEYS) {
    const v = text(key);
    search[key] = NUMBERS.includes(key) && !/^\d{1,7}$/.test(v) ? "" : v;
  }
  search.postcode = search.postcode.toUpperCase();
  if (!search.make) search.model = "";
  if (!search.postcode) search.within = "";
  if (!Object.hasOwn(SORTS, search.sort) || search.sort === "newest" || (search.sort === "nearest" && !search.postcode)) search.sort = "";
  const page = /^[1-9]\d{0,3}$/.test(text("page")) ? Number(text("page")) : 1;
  return { search, page };
}

export function searchHref(search: Search, page = 1): string {
  const p = new URLSearchParams();
  for (const key of KEYS) if (search[key]) p.set(key, search[key]);
  if (page > 1) p.set("page", String(page));
  const s = p.toString();
  return s ? `/browse?${s}` : "/browse";
}

/** How many filters are narrowing the results (sorting isn't one). */
export function filterCount(search: Search): number {
  return KEYS.filter((k) => search[k] && !["q", "sort", "postcode"].includes(k)).length;
}

export type SearchRow = {
  id: string;
  make: string | null;
  model: string | null;
  year: number | null;
  price: number | null;
  mileage: number | null;
  fuel_type: string | null;
  gearbox: string | null;
  body_type: string | null;
  colour: string | null;
  nearest_town: string | null;
  latitude: number | null;
  longitude: number | null;
  published_at: string | null;
  dealer: string;
};

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const squash = (s: string) => fold(s).replace(/[^a-z0-9]/g, "");
const SHORT: Record<string, string> = { vw: "volkswagen", merc: "mercedes", beemer: "bmw", landrover: "land rover" };
// Words people type that describe no particular car.
const FILLER = new Set(["a", "an", "the", "and", "car", "cars", "used", "for", "sale", "in", "near", "with"]);

/** One spelling per make or model, however each dealer typed it, in A to Z order. */
function choices(values: (string | null)[]): string[] {
  const seen = new Map<string, string>();
  for (const v of values) {
    const label = v?.trim();
    if (!label) continue;
    const key = squash(label);
    const had = seen.get(key);
    // "Volkswagen" reads better than "VOLKSWAGEN".
    if (!had || (had === had.toUpperCase() && label !== label.toUpperCase())) seen.set(key, label);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "en-GB", { numeric: true }));
}

export function runSearch(
  rows: SearchRow[],
  search: Search,
  /** Distance from the buyer, when we know where they are. */
  milesTo: ((row: SearchRow) => number | null) | null
): { matches: { row: SearchRow; miles: number | null }[]; makes: string[]; models: string[] } {
  const make = squash(search.make);
  const model = squash(search.model);
  const words = fold(search.q).split(/[^a-z0-9.]+/).filter((w) => w && !FILLER.has(w)).map((w) => SHORT[w] ?? w);
  const at = (key: keyof Search) => (search[key] ? Number(search[key]) : null);
  const [minPrice, maxPrice, minYear, maxMileage, within] =
    [at("minPrice"), at("maxPrice"), at("minYear"), at("maxMileage"), at("within")];
  const equal = (v: string | null, want: string) => !want || fold(v ?? "") === fold(want);
  const least = (v: number | null, want: number | null) => want === null || (v !== null && v >= want);
  const most = (v: number | null, want: number | null) => want === null || (v !== null && v <= want);

  const matches = rows
    .map((row) => ({ row, miles: milesTo ? milesTo(row) : null }))
    .filter(({ row: r, miles }) => {
      if (make && squash(r.make ?? "") !== make) return false;
      if (model && squash(r.model ?? "") !== model) return false;
      if (!equal(r.fuel_type, search.fuel) || !equal(r.gearbox, search.gearbox) || !equal(r.body_type, search.body)) return false;
      if (!least(r.price, minPrice) || !most(r.price, maxPrice) || !least(r.year, minYear) || !most(r.mileage, maxMileage)) return false;
      if (milesTo && within !== null && !most(miles, within)) return false;
      if (!words.length) return true;
      const about = [r.year, r.make, r.model, r.fuel_type, r.gearbox, r.body_type, r.colour, r.nearest_town, r.dealer].join(" ");
      const plain = fold(about);
      const joined = squash(about);
      // Every word must fit somewhere. "3 series" and "3-series", "crv" and "CR-V" all work.
      return words.every((w) => plain.includes(w) || (squash(w).length > 2 && joined.includes(squash(w))));
    });

  const last = (v: number | null) => (v === null ? Infinity : v);
  const newest = (a: SearchRow, b: SearchRow) =>
    (b.published_at ?? "").localeCompare(a.published_at ?? "") || a.id.localeCompare(b.id);
  matches.sort((a, b) => {
    let by = 0;
    if (search.sort === "price-low") by = last(a.row.price) - last(b.row.price);
    else if (search.sort === "price-high") by = (b.row.price ?? 0) - (a.row.price ?? 0);
    else if (search.sort === "mileage") by = last(a.row.mileage) - last(b.row.mileage);
    else if (search.sort === "nearest") by = last(a.miles) - last(b.miles);
    return by || newest(a.row, b.row); // NaN (Infinity - Infinity) falls through to newest
  });

  return {
    matches,
    makes: choices(rows.map((r) => r.make)),
    models: make ? choices(rows.filter((r) => squash(r.make ?? "") === make).map((r) => r.model)) : [],
  };
}
