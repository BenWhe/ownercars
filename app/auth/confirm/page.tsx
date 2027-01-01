import type { Metadata } from "next";
import { SITE } from "@/lib/site/config";
import { safeNextPath } from "@/lib/auth/routes";

// Landing page for the confirmation links DealerYard emails. It doesn't
// confirm anything by itself: email security scanners open links before the
// person does, and would use up the one-time token. The button posts to
// /api/auth/confirm, which verifies the token and signs the person in.

export const metadata: Metadata = {
  title: "Confirm your email",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const TYPES = new Set(["signup", "magiclink"]);

export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const tokenHash = one(params.token_hash);
  const type = one(params.type);
  const next = safeNextPath(one(params.next)) ?? "/";
  const sendsMessage = one(params.message) === "1";
  const valid = tokenHash.length > 10 && TYPES.has(type);

  return (
    <main className="auth-page">
      <section className="auth-card">
        <p className="eyebrow">{SITE.name}</p>
        <h1>Confirm your email</h1>

        {valid ? (
          <>
            <p className="auth-sub">{sendsMessage ? "One more click to confirm your email address and send your message." : "One more click to confirm your email address and sign in."}</p>
            <form method="post" action="/api/auth/confirm" className="auth-form">
              <input type="hidden" name="token_hash" value={tokenHash} />
              <input type="hidden" name="type" value={type} />
              <input type="hidden" name="next" value={next} />
              <button type="submit">{sendsMessage ? "Confirm and send my message" : "Confirm email address"}</button>
            </form>
          </>
        ) : (
          <p className="auth-sub">
            This link isn&apos;t complete. Please open the link from your email again, or{" "}
            <a href="/login">sign in</a>.
          </p>
        )}
      </section>
    </main>
  );
}
