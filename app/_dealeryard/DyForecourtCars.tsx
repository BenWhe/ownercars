"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ForecourtCar } from "@/lib/forecourt/load";

const SORTS = {
  new: { label: "Newest first", by: null },
  low: { label: "Lowest price", by: (a: ForecourtCar, b: ForecourtCar) => a.price - b.price },
  high: { label: "Highest price", by: (a: ForecourtCar, b: ForecourtCar) => b.price - a.price },
  miles: { label: "Lowest mileage", by: (a: ForecourtCar, b: ForecourtCar) => (a.mileage ?? 1e9) - (b.mileage ?? 1e9) },
};
const PRICES = [5000, 7500, 10000, 15000, 20000, 30000, 50000];

/** One dealer's cars, filtered on the page: there are never more than a few hundred. */
export default function DyForecourtCars({ cars, home }: { cars: ForecourtCar[]; home: string }) {
  const [make, setMake] = useState("");
  const [max, setMax] = useState("");
  const [sort, setSort] = useState<keyof typeof SORTS>("new");

  const makes = useMemo(() => {
    const seen = new Map<string, string>();
    for (const c of cars) if (c.make && !seen.has(c.make.toLowerCase())) seen.set(c.make.toLowerCase(), c.make);
    return [...seen].sort(([a], [b]) => a.localeCompare(b));
  }, [cars]);
  const dearest = Math.max(...cars.map((c) => c.price));
  const prices = PRICES.filter((p) => p < dearest);

  const shown = cars.filter((c) => (!make || c.make.toLowerCase() === make) && (!max || c.price <= Number(max)));
  const by = SORTS[sort].by;
  if (by) shown.sort(by);

  return (
    <>
      <div className="dy-fc-bar">
        <h2>Our cars <span role="status">{shown.length} {shown.length === 1 ? "car" : "cars"}</span></h2>
        {cars.length > 3 && (
          <div>
            {makes.length > 1 && (
              <label>Make
                <select value={make} onChange={(e) => setMake(e.target.value)}>
                  <option value="">All makes</option>
                  {makes.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                </select>
              </label>
            )}
            {prices.length > 0 && (
              <label>Price up to
                <select value={max} onChange={(e) => setMax(e.target.value)}>
                  <option value="">Any price</option>
                  {prices.map((p) => <option key={p} value={p}>£{p.toLocaleString("en-GB")}</option>)}
                </select>
              </label>
            )}
            <label>Sort by
              <select value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}>
                {Object.entries(SORTS).map(([key, s]) => <option key={key} value={key}>{s.label}</option>)}
              </select>
            </label>
          </div>
        )}
      </div>
      {shown.length ? (
        <ul className="dy-results-grid">
          {shown.map((car, i) => (
            <li key={car.id}>
              <Link className="mk-card" href={`${home}/${car.id}`}>
                <div className="mk-card-photo">
                  {/* eslint-disable-next-line @next/next/no-img-element -- advert photos */}
                  {car.photo ? <img src={car.photo} alt="" loading={i < 3 ? "eager" : "lazy"} /> : <p className="dy-no-photo">No photo yet</p>}
                </div>
                <div className="mk-card-body">
                  <h3 className="mk-card-title">{car.title}</h3>
                  <p className="mk-card-price">£{car.price.toLocaleString("en-GB")}</p>
                  <ul className="mk-chips">{car.facts.map((f) => <li key={f}>{f}</li>)}</ul>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>No cars match that. <button type="button" className="dy-text-button" onClick={() => { setMake(""); setMax(""); }}>Show all cars</button></p>
      )}
    </>
  );
}
