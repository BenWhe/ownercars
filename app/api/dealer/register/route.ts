import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/messages/send";
import { getRequestContext } from "@/lib/security/requestContext";
import { geocodePostcode } from "@/lib/geocode/lookup";
import { SITE, SITE_ID } from "@/lib/site/config";
import { BUSINESS_TYPES, validateDealerSignup, type FieldErrors } from "@/lib/dealers/rules";
import { checkCompany, companyStatusLabel, type CompanyCheck } from "@/lib/dealers/companiesHouse";
import {
  dealerYardConfirmLink,
  notifyAdminOfDealerApplication,
  sendDealerConfirmEmail,
} from "@/lib/dealers/emails";

// POST /api/dealer/register (DealerYard only)
//
// Creates a dealer account in one step: the auth user (unconfirmed), the
// profile marked as trade, and the dealer_profiles row with status
// "pending". Then emails a DealerYard-branded confirmation link (Supabase's
// own sign-up email is OwnerCars-branded, so it isn't used here) and tells
// the admin inbox there's an application to review.
//
// Nothing can be listed until a person approves the dealer on the admin
// dashboard (checkSellerEligibility).

const PER_IP_PER_DAY = 3;
const ALL_PER_HOUR = 30;

// Soft per-instance burst limit, on top of the database limits below.
const BURST_LIMIT = 5;
const BURST_WINDOW_MS = 10 * 60_000;
const hits = new Map<string, number[]>();
function burstLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < BURST_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > BURST_LIMIT;
}

function fieldError(errors: FieldErrors, status = 400) {
  return NextResponse.json({ ok: false, errors }, { status });
}

function formError(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status });
}

