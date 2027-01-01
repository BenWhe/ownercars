// Turns DVSA's record into what an advert shows. No imports, so
// scripts/test-mot-record.ts can run it with node.

export type MotTest = {
  /** ISO date, e.g. 2026-03-14 */
  date: string;
  passed: boolean;
  miles: number | null;
  /** Serious faults: dangerous, major, or a reason for failing. */
  faults: string[];
  advisories: string[];
};
export type MotHistory = {
  /** The day the current MOT runs out, or the first one is due. Null if neither is known. */
  until: string | null;
  firstDue: boolean;
  tests: MotTest[];
};

/* eslint-disable @typescript-eslint/no-explicit-any -- DVSA's record, as sent */

/** DVSA sends "2026.03.14", "2026-03-14" and full timestamps. */
const isoDay = (v: unknown) => (typeof v === "string" ? v.replace(/\./g, "-").match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? null : null);
const tidy = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();

export function readMotRecord(record: any): MotHistory {
  const raw: any[] = Array.isArray(record?.motTests) ? record.motTests : [];
  const tests = raw
    .map((t) => {
      const date = isoDay(t?.completedDate);
      const result = String(t?.testResult ?? "").toUpperCase();
      if (!date || !["PASSED", "FAILED"].includes(result)) return null;
      const value = Number(t?.odometerValue);
      const read = String(t?.odometerResultType ?? "READ").toUpperCase() === "READ" && Number.isFinite(value) && value > 0;
      const km = String(t?.odometerUnit ?? "mi").toLowerCase().startsWith("k");
      const defects: any[] = Array.isArray(t?.defects) ? t.defects : Array.isArray(t?.rfrAndComments) ? t.rfrAndComments : [];
      const faults: string[] = [];
      const advisories: string[] = [];
      for (const d of defects) {
        const type = String(d?.type ?? "").toUpperCase();
        const text = tidy(d?.text);
        if (!text) continue;
        if (d?.dangerous === true || ["DANGEROUS", "MAJOR", "FAIL", "PRS"].includes(type)) faults.push(text);
        else advisories.push(text);
      }
      return {
        at: String(t.completedDate),
        expiry: isoDay(t?.expiryDate),
        test: { date, passed: result === "PASSED", miles: read ? Math.round(km ? value * 0.621371 : value) : null, faults, advisories },
      };
    })
    .filter((t): t is NonNullable<typeof t> => !!t)
    .sort((a, b) => b.at.localeCompare(a.at));

  const expiries = tests.filter((t) => t.test.passed && t.expiry).map((t) => t.expiry!).sort();
  const firstDue = !tests.length;
  return { until: firstDue ? isoDay(record?.motTestDueDate) : expiries.at(-1) ?? null, firstDue, tests: tests.map((t) => t.test) };
}

/** "MERCEDES-BENZ" and "Mercedes" are the same make; "FORD" and "BMW" aren't. */
export function sameMake(a: string, b: string): boolean {
  const [x, y] = [a, b].map((s) => s.toLowerCase().replace(/[^a-z0-9]/g, ""));
  if (!x || !y) return false;
  if (x.startsWith(y) || y.startsWith(x)) return true;
  return [x, y].includes("vw") && [x, y].includes("volkswagen");
}
