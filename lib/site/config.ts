// Which site this deployment serves. One codebase and one database power two
// sites: OwnerCars (private sellers only) and DealerYard (trade sellers only).
//
// The site is fixed at build time by NEXT_PUBLIC_SITE_ID, set per Vercel
// project. It is never taken from the request host, so a preview URL or a
// mis-pointed domain can't make one site serve the other's adverts.
//
// Unset means OwnerCars, so the existing OwnerCars project needs no new
// environment variable and behaves exactly as before. An unknown value stops
// the build rather than guessing.

export type SiteId = "ownercars" | "dealeryard";
export type SellerType = "private" | "trade";

export type SiteConfig = {
  id: SiteId;
  name: string;
  /** Canonical origin, no trailing slash. */
  url: string;
  /** The only kind of seller whose adverts this site shows. */
  sellerType: SellerType;
  contactEmail: string;
  /** Sender for emails this site sends itself (verified Resend domain). */
  emailFrom: string;
};

export const SITES: Record<SiteId, SiteConfig> = {
  ownercars: {
    id: "ownercars",
    name: "OwnerCars",
    url: "https://www.ownercars.co.uk",
    sellerType: "private",
    contactEmail: "contact@ownercars.co.uk",
    emailFrom: "OwnerCars <noreply@mail.ownercars.co.uk>",
  },
  dealeryard: {
    id: "dealeryard",
    name: "DealerYard",
    url: "https://www.dealeryard.co.uk",
    sellerType: "trade",
    contactEmail: "contact@dealeryard.co.uk",
    emailFrom: "DealerYard <noreply@mail.dealeryard.co.uk>",
  },
};

export function resolveSiteId(raw: string | undefined | null): SiteId {
  const value = (raw ?? "").trim().toLowerCase();
  if (!value) return "ownercars";
  if (value === "ownercars" || value === "dealeryard") return value;
  throw new Error(`NEXT_PUBLIC_SITE_ID must be "ownercars" or "dealeryard", got "${raw}"`);
}

// Written out in full so Next.js inlines the value into client bundles too.
export const SITE_ID: SiteId = resolveSiteId(process.env.NEXT_PUBLIC_SITE_ID);
export const SITE: SiteConfig = SITES[SITE_ID];

/**
 * Moderation and the security dashboard stay on OwnerCars for both sites, so
 * there is one place to review held messages and suspend accounts.
 */
export const ADMIN_SITE_URL = SITES.ownercars.url;
