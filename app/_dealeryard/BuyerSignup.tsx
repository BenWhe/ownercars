"use client";

import Link from "next/link";
import { useCallback, useRef, useState, type FormEvent } from "react";
import NewPassword from "./NewPassword";
import { validateBuyerSignup, type BuyerErrors, type BuyerSignup as Form } from "@/lib/buyers/rules";
import { SITE } from "@/lib/site/config";

const EMPTY: Form = { firstName: "", lastName: "", email: "", postcode: "", password: "" };

export default function BuyerSignup({ next }: { next: string | null }) {
  const [form, setForm] = useState<Form>(EMPTY);
  const [fax, setFax] = useState("");
  const [errors, setErrors] = useState<BuyerErrors>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const password = useRef<HTMLInputElement>(null);
  // Returns the same object when there's nothing to clear, so typing a
  // password doesn't re-render the form.
  const clearPasswordError = useCallback(() => setErrors((x) => (x.password ? { ...x, password: undefined } : x)), []);
  const signIn = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

  function show(found: BuyerErrors) {
    setErrors(found);
    setMessage("Please check the highlighted details.");
    const first = (Object.keys(EMPTY) as (keyof Form)[]).find((k) => found[k]);
    if (first) document.getElementById(`buyer-${first}`)?.focus();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    const details = { ...form, password: password.current?.value ?? "" };
    const local = validateBuyerSignup(details);
    if (!local.ok) return show(local.errors);
    setBusy(true);
    try {
      const res = await fetch("/api/buyer/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...details, next, faxNumber: fax }),
      });
      const result = await res.json().catch(() => ({}));
      if (res.ok && result.ok) {
        setSentTo(local.value.email);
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
            We&apos;ve sent a link to <strong>{sentTo}</strong>. Click it to confirm your email address
            {next?.startsWith("/advert/") ? ", and we'll take you back to the car." : "."}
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
        <h1>Create a buyer account</h1>
        <p className="auth-sub">Free, and only needed to message dealers. You can phone them without one.</p>
        <form onSubmit={submit} className="auth-form" noValidate>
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

          <button type="submit" disabled={busy}>{busy ? "Creating your account…" : "Create account"}</button>
          <p className="auth-legal-notice">
            By creating an account you agree to our <a href="/terms">Terms of Service</a> and <a href="/privacy">Privacy Policy</a>.
          </p>
          {message && <p className="auth-message" role="alert">{message}</p>}
        </form>
        <div className="auth-divider"><span>Already have an account?</span></div>
        <Link className="auth-secondary-link" href={signIn}>Sign in</Link>
        <p className="auth-sub dy-other-signup">An OwnerCars account works here too.</p>
        <p className="auth-sub dy-other-signup">Selling as a dealer? <Link href="/create-account">Register your dealership</Link></p>
      </section>
    </main>
  );
}
