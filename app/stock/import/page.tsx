import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/app/_dealeryard/DyParts";
import { CSV_UPLOAD_OPEN } from "@/lib/dealers/rules";
import { listStock } from "@/lib/stock/list";
import { pageDealer } from "@/lib/stock/page";
import StockImport from "./StockImport";

export const metadata: Metadata = { title: "Upload a stock list", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ImportPage() {
  if (!CSV_UPLOAD_OPEN) notFound();
  const access = await pageDealer("/stock/import");
  if (!access) redirect("/dealer");
  const stock = (await listStock(access.admin, access.user.id)) ?? [];
  const inStock = stock.filter((c) => c.status !== "sold").map((c) => c.registration).filter((r): r is string => !!r);
  return (
    <main>
      <PageHeader title="Upload a stock list">
        <p>Add many cars at once from a CSV file. You check every car first, and nothing goes live until you publish it.</p>
        <p><Link href="/stock">Back to your stock</Link></p>
      </PageHeader>
      <div className="mk-container dy-stock">
        <StockImport inStock={inStock} />
      </div>
    </main>
  );
}
