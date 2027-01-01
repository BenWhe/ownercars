"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import {
  BODY_TYPES, cleanReg, DESCRIPTION_MAX, FUELS, GEARBOXES, validateCar, type CarErrors, type CarInput,
} from "@/lib/stock/rules";
import { niceName } from "@/lib/stock/csv";

const EMPTY: CarInput = {
  registration: "", make: "", model: "", year: "", mileage: "", price: "", fuelType: "", gearbox: "", bodyType: "",
  colour: "", doors: "", seats: "", engineSize: "", writtenOff: "", description: "",
};

type Field = {
  name: keyof CarInput;
  label: string;
  options?: readonly string[];
  numeric?: boolean;
  hint?: string;
};

export const FIELDS: Field[] = [
  { name: "make", label: "Make" },
  { name: "model", label: "Model" },
  { name: "year", label: "Year", numeric: true },
  { name: "mileage", label: "Mileage", numeric: true },
  { name: "fuelType", label: "Fuel type", options: FUELS },
  { name: "gearbox", label: "Gearbox", options: GEARBOXES },
  { name: "bodyType", label: "Body type", options: BODY_TYPES },
  { name: "colour", label: "Colour" },
  { name: "doors", label: "Doors", numeric: true },
  { name: "seats", label: "Seats", numeric: true },
  { name: "engineSize", label: "Engine size (optional)", hint: "In cc, e.g. 1998." },
  { name: "writtenOff", label: "Ever written off by an insurer?", options: ["No", "Yes"], hint: "If yes, give the category in the description." },
];

