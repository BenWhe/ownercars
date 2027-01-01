// Pure rules for dealers' stock. No runtime imports, so
// scripts/test-stock-rules.ts can run it directly with node, and the form can
// give the same answers as the server.

export const MAX_PHOTOS = 10;

/**
 * Cars one dealer can have live at once while listing is free. Enforced
 * quietly (Ben, 28 Dec 2026; raised from 50, 1 Jan 2027): not advertised, only explained if it's reached.
 */
export const LIVE_CAP = 150;
/** Everything a dealer has added and not sold, live or not. Stops runaway use. */
export const UNSOLD_CAP = 300;

export const FUELS = ["Petrol", "Diesel", "Electric", "Hybrid"] as const;
export const GEARBOXES = ["Manual", "Automatic", "Semi-automatic"] as const;
export const BODY_TYPES = [
  "Hatchback", "Saloon", "SUV", "Estate", "Coupe", "Convertible", "MPV", "Pickup", "Van", "Other",
] as const;
export const DESCRIPTION_MAX = 4000;

export type CarInput = {
  registration: string;
  make: string;
  model: string;
  year: string;
  mileage: string;
  price: string;
  fuelType: string;
  gearbox: string;
  bodyType: string;
  colour: string;
  doors: string;
  seats: string;
  engineSize: string;
  writtenOff: string;
  description: string;
};

export type CarErrors = Partial<Record<keyof CarInput, string>>;

/** Column names and types as the adverts table has them. */
export type CarColumns = {
  title: string;
  make: string;
  model: string;
  year: number;
  mileage: number;
  price: number;
  fuel_type: string;
  gearbox: string;
  body_type: string;
  colour: string;
  doors: number;
  seats: number;
  engine_size: string | null;
  previously_written_off: string;
  description: string;
};

const line = (v: unknown, max: number) =>
  (typeof v === "string" || typeof v === "number" ? String(v) : "").replace(/\s+/g, " ").trim().slice(0, max);

/** "£12,995" and "12995" are the same number. Null if it isn't a whole number. */
export function wholeNumber(v: unknown): number | null {
  const s = line(v, 20).replace(/^£/, "").replace(/[,\s]/g, "").replace(/\.0+$/, "");
  return /^\d{1,9}$/.test(s) ? Number(s) : null;
}

/** Letters and digits only, or null if it can't be a UK registration. */
export function cleanReg(v: unknown): string | null {
  const s = line(v, 20).toUpperCase().replace(/[^A-Z0-9]/g, "");
  return s.length >= 2 && s.length <= 7 && /[A-Z]/.test(s) && /\d/.test(s) ? s : null;
}

/** AB12CDE → AB12 CDE. Other formats are left alone. */
export function displayReg(reg: string | null | undefined): string {
  const s = reg ?? "";
  return /^[A-Z]{2}\d{2}[A-Z]{3}$/.test(s) ? `${s.slice(0, 4)} ${s.slice(4)}` : s;
}

