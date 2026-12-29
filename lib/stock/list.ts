import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { SITE_ID } from "@/lib/site/config";

export type Photo = { id: string; image_url: string | null; sort_order: number | null };

export type StockCar = {
  id: string;
  title: string;
  registration: string | null;
  price: number | null;
  mileage: number | null;
  status: string;
  photo: string | null;
  photoCount: number;
  /** We've asked whether it's still for sale and had no answer yet. */
  needsConfirming: boolean;
};

const byOrder = (a: Photo, b: Photo) => (a.sort_order ?? 0) - (b.sort_order ?? 0);

/** One dealer's cars, newest first. Built field by field: nothing internal reaches the browser. */
export async function listStock(admin: SupabaseClient, userId: string): Promise<StockCar[] | null> {
  const { data, error } = await admin
    .from("adverts")
    .select(
      "id, title, registration, price, mileage, status, availability_confirmation_token, advert_photos(id, image_url, sort_order)"
    )
    .eq("site", SITE_ID)
    .eq("seller_id", userId)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) {
    console.error("Loading stock failed:", error.message);
    return null;
  }
  return (data ?? []).map((row) => {
    const photos = [...((row.advert_photos ?? []) as Photo[])].sort(byOrder);
    return {
      id: row.id,
      title: row.title || "Untitled car",
      registration: row.registration,
      price: row.price,
      mileage: row.mileage,
      status: row.status,
      photo: photos[0]?.image_url ?? null,
      photoCount: photos.length,
      needsConfirming: row.status === "published" && !!row.availability_confirmation_token,
    };
  });
}

/** One car for its edit page, or null if it isn't this dealer's. */
export async function getStockCar(admin: SupabaseClient, userId: string, id: string) {
  const { data } = await admin
    .from("adverts")
    .select(
      "id, status, registration, make, model, year, mileage, price, fuel_type, gearbox, body_type, colour, doors, seats, " +
        "engine_size, previously_written_off, description, advert_photos(id, image_url, sort_order)"
    )
    .eq("site", SITE_ID)
    .eq("seller_id", userId)
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const row = data as unknown as Record<string, string | number | null> & { advert_photos: Photo[] | null };
  const text = (k: string) => (row[k] === null || row[k] === undefined ? "" : String(row[k]));
  return {
    id: text("id"),
    status: text("status"),
    photos: [...(row.advert_photos ?? [])].sort(byOrder),
    car: {
      registration: text("registration"),
      make: text("make"),
      model: text("model"),
      year: text("year"),
      mileage: text("mileage"),
      price: text("price"),
      fuelType: text("fuel_type"),
      gearbox: text("gearbox"),
      bodyType: text("body_type"),
      colour: text("colour"),
      doors: text("doors"),
      seats: text("seats"),
      engineSize: text("engine_size"),
      writtenOff: text("previously_written_off"),
      description: text("description"),
    },
  };
}
