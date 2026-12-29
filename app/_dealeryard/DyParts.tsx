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

// Both are real photographs under the Unsplash licence (free for commercial
// use, editing allowed, no credit needed), with no dealership named in shot.
// Mirrored so the clear side falls behind the headline.
//
//   yard  Iain (@photoken123)            unsplash.com/photos/pmZnZwwn9dM
//   dusk  Arvid Skywalker (@brandad)     unsplash.com/photos/ZvVNJOnV3ho
//
// PREVIEW ONLY: loaded from Unsplash while Ben chooses. The chosen one gets
// saved into public/hero/ and served from our own site before release.
const PHOTOS = {
  yard: "photo-1772440223098-cc23f6f01209?flip=h&rect=300,520,2060,1236&sat=-15",
  dusk: "photo-1600191762849-bf8fd13e9dc0?flip=h&rect=0,880,2560,1536",
} as const;

const url = (photo: string, width: number) => `https://images.unsplash.com/${photo}&w=${width}&q=75&auto=format`;

function Photo({ name, lazy = false }: { name: keyof typeof PHOTOS; lazy?: boolean }) {
  const photo = PHOTOS[name];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- see PREVIEW ONLY above
    <img
      className={`dy-photo dy-photo--${name}`}
      src={url(photo, 1280)}
      srcSet={[640, 960, 1280, 1700, 2060].map((w) => `${url(photo, w)} ${w}w`).join(", ")}
      sizes="(max-width: 760px) 100vw, 60vw"
      alt=""
      loading={lazy ? "lazy" : "eager"}
      fetchPriority={lazy ? "auto" : "high"}
      decoding="async"
    />
  );
}

export function HeroPhoto() {
  return (
    <div className="dy-hero-photo">
      <Photo name="yard" />
      <Photo name="dusk" lazy />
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
