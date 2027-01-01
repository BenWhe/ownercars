import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { ADVERT_STATUS } from "@/lib/adverts/lifecycle";
import { CONTACT_DETAILS_MESSAGE, checkContactDetails } from "@/lib/messages/contactDetails";
import { createAdminClient } from "@/lib/messages/send";
import { messageThreadId } from "@/lib/messages/thread";
import { messageSeller } from "@/lib/messages/toSeller";
import type { RequestContext } from "@/lib/security/requestContext";
import { vehicleName } from "@/lib/seo/vehicle";
import { SITE_ID } from "@/lib/site/config";

// A message written before the buyer had an account. Saved when they sign up
// and sent when they confirm their email, so it goes whichever device they
// open the email on. Nothing reaches a dealer before then, and it goes
// through the same checks as any other message (lib/messages/send.ts).

export const MAX_MESSAGE_LENGTH = 5000;
const KEEP_DAYS = 7;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export type MessageAbout = { advertId: string; car: string; dealer: string };

async function liveCar(admin: SupabaseClient, advertId: string) {
  const { data } = await admin
    .from("adverts")
    .select("id, seller_id, year, make, model")
    .eq("site", SITE_ID)
    .eq("id", advertId)
    .eq("status", ADVERT_STATUS.PUBLISHED)
    .maybeSingle();
  if (!data?.seller_id) return null;
  const { data: dealer } = await admin.from("dealer_profiles").select("trading_name, status").eq("user_id", data.seller_id).maybeSingle();
  return dealer?.status === "approved" ? { ...data, dealer: dealer.trading_name as string } : null;
}

/** The live car and dealer a message would go to, from a "/advert/…" link. */
export async function messageAbout(path: string | null): Promise<MessageAbout | null> {
  const id = path?.match(/^\/advert\/([^/?#]+)/)?.[1];
  const admin = createAdminClient();
  if (!id || !UUID.test(id) || !admin) return null;
  const car = await liveCar(admin, id);
  return car && { advertId: car.id, car: vehicleName(car), dealer: car.dealer };
}

/** Why this text can't be sent, or null. */
export function messageProblem(text: string): string | null {
  if (text.length > MAX_MESSAGE_LENGTH) return "Please shorten your message.";
  return checkContactDetails(text).blocked ? CONTACT_DETAILS_MESSAGE : null;
}

export async function saveSignupMessage(admin: SupabaseClient, userId: string, advertId: string, body: string): Promise<boolean> {
  await admin.from("signup_messages").delete().lt("created_at", new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString());
  const { error } = await admin.from("signup_messages").insert({ user_id: userId, advert_id: advertId, body });
  if (error) console.error("Couldn't save a sign-up message:", error.message);
  return !error;
}

/** What's waiting to be sent for this person, for the confirmation email. */
export async function savedMessageAbout(admin: SupabaseClient, userId: string): Promise<MessageAbout | null> {
  const { data } = await admin.from("signup_messages").select("advert_id").eq("user_id", userId).maybeSingle();
  return data ? messageAbout(`/advert/${data.advert_id}`) : null;
}

/** The text of a saved message that couldn't be sent, so the buyer can try again. */
export async function unsentMessage(userId: string, advertId: string): Promise<string> {
  const admin = createAdminClient();
  if (!admin) return "";
  const { data } = await admin.from("signup_messages").select("body").eq("user_id", userId).eq("advert_id", advertId).maybeSingle();
  return (data?.body as string | undefined) ?? "";
}

/**
 * Sends the saved message once the email is confirmed, and returns the page to
 * show: the conversation, or why it wasn't sent. Null if nothing was saved.
 */
export async function sendSignupMessage(userId: string, context: RequestContext): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  // Taken out first, so a second click can't send it twice.
  const { data: saved } = await admin.from("signup_messages").delete().eq("user_id", userId).select("advert_id, body").maybeSingle();
  if (!saved) return null;

  const advert = await liveCar(admin, saved.advert_id);
  if (!advert) return "/browse?car=gone";

  const sent = await messageSeller(admin, { advert, senderId: userId, body: saved.body, context });
  if (sent.ok) return `/messages/${messageThreadId(advert.id, advert.seller_id)}?confirmed=1`;

  console.error("A sign-up message wasn't sent:", sent.code ?? sent.error);
  await saveSignupMessage(admin, userId, advert.id, saved.body);
  return `/advert/${advert.id}?confirmed=unsent#message`;
}
