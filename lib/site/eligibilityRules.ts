// Pure rules for who may create adverts on each site. No runtime imports, so
// scripts/test-site-scope.ts can run it directly with node.
import type { SiteConfig } from "./config";

export type EligibilityResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

type ProfileRow = { seller_type: string | null } | null;
type DealerRow = { status: string | null } | null;

/** Pure decision, so it can be tested without a database. */
export function decideEligibility(
  site: Pick<SiteConfig, "sellerType" | "name" | "contactEmail">,
  profile: ProfileRow,
  dealer: DealerRow,
  lookupFailed: boolean
): EligibilityResult {
  const isDealer = profile?.seller_type === "trade";

  if (site.sellerType === "private") {
    if (isDealer) {
      return {
        ok: false,
        status: 403,
        error: `${site.name} is for private sellers only. Dealer accounts can advertise on DealerYard.`,
      };
    }
    return { ok: true };
  }

  if (lookupFailed) {
    return { ok: false, status: 503, error: "We couldn't check your dealer account. Please try again." };
  }
  if (!isDealer) {
    return { ok: false, status: 403, error: `${site.name} is for registered dealers only.` };
  }
  if (dealer?.status !== "approved") {
    return {
      ok: false,
      status: 403,
      error: `Your dealer account is waiting for approval. We'll email you when it's ready, or contact ${site.contactEmail}.`,
    };
  }
  return { ok: true };
}
