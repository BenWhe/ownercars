import { NextRequest, NextResponse } from "next/server";
import { addCars } from "@/lib/stock/add";
import { requireDealer } from "@/lib/stock/dealer";
import { validateCar, type CarColumns } from "@/lib/stock/rules";

// POST /api/stock/import { cars: up to 10, pricesComplete: true }
//
// Adds cars from a stock list as drafts. Every car passes the same checks as
// one added by hand; nothing goes live from here. The page sends ten at a
// time, so a long list can't run out of time half-way.

const PER_CALL = 10;

export async function POST(req: NextRequest) {
  const access = await requireDealer();
  if (!access.ok) return access.response;

  let body: { cars?: unknown; pricesComplete?: unknown };
  try {
    body = (await req.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const cars = body.cars;
  if (!Array.isArray(cars) || !cars.length || cars.length > PER_CALL) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (body.pricesComplete !== true) {
    return NextResponse.json({ error: "Please confirm your prices include every charge a buyer has to pay." }, { status: 400 });
  }

  const thisYear = new Date().getFullYear();
  const checked = cars.map((c) => validateCar(c && typeof c === "object" ? c : {}, thisYear));
  const good: { registration: string; value: CarColumns }[] = [];
  for (const c of checked) if (c.ok) good.push(c);
  const added = good.length ? await addCars(access, good) : [];
  if (!added) return NextResponse.json({ error: "We couldn't save those cars. Please try again." }, { status: 500 });

  let next = 0;
  const results = checked.map((c) => {
    if (!c.ok) return { ok: false, errors: c.errors };
    const r = added[next++];
    return r.ok ? { ok: true } : { ok: false, errors: { registration: r.error } };
  });
  return NextResponse.json({ results });
}
