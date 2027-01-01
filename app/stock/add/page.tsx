import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CSV_UPLOAD_OPEN } from "@/lib/dealers/rules";
import { PageHeader } from "@/app/_dealeryard/DyParts";
import { pageDealer } from "@/lib/stock/page";
import CarForm from "../CarForm";

export const metadata: Metadata = { title: "Add a car", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AddCarPage() {
  if (!(await pageDealer("/stock/add"))) redirect("/dealer");
  return (
    <main>
      <PageHeader title="Add a car">
        <p>Enter the registration and we&apos;ll fill in what we can. You add photos next, then publish.</p>
        {CSV_UPLOAD_OPEN && <p>Lots to add? <Link href="/stock/import">Upload a stock list</Link></p>}
      </PageHeader>
      <div className="mk-container dy-stock dy-stock--form">
        <CarForm />
      </div>
    </main>
  );
}
