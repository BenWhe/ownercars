import "server-only";

import { namesMatch } from "@/lib/dealers/rules";

// Companies House public data API: free, needs a REST key
// (COMPANIES_HOUSE_API_KEY), sent as the Basic auth username.
// https://developer-specs.company-information.service.gov.uk/

export type CompanyCheck =
  | {
      checked: true;
      found: true;
      number: string;
      name: string;
      status: string;
      type: string | null;
      incorporated: string | null;
      office: string | null;
      /** Advisory: does the trading name look like this company? */
      tradingNameMatches: boolean;
      checkedAt: string;
    }
  | { checked: true; found: false; number: string; checkedAt: string }
  | { checked: false; number: string; reason: string; checkedAt: string };

type ChAddress = {
  address_line_1?: string;
  address_line_2?: string;
  locality?: string;
  region?: string;
  postal_code?: string;
  premises?: string;
};

function formatOffice(a: ChAddress | undefined): string | null {
  if (!a) return null;
  const line1 = [a.premises, a.address_line_1].filter(Boolean).join(" ");
  const parts = [line1, a.address_line_2, a.locality, a.region, a.postal_code].filter(Boolean);
  return parts.length ? parts.join(", ") : null;
}

/**
 * Look a company up by number. Never throws: if the key is missing or the
 * service is down the result says why, and sign-up carries on for a person
 * to check by hand.
 */
export async function checkCompany(number: string, tradingName: string): Promise<CompanyCheck> {
  const checkedAt = new Date().toISOString();
  const key = process.env.COMPANIES_HOUSE_API_KEY;
  if (!key) return { checked: false, number, reason: "No Companies House key configured", checkedAt };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(
      `https://api.company-information.service.gov.uk/company/${encodeURIComponent(number)}`,
      {
        headers: { Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}` },
        signal: controller.signal,
        cache: "no-store",
      }
    );
    if (res.status === 404) return { checked: true, found: false, number, checkedAt };
    if (!res.ok) return { checked: false, number, reason: `Companies House returned ${res.status}`, checkedAt };

    const data = (await res.json()) as {
      company_name?: string;
      company_status?: string;
      type?: string;
      date_of_creation?: string;
      registered_office_address?: ChAddress;
    };
    const name = data.company_name ?? "";
    return {
      checked: true,
      found: true,
      number,
      name,
      status: data.company_status ?? "unknown",
      type: data.type ?? null,
      incorporated: data.date_of_creation ?? null,
      office: formatOffice(data.registered_office_address),
      tradingNameMatches: namesMatch(tradingName, name),
      checkedAt,
    };
  } catch (err) {
    const reason = err instanceof Error && err.name === "AbortError" ? "Companies House timed out" : "Companies House unreachable";
    return { checked: false, number, reason, checkedAt };
  } finally {
    clearTimeout(timer);
  }
}

/** Plain-English company status for messages. */
export function companyStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    active: "active",
    dissolved: "dissolved",
    liquidation: "in liquidation",
    receivership: "in receivership",
    administration: "in administration",
    "voluntary-arrangement": "in a voluntary arrangement",
    "converted-closed": "closed",
    "insolvency-proceedings": "in insolvency proceedings",
    registered: "registered",
    removed: "removed",
    closed: "closed",
    open: "open",
  };
  return labels[status] ?? status.replace(/-/g, " ");
}
