import { NextRequest, NextResponse } from "next/server";
import { getSignedInUser } from "@/lib/dealers/session";
import { createAdminClient } from "@/lib/messages/send";
import { SITE, SITE_ID } from "@/lib/site/config";
import { UUID } from "@/lib/stock/dealer";

// POST /api/count { kind: "view" | "call", id } or { kind: "page" | "call", slug }
//
// Adds one to a dealer's totals (lib/forecourt/results.ts). Nothing about the
// visitor is stored, and dealers looking at their own cars aren't counted.
// Always answers 204, so it says nothing about what exists.
const done = () => new NextResponse(null, { status: 204 });

export async function POST(req: NextRequest) {
  const admin = createAdminClient();
  if (SITE.sellerType !== "trade" || !admin) return done();
  // Only our own pages: stops another website's visitors adding to the totals.
  const from = req.headers.get("sec-fetch-site");
  if (from && from !== "same-origin") return done();
  const { kind, id, slug } = (await req.json().catch(() => null)) ?? {};

  let seller: string | null = null;
  let subject: string | null = null;
  if ((kind === "page" || kind === "call") && typeof slug === "string") {
    const { data } = await admin.from("dealer_forecourts").select("user_id").eq("slug", slug).maybeSingle();
    seller = subject = data?.user_id ?? null;
  } else if ((kind === "view" || kind === "call") && typeof id === "string" && UUID.test(id)) {
    const { data } = await admin
      .from("adverts").select("seller_id").eq("site", SITE_ID).eq("id", id).eq("status", "published").maybeSingle();
    seller = data?.seller_id ?? null;
    subject = id;
  }
  if (!seller || !subject) return done();
  if ((await getSignedInUser())?.id === seller) return done();

  const { error } = await admin.rpc("count_dealer_event", { p_subject: subject, p_seller: seller, p_kind: kind });
  if (error) console.error("Counting failed:", error.message);
  return done();
}
