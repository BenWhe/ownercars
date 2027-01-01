import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { geocodePostcode } from "@/lib/geocode/lookup";
import { lookupVehicle } from "@/lib/mot/client";
import { SITE_ID } from "@/lib/site/config";
import type { Dealer } from "@/lib/stock/dealer";
import { UNSOLD_CAP, type CarColumns } from "@/lib/stock/rules";

export type AddResult =
  | { ok: true; id: string; registration: string }
  | { ok: false; registration: string; why: "duplicate" | "full"; error: string; existingId?: string };

/** Runs a few at a time, so a long list doesn't flood the service it calls. */
export async function inTurn<A, B>(items: A[], atOnce: number, work: (item: A) => Promise<B>): Promise<B[]> {
  const out: B[] = [];
  for (let i = 0; i < items.length; i += atOnce) out.push(...(await Promise.all(items.slice(i, i + atOnce).map(work))));
  return out;
}

/**
 * Adds checked cars to a dealer's stock as drafts, one answer per car in the
 * same order. Null if the database failed, in which case none were added.
 */
export async function addCars(
  { admin, user, dealer }: { admin: SupabaseClient; user: { id: string; email: string | null }; dealer: Dealer },
  cars: { registration: string; value: CarColumns }[]
): Promise<AddResult[] | null> {
  const { data: unsold, error: stockError } = await admin
    .from("adverts")
    .select("id, registration")
    .eq("site", SITE_ID)
    .eq("seller_id", user.id)
    .neq("status", "sold")
    .limit(UNSOLD_CAP + 1);
  if (stockError) {
    console.error("Checking stock failed:", stockError.message);
    return null;
  }

  const have = new Map<string, string | undefined>((unsold ?? []).map((c) => [c.registration, c.id]));
  let room = UNSOLD_CAP - (unsold?.length ?? 0);
  const refused = new Map<number, AddResult>();
  const accepted: { at: number; registration: string; value: CarColumns }[] = [];
  cars.forEach(({ registration, value }, at) => {
    if (have.has(registration)) {
      refused.set(at, { ok: false, registration, why: "duplicate", error: "This car is already in your stock.", existingId: have.get(registration) });
    } else if (room < 1) {
      refused.set(at, { ok: false, registration, why: "full", error: "Your stock list is full. Mark cars as sold or delete old drafts first." });
    } else {
      room--;
      have.set(registration, undefined);
      accepted.push({ at, registration, value });
    }
  });

  const ids = new Map<string, string>();
  if (accepted.length) {
    // Neither lookup is essential: a car can still be added if one is down.
    const [records, geo] = await Promise.all([
      inTurn(accepted, 5, (c) => lookupVehicle(c.registration).catch(() => null)),
      geocodePostcode(dealer.postcode).catch(() => null),
    ]);
    const rows = accepted.map(({ registration, value }, i) => ({
      ...value,
      site: SITE_ID,
      seller_id: user.id,
      seller_email: user.email,
      registration,
      lookup_data: records[i],
      // The dealer's own premises, as checked by us, and the town they gave.
      postcode: geo?.postcode ?? dealer.postcode,
      latitude: geo?.latitude ?? null,
      longitude: geo?.longitude ?? null,
      nearest_town: dealer.town,
      status: "draft",
      paid: false,
      promo_code: null,
    }));
    const { data, error } = await admin.from("adverts").insert(rows).select("id, registration");
    if (error || !data) {
      console.error("Adding stock failed:", error?.message);
      return null;
    }
    for (const row of data) ids.set(row.registration, row.id);
  }

  return cars.map(({ registration }, at) => refused.get(at) ?? { ok: true, id: ids.get(registration)!, registration });
}
