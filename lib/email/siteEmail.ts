import { SITES, SITE_ID, type SiteId } from "@/lib/site/config";

// How each site's emails look and who they come from. A message about a
// DealerYard car can be sent from either deployment (held messages are
// approved on OwnerCars), so the site is an argument, not assumed.

/** OwnerCars' sender is set in Vercel, as it always was; DealerYard's is in lib/site/config.ts. */
export function emailSender(site: SiteId = SITE_ID): string | undefined {
  return site === "ownercars" ? process.env.RECONFIRMATION_EMAIL_FROM : SITES[site].emailFrom;
}

const LOOK: Record<SiteId, { header: string; accent: string; logo: string }> = {
  ownercars: { header: "#1c2030", accent: "#2563EB", logo: `Owner<span style="color:#2563EB;">Cars</span>` },
  dealeryard: { header: "#071e1a", accent: "#0f6e56", logo: `Dealer<span style="color:#8ee6c0;">Yard</span>` },
};

export function emailLook(site: SiteId = SITE_ID) {
  return LOOK[site];
}
