import { NextRequest, NextResponse } from "next/server";
import { addCars } from "@/lib/stock/add";
import { requireDealer } from "@/lib/stock/dealer";
import { validateCar } from "@/lib/stock/rules";

// POST /api/stock  — adds a car to the signed-in dealer's stock, as a draft.
export async function POST(req: NextRequest) {
  const access = await requireDealer();
  if (!access.ok) return access.response;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const checked = validateCar(body ?? {}, new Date().getFullYear());
  if (!checked.ok) {
    return NextResponse.json({ error: "Please check the highlighted boxes.", errors: checked.errors }, { status: 422 });
  }
  const added = await addCars(access, [checked]);
  if (!added) return NextResponse.json({ error: "We couldn't save that car. Please try again." }, { status: 500 });
  const [result] = added;
  if (result.ok) return NextResponse.json({ id: result.id });
  return result.why === "duplicate"
    ? NextResponse.json(
        { error: result.error, errors: { registration: result.error }, existingId: result.existingId },
        { status: 409 }
      )
    : NextResponse.json({ error: result.error }, { status: 409 });
}
