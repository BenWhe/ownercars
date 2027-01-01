"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { COLUMNS, decodeFile, MAX_ROWS, readStockList } from "@/lib/stock/csv";
import { cleanReg, displayReg, validateCar, type CarErrors, type CarInput } from "@/lib/stock/rules";
import { FIELDS } from "../CarForm";

type Row = {
  line: number;
  car: CarInput;
  errors: CarErrors;
  /** Boxes shown for fixing. They stay while the dealer types, even once right. */
  fixing: (keyof CarInput)[];
  skip: boolean;
  /** Already in the dealer's stock, so there's nothing to do. Usual when they upload their whole list again. */
  have: boolean;
  added: boolean;
};

const BATCH = 10;
const TEMPLATE = `data:text/csv;charset=utf-8,${encodeURIComponent(`\uFEFF${COLUMNS.map((c) => c.heading).join(",")}\r\n`)}`;
const LOOKED_UP = ["make", "model", "year", "fuelType", "colour", "engineSize"] as const;
const LABELS: Partial<Record<keyof CarInput, string>> = {
  registration: "Registration", price: "Price (£)", description: "Description",
  ...Object.fromEntries(FIELDS.map((f) => [f.name, f.label])),
};
const cars = (n: number) => `${n} ${n === 1 ? "car" : "cars"}`;

function check(rows: Row[], keepFixing: boolean): Row[] {
  const seen = new Set<string>();
  const thisYear = new Date().getFullYear();
  return rows.map((row) => {
    if (row.skip || row.added || row.have) return row;
    const result = validateCar(row.car, thisYear);
    const errors: CarErrors = result.ok ? {} : { ...result.errors };
    const reg = cleanReg(row.car.registration);
    if (reg && seen.has(reg)) errors.registration = "This registration is in the file twice.";
    if (reg) seen.add(reg);
    const wrong = Object.keys(errors) as (keyof CarInput)[];
    return { ...row, errors, fixing: keepFixing ? [...new Set([...row.fixing, ...wrong])] : wrong };
  });
}

