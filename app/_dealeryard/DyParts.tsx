// Building blocks for DealerYard's pages. Styles are in app/dealeryard.css.
//
// The recurring idea is the yard itself: dark tarmac and painted bay lines.
// It appears in the banner photo, the three steps and the page headers, and
// nowhere else.

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { DEALER_CTA } from "@/lib/site/brand";
import { CSV_UPLOAD_OPEN, DEALER_STOCK_OPEN } from "@/lib/dealers/rules";

// ── Banner photo ─────────────────────────────────────────────────────────────

/**
 * A premium showroom, chosen by Ben. A real photograph by Ildar Garifullin
 * under the Unsplash licence (unsplash.com/photos/FPMYMPre6Y4): free for
 * commercial use, editing allowed, no credit needed. The licence doesn't cover
 * brand names, so the number plates, wall screen and price sheets were blanked
 * and it doesn't name a dealership. Swap in a member's own photo when there is one.
 */
export function HeroPhoto() {
  return (
    <div className="dy-hero-photo">
      <Image src="/hero/dealeryard-showroom.jpg" alt="" fill preload sizes="(max-width: 760px) 100vw, 60vw" />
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
            <p>
              {CSV_UPLOAD_OPEN
                ? "Add cars by registration, or upload your stock list as a CSV file."
                : "Enter a registration, add your price and photos, and publish."}
            </p>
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
