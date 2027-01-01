import { notFound, redirect } from "next/navigation";
import BuyerSignup from "@/app/_dealeryard/BuyerSignup";
import { messageAbout } from "@/lib/buyers/signupMessage";
import { safeNextPath } from "@/lib/auth/routes";
import { getSignedInUser } from "@/lib/dealers/session";
import { BUYER_ACCOUNTS_OPEN } from "@/lib/dealers/rules";
import { noindexMetadata } from "@/lib/seo/site";
import { SITE_ID } from "@/lib/site/config";

export const metadata = noindexMetadata("Create a buyer account");

export default async function CreateBuyerAccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (SITE_ID !== "dealeryard" || !BUYER_ACCOUNTS_OPEN) notFound();
  const { next } = await searchParams;
  const path = safeNextPath(typeof next === "string" ? next : null);
  if (await getSignedInUser()) redirect(path ?? "/browse");
  return <BuyerSignup next={path} about={await messageAbout(path)} />;
}
