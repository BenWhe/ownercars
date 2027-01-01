import { NextRequest, NextResponse } from "next/server";
import { lookupVehicle, MotNotFoundError } from "@/lib/mot/client";
import { deriveYear, normaliseFuel } from "@/lib/mot/summary";
import { inTurn } from "@/lib/stock/add";
import { niceName } from "@/lib/stock/csv";
import { requireDealer } from "@/lib/stock/dealer";
import { cleanReg } from "@/lib/stock/rules";

// POST /api/stock/lookup { registrations: up to 10 }
//
// Fills in make, model, year, fuel, colour and engine size for a stock
// upload. Approved dealers only, and limited per dealer.

const PER_CALL = 10;
const PER_TEN_MINUTES = 300;
const used = new Map<string, { since: number; count: number }>();

export async function POST(req: NextRequest) {
  const access = await requireDealer();
  if (!access.ok) return access.response;

  let registrations: unknown;
  try {
    ({ registrations } = (await req.json()) ?? {});
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const regs = Array.isArray(registrations) ? [...new Set(registrations.map(cleanReg).filter((r): r is string => !!r))] : [];
  if (!regs.length || regs.length > PER_CALL) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const now = Date.now();
  const mine = used.get(access.user.id);
  const window = mine && now - mine.since < 600_000 ? mine : { since: now, count: 0 };
  window.count += regs.length;
  used.set(access.user.id, window);
  if (window.count > PER_TEN_MINUTES) {
    return NextResponse.json({ error: "Too many lookups. Please wait ten minutes and try again." }, { status: 429 });
  }

  const vehicles = await inTurn(regs, 5, async (registration) => {
    try {
      const r = await lookupVehicle(registration);
      return {
        registration,
        found: true,
        make: niceName(r?.make),
        model: niceName(r?.model),
        year: deriveYear(r)?.toString() ?? "",
        fuelType: normaliseFuel(r?.fuelType) ?? "",
        colour: niceName(r?.primaryColour),
        engineSize: r?.engineSize ? String(r.engineSize) : "",
      };
    } catch (err) {
      return { registration, found: false, down: !(err instanceof MotNotFoundError) };
    }
  });
  return NextResponse.json({ vehicles });
}
