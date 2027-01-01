import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/messages/send";
import { safeNextPath } from "@/lib/auth/routes";
import { savedMessageAbout } from "@/lib/buyers/signupMessage";
import { SITE_ID } from "@/lib/site/config";
import { dealerYardConfirmLink, sendBuyerConfirmEmail, sendDealerConfirmEmail } from "@/lib/dealers/emails";

// POST /api/dealer/resend-confirmation { email, password, next } (DealerYard only)
//
// For a dealer or buyer who tries to sign in before confirming their email. The
// password is checked first (Supabase answers "email not confirmed" only when
// it's right), so this can't be used to find out which emails have accounts
// or to send email to someone else. Always answers the same way.

const PER_EMAIL_WINDOW_MS = 10 * 60_000;
const lastSent = new Map<string, number>();

export async function POST(req: NextRequest) {
  const done = NextResponse.json({ ok: true });
  if (SITE_ID !== "dealeryard") return NextResponse.json({ error: "Not found" }, { status: 404 });

  let email = "";
  let password = "";
  let next: string | null = null;
  try {
    const body = await req.json();
    email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    password = typeof body.password === "string" ? body.password : "";
    next = safeNextPath(typeof body.next === "string" ? body.next : null);
  } catch {
    return done;
  }
  if (!email || !password) return done;

  const previous = lastSent.get(email);
  if (previous && Date.now() - previous < PER_EMAIL_WINDOW_MS) return done;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const admin = createAdminClient();
  if (!url || !anonKey || !admin) return done;

  const anon = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: signIn, error } = await anon.auth.signInWithPassword({ email, password });
  if (signIn?.session) {
    // Already confirmed; don't leave a stray session open server-side.
    await anon.auth.signOut().catch(() => null);
    return done;
  }
  if ((error as { code?: string } | null)?.code !== "email_not_confirmed") return done;

  // The account exists (the password was right). A magic link confirms the
  // email when used, and doesn't create a user here because one exists.
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (linkError || !link?.user || !link.properties?.hashed_token) return done;

  const { data: dealer } = await admin
    .from("dealer_profiles")
    .select("user_id")
    .eq("user_id", link.user.id)
    .maybeSingle();

  const firstName =
    (link.user.user_metadata?.first_name as string | undefined) ??
    ((link.user.user_metadata?.full_name as string | undefined) ?? "").split(" ")[0] ??
    "";

  try {
    const hash = link.properties.hashed_token;
    if (dealer) await sendDealerConfirmEmail(email, firstName || "there", dealerYardConfirmLink(hash, "magiclink", "/dealer"));
    else {
      const about = await savedMessageAbout(admin, link.user.id);
      await sendBuyerConfirmEmail(email, firstName || "there", dealerYardConfirmLink(hash, "magiclink", next ?? "/browse", !!about), about);
    }
    lastSent.set(email, Date.now());
  } catch (err) {
    console.error("Resending a confirmation email failed:", err);
  }
  return done;
}
