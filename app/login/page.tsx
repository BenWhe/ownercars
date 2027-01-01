"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { safeNextPath } from "@/lib/auth/routes";
import { SITE_ID } from "@/lib/site/config";
import { BRAND } from "@/lib/site/brand";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nextPath, setNextPath] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [resent, setResent] = useState(false);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setIsSubmitting(true);
    setMessage("");
    setUnconfirmed(false);
    setResent(false);

    const supabase = createClient();

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setMessage(error.message);
      setUnconfirmed(error.message.toLowerCase().includes("confirm"));
      setIsSubmitting(false);
      return;
    }

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setMessage("We could not verify your session. Please try signing in again.");
      await supabase.auth.signOut({ scope: "local" });
      setIsSubmitting(false);
      return;
    }

    const next = safeNextPath(new URLSearchParams(window.location.search).get("next"));
    window.location.replace(next || BRAND.accountHome);
  }

  // DealerYard sends its own confirmation emails, so it can resend one.
  async function resendConfirmation() {
    setResent(true);
    await fetch("/api/dealer/resend-confirmation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, next: nextPath }),
    }).catch(() => null);
  }

  useEffect(() => {
    const supabase = createClient();
    const searchParams = new URLSearchParams(window.location.search);
    const next = safeNextPath(searchParams.get("next"));
    const nextPathTimer = window.setTimeout(() => setNextPath(next), 0);

    async function initialiseSession() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (searchParams.get("reason") === "session_expired") {
        setMessage("Your session has expired. Please sign in again to continue.");
      }

      if (searchParams.get("reason") === "link_expired") {
        setMessage(
          "That link has expired or has already been used. If you've already confirmed your email, sign in below."
        );
      }

      if (user) {
        window.location.replace(next || BRAND.accountHome);
      }
    }

    initialiseSession();

    return () => {
      window.clearTimeout(nextPathTimer);
    };
  }, []);

  return (
    <main className="auth-page">
      <section className="auth-card">
        <p className="eyebrow">Secure access</p>

        <h1>{BRAND.login.heading}</h1>

        <p className="auth-sub">{BRAND.login.sub}</p>

        <form onSubmit={handleLogin} className="auth-form">
          <label>
            Email address
            <input
              required
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label>
            Password
            <input
              required
              type="password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          <a
            href="/forgot-password"
            style={{ fontSize: "0.85rem", color: "var(--color-muted, #888)", textDecoration: "none", textAlign: "right", display: "block", marginBottom: "4px" }}
          >
            Forgot password?
          </a>

          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Signing in..." : "Sign in"}
          </button>

          {message && (
            <p className={`auth-message${message.toLowerCase().includes('confirm') ? ' auth-message--notice' : ''}`}>
              {message.toLowerCase().includes('confirm')
                ? "Your email address hasn't been confirmed yet. Please check your inbox and click the confirmation link we sent you."
                : message}
            </p>
          )}

          {unconfirmed && SITE_ID === "dealeryard" && (
            resent ? (
              <p className="auth-message auth-message--success">
                If your details are right, we&apos;ve sent a new confirmation link. Please check your inbox.
              </p>
            ) : (
              <button type="button" className="auth-text-button" onClick={resendConfirmation}>
                Send the confirmation link again
              </button>
            )
          )}
        </form>

        <div className="auth-divider">
          <span>{BRAND.login.newHere}</span>
        </div>

        {BRAND.login.buyerLabel && (
          <a
            className="auth-secondary-link dy-buyer-link"
            href={nextPath ? `/create-buyer-account?next=${encodeURIComponent(nextPath)}` : "/create-buyer-account"}
          >
            {BRAND.login.buyerLabel}
          </a>
        )}

        <a
          className="auth-secondary-link"
          href={
            nextPath
              ? `/create-account?next=${encodeURIComponent(nextPath)}`
              : "/create-account"
          }
        >
          {BRAND.login.createLabel}
        </a>
      </section>
    </main>
  );
}
