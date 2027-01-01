import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { safeNextPath } from "@/lib/auth/routes";
import { sendSignupMessage } from "@/lib/buyers/signupMessage";
import { getRequestContext } from "@/lib/security/requestContext";
import { SITE_ID } from "@/lib/site/config";

// POST /api/auth/confirm (form post from /auth/confirm)
//
// Verifies the one-time token from a DealerYard confirmation email on the
// server. That confirms the email address and signs the person in (session
// cookies are set on the redirect), so it works whichever device or browser
// opens the email. A message the buyer wrote before signing up is sent now.

const ALLOWED: EmailOtpType[] = ["signup", "magiclink"];

export async function POST(req: NextRequest) {
  const origin = req.nextUrl.origin;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.redirect(new URL("/login?reason=link_expired", origin), 303);
  }

  const tokenHash = String(form.get("token_hash") ?? "");
  const type = String(form.get("type") ?? "") as EmailOtpType;
  const next = safeNextPath(String(form.get("next") ?? "")) ?? "/";

  const failed = new URL("/login", origin);
  failed.searchParams.set("reason", "link_expired");
  failed.searchParams.set("next", next);

  if (!tokenHash || !ALLOWED.includes(type)) return NextResponse.redirect(failed, 303);

  const destination = new URL(next, origin);
  destination.searchParams.set("confirmed", "1");
  const response = NextResponse.redirect(destination, 303);

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return NextResponse.redirect(failed, 303);

  if (SITE_ID === "dealeryard" && data.user) {
    try {
      const page = await sendSignupMessage(data.user.id, getRequestContext(req));
      if (page) response.headers.set("Location", new URL(page, origin).toString());
    } catch (err) {
      // They're confirmed and signed in either way.
      console.error("Sending a sign-up message failed:", err);
    }
  }

  response.headers.set("Cache-Control", "no-store");
  return response;
}
