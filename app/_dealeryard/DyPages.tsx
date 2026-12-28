// DealerYard versions of the shared marketing pages. Each OwnerCars page file
// renders one of these when SITE_ID is "dealeryard" (fixed at build time), so
// OwnerCars' "private sellers only" copy never appears on DealerYard.
//
// Dealer sign-up arrives in DY-03. Until then the dealer call to action is an
// email to the DealerYard inbox.

import Link from "next/link";
import Image from "next/image";
import { SITE } from "@/lib/site/config";
import { COMPANY } from "@/lib/site/brand";

const SIGNUP_MAILTO = `mailto:${SITE.contactEmail}?subject=${encodeURIComponent(
  "Dealer sign-up"
)}&body=${encodeURIComponent(
  "Trading name:\nCompany number (if limited):\nAddress:\nPhone:\nWebsite:\nRoughly how many cars in stock:\n"
)}`;

export function CheckedBadge() {
  return (
    <span className="dy-checked-badge">
      <span aria-hidden="true">✓</span> Checked dealer
    </span>
  );
}

// ── Homepage ────────────────────────────────────────────────────────────────

export type DyFeaturedCar = {
  id: string;
  title: string;
  price: number | string | null;
  photo: string | null;
  chips: string[];
  town: string | null;
};

export function DyHome({ featured }: { featured: DyFeaturedCar[] }) {
  return (
    <main>
      <section className="mk-hero">
        <div className="mk-hero-media">
          <Image className="mk-hero-img" src="/hero/hero-car.jpg" alt="" fill priority sizes="100vw" />
          <div className="mk-hero-overlay" aria-hidden="true" />
        </div>
        <div className="mk-container mk-hero-inner">
          <p className="mk-eyebrow">Now open to UK dealers</p>
          <h1 className="mk-hero-h1">Used cars from checked UK dealers</h1>
          <p className="mk-hero-sub">
            Every seller on DealerYard is a business we&apos;ve checked. Dealers list their whole
            forecourt free during launch: no card, no contract.
          </p>
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <Link className="mk-btn mk-btn-primary" href="/how-it-works">
              List your stock free
            </Link>
            <Link className="mk-btn mk-btn-white" href="/checked-dealers">
              What &ldquo;checked&rdquo; means
            </Link>
          </div>
        </div>
      </section>

      <section className="mk-latest">
        <div className="mk-container">
          <div className="mk-section-head">
            <h2>Latest cars from checked dealers</h2>
          </div>
          <div className="mk-grid">
            {featured.map((car) => (
              <Link className="mk-card" href={`/advert/${car.id}`} key={car.id}>
                <div className="mk-card-photo">
                  {car.photo && <img src={car.photo} alt={car.title} loading="lazy" />}
                </div>
                <div className="mk-card-body">
                  <span className="mk-card-seller">Checked dealer</span>
                  <h3 className="mk-card-title">{car.title}</h3>
                  <p className="mk-card-price">£{Number(car.price).toLocaleString()}</p>
                  {car.chips.length > 0 && (
                    <ul className="mk-chips">
                      {car.chips.map((chip) => (
                        <li key={chip}>{chip}</li>
                      ))}
                    </ul>
                  )}
                  {car.town && <p className="mk-card-loc">Near {car.town}</p>}
                </div>
              </Link>
            ))}

            <div className="mk-sell-tile">
              <h3>Your stock here</h3>
              <p>Free to list during launch. Upload by registration or CSV.</p>
              <Link className="mk-btn mk-btn-white" href="/how-it-works">
                List your stock free
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mk-why">
        <div className="mk-container">
          <h2>Why dealers list on DealerYard</h2>
          <div className="mk-why-grid">
            <div>
              <h3>£0 to list.</h3>
              <p>Free during launch. No card, no contract and no per-car fee.</p>
            </div>
            <div>
              <h3>Live in minutes.</h3>
              <p>Add a car by registration, or upload your stock list as a CSV file.</p>
            </div>
            <div>
              <h3>Enquiries without the scams.</h3>
              <p>
                Buyers need an account to contact you, and their messages are screened for the
                usual scam patterns before they reach you.
              </p>
            </div>
          </div>
          <Link className="mk-link" href="/how-it-works">
            How it works for dealers →
          </Link>
        </div>
      </section>

      <section className="mk-why" style={{ background: "var(--panel)", paddingTop: "48px" }}>
        <div className="mk-container">
          <h2>Why buyers trust DealerYard</h2>
          <div className="mk-why-grid">
            <div>
              <h3>Dealers only.</h3>
              <p>No private sellers and no one posing as one. Every advert comes from a business.</p>
            </div>
            <div>
              <h3>Every dealer is checked.</h3>
              <p>We check each business before any of its cars go live.</p>
            </div>
            <div>
              <h3>You know who you&apos;re buying from.</h3>
              <p>Every advert shows the dealer&apos;s trading name and address.</p>
            </div>
          </div>
          <Link className="mk-link" href="/checked-dealers">
            What &ldquo;checked&rdquo; means →
          </Link>
        </div>
      </section>

      <section className="home-cta-band mk-cta-left">
        <h2>Your whole forecourt. Online today. £0.</h2>
        <p>Free to list during launch. No card, no contract.</p>
        <Link className="home-btn home-cta-btn" href="/how-it-works">
          List your stock free
        </Link>
      </section>
    </main>
  );
}