export default function StockImport({ inStock }: { inStock: string[] }) {
  const [known, setKnown] = useState(() => new Set(inStock));
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [fileName, setFileName] = useState("");
  const [ignored, setIgnored] = useState<string[]>([]);
  const [progress, setProgress] = useState("");
  const [problem, setProblem] = useState("");
  const [lookupDown, setLookupDown] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [added, setAdded] = useState(0);

  async function open(file: File | undefined) {
    if (!file) return;
    setProblem("");
    setRows([]);
    setAdded(0);
    setAgreed(false);
    setLookupDown(false);
    const text = decodeFile(new Uint8Array(await file.arrayBuffer()));
    const list = text.ok ? readStockList(text.text) : text;
    if (input.current) input.current.value = ""; // so the same file can be chosen again
    if (!list.ok) return setProblem(list.error);
    setFileName(file.name);
    setIgnored(list.ignored);

    const found: Row[] = list.cars.map((c) => ({ ...c, errors: {}, fixing: [], skip: false, added: false, have: known.has(cleanReg(c.car.registration) ?? "") }));
    const gaps = [
      ...new Set(found.filter((r) => !r.have && LOOKED_UP.some((k) => !r.car[k])).map((r) => cleanReg(r.car.registration)).filter((r): r is string => !!r)),
    ];
    type Vehicle = { registration: string; found: boolean; down?: boolean } & Partial<CarInput>;
    const vehicles = new Map<string, Vehicle>();
    for (let i = 0; i < gaps.length; i += BATCH) {
      setProgress(`Looking up car ${i + 1} of ${gaps.length}…`);
      try {
        const res = await fetch("/api/stock/lookup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ registrations: gaps.slice(i, i + BATCH) }),
        });
        const result = await res.json();
        if (!res.ok) throw new Error();
        for (const v of result.vehicles as Vehicle[]) {
          if (v.found) vehicles.set(v.registration, v);
          if (v.down) setLookupDown(true);
        }
        if ((result.vehicles as Vehicle[]).every((v) => v.down)) break; // it's down: don't make them wait for the rest
      } catch {
        setLookupDown(true);
        break;
      }
    }
    setProgress("");
    setRows(
      check(
        found.map((r) => {
          const v = vehicles.get(cleanReg(r.car.registration) ?? "");
          if (!v) return r;
          const car = { ...r.car };
          for (const k of LOOKED_UP) car[k] ||= v[k] ?? ""; // the dealer's own details win
          return { ...r, car };
        }),
        false
      )
    );
  }

  function change(line: number, update: Partial<Row>) {
    setRows((all) => check(all.map((r) => (r.line === line ? { ...r, ...update } : r)), true));
  }

  const waiting = rows.filter((r) => !r.added && !r.skip && !r.have);
  const have = rows.filter((r) => r.have).length;
  const ready = waiting.filter((r) => !Object.keys(r.errors).length);
  const toFix = waiting.length - ready.length;

  async function add() {
    if (!agreed) return setProblem("Tick the box to confirm your prices first.");
    setProblem("");
    let done = 0;
    let all = rows;
    for (let i = 0; i < ready.length; i += BATCH) {
      const batch = ready.slice(i, i + BATCH);
      setProgress(`Adding car ${i + 1} of ${ready.length}…`);
      try {
        const res = await fetch("/api/stock/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cars: batch.map((r) => r.car), pricesComplete: true }),
        });
        const result = await res.json();
        if (!res.ok) throw new Error(result.error);
        const answers = new Map(batch.map((r, k) => [r.line, result.results[k] as { ok: boolean; errors?: CarErrors }]));
        all = all.map((r) => {
          const a = answers.get(r.line);
          if (!a) return r;
          if (a.ok) return { ...r, added: true };
          return { ...r, errors: a.errors ?? {}, fixing: Object.keys(a.errors ?? {}) as (keyof CarInput)[] };
        });
        done += [...answers.values()].filter((a) => a.ok).length;
        setRows(all);
        setKnown((k) => new Set([...k, ...batch.filter((r) => answers.get(r.line)?.ok).map((r) => cleanReg(r.car.registration) ?? "")]));
        setAdded((n) => n + batch.filter((r) => answers.get(r.line)?.ok).length);
      } catch (err) {
        setProblem(
          `${(err instanceof Error && err.message) || "Something went wrong."} ${done ? `${cars(done)} added so far. The rest are still listed below.` : ""}`.trim()
        );
        break;
      }
    }
    setProgress("");
  }

  const busy = !!progress;

  return (
    <div className="dy-import">
      <section className="ca-card">
        <h2>Choose your file</h2>
        <p className="ca-card-sub">
          Up to {MAX_ROWS} cars at a time. Use your own export, or start from our template.
        </p>
        <div className="dy-actions">
          <button type="button" className="mk-btn mk-btn-primary" disabled={busy} onClick={() => input.current?.click()}>
            {rows.length ? "Choose another file" : "Choose a CSV file"}
          </button>
          <a className="mk-btn mk-btn-secondary" href={TEMPLATE} download="dealeryard-stock-template.csv">Download the template</a>
        </div>
        <input ref={input} type="file" accept=".csv,text/csv,.txt" hidden onChange={(e) => open(e.target.files?.[0])} aria-label="Stock list" />
        {!rows.length && !busy && (
          <details className="dy-columns">
            <summary>What goes in each column</summary>
            <dl className="dy-specs">
              {COLUMNS.map((c) => (
                <div key={c.key}>
                  <dt>{c.heading}</dt>
                  <dd>{c.help}{c.lookup && <span> (leave blank and we&apos;ll look it up)</span>}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
        <p role="status" hidden={!busy}>{progress}</p>
        <p role="alert" className="is-bad" hidden={!problem}>{problem}</p>
      </section>

      {rows.length > 0 && (
        <section aria-label="Cars in your file">
          <div className="dy-import-head">
            <h2>
              {waiting.length
                ? `${cars(ready.length)} ready${toFix ? `, ${toFix} to fix` : ""}`
                : added
                  ? `${cars(added)} added as drafts`
                  : "No cars left to add"}
            </h2>
            <p>From {fileName}{ignored.length > 0 && `. Columns we didn't use: ${ignored.join(", ")}.`}</p>
            {have > 0 && <p>{cars(have)} already in your stock, so {have === 1 ? "it isn't" : "they aren't"} listed here. Prices and details there haven&apos;t changed.</p>}
            {lookupDown && (
              <p className="dy-notice is-bad">
                We couldn&apos;t look up some registrations just now, so fill in any missing details below.
              </p>
            )}
          </div>

          {added > 0 && (
            <div className="dy-golive">
              <p>{cars(added)} added as drafts. Next, add photos to each one, then publish.</p>
              <Link className="mk-btn mk-btn-primary" href="/stock?show=draft">Go to your drafts</Link>
            </div>
          )}

          <ul className="dy-import-list">
            {rows.filter((r) => !r.added && !r.have).map((r) => {
              const wrong = Object.keys(r.errors).length;
              const title = [r.car.year, r.car.make, r.car.model].filter(Boolean).join(" ");
              return (
                <li key={r.line} className={r.skip ? "is-skipped" : undefined}>
                  <div className="dy-import-car">
                    <div>
                      <h3>{title || `Row ${r.line}`}</h3>
                      <p>
                        {r.car.registration && <span className="dy-plate">{displayReg(cleanReg(r.car.registration) ?? r.car.registration.slice(0, 12))}</span>}
                        {r.car.price && !r.errors.price && <span>£{Number(r.car.price.replace(/[£,\s]/g, "")).toLocaleString("en-GB")}</span>}
                        <span>Row {r.line}</span>
                      </p>
                    </div>
                    <span className={`dy-pill dy-pill--${r.skip ? "draft" : wrong ? "paused" : "published"}`}>
                      {r.skip ? "Left out" : wrong ? `${wrong} to fix` : "Ready"}
                    </span>
                    <button type="button" disabled={busy} onClick={() => change(r.line, { skip: !r.skip })} aria-label={`${r.skip ? "Include" : "Leave out"} row ${r.line}`}>
                      {r.skip ? "Include" : "Leave out"}
                    </button>
                  </div>
                  {!r.skip && r.fixing.length > 0 && (
                    <div className="ca-grid">
                      {r.fixing.map((name) => {
                        const id = `r${r.line}-${name}`;
                        const field = FIELDS.find((f) => f.name === name);
                        const props = {
                          id,
                          value: r.car[name],
                          disabled: busy,
                          "aria-invalid": !!r.errors[name] || undefined,
                          "aria-describedby": r.errors[name] ? `${id}-error` : undefined,
                          onChange: (e: { target: { value: string } }) => change(r.line, { car: { ...r.car, [name]: e.target.value } }),
                        };
                        return (
                          <div className={`ca-field${name === "description" ? " ca-field--wide" : ""}`} key={name}>
                            <label htmlFor={id}>{LABELS[name]}</label>
                            {field?.options ? (
                              <select {...props}>
                                <option value="" disabled>Choose</option>
                                {field.options.map((o) => <option key={o}>{o}</option>)}
                              </select>
                            ) : name === "description" ? (
                              <textarea rows={4} {...props} />
                            ) : (
                              <input inputMode={field?.numeric || name === "price" ? "numeric" : undefined} {...props} />
                            )}
                            {r.errors[name] && <p className="ca-field-error" id={`${id}-error`}>{r.errors[name]}</p>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {ready.length > 0 && (
            <div className="dy-import-go">
              <label>
                <input type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); setProblem(""); }} />
                These prices include VAT and every charge a buyer has to pay, such as admin or preparation fees.
              </label>
              <button type="button" className="mk-btn mk-btn-primary" disabled={busy} onClick={add}>
                {busy ? "Working…" : `Add ${cars(ready.length)} as drafts`}
              </button>
              {toFix > 0 && <p>The {toFix === 1 ? "one" : toFix} still to fix will stay here.</p>}
              {problem && <p className="is-bad">{problem}</p>}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
