// Building blocks for DealerYard's pages. Styles are in app/dealeryard.css.
//
// The recurring idea is the yard itself: dark tarmac and painted bay lines.
// It appears in the banner photo, the three steps and the page headers, and
// nowhere else.

import Link from "next/link";
import type { ReactNode } from "react";
import { DEALER_CTA } from "@/lib/site/brand";
import { DEALER_STOCK_OPEN } from "@/lib/dealers/rules";

// ── Banner photo ─────────────────────────────────────────────────────────────

// PREVIEW ONLY: loaded from Unsplash while Ben chooses. The chosen one gets
// saved into public/hero/ and served from our own site before release.
//
// All real photographs under the Unsplash licence: free for commercial use,
// editing allowed, no credit needed. It doesn't cover recognisable people or
// brand names, so avoid clear faces, and blank any dealer's name on a plate.
//
//   glass   rawkkim (@rawkkim)               unsplash.com/photos/BBzOoRc-h7I
//   above   Vitaly Gariev (@silverkblack)    unsplash.com/photos/kCHBV7vZTLM
//   stock   Dextar Studio (@dextarstudio)    unsplash.com/photos/IOxytR5qJUI
//   warm    Ildar Garifullin (@garilens)     unsplash.com/photos/FPMYMPre6Y4
const PHOTOS = {
  glass: "photo-1758025541713-a389a32d6c9e?rect=0,700,5000,2632",
  above: "photo-1794208635375-7a73b6d8d53e?flip=h&rect=0,423,3300,1737",
  stock: "photo-1692863211157-9013e04784af?flip=h&rect=621,583,6958,3961",
  warm: "photo-1585390062624-6e9948453bce?rect=0,730,5260,2768",
} as const;

const url = (photo: string, width: number) => `https://images.unsplash.com/${photo}&w=${width}&q=75&auto=format`;

export function HeroPhoto() {
  return (
    <div className="dy-hero-photo">
      {(Object.keys(PHOTOS) as (keyof typeof PHOTOS)[]).map((name) => (
        // eslint-disable-next-line @next/next/no-img-element -- see PREVIEW ONLY above
        <img
          key={name}
          className={`dy-photo dy-photo--${name}`}
          src={url(PHOTOS[name], 1280)}
          srcSet={[640, 960, 1280, 1700, 2060].map((w) => `${url(PHOTOS[name], w)} ${w}w`).join(", ")}
          sizes="(max-width: 760px) 100vw, 60vw"
          alt=""
          loading="lazy"
          decoding="async"
        />
      ))}
    </div>
  );
}

// ── Buttons ──────────────────────────────────────────────────────────────────

/** The one thing DealerYard asks dealers to do. Same words, same place, everywhere. */
export function RegisterButton({ variant = "primary" }: { variant?: "primary" | "white" }) {
  return (
    <Link className={`mk-btn mk-btn-${variant}`} href={DEALER_CTA.href}>
      {DEALER_CTA.label}
    </Link>
  );
}

// ── Three steps, drawn as three bays ─────────────────────────────────────────

export function BaySteps() {
  return (
    <section className="dy-bays">
      <div className="mk-container">
        <h2>Get your forecourt online</h2>
        <ol className="dy-bay-row">
          <li>
            <span className="dy-bay-number" aria-hidden="true">1</span>
            <h3>Register</h3>
            <p>Tell us about your dealership. It takes a couple of minutes.</p>
          </li>
          <li>
            <span className="dy-bay-number" aria-hidden="true">2</span>
            <h3>Get checked</h3>
            <p>
              We check your business, usually within one working day.{" "}
              <Link href="/checked-dealers">See what we check</Link>
            </p>
          </li>
          <li className={DEALER_STOCK_OPEN ? undefined : "is-later"}>
            <span className="dy-bay-number" aria-hidden="true">3</span>
            <h3>List your stock</h3>
            <p>Add cars by registration, or upload your stock list as a CSV file.</p>
            {!DEALER_STOCK_OPEN && <p className="dy-soon">Opening shortly</p>}
          </li>
        </ol>
      </div>
    </section>
  );
}

// ── Facts with an icon ───────────────────────────────────────────────────────

export type Fact = { icon: ReactNode; title: string; text: ReactNode };

export function Facts({ items, layout }: { items: Fact[]; layout: "columns" | "rows" }) {
  return (
    <ul className={`dy-facts dy-facts--${layout}`}>
      {items.map((item) => (
        <li key={item.title}>
          {item.icon}
          <div>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

// ── Header for every page but the homepage ───────────────────────────────────

export function PageHeader({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <section className="dy-page-head">
      <div className="mk-container">
        <h1>{title}</h1>
        {children && <div className="dy-page-head-text">{children}</div>}
        {action && <div className="dy-actions">{action}</div>}
      </div>
    </section>
  );
}

// ── Closing band ─────────────────────────────────────────────────────────────

export function RegisterBand() {
  return (
    <section className="dy-band">
      <div className="mk-container">
        <div>
          <h2>{DEALER_STOCK_OPEN ? "Your whole forecourt, online for £0." : "Be ready to list on day one."}</h2>
          <p>
            {DEALER_STOCK_OPEN
              ? "Free to list during launch. No card, no contract."
              : "Register now and we'll check your business, so you can add cars as soon as listing opens."}
          </p>
        </div>
        <RegisterButton variant="white" />
      </div>
    </section>
  );
}
