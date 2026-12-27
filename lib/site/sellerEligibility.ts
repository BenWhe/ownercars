import type { SupabaseClient } from "@supabase/supabase-js";
import { SITE } from "@/lib/site/config";
import { decideEligibility, type EligibilityResult } from "@/lib/site/eligibilityRules";

// Who may create adverts on this site.
//
// OwnerCars is private sellers only: a dealer account is refused, because a
// trader advertising as a private seller is a banned practice under the
// Digital Markets, Competition and Consumers Act 2024. Anyone else may list,
// exactly as before (including accounts with no profile row yet).
//
// DealerYard is trade only: the account must be a dealer whose business
// details have been checked and approved. Anything else, including a failed
// lookup, is refused.

export async function checkSellerEligibility(
  admin: SupabaseClient,
  userId: string
): Promise<EligibilityResult> {
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("seller_type")
    .eq("id", userId)
    .maybeSingle();

  let dealer: { status: string | null } | null = null;
  let dealerError = null;
  if (SITE.sellerType === "trade" && profile?.seller_type === "trade") {
    const res = await admin.from("dealer_profiles").select("status").eq("user_id", userId).maybeSingle();
    dealer = res.data as { status: string | null } | null;
    dealerError = res.error;
  }

  // On OwnerCars a lookup error must not block private sellers (it would if the
  // column were missing), so only a confirmed dealer account is refused there.
  return decideEligibility(SITE, profile as { seller_type: string | null } | null, dealer, !!(profileError || dealerError));
}
