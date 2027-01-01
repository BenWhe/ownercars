// The parts of a DVSA record the advert forms use. Moved out of
// app/api/vehicle-lookup so DealerYard's stock upload reads it the same way.

/* eslint-disable @typescript-eslint/no-explicit-any -- DVSA's record, as sent */

/** Map DVSA's fuel descriptions onto the advert form's select options. */
export function normaliseFuel(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const v = raw.toLowerCase();
  if (v.includes("electric") && !v.includes("hybrid")) return "Electric";
  if (v.includes("hybrid")) return "Hybrid";
  if (v.includes("diesel")) return "Diesel";
  if (v.includes("petrol")) return "Petrol";
  return null;
}

/** Pull a 4-digit year from the first usable date field. */
export function deriveYear(record: any): number | null {
  const candidates = [
    record?.manufactureDate,
    record?.firstUsedDate,
    record?.registrationDate,
  ];
  for (const d of candidates) {
    if (typeof d === "string") {
      const match = d.match(/\d{4}/);
      if (match) return Number(match[0]);
    }
  }
  return null;
}

/**
 * Most recent genuine odometer reading from the MOT history.
 * Only returns a value when odometerResultType indicates a real reading —
 * "NO_ODOMETER" / unreadable results are skipped.
 */
export function deriveLastMileage(
  record: any
): { value: number; unit: string } | null {
  const tests = Array.isArray(record?.motTests) ? [...record.motTests] : [];
  tests.sort((a, b) => {
    const da = new Date(a?.completedDate ?? 0).getTime();
    const db = new Date(b?.completedDate ?? 0).getTime();
    return db - da;
  });

  for (const test of tests) {
    const resultType = String(test?.odometerResultType ?? "").toUpperCase();
    const value = Number(test?.odometerValue);
    if (resultType === "READ" && Number.isFinite(value) && value > 0) {
      return { value, unit: test?.odometerUnit || "mi" };
    }
  }
  return null;
}
