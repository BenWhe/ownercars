import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/app/_dealeryard/DyParts";
import { UUID } from "@/lib/stock/dealer";
import { getStockCar } from "@/lib/stock/list";
import { pageDealer } from "@/lib/stock/page";
import { displayReg } from "@/lib/stock/rules";
import CarEditor from "../CarEditor";

export const metadata: Metadata = { title: "Edit car", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function EditCarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await pageDealer(`/stock/${id}`);
  if (!access) redirect("/dealer");
  const found = UUID.test(id) ? await getStockCar(access.admin, access.user.id, id) : null;
  if (!found) notFound();
  const { car, photos, status } = found;

  return (
    <main>
      <PageHeader title={[car.year, car.make, car.model].filter(Boolean).join(" ")}>
        <p className="dy-head-row">
          {car.registration && <span className="dy-plate">{displayReg(car.registration)}</span>}
          <Link href="/stock">Back to your stock</Link>
        </p>
      </PageHeader>
      <div className="mk-container dy-stock dy-stock--form">
        <CarEditor id={id} car={car} initial={photos} initialStatus={status} />
      </div>
    </main>
  );
}
