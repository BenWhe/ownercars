import "server-only";

import { roughMiles } from "@/lib/geocode/distance";
import { geocodePostcode } from "@/lib/geocode/lookup";
import { createAdminClient } from "@/lib/messages/send";
import { SITE_ID } from "@/lib/site/config";
import { PAGE_SIZE, runSearch, type Search, type SearchRow } from "@/lib/stock/search";

export type CarCard = {
  id: string;
  title: string;
  price: number | null;
  photo: string | null;
  facts: string[];
  dealer: string;
  town: string | null;
  miles: number | null;
};

export type BrowseResult = {
  cars: CarCard[];
  total: number;
  /** All live cars, before filtering. */
  live: number;
  page: number;
  pages: number;
  makes: string[];
  models: string[];
  postcodeProblem: boolean;
};

const BATCH = 1000; // the database's own limit per request
// Enough for a hundred full forecourts. Past this, move the filtering into SQL.
const MAX_CARS = 5000;

/** A full postcode, or just its first half ("EX13"). */
async function locate(text: string): Promise<{ latitude: number; longitude: number } | null> {
  const s = text.replace(/\s+/g, "");
  if (/^[A-Z]{1,2}\d[A-Z\d]?$/.test(s)) {
    try {
      const res = await fetch(`https://api.postcodes.io/outcodes/${s}`, { signal: AbortSignal.timeout(4000) });
      const { result } = await res.json();
      return result?.latitude && result?.longitude ? { latitude: result.latitude, longitude: result.longitude } : null;
    } catch {
      return null;
    }
  }
  return /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(s) ? geocodePostcode(s) : null;
}

/**
 * One page of live cars from approved dealers, or null if the database can't
 * be read. The server key is used for dealer names and distances; what goes to
 * the browser is built field by field.
 */
export async function browseCars(search: Search, wantedPage: number): Promise<BrowseResult | null> {
  const admin = createAdminClient();
  if (!admin) return null;

  async function loadCars() {
    const all: (Omit<SearchRow, "dealer"> & { seller_id: string })[] = [];
    for (let from = 0; from < MAX_CARS; from += BATCH) {
      const { data, error } = await admin!
        .from("adverts")
        .select(
          "id, seller_id, make, model, year, price, mileage, fuel_type, gearbox, body_type, colour, nearest_town, latitude, longitude, published_at"
        )
        .eq("site", SITE_ID)
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .order("id")
        .range(from, from + BATCH - 1);
      if (error) throw error;
      all.push(...((data ?? []) as typeof all));
      if ((data?.length ?? 0) < BATCH) break;
    }
    return all;
  }

  try {
    const [cars, dealers, buyer] = await Promise.all([
      loadCars(),
      admin.from("dealer_profiles").select("user_id, trading_name").eq("status", "approved").limit(BATCH),
      search.postcode ? locate(search.postcode) : null,
    ]);
    if (dealers.error) throw dealers.error;

    const names = new Map((dealers.data ?? []).map((d) => [d.user_id as string, d.trading_name as string]));
    const rows = cars.filter((c) => names.has(c.seller_id)).map((c) => ({ ...c, dealer: names.get(c.seller_id)! }));
    const { matches, makes, models } = runSearch(rows, search, buyer && ((row) => roughMiles(buyer, row)));

    const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
    const page = Math.min(wantedPage, pages);
    const shown = matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const photos = new Map<string, string>();
    if (shown.length) {
      const { data, error } = await admin
        .from("advert_photos")
        .select("advert_id, image_url, sort_order")
        .in("advert_id", shown.map((m) => m.row.id))
        .order("sort_order");
      if (error) throw error;
      for (const p of data ?? []) if (p.image_url && !photos.has(p.advert_id)) photos.set(p.advert_id, p.image_url);
    }

    return {
      cars: shown.map(({ row, miles }) => ({
        id: row.id,
        title: [row.year, row.make, row.model].filter(Boolean).join(" ") || "Car",
        price: row.price,
        photo: photos.get(row.id) ?? null,
        facts: [
          row.mileage === null ? null : `${Number(row.mileage).toLocaleString("en-GB")} miles`,
          row.fuel_type, row.gearbox, row.body_type,
        ].filter((v): v is string => !!v),
        dealer: row.dealer,
        town: row.nearest_town,
        miles,
      })),
      total: matches.length,
      live: rows.length,
      page, pages, makes, models,
      postcodeProblem: !!search.postcode && !buyer,
    };
  } catch (err) {
    console.error("Browsing cars failed:", err);
    return null;
  }
}
