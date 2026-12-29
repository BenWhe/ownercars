import "server-only";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

/** The signed-in user from the session cookies, or null. */
export async function getSignedInUser(): Promise<{
  id: string;
  email: string | null;
  emailConfirmed: boolean;
  firstName: string | null;
} | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  const cookieStore = await cookies();
  const supabase = createServerClient(url, anonKey, {
    cookies: { getAll: () => cookieStore.getAll(), setAll() {} },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const firstName =
    (typeof meta.first_name === "string" && meta.first_name) ||
    (typeof meta.full_name === "string" ? meta.full_name.split(" ")[0] : "") ||
    null;
  return { id: user.id, email: user.email ?? null, emailConfirmed: !!user.email_confirmed_at, firstName };
}
