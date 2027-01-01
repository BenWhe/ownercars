import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/app/_dealeryard/DyParts";
import { CSV_UPLOAD_OPEN } from "@/lib/dealers/rules";
import { SITE } from "@/lib/site/config";
import { pageDealer } from "@/lib/stock/page";
import { listStock } from "@/lib/stock/list";
import StockList from "./StockList";

export const metadata: Metadata = { title: "Your stock", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function StockPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const access = await pageDealer("/stock");
  if (!access) redirect("/dealer");
  const [cars, { show }] = await Promise.all([listStock(access.admin, access.user.id), searchParams]);

  return (
    <main>
      <PageHeader
        title="Your stock"
        action={
          cars?.length ? (
            <>
              <Link className="mk-btn mk-btn-primary" href="/stock/add">Add a car</Link>
              {CSV_UPLOAD_OPEN && <Link className="mk-btn dy-btn-outline" href="/stock/import">Upload a stock list</Link>}
              <Link className="mk-btn dy-btn-outline" href="/dealer/forecourt">Your page</Link>
              <Link className="mk-btn dy-btn-outline" href="/stock/results">Your results</Link>
            </>
          ) : undefined
        }
      />
      <div className="mk-container dy-stock">
        {cars ? (
          <StockList initial={cars} show={show} />
        ) : (
          <p role="alert">
            We couldn&apos;t load your stock. Refresh the page, or email{" "}
            <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a> if it keeps happening.
          </p>
        )}
      </div>
    </main>
  );
}
