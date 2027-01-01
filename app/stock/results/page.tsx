import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/app/_dealeryard/DyParts";
import { dealerResults, type Results } from "@/lib/forecourt/results";
import { SITE } from "@/lib/site/config";
import { pageDealer } from "@/lib/stock/page";

export const metadata: Metadata = { title: "Your results", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ResultsPage() {
  const access = await pageDealer("/stock/results");
  if (!access) redirect("/dealer");
  const now = new Date();
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29));
  const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  let results: Results | null = null;
  try {
    results = await dealerResults(access.admin, access.user.id, from, to);
  } catch (err) {
    console.error("Loading results failed:", err);
  }
  const n = (v: number) => v.toLocaleString("en-GB");

  return (
    <main>
      <PageHeader title="Your results">
        <p>The last 30 days. We also email you a summary each month.</p>
      </PageHeader>
      <div className="mk-container dy-stock">
        {!results ? (
          <p role="alert">We couldn&apos;t load your results. Refresh the page, or email <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a> if it keeps happening.</p>
        ) : (
          <>
            <dl className="dy-totals">
              <div><dt>Car views</dt><dd>{n(results.views)}</dd></div>
              <div><dt>Calls</dt><dd>{n(results.calls)}</dd></div>
              <div><dt>Enquiries</dt><dd>{n(results.messages)}</dd></div>
              <div><dt>Visits to your page</dt><dd>{n(results.page)}</dd></div>
            </dl>
            {results.cars.length ? (
              <table className="dy-results-table">
                <thead><tr><th scope="col">Car</th><th scope="col">Views</th><th scope="col">Calls</th><th scope="col">Enquiries</th></tr></thead>
                <tbody>
                  {results.cars.map((c) => (
                    <tr key={c.id}>
                      <th scope="row"><Link href={`/stock/${c.id}`}>{c.title}</Link>{!c.live && <span> Not live</span>}</th>
                      <td>{n(c.views)}</td><td>{n(c.calls)}</td><td>{n(c.messages)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p>Nothing to show yet. <Link href="/stock">Publish a car</Link> and its results will appear here.</p>
            )}
            <p className="dy-results-note">
              A view is each time an advert is opened, so one person can count more than once. Calls are presses of
              your number on an advert or your page. Calls from your page count in the total but not against a car, and we can&apos;t count people who dial your number themselves. Enquiries are
              buyers who messaged you about a car. Your own visits while signed in aren&apos;t counted.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
