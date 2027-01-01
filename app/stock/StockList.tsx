"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CSV_UPLOAD_OPEN } from "@/lib/dealers/rules";
import type { StockCar } from "@/lib/stock/list";
import { ACTION_FROM, displayReg, type StockAction } from "@/lib/stock/rules";

const STATUS: Record<string, string> = { published: "Live", draft: "Draft", paused: "Paused", sold: "Sold" };
const ACTIONS: { action: StockAction; label: string }[] = [
  { action: "publish", label: "Publish" },
  { action: "pause", label: "Pause" },
  { action: "sold", label: "Mark sold" },
  { action: "delete", label: "Delete" },
];
const cars = (n: number) => `${n} ${n === 1 ? "car" : "cars"}`;

export default function StockList({ initial, show }: { initial: StockCar[]; show?: string }) {
  const [stock, setStock] = useState(initial);
  const [tab, setTab] = useState(show === "confirm" && initial.some((c) => c.needsConfirming) ? "confirm" : show === "draft" ? "draft" : "unsold");
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [askDelete, setAskDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; bad?: boolean } | null>(null);

  const tabs = useMemo(() => {
    const count = (f: (c: StockCar) => boolean) => stock.filter(f).length;
    return [
      { id: "confirm", label: "Still for sale?", n: count((c) => c.needsConfirming), hideEmpty: true },
      { id: "unsold", label: "All unsold", n: count((c) => c.status !== "sold") },
      { id: "published", label: "Live", n: count((c) => c.status === "published") },
      { id: "draft", label: "Drafts", n: count((c) => c.status === "draft") },
      { id: "paused", label: "Paused", n: count((c) => c.status === "paused") },
      { id: "sold", label: "Sold", n: count((c) => c.status === "sold") },
    ].filter((t) => t.n || !t.hideEmpty);
  }, [stock]);

  const wanted = search.toLowerCase().replace(/\s+/g, "");
  const shown = stock.filter(
    (c) =>
      (tab === "confirm" ? c.needsConfirming : tab === "unsold" ? c.status !== "sold" : c.status === tab) &&
      (!wanted || `${c.title}${c.registration ?? ""}`.toLowerCase().replace(/\s+/g, "").includes(wanted))
  );
  // Only what's on screen can be acted on, so a hidden car is never changed by surprise.
  const selected = shown.filter((c) => chosen.has(c.id));
  const usable = (a: StockAction) => selected.some((c) => ACTION_FROM[a].includes(c.status));

  function pick(next: string) {
    setTab(next);
    setChosen(new Set());
    setAskDelete(false);
  }

  function toggle(id: string) {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
    setAskDelete(false);
  }

  async function run(action: StockAction, ids: string[]) {
    setBusy(true);
    setAskDelete(false);
    setNotice(null);
    try {
      const res = await fetch("/api/stock/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ids }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      if (result.cars) {
        setStock(result.cars);
        if (tab === "confirm" && !result.cars.some((c: StockCar) => c.needsConfirming)) setTab("unsold");
      }
      setChosen(new Set());
      setNotice({ text: result.message, bad: !result.done });
    } catch (err) {
      setNotice({ text: (err instanceof Error && err.message) || "Something went wrong. Please try again.", bad: true });
    }
    setBusy(false);
  }

  if (!stock.length) {
    return (
      <div className="dy-empty">
        <h2>Add your first car</h2>
        <p>Enter its registration and we&apos;ll fill in what we can. Nothing goes live until you publish it.</p>
        <div className="dy-actions">
          <Link className="mk-btn mk-btn-primary" href="/stock/add">Add a car</Link>
          {CSV_UPLOAD_OPEN && <Link className="mk-btn mk-btn-secondary" href="/stock/import">Upload a stock list</Link>}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="dy-stock-tools">
        <div className="dy-tabs" role="group" aria-label="Show">
          {tabs.map((t) => (
            <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => pick(t.id)}>
              {t.label} <span>{t.n}</span>
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setChosen(new Set()); setAskDelete(false); }}
          placeholder="Registration, make or model"
          aria-label="Search your stock"
        />
      </div>

      <p className={`dy-notice${notice?.bad ? " is-bad" : ""}`} role="status" hidden={!notice}>{notice?.text}</p>

      {shown.length > 0 && (
        <div className="dy-bulk">
          <label>
            <input
              type="checkbox"
              checked={selected.length === shown.length}
              ref={(el) => { if (el) el.indeterminate = selected.length > 0 && selected.length < shown.length; }}
              onChange={() => { setChosen(selected.length === shown.length ? new Set() : new Set(shown.map((c) => c.id))); setAskDelete(false); }}
            />
            {selected.length ? `${selected.length} selected` : "Select all"}
          </label>
          {askDelete ? (
            <div className="dy-bulk-actions">
              <span>Delete {cars(selected.length)} for good?</span>
              <button type="button" className="is-danger" disabled={busy} onClick={() => run("delete", selected.map((c) => c.id))}>Yes, delete</button>
              <button type="button" onClick={() => setAskDelete(false)}>Keep</button>
            </div>
          ) : (
            <div className="dy-bulk-actions">
              {tab === "confirm" && (
                <button type="button" disabled={busy || !selected.length} onClick={() => run("confirm", selected.map((c) => c.id))}>Still for sale</button>
              )}
              {ACTIONS.map(({ action, label }) => (
                <button
                  key={action}
                  type="button"
                  disabled={busy || !usable(action)}
                  onClick={() => (action === "delete" ? setAskDelete(true) : run(action, selected.map((c) => c.id)))}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {shown.length === 0 && <p className="dy-stock-none">{wanted ? "No cars match your search." : "No cars here."}</p>}

      <ul className="dy-stock-list">
        {shown.map((c) => {
          const next: StockAction = c.status === "published" ? "sold" : "publish";
          return (
            <li key={c.id} className={chosen.has(c.id) ? "is-chosen" : undefined}>
              <input type="checkbox" checked={chosen.has(c.id)} onChange={() => toggle(c.id)} aria-label={`Select ${c.title} ${displayReg(c.registration)}`} />
              <Link className="dy-stock-photo" href={`/stock/${c.id}`} tabIndex={-1} aria-hidden="true">
                {c.photo ? <img src={c.photo} alt="" loading="lazy" /> : <span>No photo</span>}
              </Link>
              <div className="dy-stock-car">
                <h2><Link href={`/stock/${c.id}`}>{c.title}</Link></h2>
                <p>
                  {c.registration && <span className="dy-plate">{displayReg(c.registration)}</span>}
                  <span>{Number(c.mileage ?? 0).toLocaleString("en-GB")} miles</span>
                  <span>{c.photoCount} {c.photoCount === 1 ? "photo" : "photos"}</span>
                </p>
              </div>
              <p className="dy-stock-price">£{Number(c.price ?? 0).toLocaleString("en-GB")}</p>
              <span className={`dy-pill dy-pill--${c.status}`}>{STATUS[c.status] ?? c.status}</span>
              <div className="dy-stock-do">
                <Link href={`/stock/${c.id}`} aria-label={`Edit ${c.title}`}>Edit</Link>
                {next === "publish" && !c.photoCount ? (
                  <Link href={`/stock/${c.id}#photos`} aria-label={`Add photos of ${c.title}`}>Add photos</Link>
                ) : (
                  <button type="button" disabled={busy} onClick={() => run(next, [c.id])} aria-label={`${next === "sold" ? "Mark sold" : "Publish"}: ${c.title}`}>
                    {next === "sold" ? "Mark sold" : c.status === "sold" ? "Relist" : "Publish"}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
