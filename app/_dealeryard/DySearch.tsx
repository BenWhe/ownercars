"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { BODY_TYPES, FUELS, GEARBOXES } from "@/lib/stock/rules";
import {
  ANY_CAR, DISTANCES, filterCount, MILEAGES, PRICES, searchHref, SORTS, type Search,
} from "@/lib/stock/search";

type Option = { value: string; label: string };
const pounds = (n: number) => ({ value: String(n), label: `£${n.toLocaleString("en-GB")}` });
const same = (list: readonly string[]): Option[] => list.map((v) => ({ value: v, label: v }));

/**
 * The search bar, filters and sort order around the results. A change goes
 * straight into the web address and the server sends the matching cars. It's
 * an ordinary form underneath, so it also works before the page's script loads.
 */
export default function DySearch({
  search,
  makes,
  models,
  thisYear,
  summary,
  postcodeProblem,
  children,
}: {
  search: Search;
  makes: string[];
  models: string[];
  thisYear: number;
  summary: string;
  postcodeProblem: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [values, setValues] = useState(search);
  // Follow the address when it changes without us: the back button, or a link.
  const address = searchHref(search);
  const [seen, setSeen] = useState(address);
  if (address !== seen) {
    setSeen(address);
    setValues(search);
  }

  function go(next: Search) {
    setValues(next);
    start(() => router.push(searchHref(next), { scroll: false }));
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    go(values);
  }

  const pick = (name: keyof Search, label: string, any: string, options: Option[], extra?: { disabled?: boolean }) => {
    const value = values[name];
    // A value typed into the address, or a make with no cars left, still shows as chosen.
    const list = !value || options.some((o) => o.value.toLowerCase() === value.toLowerCase()) ? options : [{ value, label: value }, ...options];
    return (
      <div className="dy-filter">
        <label htmlFor={`f-${name}`}>{label}</label>
        <select
          id={`f-${name}`}
          name={name}
          form="dy-search"
          value={list.find((o) => o.value.toLowerCase() === value.toLowerCase())?.value ?? ""}
          disabled={extra?.disabled}
          onChange={(e) => go({ ...values, ...(name === "make" ? { model: "" } : {}), [name]: e.target.value })}
        >
          {any && <option value="">{any}</option>}
          {list.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>
    );
  };

  const active = filterCount(search);
  const [open, setOpen] = useState(false);

  return (
    <>
      <section className="dy-page-head dy-search-head">
        <div className="mk-container">
          <h1>Used cars from checked dealers</h1>
          <form id="dy-search" role="search" action="/browse" onSubmit={submit}>
            <div>
              <label htmlFor="f-q">Search</label>
              <input id="f-q" name="q" type="search" maxLength={80} placeholder="Try “Golf automatic”" value={values.q}
                onChange={(e) => setValues({ ...values, q: e.target.value })} />
            </div>
            <div>
              <label htmlFor="f-postcode">Postcode</label>
              <input id="f-postcode" name="postcode" maxLength={8} autoComplete="postal-code" value={values.postcode}
                aria-invalid={postcodeProblem || undefined} aria-describedby={postcodeProblem ? "postcode-problem" : undefined}
                onChange={(e) => setValues({ ...values, postcode: e.target.value.toUpperCase() })} />
            </div>
            <button className="mk-btn mk-btn-primary">Search</button>
          </form>
          {postcodeProblem && (
            <p id="postcode-problem" className="dy-postcode-problem" role="alert">
              We couldn&apos;t find that postcode, so distances aren&apos;t shown. Check it and search again.
            </p>
          )}
        </div>
      </section>

      <div className="mk-container dy-browse">
        <aside aria-label="Filters">
          <button type="button" className="dy-filters-toggle" aria-expanded={open} aria-controls="dy-filters" onClick={() => setOpen(!open)}>
            {active ? `Filters (${active})` : "Filters"}
          </button>
          <div id="dy-filters" className={open ? "is-open" : undefined}>
            {pick("make", "Make", "Any make", same(makes))}
            {pick("model", "Model", values.make ? "Any model" : "Choose a make first", same(models), { disabled: !values.make })}
            <div className="dy-filter-pair">
              {pick("minPrice", "Price from", "Any", PRICES.map(pounds))}
              {pick("maxPrice", "Price to", "Any", PRICES.map(pounds))}
            </div>
            {pick("minYear", "Year from", "Any year", Array.from({ length: 25 }, (_, i) => thisYear - i).map((y) => ({ value: String(y), label: String(y) })))}
            {pick("maxMileage", "Mileage up to", "Any mileage", MILEAGES.map((n) => ({ value: String(n), label: n.toLocaleString("en-GB") })))}
            {pick("fuel", "Fuel", "Any fuel", same(FUELS))}
            {pick("gearbox", "Gearbox", "Any gearbox", same(GEARBOXES))}
            {pick("body", "Body type", "Any body type", same(BODY_TYPES))}
            {pick("within", "Distance", search.postcode ? "Any distance" : "Enter a postcode first",
              DISTANCES.map((n) => ({ value: String(n), label: `Within ${n} miles` })), { disabled: !search.postcode || postcodeProblem })}
            {active > 0 && (
              <button type="button" className="dy-clear" onClick={() => go({ ...ANY_CAR, q: search.q, postcode: search.postcode, sort: search.sort })}>
                Clear filters
              </button>
            )}
          </div>
        </aside>

        <div className="dy-results" aria-busy={pending}>
          <div className="dy-results-bar">
            <p role="status">{summary}</p>
            {pick("sort", "Sort by", "", Object.entries(SORTS)
              .filter(([k]) => k !== "nearest" || (search.postcode && !postcodeProblem))
              .map(([k, label]) => ({ value: k === "newest" ? "" : k, label })))}
          </div>
          {children}
        </div>
      </div>
    </>
  );
}
