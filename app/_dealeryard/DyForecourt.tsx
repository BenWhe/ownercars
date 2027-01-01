import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { Forecourt } from "@/lib/forecourt/load";
import { colourHex } from "@/lib/forecourt/rules";
import { formatUkPhone } from "@/lib/dealers/rules";
import { SITE } from "@/lib/site/config";
import { CallLink } from "./DyCount";
import DyForecourtCars from "./DyForecourtCars";

// A dealer's own page: their name or logo, their colour, only their cars.
// DealerYard's own header and footer are hidden around it (.dy-fc in
// app/dealeryard.css).

const pounds = (n: number) => `£${n.toLocaleString("en-GB")}`;

export function ForecourtShell({ page, children }: { page: Forecourt; children: ReactNode }) {
  const home = `/dealers/${page.slug}`;
  const hex = colourHex(page.colour);
  // Buttons and links inside follow the dealer's colour.
  const style = { "--fc": hex, "--accent": hex, "--accent-dark": hex, "--bright": hex } as CSSProperties;
  return (
    <div className="dy-fc" style={style}>
      <header className="dy-fc-head">
        <div className="mk-container">
          <Link className="dy-fc-name" href={home}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a dealer's upload */}
            {page.logo_url ? <img src={page.logo_url} alt={page.name} /> : page.name}
          </Link>
          <nav aria-label={page.name}>
            <Link href={`${home}#cars`}>Our cars</Link>
            <Link href={`${home}#visit`}>Find us</Link>
          </nav>
          {page.phone && <CallLink slug={page.slug} phone={page.phone} className="mk-btn mk-btn-primary">Call {formatUkPhone(page.phone)}</CallLink>}
        </div>
      </header>
      {children}
      <footer className="dy-fc-foot">
        <div className="mk-container">
          <p>
            <strong>{page.name}</strong>
            {page.company && <span>{page.company}</span>}
            <span>{page.address}</span>
          </p>
          <p>
            <Link href="/">Powered by <strong>{SITE.name}</strong></Link>
            <span><Link href="/terms">Terms</Link> <Link href="/privacy">Privacy</Link></span>
          </p>
        </div>
      </footer>
    </div>
  );
}

export function ForecourtHome({ page }: { page: Forecourt }) {
  const home = `/dealers/${page.slug}`;
  const star = page.cars.find((c) => c.photo);
  const site = page.website?.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  return (
    <main className="dy-fc-home">
      {star ? (
        <section className="dy-fc-hero">
          <div>
            <p>Just arrived</p>
            <h1>{star.title}</h1>
            <p className="dy-fc-price">{pounds(star.price)}</p>
            <Link className="mk-btn mk-btn-white" href={`${home}/${star.id}`}>View car</Link>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- advert photo */}
          <img src={star.photo!} alt="" fetchPriority="high" />
        </section>
      ) : (
        <section className="dy-fc-hero is-plain"><div><h1>{page.name}</h1><p>{page.town}</p></div></section>
      )}

      <section className="mk-container dy-fc-cars" id="cars">
        {page.cars.length ? (
          <DyForecourtCars cars={page.cars} home={home} />
        ) : (
          <>
            <h2>Our cars</h2>
            <p>We&apos;re adding our cars now. Please look again soon{page.phone ? ", or give us a call" : ""}.</p>
          </>
        )}
      </section>

      <section className="dy-fc-visit" id="visit">
        <div className="mk-container">
          <div>
            <h2>{page.about ? `About ${page.name}` : `Visit ${page.name}`}</h2>
            {page.about && <p className="dy-fc-about">{page.about}</p>}
            <p className="dy-checked-badge"><span aria-hidden="true">✓</span> Checked by {SITE.name}</p>
          </div>
          <dl>
            <div>
              <dt>Address</dt>
              <dd>
                {page.address}
                <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${page.name}, ${page.address}`)}`} target="_blank" rel="noopener noreferrer">
                  Get directions
                </a>
              </dd>
            </div>
            {page.hours && <div><dt>Opening hours</dt><dd className="dy-fc-hours">{page.hours}</dd></div>}
            {page.phone && <div><dt>Phone</dt><dd><CallLink slug={page.slug} phone={page.phone}>{formatUkPhone(page.phone)}</CallLink></dd></div>}
            {site && <div><dt>Website</dt><dd><a href={page.website!} target="_blank" rel="noopener noreferrer nofollow">{site}</a></dd></div>}
          </dl>
        </div>
      </section>
    </main>
  );
}
