import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/app/_dealeryard/DyParts";
import { ensureForecourt } from "@/lib/forecourt/load";
import { SITE } from "@/lib/site/config";
import { loadDealer } from "@/lib/stock/dealer";
import { pageDealer } from "@/lib/stock/page";
import ForecourtForm from "./ForecourtForm";

export const metadata: Metadata = { title: "Your page", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ForecourtSettingsPage() {
  const access = await pageDealer("/dealer/forecourt");
  if (!access) redirect("/dealer");
  const { dealer } = await loadDealer(access.admin, access.user.id);
  const page = dealer && (await ensureForecourt(access.admin, access.user.id, dealer.trading_name));
  return (
    <main>
      <PageHeader title="Your page" action={page ? <Link className="mk-btn mk-btn-primary" href={`/dealers/${page.slug}`}>View your page</Link> : undefined}>
        <p>Your own page on {SITE.name}, with your name, your colour and only your cars.</p>
      </PageHeader>
      <div className="mk-container dy-stock dy-stock--form">
        {page ? (
          <ForecourtForm
            name={dealer.trading_name}
            url={`${SITE.url}/dealers/${page.slug}`}
            initial={{ colour: page.colour, about: page.about ?? "", hours: page.hours ?? "" }}
            initialLogo={page.logo_url}
          />
        ) : (
          <p role="alert">We couldn&apos;t load your page. Refresh, or email <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a> if it keeps happening.</p>
        )}
      </div>
    </main>
  );
}