/** Adds a car (no id) or edits one. The same rules run here and on the server. */
export default function CarForm({
  id,
  initial,
  live = false,
  hasPhotos = false,
  onPublish,
}: {
  id?: string;
  initial?: CarInput;
  live?: boolean;
  hasPhotos?: boolean;
  /** Puts the saved car live. */
  onPublish?: () => Promise<void>;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [car, setCar] = useState<CarInput>(initial ?? EMPTY);
  const [open, setOpen] = useState(!!id);
  const [errors, setErrors] = useState<CarErrors>({});
  const [existing, setExisting] = useState<string | null>(null);
  const [lookup, setLookup] = useState("");
  const [motMileage, setMotMileage] = useState(false);
  const [busy, setBusy] = useState<"" | "find" | "save">("");
  const [notice, setNotice] = useState<{ text: string; bad?: boolean } | null>(null);

  function set(name: keyof CarInput, value: string) {
    setCar((c) => ({ ...c, [name]: value }));
    setErrors((e) => ({ ...e, [name]: undefined }));
    setNotice(null);
    if (name === "mileage") setMotMileage(false);
    if (name === "registration") setExisting(null);
  }

  async function find(e: FormEvent) {
    e.preventDefault();
    const reg = cleanReg(car.registration);
    if (!reg) return setErrors({ registration: "Enter the car's registration." });
    setBusy("find");
    setLookup("");
    // Start clean, so nothing is left over from a car looked up before.
    let next: CarInput = { ...EMPTY, registration: reg };
    try {
      const res = await fetch("/api/vehicle-lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registration: reg }),
      });
      const r = await res.json();
      if (res.ok && r.found) {
        const miles = r.lastMileage && r.lastMileage.unit.toLowerCase().startsWith("mi") ? String(r.lastMileage.value) : "";
        next = {
          ...next,
          make: niceName(r.make),
          model: niceName(r.model),
          year: r.year ? String(r.year) : "",
          fuelType: r.fuelType ?? "",
          colour: niceName(r.colour),
          engineSize: r.engineSize ?? "",
          mileage: miles,
        };
        setMotMileage(!!miles);
        setLookup("We've filled in what we found. Check it, then complete the rest.");
      } else {
        setLookup(res.status === 429 ? r.error : "We couldn't find that registration. Fill in the details yourself.");
      }
    } catch {
      setLookup("We couldn't look that up just now. Fill in the details yourself.");
    }
    setCar(next);
    setErrors({});
    setOpen(true);
    setBusy("");
  }

  function showErrors(found: CarErrors) {
    setErrors(found);
    setNotice({ text: "Please check the highlighted boxes.", bad: true });
    const first = (["registration", ...FIELDS.map((f) => f.name), "price", "description"] as (keyof CarInput)[]).find((n) => found[n]);
    if (first) document.getElementById(`car-${first}`)?.focus();
  }

  // Enter in a box saves; only the Publish button publishes.
  async function save(e?: FormEvent, thenPublish = false) {
    e?.preventDefault();
    const checked = validateCar(car, new Date().getFullYear());
    if (!checked.ok) return showErrors(checked.errors);
    setBusy("save");
    setNotice(null);
    try {
      const res = await fetch(id ? `/api/stock/${id}` : "/api/stock", {
        method: id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(car),
      });
      const result = await res.json();
      if (res.ok) {
        if (!id) return router.push(`/stock/${result.id}`);
        if (thenPublish) await onPublish?.();
        else setNotice({ text: live ? "Advert updated." : "Draft saved. It isn't on sale yet." });
        router.refresh();
      } else {
        if (result.errors) showErrors(result.errors);
        setExisting(result.existingId ?? null);
        setNotice({ text: result.error || "We couldn't save that. Please try again.", bad: true });
      }
    } catch {
      setNotice({ text: "We couldn't save that. Check your connection and try again.", bad: true });
    }
    setBusy("");
  }

  const problem = (name: keyof CarInput) =>
    errors[name] && <p className="ca-field-error" id={`car-${name}-error`}>{errors[name]}</p>;
  const common = (name: keyof CarInput) => ({
    id: `car-${name}`,
    value: car[name],
    "aria-invalid": !!errors[name] || undefined,
    "aria-describedby": errors[name] ? `car-${name}-error` : undefined,
  });

  return (
    <>
      {!id && (
        <form className="ca-card dy-find" onSubmit={find} noValidate>
          <label htmlFor="car-registration">Registration</label>
          <div>
            <input
              {...common("registration")}
              className="dy-plate-input"
              placeholder="AB12 CDE"
              maxLength={9}
              autoCapitalize="characters"
              autoComplete="off"
              onChange={(e) => set("registration", e.target.value.toUpperCase())}
            />
            <button className="mk-btn mk-btn-primary" disabled={!!busy}>{busy === "find" ? "Finding…" : "Find car"}</button>
          </div>
          {problem("registration")}
          {existing && <p><Link href={`/stock/${existing}`}>Open the car you already have</Link></p>}
          <p role="status" hidden={!lookup}>{lookup}</p>
        </form>
      )}

      {open && (
        <form ref={form} onSubmit={save} noValidate>
          <section className="ca-card">
            <h2>Details</h2>
            <div className="ca-grid">
              {FIELDS.map((f) => (
                <div className="ca-field" key={f.name}>
                  <label htmlFor={`car-${f.name}`}>{f.label}</label>
                  {f.options ? (
                    <select {...common(f.name)} onChange={(e) => set(f.name, e.target.value)}>
                      <option value="" disabled>Choose</option>
                      {f.options.map((o) => <option key={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input {...common(f.name)} inputMode={f.numeric ? "numeric" : undefined} onChange={(e) => set(f.name, e.target.value)} />
                  )}
                  {f.name === "mileage" && motMileage && <p className="ca-hint">From its last MOT. Update it to today&apos;s.</p>}
                  {f.hint && <p className="ca-hint">{f.hint}</p>}
                  {problem(f.name)}
                </div>
              ))}
            </div>
          </section>

          <section className="ca-card">
            <h2>Price and description</h2>
            <div className="ca-field dy-price-field">
              <label htmlFor="car-price">Price (£)</label>
              <input {...common("price")} inputMode="numeric" onChange={(e) => set("price", e.target.value)} />
              <p className="ca-hint">
                Include VAT and every charge a buyer has to pay, such as admin or preparation fees. The advertised
                price must be the full price.
              </p>
              {problem("price")}
            </div>
            <div className="ca-field">
              <label htmlFor="car-description">Description</label>
              <textarea {...common("description")} rows={9} maxLength={DESCRIPTION_MAX} onChange={(e) => set("description", e.target.value)} />
              <p className="ca-hint">Condition, service history, MOT, warranty, extras and any faults a buyer should know about.</p>
              {problem("description")}
            </div>
          </section>

          <div className="dy-save">
            {id && !live && (
              <button type="button" className="mk-btn mk-btn-primary" disabled={!!busy || !hasPhotos} onClick={() => save(undefined, true)}>
                {busy === "save" ? "Working…" : "Publish"}
              </button>
            )}
            <button className={`mk-btn mk-btn-${id && !live ? "secondary" : "primary"}`} disabled={!!busy}>
              {!id ? (busy === "save" ? "Saving…" : "Next: add photos") : live ? "Save changes" : "Save draft"}
            </button>
            {id && !live && !hasPhotos && <p>Add at least one photo to publish.</p>}
            <p className={notice?.bad ? "is-bad" : undefined} role="status" hidden={!notice}>{notice?.text}</p>
          </div>
        </form>
      )}
    </>
  );
}