export async function POST(req: NextRequest) {
  if (SITE_ID !== "dealeryard") return NextResponse.json({ error: "Not found" }, { status: 404 });

  const admin = createAdminClient();
  if (!admin) return formError("Sign-up isn't available right now. Please try again later.", 500);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return formError("Invalid request.", 400);
  }

  // Hidden field that people never see; bots fill it in. Pretend it worked.
  if (typeof body.faxNumber === "string" && body.faxNumber.trim()) {
    return NextResponse.json({ ok: true });
  }

  const context = getRequestContext(req);
  const ip = context.ip ?? "unknown";
  if (burstLimited(ip)) {
    return formError("Too many attempts. Please wait a few minutes and try again.", 429);
  }

  const checked = validateDealerSignup(body as Record<string, string>);
  if (!checked.ok) return fieldError(checked.errors);
  const v = checked.value;

  // ── Rate limits (database: across all server instances) ─────────────────
  const dayAgo = new Date(Date.now() - 24 * 3600_000).toISOString();
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  if (context.ip) {
    const { count } = await admin
      .from("dealer_profiles")
      .select("user_id", { count: "exact", head: true })
      .eq("signup_ip", context.ip)
      .gte("created_at", dayAgo);
    if ((count ?? 0) >= PER_IP_PER_DAY) {
      return formError(
        `We've had several sign-ups from your connection today. Please email ${SITE.contactEmail} and we'll set your account up.`,
        429
      );
    }
  }
  {
    const { count } = await admin
      .from("dealer_profiles")
      .select("user_id", { count: "exact", head: true })
      .gte("created_at", hourAgo);
    if ((count ?? 0) >= ALL_PER_HOUR) {
      return formError("Sign-up is busy right now. Please try again in an hour.", 429);
    }
  }

  // ── Postcode ──────────────────────────────────────────────────────────────
  const geo = await geocodePostcode(v.postcode);
  if (!geo) return fieldError({ postcode: "We couldn't find that postcode. Please check it." });

  // ── Companies House (limited companies and LLPs) ─────────────────────────
  let company: CompanyCheck | null = null;
  if (v.businessType === "company" && v.companyNumber) {
    company = await checkCompany(v.companyNumber, v.tradingName);
    if (company.checked && !company.found) {
      return fieldError({
        companyNumber: `We couldn't find company ${v.companyNumber} on the Companies House register. Please check the number.`,
      });
    }
    if (company.checked && company.found && company.status !== "active") {
      return fieldError({
        companyNumber: `Companies House lists ${company.name} as ${companyStatusLabel(company.status)}. Only active companies can register.`,
      });
    }
    // Not checked (key missing, service down): carry on; the reviewer checks by hand.
  }

  const legalName = company && company.checked && company.found ? company.name : v.legalName;
  const fullName = `${v.firstName} ${v.lastName}`;

  // ── Account ───────────────────────────────────────────────────────────────
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: "signup",
    email: v.email,
    password: v.password,
    options: {
      data: {
        site: "dealeryard",
        full_name: fullName,
        first_name: v.firstName,
        last_name: v.lastName,
        postcode: geo.postcode,
      },
      redirectTo: `${SITE.url}/dealer`,
    },
  });

  if (linkError || !link?.user || !link.properties?.hashed_token) {
    const code = (linkError as { code?: string } | null)?.code;
    const msg = linkError?.message?.toLowerCase() ?? "";
    if (code === "email_exists" || code === "user_already_exists" || msg.includes("already")) {
      return fieldError(
        {
          email: `There's already an OwnerCars or DealerYard account with this email. Use a different email for your business, or write to ${SITE.contactEmail}.`,
        },
        409
      );
    }
    if (code === "weak_password") {
      return fieldError({ password: "Please choose a stronger password." });
    }
    console.error("Dealer sign-up: generateLink failed", linkError);
    return formError("We couldn't create your account. Please try again.", 500);
  }

  const userId = link.user.id;
  const now = new Date().toISOString();

  // Undo the account if anything after this point fails, so the email address
  // isn't left stuck on a half-made account.
  async function rollback(reason: string, err: unknown) {
    console.error(`Dealer sign-up: ${reason}`, err);
    await admin!.from("dealer_profiles").delete().eq("user_id", userId);
    const { error } = await admin!.auth.admin.deleteUser(userId);
    if (error) console.error("Dealer sign-up: rollback deleteUser failed", error);
  }

  const { error: profileError } = await admin.from("profiles").upsert(
    {
      id: userId,
      full_name: fullName,
      postcode: geo.postcode,
      latitude: geo.latitude,
      longitude: geo.longitude,
      seller_type: "trade",
      updated_at: now,
    },
    { onConflict: "id" }
  );
  if (profileError) {
    await rollback("profile upsert failed", profileError);
    return formError("We couldn't create your account. Please try again.", 500);
  }

  const { error: dealerError } = await admin.from("dealer_profiles").insert({
    user_id: userId,
    trading_name: v.tradingName,
    legal_name: legalName,
    company_number: v.companyNumber,
    business_type: v.businessType,
    companies_house: company,
    address_line1: v.addressLine1,
    address_line2: v.addressLine2,
    town: v.town,
    postcode: geo.postcode,
    phone: v.phone,
    website: v.website,
    status: "pending",
    signup_ip: context.ip,
    signup_country: context.country,
  });
  if (dealerError) {
    await rollback("dealer_profiles insert failed", dealerError);
    return formError("We couldn't create your account. Please try again.", 500);
  }

  try {
    await sendDealerConfirmEmail(v.email, v.firstName, dealerYardConfirmLink(link.properties.hashed_token, "signup", "/dealer"));
  } catch (err) {
    await rollback("confirmation email failed", err);
    return formError("We couldn't send your confirmation email. Please check the address and try again.", 502);
  }

  await notifyAdminOfDealerApplication({
    userId,
    email: v.email,
    contactName: fullName,
    tradingName: v.tradingName,
    businessType: BUSINESS_TYPES.find((t) => t.value === v.businessType)?.label ?? v.businessType,
    legalName,
    address: [v.addressLine1, v.addressLine2, v.town, geo.postcode].filter(Boolean).join(", "),
    phone: v.phone,
    website: v.website,
    companies: company,
    signupIp: context.ip,
    signupCountry: context.country,
  });

  return NextResponse.json({ ok: true });
}
