// Pure rules for dealer sign-up: field checks, company numbers and name
// matching. No runtime imports, so scripts/test-dealer-rules.ts can run it
// directly with node.

export type BusinessType = "company" | "sole_trader" | "partnership";

export const BUSINESS_TYPES: { value: BusinessType; label: string }[] = [
  { value: "company", label: "Limited company or LLP" },
  { value: "sole_trader", label: "Sole trader" },
  { value: "partnership", label: "Partnership" },
];

export type DealerStatus = "pending" | "approved" | "rejected" | "suspended";

export type DealerSignupInput = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  businessType: string;
  companyNumber: string;
  legalName: string;
  tradingName: string;
  addressLine1: string;
  addressLine2: string;
  town: string;
  postcode: string;
  phone: string;
  website: string;
};

export type DealerSignupClean = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  businessType: BusinessType;
  /** Set for companies only. */
  companyNumber: string | null;
  /** Given by sole traders and partnerships; companies get it from Companies House. */
  legalName: string | null;
  tradingName: string;
  addressLine1: string;
  addressLine2: string | null;
  town: string;
  postcode: string;
  /** Digits only, UK national format (leading 0). */
  phone: string;
  /** https URL or null. */
  website: string | null;
};

export type FieldErrors = Partial<Record<keyof DealerSignupInput, string>>;

export const MIN_PASSWORD_LENGTH = 8;

function tidy(value: unknown, max = 200): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/**
 * Companies House numbers are 8 characters: 8 digits (England and Wales),
 * or a 2-letter prefix and 6 digits (SC, NI, OC, SO, NC, LP, SL, R0 …).
 * Short all-digit numbers are padded with leading zeros, as people often
 * leave them off. Returns null if it can't be a company number.
 */
export function normaliseCompanyNumber(raw: string): string | null {
  const v = (raw ?? "").toUpperCase().replace(/[\s.-]/g, "");
  if (/^\d{1,8}$/.test(v)) return v.padStart(8, "0");
  if (/^[A-Z]{2}\d{6}$/.test(v)) return v;
  if (/^R0\d{6}$/.test(v)) return v;
  return null;
}

/** UK phone numbers: 10 or 11 digits starting 0, or +44 / 0044. */
export function normaliseUkPhone(raw: string): string | null {
  // "+44 (0)1392 …" is common: drop the international prefix and any 0 after it.
  const v = (raw ?? "").replace(/[\s().-]/g, "").replace(/^(\+44|0044)0?/, "0");
  if (!/^0\d{9,10}$/.test(v)) return null;
  return v;
}

/** A plain http(s) web address, with https:// added if left off. */
export function normaliseWebsite(raw: string): string | null | "invalid" {
  const v = (raw ?? "").trim();
  if (!v) return null;
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "invalid";
    if (!url.hostname.includes(".") || url.username || url.password) return "invalid";
    return url.toString().replace(/\/$/, "");
  } catch {
    return "invalid";
  }
}

const NAME_NOISE = new Set([
  "limited",
  "ltd",
  "llp",
  "plc",
  "the",
  "and",
  "co",
  "company",
  "uk",
  "t",
  "a",
  "ta",
]);