// ── For dealers (how it works) ───────────────────────────────────────────────

export function DyHowItWorks() {
  return (
    <main>
      <section className="dashboard-hero">
        <p className="eyebrow">For dealers</p>
        <h1>List your whole forecourt free</h1>
        <p>
          DealerYard is a UK marketplace for checked dealers only. Listing is free during launch:
          no card, no contract and no per-car fee.
        </p>
        <a className="button primary" href={SIGNUP_MAILTO}>
          Get started
        </a>
      </section>

      <section className="how-section">
        <div className="how-card">
          <span>1</span>
          <h2>Tell us about your business</h2>
          <p>
            Your trading name, address, phone and website, and your company number if you&apos;re a
            limited company.
          </p>
        </div>

        <div className="how-card">
          <span>2</span>
          <h2>We check you</h2>
          <p>
            We check your business before any of your cars go live. See{" "}
            <Link href="/checked-dealers">what &ldquo;checked&rdquo; means</Link>.
          </p>
        </div>

        <div className="how-card">
          <span>3</span>
          <h2>Add your stock</h2>
          <p>
            Add cars one at a time by registration, or upload your stock list as a CSV file, then
            add photos.
          </p>
        </div>

        <div className="how-card">
          <span>4</span>
          <h2>Get enquiries</h2>
          <p>
            Buyers message you through DealerYard. Their messages are screened for the usual scam
            patterns first.
          </p>
        </div>

        <div className="how-card">
          <span>5</span>
          <h2>Mark cars sold</h2>
          <p>Mark a car sold or pause it from your stock list, one at a time or several at once.</p>
        </div>
      </section>

      <section className="pricing-section">
        <div className="pricing-note">
          <h2>Prices must include all compulsory fees</h2>
          <p>
            By law, the price on an advert must include any charge a buyer can&apos;t avoid, such
            as an admin or preparation fee. Optional extras can be listed separately.
          </p>
        </div>
      </section>
    </main>
  );
}

// ── Pricing ─────────────────────────────────────────────────────────────────

export function DyPricing() {
  return (
    <main>
      <section className="dashboard-hero">
        <p className="eyebrow">Pricing</p>
        <h1>Free to list during launch</h1>
        <p>
          No listing fee, no per-car fee and no commission. No card needed and no contract. Cars
          you list during launch stay free until they sell.
        </p>
        <a className="button primary" href={SIGNUP_MAILTO}>
          Get started
        </a>
      </section>

      <section className="pricing-section">
        <div className="pricing-card featured">
          <p className="eyebrow">DealerYard listing</p>
          <h2 className="price-hero">
            <span className="price-new">Free</span>
          </h2>
          <p className="pricing-subtitle">During launch</p>

          <ul>
            <li>Checked dealers only</li>
            <li>Add cars by registration or CSV upload</li>
            <li>Up to 10 photos per car</li>
            <li>Your trading name and address on every advert</li>
            <li>Buyer enquiries screened for scams</li>
            <li>No card, no contract</li>
          </ul>

          <a className="button primary" href={SIGNUP_MAILTO}>
            List your stock free
          </a>
        </div>

        <div className="pricing-note">
          <h2>After launch</h2>
          <p>
            We&apos;ll give you at least 30 days&apos; notice by email before any charges are introduced. Nothing is ever
            charged without your agreement.
          </p>
        </div>
      </section>
    </main>
  );
}

