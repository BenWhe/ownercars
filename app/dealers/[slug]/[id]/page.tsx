import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import DyAdvert from "@/app/_dealeryard/DyAdvert";
import { ForecourtShell } from "@/app/_dealeryard/DyForecourt";
import { getPublicAdvert, isPublishedAdvertOwner } from "@/lib/adverts/publicAdvert";
import { getSignedInUser } from "@/lib/dealers/session";
import { getForecourt } from "@/lib/forecourt/load";
import { pageMetadata } from "@/lib/seo/site";
import { formatPrice, vehicleName } from "@/lib/seo/vehicle";
import { getAdvertDealer } from "@/lib/stock/advertDealer";
import { UUID } from "@/lib/stock/dealer";

// A car inside its dealer's own page. The same advert as /advert/<id>, which
// stays the address search engines are given.

type Props = { params: Promise<{ slug: string; id: string }> };
export const dynamic = "force-dynamic";

const load = cache(async (slug: string, id: string) => {
  if (!UUID.test(id)) return null;
  const page = await getForecourt(slug);
  // Only this dealer's cars, whatever address was typed.
  if (!page?.cars.some((c) => c.id === id)) return null;
  const [ad, dealer] = await Promise.all([getPublicAdvert(id), getAdvertDealer(id)]);
  return ad && dealer ? { page, ad, dealer } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, id } = await params;
  const found = await load(slug, id);
  if (!found) return { title: "Advert unavailable", robots: { index: false, follow: true } };
  const { ad, page } = found;
  const name = vehicleName(ad);
  return pageMetadata({
    title: [`${name} for sale`, formatPrice(ad.price), page.name].filter(Boolean).join(", "),
    description: `${name} for sale at ${page.name} in ${page.town}.`,
    path: `/advert/${ad.id}`,
    image: ad.advert_photos[0]?.image_url ?? undefined,
  });
}

export default async function DealerCarPage({ params }: Props) {
  const { slug, id } = await params;
  const found = await load(slug, id);
  if (!found) notFound();
  const [isOwner, user] = await Promise.all([isPublishedAdvertOwner(id), getSignedInUser()]);
  return (
    <ForecourtShell page={found.page}>
      <p className="mk-container dy-fc-back"><Link href={`/dealers/${slug}#cars`}>‹ All our cars</Link></p>
      <DyAdvert ad={found.ad} dealer={found.dealer} isOwner={isOwner} signedIn={!!user} justConfirmed={false} unsent="" />
    </ForecourtShell>
  );
}
