import { NextRequest, NextResponse } from "next/server";
import { SITE_ID } from "@/lib/site/config";
import { requireDealer, UUID } from "@/lib/stock/dealer";

// PUT /api/stock/:id/photos { first: photoId }  — makes a photo the main one.
// (Adding and removing photos uses /api/upload-photo, as on OwnerCars.)
export async function PUT(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await requireDealer();
  if (!access.ok) return access.response;
  const { admin, user } = access;

  let first: unknown;
  try {
    ({ first } = await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!UUID.test(id) || typeof first !== "string") return NextResponse.json({ error: "Photo not found." }, { status: 404 });

  const { data: car } = await admin
    .from("adverts")
    .select("id")
    .eq("site", SITE_ID)
    .eq("id", id)
    .eq("seller_id", user.id)
    .maybeSingle();
  if (!car) return NextResponse.json({ error: "Car not found." }, { status: 404 });

  const read = () => admin.from("advert_photos").select("id, image_url, sort_order").eq("advert_id", id).order("sort_order");
  const { data: photos } = await read();
  const chosen = photos?.find((p) => p.id === first);
  if (!photos || !chosen) return NextResponse.json({ error: "Photo not found." }, { status: 404 });

  const ordered = [chosen, ...photos.filter((p) => p.id !== first)];
  const saves = await Promise.all(
    ordered.map((p, i) =>
      p.sort_order === i ? { error: null } : admin.from("advert_photos").update({ sort_order: i }).eq("id", p.id).eq("advert_id", id)
    )
  );
  if (saves.some((s) => s.error)) {
    return NextResponse.json({ error: "We couldn't change the main photo. Please try again." }, { status: 500 });
  }
  const { data: now } = await read();
  return NextResponse.json({ photos: now ?? [] });
}
