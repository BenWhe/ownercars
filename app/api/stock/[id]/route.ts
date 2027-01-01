import { NextRequest, NextResponse } from "next/server";
import { SITE_ID } from "@/lib/site/config";
import { requireDealer, UUID } from "@/lib/stock/dealer";
import { validateCar } from "@/lib/stock/rules";

// PATCH /api/stock/:id  — saves changes to one of the dealer's own cars.
// The registration stays as it was: a different car is a different advert.
export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await requireDealer();
  if (!access.ok) return access.response;
  if (!UUID.test(id)) return NextResponse.json({ error: "Car not found." }, { status: 404 });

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

  const { data, error } = await access.admin
    .from("adverts")
    .update({ ...checked.value, updated_at: new Date().toISOString() })
    .eq("site", SITE_ID)
    .eq("id", id)
    .eq("seller_id", access.user.id)
    .select("id");
  if (error) {
    console.error("Saving stock failed:", error.message);
    return NextResponse.json({ error: "We couldn't save your changes. Please try again." }, { status: 500 });
  }
  if (!data?.length) return NextResponse.json({ error: "Car not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