export function validateCar(
  input: Partial<Record<keyof CarInput, unknown>>,
  thisYear: number
): { ok: true; registration: string; value: CarColumns } | { ok: false; errors: CarErrors } {
  const errors: CarErrors = {};

  const registration = cleanReg(input.registration);
  if (!registration) errors.registration = "Enter the car's registration.";

  const make = line(input.make, 60);
  const model = line(input.model, 80);
  const colour = line(input.colour, 40);
  if (!make) errors.make = "Enter the make.";
  if (!model) errors.model = "Enter the model.";
  if (!colour) errors.colour = "Enter the colour.";

  const number = (field: "year" | "mileage" | "price" | "doors" | "seats", min: number, max: number, message: string) => {
    const n = wholeNumber(input[field]);
    if (n === null || n < min || n > max) errors[field] = message;
    return n ?? 0;
  };
  const year = number("year", 1900, thisYear + 1, "Enter the year, e.g. 2019.");
  const mileage = number("mileage", 0, 999_999, "Enter the mileage.");
  const price = number("price", 1, 5_000_000, "Enter the price in whole pounds.");
  const doors = number("doors", 1, 9, "Enter the number of doors.");
  const seats = number("seats", 1, 20, "Enter the number of seats.");

  const choice = (field: "fuelType" | "gearbox" | "bodyType" | "writtenOff", allowed: readonly string[], message: string) => {
    const v = line(input[field], 30);
    if (!allowed.includes(v)) errors[field] = message;
    return v;
  };
  const fuel_type = choice("fuelType", FUELS, "Choose the fuel type.");
  const gearbox = choice("gearbox", GEARBOXES, "Choose the gearbox.");
  const body_type = choice("bodyType", BODY_TYPES, "Choose the body type.");
  const previously_written_off = choice("writtenOff", ["No", "Yes"], "Say whether the car has been written off.");

  const description = (typeof input.description === "string" ? input.description : "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!description) errors.description = "Add a description.";
  else if (description.length > DESCRIPTION_MAX) {
    errors.description = `Shorten the description to ${DESCRIPTION_MAX.toLocaleString("en-GB")} characters or fewer.`;
  }

  if (!registration || Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    registration,
    value: {
      title: `${year} ${make} ${model}`,
      make, model, year, mileage, price, fuel_type, gearbox, body_type, colour, doors, seats,
      engine_size: line(input.engineSize, 30) || null,
      previously_written_off,
      description,
    },
  };
}

// ── What can be done to cars, and from which status ────────────────────────

export type StockAction = "publish" | "pause" | "sold" | "delete" | "confirm";

export const ACTION_FROM: Record<StockAction, readonly string[]> = {
  publish: ["draft", "paused", "sold"],
  pause: ["published"],
  sold: ["published", "paused"],
  // Never a live car: a buyer's message could arrive while it's being deleted.
  delete: ["draft", "paused", "sold"],
  confirm: ["published"],
};

export function isStockAction(v: unknown): v is StockAction {
  return typeof v === "string" && Object.hasOwn(ACTION_FROM, v);
}

export type StockRow = { id: string; status: string | null; photos: number; messages: number };
export type Skip = "status" | "photo" | "limit" | "messages";

/** Splits the chosen cars into those the action applies to and those it can't, with why. */
export function planAction(
  action: StockAction,
  rows: StockRow[],
  liveNow: number
): { apply: string[]; skipped: { id: string; why: Skip }[] } {
  const apply: string[] = [];
  const skipped: { id: string; why: Skip }[] = [];
  let room = Math.max(0, LIVE_CAP - liveNow);
  for (const row of rows) {
    let why: Skip | null = null;
    if (!ACTION_FROM[action].includes(row.status ?? "")) why = "status";
    else if (action === "publish" && row.photos < 1) why = "photo";
    // Deleting a car deletes its messages, which are evidence if there's a scam.
    else if (action === "delete" && row.messages > 0) why = "messages";
    else if (action === "publish" && room < 1) why = "limit";
    if (why) skipped.push({ id: row.id, why });
    else {
      apply.push(row.id);
      if (action === "publish") room--;
    }
  }
  return { apply, skipped };
}

const cars = (n: number) => `${n} ${n === 1 ? "car" : "cars"}`;
const DONE: Record<StockAction, string> = {
  publish: "now live", pause: "paused", sold: "marked as sold", delete: "deleted", confirm: "confirmed as still for sale",
};

/** One plain sentence or two for the dealer about what happened. */
export function resultMessage(action: StockAction, done: number, skipped: { why: Skip }[], contactEmail: string): string {
  const parts: string[] = [];
  if (done) parts.push(`${cars(done)} ${DONE[action]}.`);
  const count = (why: Skip) => skipped.filter((s) => s.why === why).length;
  const n = { status: count("status"), photo: count("photo"), limit: count("limit"), messages: count("messages") };
  if (n.photo) parts.push(`${cars(n.photo)} ${n.photo === 1 ? "needs" : "need"} at least one photo first.`);
  if (n.messages) parts.push(`${cars(n.messages)} can't be deleted because buyers have sent messages about ${n.messages === 1 ? "it" : "them"}. Mark as sold instead.`);
  if (n.limit) parts.push(`${cars(n.limit)} couldn't go live because you've reached our launch limit of ${LIVE_CAP} live cars. Email ${contactEmail} if you need more.`);
  if (n.status) {
    parts.push(
      action === "delete"
        ? `Pause ${n.status === 1 ? "the live car" : "live cars"} before deleting.`
        : `${cars(n.status)} left as ${n.status === 1 ? "it was" : "they were"}.`
    );
  }
  return parts.join(" ") || "Nothing to change.";
}
