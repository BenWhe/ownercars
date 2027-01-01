import { checkName, NAME_PROBLEM_MESSAGES } from "@/lib/security/identityChecks";
import { MIN_PASSWORD_LENGTH } from "@/lib/dealers/rules";

// What a buyer gives to open a DealerYard account. Used by the form and the
// server. These are the details OwnerCars asks buyers for before they can
// message a seller, so an account made here can message straight away.

export type BuyerSignup = { firstName: string; lastName: string; email: string; postcode: string; password: string };
export type BuyerErrors = Partial<Record<keyof BuyerSignup, string>>;

const tidy = (v: unknown, max: number) => (typeof v === "string" ? v : "").replace(/\s+/g, " ").trim().slice(0, max);

export function validateBuyerSignup(
  input: Partial<Record<keyof BuyerSignup, unknown>>
): { ok: true; value: BuyerSignup } | { ok: false; errors: BuyerErrors } {
  const errors: BuyerErrors = {};
  const firstName = tidy(input.firstName, 41);
  const lastName = tidy(input.lastName, 41);
  const email = tidy(input.email, 254).toLowerCase();
  const postcode = tidy(input.postcode, 10).toUpperCase();
  const password = typeof input.password === "string" ? input.password : "";

  // A name that only looks made up is allowed; its first message is held for review.
  const name = checkName(firstName, lastName);
  if (name && name !== "suspect") errors[firstName.length < 2 ? "firstName" : "lastName"] = NAME_PROBLEM_MESSAGES[name];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = "Please enter a valid email address.";
  if (!/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/.test(postcode)) errors.postcode = "Please enter a full UK postcode.";
  if (password.length < MIN_PASSWORD_LENGTH) errors.password = `Please choose a password of at least ${MIN_PASSWORD_LENGTH} characters.`;
  else if (password.length > 72) errors.password = "Please choose a password of 72 characters or fewer.";

  return Object.keys(errors).length
    ? { ok: false, errors }
    : { ok: true, value: { firstName, lastName, email, postcode, password } };
}
