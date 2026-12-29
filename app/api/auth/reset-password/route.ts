import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { SITE, SITE_ID } from "@/lib/site/config";
import { sendDealerPasswordResetEmail } from "@/lib/dealers/emails";

export async function POST(req: Request) {
  try {
    const { email } = await req.json();

    if (!email) {
      return NextResponse.json({ error: "Email is required." }, { status: 200 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: "Server configuration error." }, { status: 200 });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const redirectTo = `${SITE.url}/reset-password`;

    if (SITE_ID === "dealeryard") {
      // Supabase's own reset email is OwnerCars-branded, so DealerYard sends
      // its own. The link works the same way (tokens arrive in the page's
      // address, as /reset-password expects). generateLink fails for an
      // unknown email, which is ignored so the answer never reveals whether
      // an account exists.
      const { data, error } = await supabase.auth.admin.generateLink({
        type: "recovery",
        email: String(email).trim(),
        options: { redirectTo },
      });
      if (!error && data?.properties?.action_link) {
        await sendDealerPasswordResetEmail(String(email).trim(), data.properties.action_link);
      }
    } else {
      await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    }

    // Always return success — don't reveal whether an account exists
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: true });
  }
}
