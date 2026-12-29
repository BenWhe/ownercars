import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

import { messageThreadId, parseMessageThreadId } from "@/lib/messages/thread";
import { createAdminClient, sendMessage } from "@/lib/messages/send";
import { MESSAGE_PUBLIC_COLUMNS } from "@/lib/messages/columns";
import { getRequestContext } from "@/lib/security/requestContext";
import { notifyAdminOfHeldMessage } from "@/lib/messages/review";
import { emailLook, emailSender } from "@/lib/email/siteEmail";
import { SITE } from "@/lib/site/config";

type Context = { params: Promise<{ id: string }> };

function createSupabase(cookieStore: Awaited<ReturnType<typeof cookies>>) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) return null;

  return createServerClient(supabaseUrl, anonKey, {
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll() {},
    },
  });
}

export async function GET(req: NextRequest, context: Context) {
  const { id } = await context.params;
  const thread = parseMessageThreadId(id);

  if (!thread) {
    return NextResponse.json({ error: "Invalid message thread." }, { status: 400 });
  }

  const cookieStore = await cookies();
  const supabase = createSupabase(cookieStore);

  if (!supabase) {
    return NextResponse.json({ error: "Missing env vars" }, { status: 500 });
  }

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { advertId, otherUserId } = thread;

  const { data: messages, error: messagesError } = await supabase
    .from("messages")
    .select(MESSAGE_PUBLIC_COLUMNS)
    .eq("advert_id", advertId)
    .or(`and(sender_id.eq.${user.id},recipient_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},recipient_id.eq.${user.id})`)
    .order("created_at", { ascending: true });

  if (messagesError) {
    return NextResponse.json({ error: messagesError.message }, { status: 400 });
  }

  const hasThreadAccess = (messages || []).length > 0;

  if (!hasThreadAccess) {
    return NextResponse.json({ error: "Not authorised to view this conversation." }, { status: 403 });
  }

  // Read with the server key: the person is in this conversation, so they
  // see the car's title even after it's sold or paused (the public database
  // role only sees published adverts).
  const advertClient = createAdminClient() ?? supabase;
  // site-scope: display only, for a participant in the thread; threads work from either site.
  const { data: advert, error: advertError } = await advertClient
    .from("adverts")
    .select("id, year, make, model, price, seller_id")
    .eq("id", advertId)
    .maybeSingle();

  if (advertError) {
    return NextResponse.json({ error: advertError.message }, { status: 400 });
  }

  await supabase
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("advert_id", advertId)
    .eq("sender_id", otherUserId)
    .eq("recipient_id", user.id)
    .is("read_at", null);

  return NextResponse.json({
    conversation: {
      id,
      advert_id: advertId,
      other_user_id: otherUserId,
      adverts: advert,
      status: "open",
    },
    messages: messages || [],
    userId: user.id,
  });
}

