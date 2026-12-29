import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isProtectedPath } from "@/lib/auth/routes";
import { isOtherSitesRoute, SITE_REDIRECTS } from "@/lib/site/brand";
import { SITE_ID } from "@/lib/site/config";

export async function proxy(request: NextRequest) {
  // Pages that belong to the other site (e.g. OwnerCars' private-seller pages
  // on DealerYard) go to this site's homepage.
  if (isOtherSitesRoute(request.nextUrl.pathname)) {
    const home = request.nextUrl.clone();
    home.pathname = "/";
    home.search = "";
    return NextResponse.redirect(home);
  }

  const moved = SITE_REDIRECTS[SITE_ID][request.nextUrl.pathname];
  if (moved) {
    const target = request.nextUrl.clone();
    target.pathname = moved;
    return NextResponse.redirect(target);
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const pathname = request.nextUrl.pathname;

  if (isProtectedPath(pathname)) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/login";
      redirectUrl.search = new URLSearchParams({
        next: `${pathname}${request.nextUrl.search}`,
        reason: "session_expired",
      }).toString();
      return NextResponse.redirect(redirectUrl);
    }

    response.headers.set("Cache-Control", "no-store, max-age=0");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
