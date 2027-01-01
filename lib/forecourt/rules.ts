// Rules for a dealer's own page, shared by the form and the server.

/** Every colour carries white text at 7:1 or better. */
export const COLOURS = {
  forest: { label: "Forest green", hex: "#173f35" },
  navy: { label: "Navy", hex: "#14294b" },
  burgundy: { label: "Burgundy", hex: "#5c1a2b" },
  charcoal: { label: "Charcoal", hex: "#23272e" },
  blue: { label: "Blue", hex: "#1e40af" },
  red: { label: "Red", hex: "#991b1b" },
} as const;
export type Colour = keyof typeof COLOURS;
export const isColour = (v: unknown): v is Colour => typeof v === "string" && Object.hasOwn(COLOURS, v);
export const colourHex = (v: string) => COLOURS[isColour(v) ? v : "forest"].hex;

export const ABOUT_MAX = 1000;
export const HOURS_MAX = 300;
export const LOGO_MAX_BYTES = 1024 * 1024;

/** "Trade Link (Devon) Ltd" → "trade-link-devon" */
export function slugFor(tradingName: string): string {
  const slug = tradingName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-(ltd|limited|llp)-?$/, "")
    .slice(0, 50)
    .replace(/^-+|-+$/g, "");
  return slug || "dealer";
}

export type ForecourtInput = { colour: string; about: string; hours: string };

export function validateForecourt(raw: unknown): { ok: true; value: ForecourtInput } | { ok: false; error: string } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : "");
  const value = { colour: text(r.colour), about: text(r.about), hours: text(r.hours) };
  if (!isColour(value.colour)) return { ok: false, error: "Choose one of the colours." };
  if (value.about.length > ABOUT_MAX) return { ok: false, error: `Please keep the description under ${ABOUT_MAX} characters.` };
  if (value.hours.length > HOURS_MAX) return { ok: false, error: `Please keep the opening hours under ${HOURS_MAX} characters.` };
  return { ok: true, value };
}