export async function POST(request: NextRequest, context: Context) {
  const { id } = await context.params;
  const thread = parseMessageThreadId(id);

  if (!thread) {
    return NextResponse.json({ error: "Invalid message thread." }, { status: 400 });
  }

  const cookieStore = await cookies();
  const supabase = createSupabase(cookieStore);

  if (!supabase) {
    return NextResponse.json({ error: "Missing env vars" }, { status: 500 });
  }

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  let payload: { body?: string };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const body = payload.body?.trim();
  if (!body) {
    return NextResponse.json({ error: "Message body is required." }, { status: 400 });
  }

  const { advertId, otherUserId } = thread;

  const { data: existing, error: existingError } = await supabase
    .from("messages")
    .select("id")
    .eq("advert_id", advertId)
    .or(`and(sender_id.eq.${user.id},recipient_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},recipient_id.eq.${user.id})`)
    .limit(1);

  if (existingError) {
    return NextResponse.json({ error: existingError.message }, { status: 400 });
  }

  if (!existing?.length) {
    return NextResponse.json({ error: "Not authorised to reply to this conversation." }, { status: 403 });
  }

  // Single send path: contact-detail filter, permission check (same rules as
  // the old RLS insert policy), and insert with sender IP/location/device.
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Server configuration error." }, { status: 500 });
  }

  const sent = await sendMessage(admin, {
    advertId,
    senderId: user.id,
    recipientId: otherUserId,
    body,
    context: getRequestContext(request),
  });

  if (!sent.ok) {
    return NextResponse.json({ error: sent.error, code: sent.code }, { status: sent.status });
  }

  const message = sent.message;

  // Held for review: the recipient can't see it yet, so alert the admin
  // instead of emailing the recipient (they're emailed on approval).
  if (message.status === "pending") {
    await notifyAdminOfHeldMessage(admin, String(message.id));
    return NextResponse.json({ message });
  }

  // Notify the recipient — non-blocking, failures never block the message send
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const resendApiKey = process.env.RESEND_API_KEY;
    const from = emailSender();
    const look = emailLook();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ownercars.co.uk";

    if (supabaseUrl && serviceRoleKey && resendApiKey && from) {
      const admin = createClient(supabaseUrl, serviceRoleKey);

      // Need vehicle details and seller_id to determine direction and compose subject
      // site-scope: reply notification only; threads work from either site.
      const { data: advert } = await admin
        .from("adverts")
        .select("seller_id, year, make, model")
        .eq("id", advertId)
        .maybeSingle();

      if (advert) {
        const senderIsSeller = user.id === advert.seller_id;
        // otherUserId from the thread is always the non-current-user (the recipient)
        const recipientId = otherUserId;

        const userRes = await fetch(
          `${supabaseUrl}/auth/v1/admin/users/${recipientId}`,
          {
            headers: {
              Authorization: `Bearer ${serviceRoleKey}`,
              apikey: serviceRoleKey,
            },
          }
        );

        if (userRes.ok) {
          const userData = await userRes.json();
          const recipientEmail: string | undefined = userData?.email;

          if (recipientEmail) {
            const advertTitle = [advert.year, advert.make, advert.model]
              .filter(Boolean)
              .join(" ");

            if (senderIsSeller) {
              // ── Seller replied → notify buyer ─────────────────────────────
              // From the buyer's view, otherUserId = sellerId, so thread URL uses seller_id
              const threadId = messageThreadId(advertId, advert.seller_id);
              const viewUrl = `${siteUrl}/messages/${threadId}`;
              const subject = advertTitle
                ? `You have a reply about the ${advertTitle}`
                : "You have a reply about your enquiry";

              await fetch("https://api.resend.com/emails", {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${resendApiKey}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  from,
                  to: recipientEmail,
                  subject,
                  html: `
                    <!DOCTYPE html>
                    <html lang="en">
                    <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
                    <body style="margin:0;padding:0;background:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
                      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f9;padding:32px 0;">
                        <tr><td align="center">
                          <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08);">
                            <tr>
                              <td style="background:${look.header};padding:24px 32px;">
                                <span style="font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.3px;">
                                  ${look.logo}
                                </span>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:32px;">
                                <p style="margin:0 0 8px;font-size:16px;font-weight:600;color:#111827;">The seller has replied</p>
                                <p style="margin:0 0 28px;font-size:14px;color:#6b7280;">
                                  ${advertTitle ? `The seller of the <strong>${advertTitle}</strong> has replied to your message on ${SITE.name}.` : "The seller has replied to your message on ${SITE.name}."}
                                </p>
                                <a href="${viewUrl}" style="display:inline-block;background:${look.accent};color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:13px 28px;border-radius:8px;">View reply on ${SITE.name}</a>
                              </td>
                            </tr>
                            <tr>
                              <td style="background:#f9fafb;padding:20px 32px;border-top:1px solid #e5e7eb;">
                                <p style="margin:0;font-size:12px;color:#9ca3af;">You're receiving this because you sent a message via <a href="${siteUrl}" style="color:${look.accent};text-decoration:none;">${SITE.name}</a>. Reply directly on-platform to keep your details private.</p>
                              </td>
                            </tr>
                          </table>
                        </td></tr>
                      </table>
                    </body>
                    </html>
                  `,
                  text: `The seller has replied to your message on ${SITE.name}.\n\nView the reply here: ${viewUrl}`,
                }),
              });
            } else {
              // ── Buyer replied → notify seller ─────────────────────────────
              // From the seller's view, otherUserId = buyerId = user.id (the sender)
              const threadId = messageThreadId(advertId, user.id);
              const viewUrl = `${siteUrl}/messages/${threadId}`;
              const subject = advertTitle
                ? `New message about your ${advertTitle} on ${SITE.name}`
                : `New message on ${SITE.name}`;

              await fetch("https://api.resend.com/emails", {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${resendApiKey}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  from,
                  to: recipientEmail,
                  subject,
                  html: `
                    <!DOCTYPE html>
                    <html lang="en">
                    <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
                    <body style="margin:0;padding:0;background:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
                      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f9;padding:32px 0;">
                        <tr><td align="center">
                          <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08);">
                            <tr>
                              <td style="background:${look.header};padding:24px 32px;">
                                <span style="font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.3px;">
                                  ${look.logo}
                                </span>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding:32px;">
                                <p style="margin:0 0 8px;font-size:16px;font-weight:600;color:#111827;">You have a new message</p>
                                <p style="margin:0 0 28px;font-size:14px;color:#6b7280;">Someone sent you a follow-up message about your <strong>${advertTitle || "advert"}</strong> on ${SITE.name}.</p>
                                <a href="${viewUrl}" style="display:inline-block;background:${look.accent};color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:13px 28px;border-radius:8px;">View message</a>
                              </td>
                            </tr>
                            <tr>
                              <td style="background:#f9fafb;padding:20px 32px;border-top:1px solid #e5e7eb;">
                                <p style="margin:0;font-size:12px;color:#9ca3af;">You're receiving this because someone messaged your advert on <a href="${siteUrl}" style="color:${look.accent};text-decoration:none;">${SITE.name}</a>.</p>
                              </td>
                            </tr>
                          </table>
                        </td></tr>
                      </table>
                    </body>
                    </html>
                  `,
                  text: `You have a new message about your ${advertTitle || "advert"} on ${SITE.name}.\n\nView it here: ${viewUrl}`,
                }),
              });
            }
          }
        }
      }
    }
  } catch (emailErr) {
    console.error("Failed to send reply notification:", emailErr);
  }

  return NextResponse.json({ message });
}
