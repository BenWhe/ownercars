import { NextRequest, NextResponse } from "next/server";
import { ensureForecourt } from "@/lib/forecourt/load";
import { LOGO_MAX_BYTES, validateForecourt } from "@/lib/forecourt/rules";
import { requireDealer } from "@/lib/stock/dealer";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

// PATCH /api/forecourt { colour, about, hours } — the signed-in dealer's own page.
export async function PATCH(req: NextRequest) {
  const access = await requireDealer();
  if (!access.ok) return access.response;
  const { admin, user, dealer } = access;
  const checked = validateForecourt(await req.json().catch(() => null));
  if (!checked.ok) return fail(checked.error, 422);
  if (!(await ensureForecourt(admin, user.id, dealer.trading_name))) return fail("We couldn't save that. Please try again.", 500);
  const { colour, about, hours } = checked.value;
  const { error } = await admin
    .from("dealer_forecourts")
    .update({ colour, about: about || null, hours: hours || null, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);
  return error ? fail("We couldn't save that. Please try again.", 500) : NextResponse.json({ ok: true });
}

/** What the file really is, from its first bytes. SVG isn't accepted: it can carry scripts. */
function imageType(b: Uint8Array): { ext: string; type: string } | null {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: "png", type: "image/png" };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  const at = (i: number) => String.fromCharCode(...b.slice(i, i + 4));
  return at(0) === "RIFF" && at(8) === "WEBP" ? { ext: "webp", type: "image/webp" } : null;
}

// POST /api/forecourt (form data: logo) — replaces the logo.
export async function POST(req: NextRequest) {
  const access = await requireDealer();
  if (!access.ok) return access.response;
  const { admin, user, dealer } = access;
  const file = (await req.formData().catch(() => null))?.get("logo");
  if (!(file instanceof File)) return fail("Choose a logo first.", 400);
  if (file.size > LOGO_MAX_BYTES) return fail("That logo is too large. The limit is 1 MB.", 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = imageType(bytes);
  if (!kind) return fail("Please use a PNG, JPEG or WebP image.", 400);

  const page = await ensureForecourt(admin, user.id, dealer.trading_name);
  if (!page) return fail("We couldn't save that. Please try again.", 500);
  const store = admin.storage.from("advert-photos");
  const path = `dealer-logos/${page.slug}-${Date.now()}.${kind.ext}`;
  const { error: uploadError } = await store.upload(path, bytes, { contentType: kind.type });
  if (uploadError) return fail("We couldn't upload that. Please try again.", 500);
  const url = store.getPublicUrl(path).data.publicUrl;
  const { error } = await admin.from("dealer_forecourts").update({ logo_url: url, updated_at: new Date().toISOString() }).eq("user_id", user.id);
  if (error) return fail("We couldn't save that. Please try again.", 500);
  const old = page.logo_url?.split("/advert-photos/")[1];
  if (old?.startsWith("dealer-logos/")) await store.remove([old]);
  return NextResponse.json({ ok: true, logo: url });
}

// DELETE /api/forecourt — goes back to showing the name instead of a logo.
export async function DELETE() {
  const access = await requireDealer();
  if (!access.ok) return access.response;
  const { admin, user } = access;
  const { data } = await admin.from("dealer_forecourts").select("logo_url").eq("user_id", user.id).maybeSingle();
  const { error } = await admin.from("dealer_forecourts").update({ logo_url: null }).eq("user_id", user.id);
  if (error) return fail("We couldn't remove that. Please try again.", 500);
  const old = data?.logo_url?.split("/advert-photos/")[1];
  if (old?.startsWith("dealer-logos/")) await admin.storage.from("advert-photos").remove([old]);
  return NextResponse.json({ ok: true });
}