function nameTokens(name: string): string[] {
  return (name ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((t) => t && !NAME_NOISE.has(t));
}

/**
 * Whether a trading name plausibly belongs to a registered company name.
 * Advisory only: trading names often differ from the registered name, so a
 * mismatch is shown to the reviewer rather than blocking sign-up.
 */
export function namesMatch(tradingName: string, registeredName: string): boolean {
  const a = nameTokens(tradingName);
  const b = nameTokens(registeredName);
  if (!a.length || !b.length) return false;
  const joinedA = a.join("");
  const joinedB = b.join("");
  if (joinedA === joinedB || joinedA.includes(joinedB) || joinedB.includes(joinedA)) return true;
  // Every distinctive word of the shorter name appears in the longer one.
  const [short, long] = a.length <= b.length ? [a, new Set(b)] : [b, new Set(a)];
  return short.every((t) => long.has(t));
}

/** Server-side check of the sign-up form. Same rules run in the browser for quick feedback. */
export function validateDealerSignup(
  input: Partial<DealerSignupInput>
): { ok: true; value: DealerSignupClean } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};

  const firstName = tidy(input.firstName, 40);
  const lastName = tidy(input.lastName, 40);
  const email = tidy(input.email, 254).toLowerCase();
  const password = typeof input.password === "string" ? input.password : "";
  const businessType = tidy(input.businessType) as BusinessType;
  const tradingName = tidy(input.tradingName, 120);
  const legalNameRaw = tidy(input.legalName, 160);
  const addressLine1 = tidy(input.addressLine1, 120);
  const addressLine2 = tidy(input.addressLine2, 120);
  const town = tidy(input.town, 80);
  const postcode = tidy(input.postcode, 10).toUpperCase();

  if (firstName.length < 2) errors.firstName = "Please enter your first name.";
  if (lastName.length < 2) errors.lastName = "Please enter your surname.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = "Please enter a valid email address.";
  if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Please choose a password of at least ${MIN_PASSWORD_LENGTH} characters.`;
  } else if (password.length > 72) {
    errors.password = "Please choose a password of 72 characters or fewer.";
  }

  if (!BUSINESS_TYPES.some((t) => t.value === businessType)) {
    errors.businessType = "Please choose your type of business.";
  }

  let companyNumber: string | null = null;
  if (businessType === "company") {
    companyNumber = normaliseCompanyNumber(tidy(input.companyNumber, 20));
    if (!companyNumber) errors.companyNumber = "Please enter your 8-character Companies House number.";
  }

  let legalName: string | null = null;
  if (businessType === "sole_trader" || businessType === "partnership") {
    if (legalNameRaw.length < 2) {
      errors.legalName =
        businessType === "sole_trader"
          ? "Please enter the full name of the sole trader."
          : "Please enter the partnership's name or the partners' names.";
    } else {
      legalName = legalNameRaw;
    }
  }

  if (tradingName.length < 2) errors.tradingName = "Please enter your trading name.";
  if (addressLine1.length < 3) errors.addressLine1 = "Please enter the first line of your address.";
  if (town.length < 2) errors.town = "Please enter your town or city.";
  if (!/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/.test(postcode)) errors.postcode = "Please enter a valid UK postcode.";

  const phone = normaliseUkPhone(tidy(input.phone, 30));
  if (!phone) errors.phone = "Please enter a UK phone number, e.g. 01392 123456.";

  const website = normaliseWebsite(tidy(input.website, 200));
  if (website === "invalid") errors.website = "Please enter a web address like www.example.co.uk, or leave it blank.";

  if (Object.keys(errors).length) return { ok: false, errors };

  return {
    ok: true,
    value: {
      firstName,
      lastName,
      email,
      password,
      businessType,
      companyNumber,
      legalName,
      tradingName,
      addressLine1,
      addressLine2: addressLine2 || null,
      town,
      postcode,
      phone: phone!,
      website: website === "invalid" ? null : website,
    },
  };
}

/** Which admin decisions are allowed from each status. */
export const DEALER_TRANSITIONS: Record<string, { from: DealerStatus[]; to: DealerStatus }> = {
  approve: { from: ["pending"], to: "approved" },
  reject: { from: ["pending"], to: "rejected" },
  suspend: { from: ["approved"], to: "suspended" },
  reinstate: { from: ["suspended"], to: "approved" },
};

/** Format a stored phone number for display: 01392 123456 / 07700 900123 / 020 7946 0000. */
export function formatUkPhone(digits: string | null | undefined): string {
  const v = digits ?? "";
  if (/^0[12]0\d{8}$/.test(v)) return `${v.slice(0, 3)} ${v.slice(3, 7)} ${v.slice(7)}`;
  if (/^0\d{10}$/.test(v)) return `${v.slice(0, 5)} ${v.slice(5)}`;
  return v;
}

/**
 * Whether approved dealers can add stock (DY-04). Pages, buttons and emails
 * follow it, so nothing is offered before it works.
 */
export const DEALER_STOCK_OPEN = true;

/** Whether dealers can upload a CSV file (DY-05). Same rule: false until it works. */
export const CSV_UPLOAD_OPEN = false;

/**
 * Whether buyers can create an account on DealerYard, which they need to send
 * a message. Turning it off closes sign-up and takes the offer off the site.
 */
export const BUYER_ACCOUNTS_OPEN = true;
