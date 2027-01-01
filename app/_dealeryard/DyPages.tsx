// DealerYard versions of the shared pages. Each OwnerCars page file renders
// one of these when SITE_ID is "dealeryard" (fixed at build time), so
// OwnerCars' "private sellers only" copy never appears on DealerYard.
//
// Wording rule: say only what's true today. Anything that needs stock listing
// (DY-04) is described as opening shortly until DEALER_STOCK_OPEN is true.

import Link from "next/link";
import { SITE } from "@/lib/site/config";
import { COMPANY, DEALERYARD_STAGE, DEALER_CTA } from "@/lib/site/brand";
import { BUYER_ACCOUNTS_OPEN, CSV_UPLOAD_OPEN, DEALER_STOCK_OPEN } from "@/lib/dealers/rules";
import { BaySteps, Facts, HeroPhoto, PageHeader, RegisterBand, RegisterButton } from "./DyParts";
import { IconAddress, IconChecked, IconMessage, IconPlate, IconPrice, IconShowroom } from "./DyIcons";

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
  const buyersFirst = DEALERYARD_STAGE === "early";
  const cars = featured.length > 0 && <LatestCars cars={featured} />;

  return (
    <main>
      <section className="dy-hero">
        <HeroPhoto />
        <div className="mk-container dy-hero-inner">
          {buyersFirst ? (
            <>
              <h1>
                Used cars from <br />
                checked UK dealers
              </h1>
              <p className="dy-lead">
                Every seller is a business we&apos;ve checked before any of its cars go live.
              </p>
              <form className="dy-hero-search" role="search" action="/browse">
                <label htmlFor="home-q">Make, model or type of car</label>
                <input id="home-q" name="q" type="search" maxLength={80} />
                <label htmlFor="home-postcode">Postcode</label>
                <input id="home-postcode" name="postcode" maxLength={8} autoComplete="postal-code" />
                <button className="mk-btn mk-btn-primary">Search cars</button>
              </form>
              <div className="dy-actions">
                <Link className="mk-btn dy-btn-outline" href={DEALER_CTA.href}>
                  {DEALER_CTA.label}
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="dy-status-line">Dealer sign-up is open</p>
              <h1>
                Your whole forecourt. <br />
                Online for £0.
              </h1>
              <p className="dy-lead">
                DealerYard is a new marketplace for checked UK dealers only. List free during
                launch: no card, no contract.
              </p>
              <div className="dy-actions">
                <RegisterButton />
                <Link className="mk-btn dy-btn-outline" href="/how-it-works">
                  How it works
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      {buyersFirst && cars}
      <BaySteps />
      {!buyersFirst && cars}

      <section className="dy-section">
        <div className="mk-container">
          <h2>Why list on DealerYard</h2>
          <Facts
            layout="columns"
            items={[
              {
                icon: <IconPrice />,
                title: "£0 to list",
                text: "Free during launch. No card, no contract and no fee per car.",
              },
              {
                icon: <IconPlate />,
                title: "Quick to add",
                text: CSV_UPLOAD_OPEN
                  ? "Add a car from its registration, or upload your whole stock list as a CSV file."
                  : "Enter a registration and we'll fill in the make, model, year, fuel and colour where we can.",
              },
              {
                icon: <IconMessage />,
                title: BUYER_ACCOUNTS_OPEN ? "Screened enquiries" : "Direct enquiries",
                text: BUYER_ACCOUNTS_OPEN
                  ? "Buyers can phone you, or message you from an account. Messages are screened for common scam patterns."
                  : "Your phone number and website are on every advert, so buyers come straight to you.",
              },
            ]}
          />
          <p className="dy-more">
            <Link href="/how-it-works">How it works for dealers</Link>
          </p>
        </div>
      </section>

      <section className="dy-trust">
        <div className="mk-container">
          <div className="dy-trust-head">
            <h2>Why buyers can trust DealerYard</h2>
            <p>Every car comes from a business we&apos;ve checked, so buyers know who they&apos;re dealing with.</p>
            <p className="dy-more">
              <Link href="/checked-dealers">What &ldquo;checked&rdquo; means</Link>
            </p>
          </div>
          <Facts
            layout="rows"
            items={[
              {
                icon: <IconShowroom />,
                title: "Dealers only",
                text: "Every advert comes from a business, not a private seller.",
              },
              {
                icon: <IconChecked />,
                title: "Every dealer is checked",
                text: "We check each business before any of its cars go live.",
              },
              {
                icon: <IconAddress />,
                title: "Know who you're buying from",
                text: "Every advert shows the dealer's trading name and address.",
              },
            ]}
          />
        </div>
      </section>

      <RegisterBand />
    </main>
  );
}

/**
 * Live cars, with an invitation that fills whatever is left of the last row,
 * so a handful of cars never leaves a row looking empty.
 */
function LatestCars({ cars }: { cars: DyFeaturedCar[] }) {
  return (
    <section className="dy-section dy-latest" id="latest">
      <div className="mk-container">
        <div className="dy-latest-head">
          <h2>Latest cars from checked dealers</h2>
          <Link href="/browse">See all cars</Link>
        </div>
        <div className="dy-car-grid" data-spare-4={4 - (cars.length % 4)} data-spare-2={2 - (cars.length % 2)}>
          {cars.map((car) => (
            <Link className="mk-card" href={`/advert/${car.id}`} key={car.id}>
              <div className="mk-card-photo">
                {car.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- advert photos, as on OwnerCars
                  <img src={car.photo} alt={car.title} loading="lazy" />
                ) : (
                  <p className="dy-no-photo">No photo yet</p>
                )}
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
                {car.town && <p className="mk-card-loc">{car.town}</p>}
              </div>
            </Link>
          ))}
          <div className="dy-invite">
            <h3>Your stock here</h3>
            <p>Checked UK dealers list free during launch.</p>
            <RegisterButton variant="white" />
          </div>
        </div>
      </div>
    </section>
  );
}

