import "server-only";

import { createAdminClient } from "@/lib/messages/send";
import { forecourtPath } from "@/lib/forecourt/load";
import { SITE_ID } from "@/lib/site/config";

export type AdvertDealer = {
  tradingName: string;
  /** The registered company behind the trading name, when it's a company. */
  company: string | null;
  address: string;
  phone: string | null;
  website: string | null;
  /** Their own page, if it's set up. */
  page: string | null;
};

/**
 * Who is selling a live DealerYard car: only what dealers are told is shown
 * on their adverts, plus a company's public registered name and number. Null
 * unless the dealer is currently approved.
 */
export async function getAdvertDealer(advertId: string): Promise<AdvertDealer | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data: advert } = await admin
    .from("adverts")
    .select("seller_id")
    .eq("site", SITE_ID)
    .eq("id", advertId)
    .eq("status", "published")
    .maybeSingle();
  if (!advert?.seller_id) return null;

  const { data: d } = await admin
    .from("dealer_profiles")
    .select("trading_name, legal_name, company_number, address_line1, address_line2, town, postcode, phone, website, status")
    .eq("user_id", advert.seller_id)
    .maybeSingle();
  if (!d || d.status !== "approved") return null;

  return {
    tradingName: d.trading_name,
    company: d.company_number && d.legal_name ? `${d.legal_name}, company no. ${d.company_number}` : null,
    address: [d.address_line1, d.address_line2, d.town, d.postcode].filter(Boolean).join(", "),
    phone: d.phone,
    website: d.website,
    page: await forecourtPath(admin, advert.seller_id),
  };
}
