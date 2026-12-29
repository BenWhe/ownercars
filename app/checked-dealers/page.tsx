import { notFound } from "next/navigation";
import { SITE_ID } from "@/lib/site/config";
import { DY_METADATA } from "@/app/_dealeryard/metadata";
import { DyCheckedDealers } from "@/app/_dealeryard/DyPages";

// DealerYard only. OwnerCars has no dealers, so this page doesn't exist there.
export const metadata = SITE_ID === "dealeryard" ? DY_METADATA.checkedDealers : {};

export default function CheckedDealersPage() {
  if (SITE_ID !== "dealeryard") notFound();
  return <DyCheckedDealers />;
}
