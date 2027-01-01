import type { PublicAdvert } from "@/lib/adverts/publicAdvert";
import type { AdvertDealer } from "@/lib/stock/advertDealer";
import { BUYER_ACCOUNTS_OPEN, formatUkPhone } from "@/lib/dealers/rules";
import { SITE } from "@/lib/site/config";
import { formatMake, formatModel } from "@/lib/seo/vehicle";
import Link from "next/link";
import { Suspense } from "react";
import ShareAdvertButton from "@/app/components/ShareAdvertButton";
import { DyGallery, DyMessageForm } from "./DyAdvertParts";
import { CallLink, CountView } from "./DyCount";
import DyMot from "./DyMot";

// A dealer's car. The dealer's name, address and phone number sit beside the
// price: a buyer must be able to see they're dealing with a business.

const words = (v: string | null) => (v ? v.replace(/\b[a-z]/g, (c) => c.toUpperCase()) : "");

export default function DyAdvert({
  ad,
  dealer,
  isOwner,
  signedIn,
  justConfirmed,
  unsent,
}: {
  ad: PublicAdvert;
  dealer: AdvertDealer;
  isOwner: boolean;
  signedIn: boolean;
  justConfirmed: boolean;
  unsent: string;
}) {
  const title = [ad.year, formatMake(ad.make), formatModel(ad.model)].filter(Boolean).join(" ") || ad.title || "Car";
  const price = `£${Number(ad.price).toLocaleString("en-GB")}`;
  const facts: [string, string][] = [
    ["Year", String(ad.year ?? "")],
    ["Mileage", ad.mileage === null ? "" : `${Number(ad.mileage).toLocaleString("en-GB")} miles`],
    ["Fuel", ad.fuel_type ?? ""],
    ["Gearbox", ad.gearbox ?? ""],
    ["Body", ad.body_type ?? ""],
    ["Colour", words((ad.colour ?? "").toLowerCase())],
    ["Engine", ad.engine_size ? (/^\d+$/.test(String(ad.engine_size)) ? `${ad.engine_size}cc` : String(ad.engine_size)) : ""],
    ["Doors", String(ad.doors ?? "")],
    ["Seats", String(ad.seats ?? "")],
    ["Previously written off", ad.previously_written_off ?? ""],
  ];
  const website = dealer.website?.replace(/^https?:\/\/(www\.)?/, "");

  return (
    <main className="mk-container dy-advert">
      <CountView id={ad.id} />
      <div className="dy-advert-main">
        <DyGallery photos={ad.advert_photos.map((p) => p.image_url).filter((u): u is string => !!u)} title={title} />
        <section>
          <h2>Details</h2>
          <dl className="dy-specs">
            {facts.filter(([, v]) => v).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h2>Description</h2>
          <p className="dy-advert-text">{ad.description}</p>
        </section>
        <Suspense fallback={null}>
          <DyMot advertId={ad.id} />
        </Suspense>
      </div>

      <aside className="dy-advert-side">
        <h1>{title}</h1>
        <p className="dy-advert-price">{price}</p>
        <div className="dy-seller">
          <p className="dy-checked-badge"><span aria-hidden="true">✓</span> Checked dealer</p>
          <h2>{dealer.tradingName}</h2>
          <p>{dealer.address}</p>
          {dealer.phone && (
            <CallLink id={ad.id} phone={dealer.phone} className="mk-btn mk-btn-primary">Call {formatUkPhone(dealer.phone)}</CallLink>
          )}
          {dealer.website && (
            <p><a href={dealer.website} target="_blank" rel="noopener noreferrer nofollow">{website}</a></p>
          )}
          <p><Link href={dealer.page ?? `/browse?q=${encodeURIComponent(dealer.tradingName)}`}>See this dealer&apos;s cars</Link></p>
          {dealer.company && <p className="dy-small">{dealer.company}</p>}
        </div>
        {isOwner ? (
          <p><a href={`/stock/${ad.id}`}>Edit this car</a></p>
        ) : (
          (signedIn || BUYER_ACCOUNTS_OPEN) && (
            <DyMessageForm advertId={ad.id} dealer={dealer.tradingName} signedIn={signedIn} justConfirmed={justConfirmed} unsent={unsent} />
          )
        )}
        <ShareAdvertButton advertId={ad.id} shareText={`${title}, ${price} on ${SITE.name}`} />
      </aside>
    </main>
  );
}
