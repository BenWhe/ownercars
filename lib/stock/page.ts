import "server-only";

import { redirect } from "next/navigation";
import { getSignedInUser } from "@/lib/dealers/session";
import { createAdminClient } from "@/lib/messages/send";
import { loadDealer } from "@/lib/stock/dealer";
import { SITE } from "@/lib/site/config";

/** For stock pages: the signed-in, approved dealer, or null (send them to /dealer, which explains). */
export async function pageDealer(path: string) {
  if (SITE.sellerType !== "trade") redirect("/");
  const user = await getSignedInUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(path)}`);
  const admin = createAdminClient();
  if (!admin) return null;
  const { eligibility } = await loadDealer(admin, user.id);
  return eligibility.ok ? { admin, user } : null;
}
