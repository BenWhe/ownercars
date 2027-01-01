import { NextRequest, NextResponse } from "next/server";
import {
  lookupVehicle,
  MotNotFoundError,
  MotApiError,
} from "@/lib/mot/client";
import { deriveLastMileage, deriveYear, normaliseFuel } from "@/lib/mot/summary";

// ── Per-IP rate limit (soft) ──────────────────────────────────────────────────
// In-memory sliding window: ~10 lookups per minute per IP. This is per server
// instance, so it's a guard against accidental hammering rather than a hard
// global limit — adequate for a public lookup endpoint with no auth.
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > RATE_LIMIT;
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many lookups. Please wait a moment and try again." },
      { status: 429 }
    );
  }

  let body: { registration?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const registration = (body.registration ?? "").trim();
  if (!registration) {
    return NextResponse.json(
      { error: "Enter a registration." },
      { status: 400 }
    );
  }

  let record: any;
  try {
    record = await lookupVehicle(registration);
  } catch (err) {
    if (err instanceof MotNotFoundError) {
      // 404 from DVSA → not found, but a successful request (HTTP 200 to client)
      return NextResponse.json({ found: false });
    }
    if (err instanceof MotApiError) {
      return NextResponse.json(
        {
          error:
            "We couldn't look up that registration right now. You can enter the details manually below.",
        },
        { status: 502 }
      );
    }
    return NextResponse.json(
      {
        error:
          "We couldn't look up that registration right now. You can enter the details manually below.",
      },
      { status: 502 }
    );
  }

  // CLEAN derived payload only. The raw record (including motTests) is never
  // returned to the client — it is re-fetched and persisted server-side at
  // draft creation.
  return NextResponse.json({
    found: true,
    make: record?.make ?? null,
    model: record?.model ?? null,
    year: deriveYear(record),
    fuelType: normaliseFuel(record?.fuelType),
    colour: record?.primaryColour ?? null,
    engineSize: record?.engineSize ? String(record.engineSize) : null,
    lastMileage: deriveLastMileage(record),
  });
}
