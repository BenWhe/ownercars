import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { checkFullName, NAME_PROBLEM_MESSAGES } from "@/lib/security/identityChecks";

function createAuthClient(cookieStore: Awaited<ReturnType<typeof cookies>>) {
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

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !anonKey) {
    return NextResponse.json({ error: "Missing env vars" }, { status: 500 });
  }

  const cookieStore = await cookies();
  const supabase = createAuthClient(cookieStore);
  if (!supabase) return NextResponse.json({ error: "Missing env vars" }, { status: 500 });

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ user: null });
  }

  // Fetch profile (postcode/location/name/credits) using service role to avoid RLS complexity
  let profile: {
    postcode: string | null;
    latitude: number | null;
    longitude: number | null;
    full_name: string | null;
    publish_credits: number | null;
    seller_type?: string | null;
  } | null = null;
  if (serviceRoleKey) {
    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data } = await admin
      .from("profiles")
      .select("postcode, latitude, longitude, full_name, publish_credits, seller_type")
      .eq("id", user.id)
      .maybeSingle();
    profile = data ?? null;
  }

  return NextResponse.json({
    user: { id: user.id, email: user.email, user_metadata: user.user_metadata ?? {} },
    profile: profile ?? {
      postcode: null,
      latitude: null,
      longitude: null,
      full_name: null,
      publish_credits: 0,
    },
  });
}

// PATCH /api/account — update buyer's postcode/location in profiles table
export async function PATCH(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return NextResponse.json({ error: "Server configuration error." }, { status: 500 });
  }

  const cookieStore = await cookies();
  const supabase = createAuthClient(cookieStore);
  if (!supabase) return NextResponse.json({ error: "Missing env vars" }, { status: 500 });

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });

  let body: {
    postcode?: string;
    latitude?: number;
    longitude?: number;
    full_name?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  // Build the upsert from only the fields the caller actually sent, so a
  // partial update (e.g. name only) never nulls out postcode/location and
  // vice-versa. onConflict updates just the provided columns.
  const updates: Record<string, unknown> = {
    id: user.id,
    updated_at: new Date().toISOString(),
  };

  if ("postcode" in body || "latitude" in body || "longitude" in body) {
    updates.postcode = body.postcode ?? null;
    updates.latitude = body.latitude ?? null;
    updates.longitude = body.longitude ?? null;
  }

  if ("full_name" in body) {
    const trimmed = typeof body.full_name === "string" ? body.full_name.trim().replace(/\s+/g, " ") : "";
    // First name and surname required (same rule as sign-up). Names that
    // only look made up are accepted here and flagged when messaging.
    const nameProblem = checkFullName(trimmed);
    if (nameProblem && nameProblem !== "suspect") {
      return NextResponse.json({ error: NAME_PROBLEM_MESSAGES[nameProblem] }, { status: 400 });
    }
    updates.full_name = trimmed;
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const { error } = await admin
    .from("profiles")
    .upsert(updates, { onConflict: "id" });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}
