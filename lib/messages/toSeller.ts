import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { notifyRecipientOfMessage } from "@/lib/messages/notifyRecipient";
import { notifyAdminOfHeldMessage } from "@/lib/messages/review";
import { sendMessage, type SendResult } from "@/lib/messages/send";
import type { RequestContext } from "@/lib/security/requestContext";

/** Sends a buyer's message about a live advert, then emails the seller, or us if it's held for review. */
export async function messageSeller(
  admin: SupabaseClient,
  input: {
    advert: { id: string; seller_id: string; year: number | null; make: string | null; model: string | null };
    senderId: string;
    body: string;
    context: RequestContext;
  }
): Promise<SendResult> {
  const { advert, senderId, body, context } = input;
  const sent = await sendMessage(admin, { advertId: advert.id, senderId, recipientId: advert.seller_id, body, context });
  if (!sent.ok) return sent;

  if (sent.message.status === "delivered") {
    // Tell the seller now. Held messages notify the seller only once approved.
    await notifyRecipientOfMessage({
      advertId: advert.id,
      advertTitle: [advert.year, advert.make, advert.model].filter(Boolean).join(" "),
      senderId,
      recipientId: advert.seller_id,
      body,
    });
  } else if (sent.message.status === "pending") {
    await notifyAdminOfHeldMessage(admin, String(sent.message.id));
  }
  return sent;
}
