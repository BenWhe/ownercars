import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CountPage } from "@/app/_dealeryard/DyCount";
import { ForecourtHome, ForecourtShell } from "@/app/_dealeryard/DyForecourt";
import { getForecourt } from "@/lib/forecourt/load";
import { pageMetadata } from "@/lib/seo/site";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";
const load = cache(getForecourt);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await load((await params).slug);
  if (!page) return { title: "Dealer not found", robots: { index: false, follow: true } };
  const n = page.cars.length;
  return pageMetadata({
    title: `${page.name}, ${page.town}: used cars for sale`,
    description: `${n ? `${n} used ${n === 1 ? "car" : "cars"} for sale` : "Used cars"} at ${page.name} in ${page.town}. See photos, prices and MOT history, and contact the dealer directly.`,
    path: `/dealers/${page.slug}`,
    image: page.cars.find((c) => c.photo)?.photo ?? undefined,
    noindex: !n,
  });
}

export default async function DealerPage({ params }: Props) {
  const page = await load((await params).slug);
  if (!page) notFound();
  return (
    <ForecourtShell page={page}>
      <CountPage slug={page.slug} />
      <ForecourtHome page={page} />
    </ForecourtShell>
  );
}
