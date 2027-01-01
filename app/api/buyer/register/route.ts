import { NextRequest, NextResponse } from "next/server";
import { safeNextPath } from "@/lib/auth/routes";
import { validateBuyerSignup } from "@/lib/buyers/rules";
import { messageAbout, messageProblem, saveSignupMessage } from "@/lib/buyers/signupMessage";
import { dealerYardConfirmLink, sendBuyerConfirmEmail } from "@/lib/dealers/emails";
import { BUYER_ACCOUNTS_OPEN } from "@/lib/dealers/rules";
import { geocodePostcode } from "@/lib/geocode/lookup";
import { createAdminClient } from "@/lib/messages/send";
import { recordAccountActivity } from "@/lib/security/activity";
import { getRequestContext } from "@/lib/security/requestContext";
import { SITE, SITE_ID } from "@/lib/site/config";

// POST /api/buyer/register (DealerYard only)
//
// Creates a buyer's account, unconfirmed, and emails a DealerYard link to
// confirm it. Nothing can be sent to a dealer until the email is confirmed
// (lib/messages/send.ts), and a new account's first messages are reviewed.
// A message written before signing up is saved, and sent when they confirm.

// Generous, because phones on one network can share an address.
const PER_IP_PER_DAY = 10;
const BURST_LIMIT = 5;
const BURST_WINDOW_MS = 10 * 60_000;
const hits = new Map<string, number[]>();

function burstLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < BURST_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > BURST_LIMIT;
}

const formError = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });

export async function POST(req: NextRequest) {
  if (SITE_ID !== "dealeryard" || !BUYER_ACCOUNTS_OPEN) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const admin = createAdminClient();
  if (!admin) return formError("Sign-up isn't available right now. Please try again later.", 500);

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) ?? {};
  } catch {
    return formError("Invalid request.", 400);
  }
  // Hidden field that people never see; bots fill it in. Pretend it worked.
  if (typeof body.faxNumber === "string" && body.faxNumber.trim()) return NextResponse.json({ ok: true });

  const checked = validateBuyerSignup(body);
  if (!checked.ok) return NextResponse.json({ ok: false, errors: checked.errors }, { status: 400 });
  const v = checked.value;

  const next = safeNextPath(typeof body.next === "string" ? body.next : null) ?? "/browse";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const problem = message ? messageProblem(message) : null;
  if (problem) return NextResponse.json({ ok: false, errors: { message: problem } }, { status: 400 });

  const context = getRequestContext(req);
  if (burstLimited(context.ip ?? "unknown")) {
    return formError("Too many attempts. Please wait a few minutes and try again.", 429);
  }
  if (context.ip) {
    const { count } = await admin
      .from("account_ip_history")
      .select("user_id", { count: "exact", head: true })
      .eq("ip", context.ip)
      .gte("first_seen_at", new Date(Date.now() - 24 * 3600_000).toISOString());
    if ((count ?? 0) >= PER_IP_PER_DAY) {
      return formError(`We've had several sign-ups from your connection today. Please try again tomorrow, or email ${SITE.contactEmail}.`, 429);
    }
  }

  const geo = await geocodePostcode(v.postcode);
  if (!geo) {
    return NextResponse.json({ ok: false, errors: { postcode: "We couldn't find that postcode. Please check it." } }, { status: 400 });
  }

  const fullName = `${v.firstName} ${v.lastName}`;
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: "signup",
    email: v.email,
    password: v.password,
    options: {
      data: { site: "dealeryard", full_name: fullName, first_name: v.firstName, last_name: v.lastName, postcode: geo.postcode },
      redirectTo: SITE.url,
    },
  });
  if (linkError || !link?.user || !link.properties?.hashed_token) {
    const code = (linkError as { code?: string } | null)?.code;
    if (code === "email_exists" || code === "user_already_exists" || linkError?.message?.toLowerCase().includes("already")) {
      return NextResponse.json(
        { ok: false, errors: { email: "There's already an account with this email. Sign in instead: one account works on both OwnerCars and DealerYard." } },
        { status: 409 }
      );
    }
    if (code === "weak_password") {
      return NextResponse.json({ ok: false, errors: { password: "Please choose a stronger password." } }, { status: 400 });
    }
    console.error("Buyer sign-up: generateLink failed", linkError);
    return formError("We couldn't create your account. Please try again.", 500);
  }

  // If anything after this fails, remove the account so the email isn't stuck on it.
  const userId = link.user.id;
  const undo = async (reason: string, err: unknown) => {
    console.error(`Buyer sign-up: ${reason}`, err);
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) console.error("Buyer sign-up: undo failed", error);
  };

  const { error: profileError } = await admin.from("profiles").upsert(
    {
      id: userId,
      full_name: fullName,
      postcode: geo.postcode,
      latitude: geo.latitude,
      longitude: geo.longitude,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" }
  );
  if (profileError) {
    await undo("profile failed", profileError);
    return formError("We couldn't create your account. Please try again.", 500);
  }

  const about = message ? await messageAbout(next) : null;
  const saved = !!about && (await saveSignupMessage(admin, userId, about.advertId, message));
  try {
    await sendBuyerConfirmEmail(
      v.email,
      v.firstName,
      dealerYardConfirmLink(link.properties.hashed_token, "signup", next, saved),
      saved ? about : null
    );
  } catch (err) {
    await undo("confirmation email failed", err);
    return formError("We couldn't send your confirmation email. Please check the address and try again.", 502);
  }

  await recordAccountActivity(admin, userId, context);
  return NextResponse.json({ ok: true, messageSaved: saved });
}
