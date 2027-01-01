"use client";

// DealerYard's sign-up form (shown at /create-account on DealerYard). One
// form creates the login and the business record; the server checks the
// company with Companies House and emails a confirmation link.

import { useCallback, useRef, useState, type FormEvent } from "react";
import NewPassword from "./NewPassword";
import { SITE } from "@/lib/site/config";
import {
  BUSINESS_TYPES,
  DEALER_STOCK_OPEN,
  validateDealerSignup,
  type DealerSignupInput,
  type FieldErrors,
} from "@/lib/dealers/rules";

const EMPTY: DealerSignupInput = {
  firstName: "",
  lastName: "",
  email: "",
  password: "",
  businessType: "",
  companyNumber: "",
  legalName: "",
  tradingName: "",
  addressLine1: "",
  addressLine2: "",
  town: "",
  postcode: "",
  phone: "",
  website: "",
};

export default function DealerSignup() {
  const [form, setForm] = useState<DealerSignupInput>(EMPTY);
  const [fax, setFax] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const password = useRef<HTMLInputElement>(null);
  // Returns the same object when there's nothing to clear, so typing a
  // password doesn't re-render the form.
  const clearPasswordError = useCallback(() => setErrors((x) => (x.password ? { ...x, password: undefined } : x)), []);

  function set<K extends keyof DealerSignupInput>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function err(key: keyof DealerSignupInput) {
    return errors[key] ? (
      <p className="field-error" role="alert">
        {errors[key]}
      </p>
    ) : null;
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setErrors({});

    const details = { ...form, password: password.current?.value ?? "" };
    const local = validateDealerSignup(details);
    if (!local.ok) {
      setErrors(local.errors);
      setMessage("Please check the highlighted details.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/dealer/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...details, faxNumber: fax }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setSentTo(local.value.email);
        window.scrollTo({ top: 0 });
        return;
      }
      if (data.errors) {
        setErrors(data.errors);
        setMessage("Please check the highlighted details.");
      } else {
        setMessage(data.error ?? "Something went wrong. Please try again.");
      }
    } catch {
      setMessage("We couldn't reach DealerYard. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <p className="eyebrow">Nearly there</p>
          <h1>Check your email</h1>
          <p className="auth-sub">
            We&apos;ve sent a confirmation link to <strong>{sentTo}</strong>. Click it to confirm your
            email address.
          </p>
          <p className="auth-sub">
            Then we&apos;ll check your business details, usually within one working day, and email
            you when your account is approved.
          </p>
          <p className="auth-sub">
            No email after a few minutes? Check your spam folder, or write to{" "}
            <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
          </p>
        </section>
      </main>
    );
  }

  const type = form.businessType;

  return (
    <main className="auth-page">
      <section className="auth-card dy-signup">
        <h1>Register your dealership</h1>
        <p className="auth-sub">
          Tell us about your business and we&apos;ll check it, usually within one working day. Then
          {DEALER_STOCK_OPEN ? " you can add your stock. " : " you're ready to add your stock as soon as listing opens. "}
          Free during launch: no card, no contract.
        </p>

        <form onSubmit={submit} className="auth-form" noValidate>
          <fieldset>
            <legend>Your business</legend>

            <div className="dy-field">
              <span className="dy-label">Type of business</span>
              <div className="dy-radios" role="radiogroup" aria-label="Type of business">
                {BUSINESS_TYPES.map((t) => (
                  <label key={t.value} className={`dy-radio${type === t.value ? " is-on" : ""}`}>
                    <input
                      type="radio"
                      name="businessType"
                      value={t.value}
                      checked={type === t.value}
                      onChange={() => set("businessType", t.value)}
                    />
                    {t.label}
                  </label>
                ))}
              </div>
              {err("businessType")}
            </div>

            {type === "company" && (
              <label>
                Companies House number
                <input
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  placeholder="e.g. 01234567 or SC123456"
                  value={form.companyNumber}
                  onChange={(e) => set("companyNumber", e.target.value)}
                  maxLength={12}
                />
                <p className="field-hint">We check this with Companies House. The company must be active.</p>
                {err("companyNumber")}
              </label>
            )}

            {(type === "sole_trader" || type === "partnership") && (
              <label>
                {type === "sole_trader" ? "Sole trader's full name" : "Partnership name or partners' names"}
                <input
                  type="text"
                  value={form.legalName}
                  onChange={(e) => set("legalName", e.target.value)}
                  maxLength={160}
                />
                {err("legalName")}
              </label>
            )}

            <label>
              Trading name
              <input
                type="text"
                autoComplete="organization"
                placeholder="The name buyers know you by"
                value={form.tradingName}
                onChange={(e) => set("tradingName", e.target.value)}
                maxLength={120}
              />
              <p className="field-hint">Shown on every advert.</p>
              {err("tradingName")}
            </label>

            <label>
              Address line 1
              <input
                type="text"
                autoComplete="address-line1"
                value={form.addressLine1}
                onChange={(e) => set("addressLine1", e.target.value)}
                maxLength={120}
              />
              {err("addressLine1")}
            </label>

            <label>
              Address line 2 <span className="dy-optional">(optional)</span>
              <input
                type="text"
                autoComplete="address-line2"
                value={form.addressLine2}
                onChange={(e) => set("addressLine2", e.target.value)}
                maxLength={120}
              />
            </label>

            <div className="dy-row">
              <label>
                Town or city
                <input
                  type="text"
                  autoComplete="address-level2"
                  value={form.town}
                  onChange={(e) => set("town", e.target.value)}
                  maxLength={80}
                />
                {err("town")}
              </label>
              <label>
                Postcode
                <input
                  type="text"
                  autoComplete="postal-code"
                  value={form.postcode}
                  onChange={(e) => set("postcode", e.target.value)}
                  maxLength={8}
                />
                {err("postcode")}
              </label>
            </div>
            <p className="field-hint dy-hint-tight">
              Where buyers can see the cars. Shown on every advert, as the law requires for traders.
            </p>

            <label>
              Business phone
              <input
                type="tel"
                autoComplete="tel"
                placeholder="e.g. 01392 123456"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                maxLength={20}
              />
              <p className="field-hint">Shown on your adverts.</p>
              {err("phone")}
            </label>

            <label>
              Website <span className="dy-optional">(optional)</span>
              <input
                type="url"
                autoComplete="url"
                placeholder="www.example.co.uk"
                value={form.website}
                onChange={(e) => set("website", e.target.value)}
                maxLength={200}
              />
              {err("website")}
            </label>
          </fieldset>

          <fieldset>
            <legend>Your login</legend>

            <div className="dy-row">
              <label>
                First name
                <input
                  type="text"
                  autoComplete="given-name"
                  value={form.firstName}
                  onChange={(e) => set("firstName", e.target.value)}
                  maxLength={40}
                />
                {err("firstName")}
              </label>
              <label>
                Surname
                <input
                  type="text"
                  autoComplete="family-name"
                  value={form.lastName}
                  onChange={(e) => set("lastName", e.target.value)}
                  maxLength={40}
                />
                {err("lastName")}
              </label>
            </div>
            <p className="field-hint dy-hint-tight">The person we contact about the account. Not shown on adverts.</p>

            <label>
              Email address
              <input
                type="email"
                autoComplete="email"
                placeholder="you@yourbusiness.co.uk"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                maxLength={254}
              />
              <p className="field-hint">
                Buyer enquiries are emailed here. Use a different email from any OwnerCars account.
              </p>
              {err("email")}
            </label>

            <NewPassword id="dealer-password" error={errors.password} inputRef={password} onEdit={clearPasswordError} />
          </fieldset>

          {/* Hidden from people; bots fill it in. */}
          <div className="dy-hp" aria-hidden="true">
            <label>
              Fax number
              <input type="text" tabIndex={-1} autoComplete="off" value={fax} onChange={(e) => setFax(e.target.value)} />
            </label>
          </div>

          <button type="submit" disabled={busy}>
            {busy ? "Checking your details…" : "Register your dealership"}
          </button>

          <p className="auth-legal-notice">
            By registering you agree to our <a href="/terms">Terms of Service</a> and{" "}
            <a href="/privacy">Privacy Policy</a>, and confirm you&apos;re a business selling cars in the
            course of trade.
          </p>

          {message && <p className="auth-message">{message}</p>}
        </form>

        <div className="auth-divider">
          <span>Already registered?</span>
        </div>
        <a className="auth-secondary-link" href="/login">
          Sign in
        </a>
      </section>
    </main>
  );
}
