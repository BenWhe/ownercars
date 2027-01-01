"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import NewPassword from "./NewPassword";
import { validateBuyerSignup, type BuyerErrors, type BuyerSignup as Form } from "@/lib/buyers/rules";
import { keepDraft, readDraft } from "@/lib/buyers/draft";
import { SITE } from "@/lib/site/config";

type About = { advertId: string; car: string; dealer: string };

const EMPTY: Form = { firstName: "", lastName: "", email: "", postcode: "", password: "" };

export default function BuyerSignup({ next, about }: { next: string | null; about: About | null }) {
  const [form, setForm] = useState<Form>(EMPTY);
  const [fax, setFax] = useState("");
  const [errors, setErrors] = useState<BuyerErrors & { message?: string }>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<{ email: string; messageSaved: boolean } | null>(null);
  // What they wrote on the car's page; sent when they confirm their email.
  const [note, setNote] = useState("");
  const advertId = about?.advertId;

  useEffect(() => {
    if (!advertId) return;
    const timer = window.setTimeout(() => setNote((now) => now || readDraft(advertId)), 0);
    return () => window.clearTimeout(timer);
  }, [advertId]);
  const password = useRef<HTMLInputElement>(null);
  // Returns the same object when there's nothing to clear, so typing a
  // password doesn't re-render the form.
  const clearPasswordError = useCallback(() => {
    setErrors((x) => (x.password ? { ...x, password: undefined } : x));
    setMessage("");
  }, []);
  const signIn = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

  function show(found: BuyerErrors & { message?: string }) {
    setErrors(found);
    setMessage("Please check the highlighted details.");
    const first = (Object.keys(EMPTY) as (keyof Form)[]).find((k) => found[k]);
    if (found.message) document.getElementById("buyer-message")?.focus();
    else if (first) document.getElementById(`buyer-${first}`)?.focus();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setErrors({});
    const details = { ...form, password: password.current?.value ?? "" };
    const local = validateBuyerSignup(details);
    if (!local.ok) return show(local.errors);
    setBusy(true);
    try {
      const res = await fetch("/api/buyer/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...details, next, message: about ? note : "", faxNumber: fax }),
      });
      const result = await res.json().catch(() => ({}));
      if (res.ok && result.ok) {
        // Saved with the account now, so it isn't offered again on the car's page.
        if (advertId && result.messageSaved) keepDraft(advertId, "");
        setSentTo({ email: local.value.email, messageSaved: !!result.messageSaved });
        window.scrollTo({ top: 0 });
      } else if (result.errors) show(result.errors);
      else setMessage(result.error ?? "Something went wrong. Please try again.");
    } catch {
      setMessage("We couldn't reach DealerYard. Please check your connection and try again.");
    }
    setBusy(false);
  }

  if (sentTo) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <h1>Check your email</h1>
          <p className="auth-sub">
            We&apos;ve sent a link to <strong>{sentTo.email}</strong>.{" "}
            {sentTo.messageSaved && about
              ? `Click it and we'll send your message to ${about.dealer}.`
              : `Click it to confirm your email address${about ? ", and we'll take you back to the car." : "."}`}
          </p>
          <p className="auth-sub">
            No email after a few minutes? Check your spam folder, or write to{" "}
            <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
          </p>
        </section>
      </main>
    );
  }

  const field = (name: keyof Form, label: string, autoComplete: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <label htmlFor={`buyer-${name}`}>
      {label}
      <input
        id={`buyer-${name}`}
        name={name}
        autoComplete={autoComplete}
        value={form[name]}
        aria-invalid={!!errors[name] || undefined}
        aria-describedby={errors[name] ? `buyer-${name}-error` : undefined}
        onChange={(e) => {
          setForm((f) => ({ ...f, [name]: e.target.value }));
          setErrors((x) => ({ ...x, [name]: undefined }));
          setMessage("");
        }}
        {...extra}
      />
      {hint && <p className="field-hint">{hint}</p>}
      {errors[name] && <p className="field-error" id={`buyer-${name}-error`}>{errors[name]}</p>}
    </label>
  );

  return (
    <main className="auth-page">
      <section className="auth-card dy-signup">
        <h1>{about ? "Send your message" : "Create a buyer account"}</h1>
        <p className="auth-sub">
          {about
            ? `Create a free account and we'll send this to ${about.dealer} once you've confirmed your email. They'll reply to you here, and we'll email you when they do.`
            : "Free, and only needed to message dealers. You can phone them without one."}
        </p>
        <form onSubmit={submit} className="auth-form" noValidate>
          {about && (
            <label htmlFor="buyer-message">
              Your message about the {about.car}
              <textarea
                id="buyer-message"
                rows={3}
                maxLength={5000}
                value={note}
                aria-invalid={!!errors.message || undefined}
                aria-describedby={errors.message ? "buyer-message-error" : undefined}
                onChange={(e) => {
                  setNote(e.target.value);
                  keepDraft(about.advertId, e.target.value);
                  setErrors((x) => ({ ...x, message: undefined }));
                  setMessage("");
                }}
              />
              {errors.message && <p className="field-error" id="buyer-message-error">{errors.message}</p>}
            </label>
          )}
          <div className="dy-row">
            {field("firstName", "First name", "given-name", { maxLength: 40 })}
            {field("lastName", "Surname", "family-name", { maxLength: 40 })}
          </div>
          {field("email", "Email address", "email", { type: "email", maxLength: 254 }, "Dealers' replies are emailed to you here. Dealers don't see your address.")}
          {field("postcode", "Postcode", "postal-code", { maxLength: 8 }, "Used to work out distances and help spot scams. Dealers don't see it.")}
          <NewPassword id="buyer-password" error={errors.password} inputRef={password} onEdit={clearPasswordError} />

          {/* Hidden from people; bots fill it in. */}
          <div className="dy-hp" aria-hidden="true">
            <label>
              Fax number
              <input type="text" tabIndex={-1} autoComplete="off" value={fax} onChange={(e) => setFax(e.target.value)} />
            </label>
          </div>

          {message && <p className="auth-message" role="alert">{message}</p>}
          <button type="submit" disabled={busy}>{busy ? "Creating your account…" : about && note.trim() ? "Create account and send" : "Create account"}</button>
          <p className="auth-legal-notice">
            By creating an account you agree to our <a href="/terms">Terms of Service</a> and <a href="/privacy">Privacy Policy</a>.
          </p>
        </form>
        <div className="auth-divider"><span>Already have an account?</span></div>
        <Link className="auth-secondary-link" href={signIn}>Sign in</Link>
        <p className="auth-sub dy-other-signup">An OwnerCars account works here too.</p>
        <p className="auth-sub dy-other-signup">Selling as a dealer? <Link href="/create-account">Register your dealership</Link></p>
      </section>
    </main>
  );
}