// ── For dealers (how it works) ───────────────────────────────────────────────

type Step = { title: string; text: React.ReactNode };

const REGISTER_STEPS: Step[] = [
  {
    title: "Tell us about your dealership",
    text: "Your trading name, address and phone number, and your company number if you're a limited company or LLP.",
  },
  {
    title: "We check you",
    text: (
      <>
        A person reviews every application, usually within one working day, and we email you when
        you&apos;re approved. <Link href="/checked-dealers">See what we check</Link>
      </>
    ),
  },
];

const LISTING_STEPS: Step[] = [
  {
    title: "Add your stock",
    text: CSV_UPLOAD_OPEN
      ? "Add cars one at a time by registration, or upload your stock list as a CSV file, then add photos."
      : "Enter a registration and check the details, then add your price and photos.",
  },
  {
    title: "Get enquiries",
    text: BUYER_ACCOUNTS_OPEN
      ? "Buyers phone you, or message you through DealerYard from an account. Messages are screened for common scam patterns."
      : "Every advert shows your phone number, address and website, so buyers come straight to you.",
  },
  {
    title: "Mark cars sold",
    text: "Mark a car sold or pause it from your stock list, one at a time or several at once.",
  },
];

function StepList({ steps, start }: { steps: Step[]; start: number }) {
  return (
    <ol className="dy-steps" start={start}>
      {steps.map((step, i) => (
        <li key={step.title}>
          <span className="dy-step-number" aria-hidden="true">
            {start + i}
          </span>
          <div>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function DyHowItWorks() {
  return (
    <main>
      <PageHeader title="How it works for dealers" action={<RegisterButton />}>
        <p>
          {DEALER_STOCK_OPEN
            ? "Register, get checked and put your whole forecourt online. Listing is free during launch: no card, no contract and no fee per car."
            : "Register and get checked now, and you'll be ready to list as soon as listing opens. It's free during launch: no card, no contract and no fee per car."}
        </p>
      </PageHeader>

      <div className="mk-container dy-page dy-page--split">
        <div>
          <section>
            <h2>{DEALER_STOCK_OPEN ? "Getting started" : "Now"}</h2>
            <StepList steps={REGISTER_STEPS} start={1} />
          </section>
          <section>
            <h2>{DEALER_STOCK_OPEN ? "Selling" : "When listing opens"}</h2>
            <StepList steps={LISTING_STEPS} start={3} />
          </section>
        </div>

        <aside className="dy-aside">
          <h2>What you&apos;ll need to register</h2>
          <ul className="dy-ticks">
            <li>Your trading name, address and phone number</li>
            <li>Your Companies House number, if you&apos;re a limited company or LLP</li>
            <li>An email address for enquiries</li>
            <li>Your website address, if you have one</li>
          </ul>
        </aside>
      </div>

      <section className="dy-note">
        <div className="mk-container">
          <h2>Prices must include all compulsory fees</h2>
          <p>
            By law, the price on an advert must include any charge a buyer can&apos;t avoid, such as
            an admin or preparation fee. Optional extras can be listed separately.
          </p>
        </div>
      </section>

      <RegisterBand />
    </main>
  );
}

// ── Pricing ─────────────────────────────────────────────────────────────────

export function DyPricing() {
  return (
    <main>
      <PageHeader title="Free to list during launch" action={<RegisterButton />}>
        <p>
          No listing fee, no fee per car and no commission. Cars you list during launch stay free
          until they sell.
        </p>
      </PageHeader>

      <div className="mk-container dy-page dy-page--split">
        <section className="dy-price">
          <p className="dy-price-figure">
            £0 <span>per car, during launch</span>
          </p>
          <ul className="dy-ticks">
            <li>No card and no contract</li>
            <li>Add cars by registration{CSV_UPLOAD_OPEN ? " or CSV upload" : ""}</li>
            <li>Up to 10 photos per car</li>
            <li>Your trading name, address and phone number on every advert</li>
            {BUYER_ACCOUNTS_OPEN && <li>Buyer messages screened for common scam patterns</li>}
          </ul>
          {!DEALER_STOCK_OPEN && (
            <p className="dy-soon-note">Listing opens shortly. Register now and we&apos;ll check your business first.</p>
          )}
        </section>

        <aside className="dy-aside">
          <h2>After launch</h2>
          <p>
            We&apos;ll give you at least 30 days&apos; notice by email before any charges are
            introduced. Nothing is ever charged without your agreement.
          </p>
        </aside>
      </div>
    </main>
  );
}

// ── What "checked" means ─────────────────────────────────────────────────────

export function DyCheckedDealers() {
  return (
    <main>
      <PageHeader title="What “checked dealer” means">
        <p>
          Every seller on DealerYard is a business we&apos;ve checked before any of its cars go
          live. Here&apos;s exactly what that covers, and what it doesn&apos;t.
        </p>
      </PageHeader>

      <div className="mk-container dy-page dy-page--halves">
        <section>
          <h2>What we check</h2>
          <ul className="dy-ticks">
            <li>
              <strong>Limited companies and LLPs:</strong> the company is on the Companies House
              register and active, and we compare its registered name with the name it trades under.
            </li>
            <li>
              <strong>Every dealer:</strong> a member of our team reviews the trading name,
              address, phone number and website before approving the account.
            </li>
            <li>
              <strong>Ongoing:</strong> we suspend a dealer, and take down all of their cars, if we
              find their details are false or we receive credible reports of fraud.
            </li>
          </ul>
        </section>

        <section>
          <h2>What we don&apos;t check</h2>
          <p>
            We don&apos;t inspect cars, and we don&apos;t check a car&apos;s history, mileage,
            condition or finance.
          </p>
          <p>
            As with any dealer, see the car, check its history and get the paperwork before you pay.
            Buying from a business also gives you consumer rights that buying privately
            doesn&apos;t.
          </p>
        </section>
      </div>

      <section className="dy-note">
        <div className="mk-container">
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
      <PageHeader title="About DealerYard">
        <p>A UK used car marketplace for checked dealers only.</p>
      </PageHeader>

      <div className="mk-container dy-page dy-page--halves">
        <section>
          <h2>Why DealerYard</h2>
          <p>
            Listing cars online costs dealers a great deal, and buyers can&apos;t always tell a
            genuine business from someone posing as one. DealerYard is free for dealers to list on
            during launch, and every seller is a business we&apos;ve checked.
          </p>
        </section>

        <section>
          <h2>Who runs it</h2>
          <p>
            DealerYard is run by {COMPANY.name}, which also runs OwnerCars, a marketplace for
            private sellers. The two are kept separate: OwnerCars is for private sellers only and
            DealerYard is for dealers only.
          </p>
          <p>
            {COMPANY.name} is registered in England and Wales, company number {COMPANY.number}.
            Registered office: {COMPANY.office}.
          </p>
        </section>
      </div>

      <RegisterBand />
    </main>
  );
}

// ── Contact ─────────────────────────────────────────────────────────────────

export function DyContact() {
  return (
    <main>
      <PageHeader title="Contact DealerYard">
        <p>Questions about listing your stock, buying a car or your account.</p>
      </PageHeader>

      <div className="mk-container dy-page dy-page--halves">
        <section>
          <h2>Email us</h2>
          <p>
            <a className="dy-big-link" href={`mailto:${SITE.contactEmail}`}>
              {SITE.contactEmail}
            </a>
          </p>
        </section>

        <section>
          <h2>Want to list your cars?</h2>
          <p>
            There&apos;s no need to email first. <Link href={DEALER_CTA.href}>Register your dealership</Link>{" "}
            in a couple of minutes and we&apos;ll check it, usually within one working day.
          </p>
        </section>
      </div>
    </main>
  );
}
