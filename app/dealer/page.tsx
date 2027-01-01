import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSignedInUser } from "@/lib/dealers/session";
import { createAdminClient } from "@/lib/messages/send";
import { SITE } from "@/lib/site/config";
import { PageHeader } from "@/app/_dealeryard/DyParts";
import { BUSINESS_TYPES, DEALER_STOCK_OPEN, formatUkPhone } from "@/lib/dealers/rules";

// DealerYard's dealer home: where a dealer lands after confirming their
// email or signing in. Shows the account's approval status and the business
// details we hold. Their cars are on /stock.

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
      ? "Add your cars, publish them and mark them sold from your stock page."
      : "Adding stock opens shortly. We'll email you as soon as you can list your cars.",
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
      <main>
        <PageHeader title="Your account" action={<Link className="mk-btn mk-btn-primary" href="/browse">Browse cars</Link>}>
          <p>You&apos;re signed in as {user.email}.</p>
        </PageHeader>
        <div className="mk-container dy-page">
          <section>
            <h2>Buying</h2>
            <p>
              Dealers&apos; replies are in <Link href="/messages">your messages</Link>, and we email you when one
              arrives. You can change your name and postcode on your <Link href="/account">account page</Link>.
            </p>
            <h2>Selling as a dealer?</h2>
            <p>
              This account isn&apos;t registered as a dealer. To list stock, log out and{" "}
              <Link href="/create-account">register your dealership</Link> with a different email address.
            </p>
          </section>
        </div>
      </main>
    );
  }

  const copy = STATUS_COPY[dealer.status] ?? STATUS_COPY.pending;
  const businessType = BUSINESS_TYPES.find((t) => t.value === dealer.business_type)?.label ?? "Business";
  const address = [dealer.address_line1, dealer.address_line2, dealer.town, dealer.postcode].filter(Boolean).join(", ");

  return (
    <main>
      <PageHeader title={dealer.trading_name}>
        <span className={`dy-status dy-status--${dealer.status}`}>{copy.badge}</span>
      </PageHeader>

      <div className="mk-container dy-page dy-page--split">
        <section>
          {justConfirmed && (
            <p className="auth-message auth-message--success">
              Thanks{user.firstName ? `, ${user.firstName}` : ""}. Your email address is confirmed.
            </p>
          )}
          <h2>{copy.heading}</h2>
          <p>{copy.body}</p>
          {dealer.status === "approved" && DEALER_STOCK_OPEN && (
            <div className="dy-actions">
              <Link className="mk-btn mk-btn-primary" href="/stock">Go to your stock</Link>
              <Link className="mk-btn mk-btn-secondary" href="/dealer/forecourt">Set up your page</Link>
              <Link className="mk-btn mk-btn-secondary" href="/stock/results">See your results</Link>
            </div>
          )}
          {(dealer.status === "rejected" || dealer.status === "suspended") && (
            <>
              {dealer.status_note && (
                <p>
                  <strong>Reason:</strong> {dealer.status_note}
                </p>
              )}
              <p>
                Email <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
              </p>
            </>
          )}
        </section>

        <aside className="dy-aside">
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
          <p>
            Your trading name, address and phone number are shown on your adverts. To change any of
            these, email <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
          </p>
        </aside>
      </div>
    </main>
  );
}
