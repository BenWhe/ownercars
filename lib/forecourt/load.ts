import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/messages/send";
import { SITE_ID } from "@/lib/site/config";
import { slugFor } from "@/lib/forecourt/rules";

// A dealer's own page: /dealers/<slug>. It exists once they're approved and
// have published a car or opened its settings. The address never changes by
// itself, because it may be printed on a QR code.

export type ForecourtSettings = { slug: string; colour: string; logo_url: string | null; about: string | null; hours: string | null };
const SETTINGS = "slug, colour, logo_url, about, hours";

export type ForecourtCar = {
  id: string;
  title: string;
  make: string;
  price: number;
  mileage: number | null;
  year: number | null;
  photo: string | null;
  facts: string[];
};

export type Forecourt = ForecourtSettings & {
  name: string;
  company: string | null;
  address: string;
  town: string;
  phone: string | null;
  website: string | null;
  cars: ForecourtCar[];
};

/** The dealer's page settings, set up with an address of their own the first time. */
export async function ensureForecourt(admin: SupabaseClient, userId: string, tradingName: string): Promise<ForecourtSettings | null> {
  // The signal stops React reusing an earlier answer: within one page render it
  // remembers repeated reads, so a page just set up would still look missing.
  const mine = () =>
    admin.from("dealer_forecourts").select(SETTINGS).eq("user_id", userId).abortSignal(new AbortController().signal).maybeSingle();
  const first = await mine();
  if (first.data) return first.data;
  if (first.error) {
    console.error("Loading a dealer's page failed:", first.error.message);
    return null;
  }
  const base = slugFor(tradingName);
  for (let i = 1; i <= 20; i++) {
    const { error } = await admin.from("dealer_forecourts").insert({ user_id: userId, slug: i === 1 ? base : `${base}-${i}` });
    if (!error) break;
    // Taken by another dealer, or this one was set up a moment ago.
    if (error.code !== "23505") {
      console.error("Setting up a dealer's page failed:", error.message);
      return null;
    }
    const again = await mine();
    if (again.data) return again.data;
  }
  return (await mine()).data;
}

/** The address of a dealer's page, if they have one. */
export async function forecourtPath(admin: SupabaseClient, userId: string): Promise<string | null> {
  const { data } = await admin.from("dealer_forecourts").select("slug").eq("user_id", userId).maybeSingle();
  return data ? `/dealers/${data.slug}` : null;
}

/** An approved dealer's page and live cars, newest first. Null if there isn't one. */
export async function getForecourt(slug: string): Promise<Forecourt | null> {
  const admin = createAdminClient();
  if (!admin || !/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  const { data: page } = await admin.from("dealer_forecourts").select(`user_id, ${SETTINGS}`).eq("slug", slug).maybeSingle();
  if (!page) return null;

  const [{ data: d }, { data: rows, error }] = await Promise.all([
    admin
      .from("dealer_profiles")
      .select("trading_name, legal_name, company_number, address_line1, address_line2, town, postcode, phone, website, status")
      .eq("user_id", page.user_id)
      .maybeSingle(),
    admin
      .from("adverts")
      .select("id, make, model, year, price, mileage, fuel_type, gearbox, advert_photos(image_url, sort_order)")
      .eq("site", SITE_ID)
      .eq("seller_id", page.user_id)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(500),
  ]);
  if (!d || d.status !== "approved") return null;
  if (error) throw new Error(`Loading a dealer's cars failed: ${error.message}`);

  return {
    slug: page.slug,
    colour: page.colour,
    logo_url: page.logo_url,
    about: page.about,
    hours: page.hours,
    name: d.trading_name,
    company: d.company_number && d.legal_name ? `${d.legal_name}, company no. ${d.company_number}` : null,
    address: [d.address_line1, d.address_line2, d.town, d.postcode].filter(Boolean).join(", "),
    town: d.town,
    phone: d.phone,
    website: d.website,
    cars: (rows ?? []).map((r) => ({
      id: r.id,
      title: [r.year, r.make, r.model].filter(Boolean).join(" ") || "Car",
      make: r.make ?? "",
      price: Number(r.price ?? 0),
      mileage: r.mileage,
      year: r.year,
      photo: [...(r.advert_photos ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))[0]?.image_url ?? null,
      facts: [r.mileage === null ? null : `${Number(r.mileage).toLocaleString("en-GB")} miles`, r.fuel_type, r.gearbox].filter(
        (v): v is string => !!v
      ),
    })),
  };
}
