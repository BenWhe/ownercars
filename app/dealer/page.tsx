import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSignedInUser } from "@/lib/dealers/session";
import { createAdminClient } from "@/lib/messages/send";
import { SITE } from "@/lib/site/config";
import { BUSINESS_TYPES, DEALER_STOCK_OPEN, formatUkPhone } from "@/lib/dealers/rules";

// DealerYard's dealer home: where a dealer lands after confirming their
// email or signing in. Shows the account's approval status and the business
// details we hold. The stock manager joins it in DY-04.

export const metadata: Metadata = {
  title: "Your dealer account",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type DealerRow = {
  trading_name: string;
  legal_name: string | null;
  company_number: string | null;
  business_type: string | null;
  address_line1: string;
  address_line2: string | null;
  town: string;
  postcode: string;
  phone: string | null;
  website: string | null;
  status: string;
  status_note: string | null;
  created_at: string;
};

const STATUS_COPY: Record<string, { badge: string; heading: string; body: string }> = {
  pending: {
    badge: "Being checked",
    heading: "Thanks, we're checking your business",
    body: "We check every dealer before any cars go live, usually within one working day. We'll email you as soon as your account is approved.",
  },
  approved: {
    badge: "Approved",
    heading: "Your dealer account is approved",
    body: DEALER_STOCK_OPEN
      ? "You can add your stock now."
      : "Adding stock opens in the next few days. We'll email you as soon as you can list your cars.",
  },
  rejected: {
    badge: "Not approved",
    heading: "We couldn't approve your application",
    body: "If you think this is a mistake or can send us more details, please get in touch.",
  },
  suspended: {
    badge: "Suspended",
    heading: "Your dealer account is suspended",
    body: "Your cars aren't shown to buyers while the account is suspended. Please get in touch if you think this is a mistake.",
  },
};

export default async function DealerHomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSignedInUser();
  if (!user) redirect("/login?next=/dealer");

  const params = await searchParams;
  const justConfirmed = params.confirmed === "1";

  const admin = createAdminClient();
  const { data } = admin
    ? await admin
        .from("dealer_profiles")
        .select(
          "trading_name, legal_name, company_number, business_type, address_line1, address_line2, town, postcode, phone, website, status, status_note, created_at"
        )
        .eq("user_id", user.id)
        .maybeSingle()
    : { data: null };
  const dealer = data as DealerRow | null;

  if (!dealer) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <p className="eyebrow">{SITE.name}</p>
          <h1>This isn&apos;t a dealer account</h1>
          <p className="auth-sub">
            You&apos;re signed in as {user.email}, which isn&apos;t registered as a dealer.
            DealerYard is for businesses only. To list stock, register your business with a
            different email address.
          </p>
          <a className="auth-secondary-link" href="/create-account">
            Register your business
          </a>
          <p className="auth-sub" style={{ marginTop: "16px" }}>
            Questions? Email <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
          </p>
        </section>
      </main>
    );
  }

  const copy = STATUS_COPY[dealer.status] ?? STATUS_COPY.pending;
  const businessType = BUSINESS_TYPES.find((t) => t.value === dealer.business_type)?.label ?? "Business";
  const address = [dealer.address_line1, dealer.address_line2, dealer.town, dealer.postcode].filter(Boolean).join(", ");

  return (
    <main className="dy-dealer-page">
      <section className="dashboard-hero">
        <p className="eyebrow">Your dealer account</p>
        <h1>{dealer.trading_name}</h1>
        <p>
          <span className={`dy-status dy-status--${dealer.status}`}>{copy.badge}</span>
        </p>
      </section>

      <section className="dy-dealer-grid">
        {justConfirmed && (
          <div className="auth-message auth-message--success dy-wide">
            Thanks{user.firstName ? `, ${user.firstName}` : ""}. Your email address is confirmed.
          </div>
        )}

        <div className="protection-card large dy-wide">
          <h2>{copy.heading}</h2>
          <p>{copy.body}</p>
          {dealer.status_note && (dealer.status === "rejected" || dealer.status === "suspended") && (
            <p style={{ marginTop: "12px" }}>
              <strong>Reason:</strong> {dealer.status_note}
            </p>
          )}
          {(dealer.status === "rejected" || dealer.status === "suspended") && (
            <p style={{ marginTop: "12px" }}>
              Email <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
            </p>
          )}
        </div>

        <div className="protection-card large dy-wide">
          <h2>Your business details</h2>
          <dl className="dy-details">
            <dt>Trading name</dt>
            <dd>{dealer.trading_name}</dd>
            <dt>Business</dt>
            <dd>
              {businessType}
              {dealer.legal_name ? `: ${dealer.legal_name}` : ""}
              {dealer.company_number ? ` (company no. ${dealer.company_number})` : ""}
            </dd>
            <dt>Address</dt>
            <dd>{address}</dd>
            <dt>Phone</dt>
            <dd>{formatUkPhone(dealer.phone)}</dd>
            <dt>Website</dt>
            <dd>{dealer.website ?? "None given"}</dd>
            <dt>Login email</dt>
            <dd>{user.email}</dd>
          </dl>
          <p className="field-hint" style={{ marginTop: "12px" }}>
            Your trading name, address and phone number are shown on your adverts. To change any of
            these, email <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
          </p>
        </div>
      </section>
    </main>
  );
}