// ── What "checked" means ─────────────────────────────────────────────────────

export function DyCheckedDealers() {
  return (
    <main>
      <section className="dashboard-hero">
        <p className="eyebrow">For buyers</p>
        <h1>What &ldquo;checked dealer&rdquo; means</h1>
        <p>
          Every seller on DealerYard is a business we&apos;ve checked before any of its cars go
          live. Here&apos;s exactly what that covers, and what it doesn&apos;t.
        </p>
        <p style={{ marginTop: "16px" }}>
          <CheckedBadge />
        </p>
      </section>

      <section className="protection-section about-page" style={{ display: "grid", gap: "18px" }}>
        <div className="protection-card large">
          <h2>What we check</h2>
          <ul className="guide-bullets">
            <li>
              <strong>Limited companies:</strong> the company is on the Companies House register,
              is active, and its registered name matches the business that signed up.
            </li>
            <li>
              <strong>Every dealer:</strong> a member of our team reviews the trading name,
              address, phone number and website before approving the account.
            </li>
            <li>
              <strong>Ongoing:</strong> we suspend a dealer, and take down all of their cars, if
              we find their details are false or we receive credible reports of fraud.
            </li>
          </ul>
        </div>

        <div className="protection-card large">
          <h2>What we don&apos;t check</h2>
          <p>
            We don&apos;t inspect cars, and we don&apos;t check a car&apos;s history, mileage,
            condition or finance. As with any dealer, see the car, check its history and get the
            paperwork before you pay. Buying from a business also gives you consumer rights that
            buying privately doesn&apos;t.
          </p>
        </div>

        <div className="protection-card large">
          <h2>Something not right?</h2>
          <p>
            If an advert or a dealer looks wrong, tell us at{" "}
            <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>
            {" "}and we&apos;ll look into it.
          </p>
        </div>
      </section>
    </main>
  );
}

// ── About ───────────────────────────────────────────────────────────────────

export function DyAbout() {
  return (
    <main>
      <section className="dashboard-hero">
        <p className="eyebrow">About</p>
        <h1>About DealerYard</h1>
        <p>A UK used car marketplace for checked dealers only.</p>
      </section>

      <section className="protection-section about-page" style={{ display: "grid", gap: "18px" }}>
        <div className="protection-card large">
          <h2>Why DealerYard</h2>
          <p>
            Listing cars online costs dealers a great deal, and buyers can&apos;t always tell a
            genuine business from someone posing as one. DealerYard is free for dealers to list on
            during launch, and every seller is a business we&apos;ve checked.
          </p>
        </div>

        <div className="protection-card large">
          <h2>Who runs it</h2>
          <p>
            DealerYard is run by {COMPANY.name}, which also runs OwnerCars, a marketplace for
            private sellers. The two are kept separate: OwnerCars is for private sellers only and
            DealerYard is for dealers only.
          </p>
          <p style={{ marginTop: "12px" }}>
            {COMPANY.name} is registered in England and Wales, company number {COMPANY.number}.
            Registered office: {COMPANY.office}.
          </p>
        </div>
      </section>
    </main>
  );
}

// ── Contact ─────────────────────────────────────────────────────────────────

export function DyContact() {
  return (
    <main>
      <section className="dashboard-hero">
        <p className="eyebrow">Contact DealerYard</p>
        <h1>Get in touch</h1>
        <p>Questions about listing your stock, buying a car or your account.</p>
      </section>

      <section className="protection-section about-page" style={{ display: "grid", gap: "18px" }}>
        <div className="protection-card large">
          <h2>Email</h2>
          <p>
            <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>
          </p>
          <p style={{ marginTop: "12px" }}>
            Dealers: to get started, use{" "}
            <a href={SIGNUP_MAILTO}>this sign-up email</a>
            {" "}and include your trading name, address
            and company number if you have one.
          </p>
        </div>
      </section>
    </main>
  );
}
