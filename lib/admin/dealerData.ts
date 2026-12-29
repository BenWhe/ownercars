import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompanyCheck } from "@/lib/dealers/companiesHouse";

// Dealer applications for the admin dashboard: everything waiting for a
// decision, plus the most recent decisions so they can be suspended or
// reinstated.

export type DealerApplication = {
  userId: string;
  tradingName: string;
  legalName: string | null;
  businessType: string | null;
  companyNumber: string | null;
  companies: CompanyCheck | null;
  address: string;
  phone: string | null;
  website: string | null;
  status: string;
  statusNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  signupIp: string | null;
  signupCountry: string | null;
  email: string | null;
  emailConfirmed: boolean;
  contactName: string | null;
};

const COLUMNS =
  "user_id, trading_name, legal_name, business_type, company_number, companies_house, address_line1, address_line2, town, postcode, phone, website, status, status_note, created_at, reviewed_at, signup_ip, signup_country";

type Row = {
  user_id: string;
  trading_name: string;
  legal_name: string | null;
  business_type: string | null;
  company_number: string | null;
  companies_house: CompanyCheck | null;
  address_line1: string;
  address_line2: string | null;
  town: string;
  postcode: string;
  phone: string | null;
  website: string | null;
  status: string;
  status_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  signup_ip: string | null;
  signup_country: string | null;
};

async function enrich(admin: SupabaseClient, rows: Row[]): Promise<DealerApplication[]> {
  return Promise.all(
    rows.map(async (r) => {
      let email: string | null = null;
      let emailConfirmed = false;
      let contactName: string | null = null;
      try {
        const { data } = await admin.auth.admin.getUserById(r.user_id);
        email = data?.user?.email ?? null;
        emailConfirmed = !!data?.user?.email_confirmed_at;
        const meta = (data?.user?.user_metadata ?? {}) as Record<string, unknown>;
        contactName = typeof meta.full_name === "string" ? meta.full_name : null;
      } catch {
        // Shown as unknown.
      }
      return {
        userId: r.user_id,
        tradingName: r.trading_name,
        legalName: r.legal_name,
        businessType: r.business_type,
        companyNumber: r.company_number,
        companies: r.companies_house,
        address: [r.address_line1, r.address_line2, r.town, r.postcode].filter(Boolean).join(", "),
        phone: r.phone,
        website: r.website,
        status: r.status,
        statusNote: r.status_note,
        createdAt: r.created_at,
        reviewedAt: r.reviewed_at,
        signupIp: r.signup_ip,
        signupCountry: r.signup_country,
        email,
        emailConfirmed,
        contactName,
      };
    })
  );
}

export async function loadDealerApplications(
  admin: SupabaseClient
): Promise<{ pending: DealerApplication[]; recent: DealerApplication[]; error: string | null }> {
  const [pendingRes, recentRes] = await Promise.all([
    admin.from("dealer_profiles").select(COLUMNS).eq("status", "pending").order("created_at", { ascending: true }).limit(50),
    admin.from("dealer_profiles").select(COLUMNS).neq("status", "pending").order("updated_at", { ascending: false }).limit(25),
  ]);
  const error = pendingRes.error?.message ?? recentRes.error?.message ?? null;
  const [pending, recent] = await Promise.all([
    enrich(admin, (pendingRes.data ?? []) as Row[]),
    enrich(admin, (recentRes.data ?? []) as Row[]),
  ]);
  return { pending, recent, error };
}
