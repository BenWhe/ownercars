import "server-only";

import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSignedInUser } from "@/lib/dealers/session";
import { createAdminClient } from "@/lib/messages/send";
import { SITE } from "@/lib/site/config";
import { decideEligibility, type EligibilityResult } from "@/lib/site/eligibilityRules";

export type Dealer = {
  trading_name: string;
  town: string;
  postcode: string;
  status: string;
};

type User = NonNullable<Awaited<ReturnType<typeof getSignedInUser>>>;

/** A dealer's details, and whether they may list on this site right now. */
export async function loadDealer(
  admin: SupabaseClient,
  userId: string
): Promise<{ dealer: Dealer | null; eligibility: EligibilityResult }> {
  const [profile, details] = await Promise.all([
    admin.from("profiles").select("seller_type").eq("id", userId).maybeSingle(),
    admin.from("dealer_profiles").select("trading_name, town, postcode, status").eq("user_id", userId).maybeSingle(),
  ]);
  const dealer = details.data as Dealer | null;
  return {
    dealer,
    eligibility: decideEligibility(
      SITE,
      profile.data as { seller_type: string | null } | null,
      dealer,
      !!(profile.error || details.error)
    ),
  };
}

/** Every stock API starts here: DealerYard only, signed in, approved. */
export async function requireDealer(): Promise<
  { ok: true; admin: SupabaseClient; user: User; dealer: Dealer } | { ok: false; response: NextResponse }
> {
  const refuse = (error: string, status: number) => ({ ok: false as const, response: NextResponse.json({ error }, { status }) });
  if (SITE.sellerType !== "trade") return refuse("Not found.", 404);

  const user = await getSignedInUser();
  if (!user) return refuse("Please sign in again.", 401);
  const admin = createAdminClient();
  if (!admin) return refuse("Server configuration error.", 500);

  const { dealer, eligibility } = await loadDealer(admin, user.id);
  if (!eligibility.ok) return refuse(eligibility.error, eligibility.status);
  return { ok: true, admin, user, dealer: dealer! };
}

/**
 * The private-seller routes that edit or publish an advert. They don't check
 * dealer approval, the live limit or DealerYard's rules, so they're closed there.
 */
export function refuseOnTradeSite(): NextResponse | null {
  return SITE.sellerType === "trade"
    ? NextResponse.json({ error: "Please use your stock page." }, { status: 404 })
    : null;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
