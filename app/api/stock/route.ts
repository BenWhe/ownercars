import { NextRequest, NextResponse } from "next/server";
import { geocodePostcode } from "@/lib/geocode/lookup";
import { lookupVehicle } from "@/lib/mot/client";
import { SITE_ID } from "@/lib/site/config";
import { requireDealer } from "@/lib/stock/dealer";
import { UNSOLD_CAP, validateCar } from "@/lib/stock/rules";

// POST /api/stock  — adds a car to the signed-in dealer's stock, as a draft.
export async function POST(req: NextRequest) {
  const access = await requireDealer();
  if (!access.ok) return access.response;
  const { admin, user, dealer } = access;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const checked = validateCar(body ?? {}, new Date().getFullYear());
  if (!checked.ok) {
    return NextResponse.json({ error: "Please check the highlighted boxes.", errors: checked.errors }, { status: 422 });
  }
  const { registration, value } = checked;

  const { data: unsold, error: stockError } = await admin
    .from("adverts")
    .select("id, registration")
    .eq("site", SITE_ID)
    .eq("seller_id", user.id)
    .neq("status", "sold")
    .limit(UNSOLD_CAP + 1);
  if (stockError) return NextResponse.json({ error: "We couldn't check your stock. Please try again." }, { status: 500 });

  const existing = unsold?.find((c) => c.registration === registration);
  if (existing) {
    return NextResponse.json(
      { error: "This car is already in your stock.", errors: { registration: "This car is already in your stock." }, existingId: existing.id },
      { status: 409 }
    );
  }
  if ((unsold?.length ?? 0) >= UNSOLD_CAP) {
    return NextResponse.json({ error: "Your stock list is full. Mark cars as sold or delete old drafts first." }, { status: 409 });
  }

  // Neither lookup is essential: a car can still be added if one is down.
  const [record, geo] = await Promise.all([
    lookupVehicle(registration).catch(() => null),
    geocodePostcode(dealer.postcode).catch(() => null),
  ]);

  const car = {
    ...value,
    site: SITE_ID,
    seller_id: user.id,
    seller_email: user.email,
    registration,
    lookup_data: record,
    // The dealer's own premises, as checked by us, and the town they gave.
    postcode: geo?.postcode ?? dealer.postcode,
    latitude: geo?.latitude ?? null,
    longitude: geo?.longitude ?? null,
    nearest_town: dealer.town,
    status: "draft",
    paid: false,
    promo_code: null,
  };

  const { data, error } = await admin
    .from("adverts")
    .insert(car)
    .select("id")
    .single();

  if (error) {
    console.error("Adding stock failed:", error.message);
    return NextResponse.json({ error: "We couldn't save that car. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ id: data.id });
}
