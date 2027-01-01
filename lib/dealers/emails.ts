import "server-only";

import { SITES, ADMIN_SITE_URL } from "@/lib/site/config";
import { COMPANY } from "@/lib/site/brand";
import { CSV_UPLOAD_OPEN, DEALER_STOCK_OPEN, formatUkPhone } from "@/lib/dealers/rules";
import type { CompanyCheck } from "@/lib/dealers/companiesHouse";

// Emails about dealer accounts. They always come from DealerYard, whichever
// deployment sends them: sign-up runs on DealerYard, but decisions are made
// on the OwnerCars admin dashboard. Both projects' Resend keys can send from
// mail.dealeryard.co.uk.

const DY = SITES.dealeryard;
const GREEN = "#0f6e56";
const DY_ADDRESS = DY.emailFrom.match(/<([^>]+)>/)?.[1] ?? DY.emailFrom;
const ADMIN_ALERT_EMAIL = process.env.ADMIN_ALERT_EMAIL ?? "contact@ownercars.co.uk";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

type Message = {
  to: string;
  subject: string;
  greeting?: string;
  paragraphs: string[];
  button?: { href: string; label: string };
  after?: string[];
};

function renderHtml(m: Message): string {
  const ps = (list: string[] = []) =>
    list.map((p) => `<p style="margin:0 0 16px;">${escapeHtml(p)}</p>`).join("");
  const button = m.button
    ? `<p style="margin:8px 0 24px;"><a href="${escapeHtml(m.button.href)}" style="display:inline-block;background:${GREEN};color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:13px 28px;border-radius:8px;">${escapeHtml(m.button.label)}</a></p>`
    : "";
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f6f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f5;padding:32px 16px;"><tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;">
      <tr><td style="background:${GREEN};padding:22px 32px;">
        <span style="font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.3px;">DealerYard</span>
      </td></tr>
      <tr><td style="padding:32px;color:#374151;font-size:15px;line-height:1.6;">
        ${m.greeting ? `<p style="margin:0 0 16px;font-weight:600;color:#111827;">${escapeHtml(m.greeting)}</p>` : ""}
        ${ps(m.paragraphs)}
        ${button}
        ${ps(m.after)}
      </td></tr>
      <tr><td style="background:#f9fafb;padding:18px 32px;border-top:1px solid #e5e7eb;">
        <p style="margin:0;font-size:12px;color:#9ca3af;">DealerYard is run by ${escapeHtml(COMPANY.name)}, company no. ${COMPANY.number}. Questions? Email <a href="mailto:${DY.contactEmail}" style="color:${GREEN};">${DY.contactEmail}</a>.</p>
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;
}

function renderText(m: Message): string {
  return [
    m.greeting,
    ...m.paragraphs,
    m.button ? `${m.button.label}: ${m.button.href}` : null,
    ...(m.after ?? []),
    `DealerYard is run by ${COMPANY.name}. Questions? Email ${DY.contactEmail}.`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Sends one email from DealerYard. Throws on failure so callers can decide. */
export const sendDealerYardEmail = (m: Message) => send(m);

async function send(m: Message, opts: { replyTo?: string; from?: string } = {}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("RESEND_API_KEY is not set");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: opts.from ?? DY.emailFrom,
      to: m.to,
      reply_to: opts.replyTo ?? DY.contactEmail,
      subject: m.subject,
      html: renderHtml(m),
      text: renderText(m),
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

/**
 * Link in a DealerYard confirmation email. On a Vercel preview it points at
 * that preview (VERCEL_BRANCH_URL is set by Vercel, not by visitors), so the
 * sign-up can be tested before release; everywhere else, the live site.
 */
export function dealerYardConfirmLink(tokenHash: string, type: "signup" | "magiclink", next: string, sendsMessage = false): string {
  const params = new URLSearchParams({ token_hash: tokenHash, type, next });
  // Only changes the wording on the confirmation page.
  if (sendsMessage) params.set("message", "1");
  const branchUrl = process.env.VERCEL_ENV === "preview" ? process.env.VERCEL_BRANCH_URL : undefined;
  const base = branchUrl ? `https://${branchUrl}` : DY.url;
  return `${base}/auth/confirm?${params.toString()}`;
}

export async function sendDealerConfirmEmail(to: string, firstName: string, link: string): Promise<void> {
  await send({
    to,
    subject: "Confirm your email for DealerYard",
    greeting: `Hi ${firstName},`,
    paragraphs: [
      "Thanks for registering your dealership with DealerYard. Please confirm your email address to finish signing up.",
    ],
    button: { href: link, label: "Confirm email address" },
    after: [
      "Once you've confirmed, we'll check your business details, usually within one working day, and email you when your account is approved.",
      "This link works once and expires in 24 hours. If you didn't register with DealerYard, you can ignore this email.",
    ],
  });
}

export async function sendBuyerConfirmEmail(
  to: string,
  firstName: string,
  link: string,
  /** The car and dealer, when confirming also sends the message they wrote. */
  about?: { car: string; dealer: string } | null
): Promise<void> {
  await send({
    to,
    subject: about ? `Confirm your email to send your message about the ${about.car}` : "Confirm your email for DealerYard",
    greeting: `Hi ${firstName},`,
    paragraphs: [
      about
        ? `Your message to ${about.dealer} about the ${about.car} is saved. Please confirm your email address and we'll send it.`
        : "Please confirm your email address, then you can message dealers about their cars.",
    ],
    button: { href: link, label: about ? "Confirm and send my message" : "Confirm email address" },
    after: [
      "This link works once and expires in 24 hours. If you didn't create a DealerYard account, you can ignore this email.",
    ],
  });
}

export async function sendDealerPasswordResetEmail(to: string, link: string): Promise<void> {
  await send({
    to,
    subject: "Reset your DealerYard password",
    paragraphs: ["We received a request to reset the password for your DealerYard account."],
    button: { href: link, label: "Choose a new password" },
    after: ["This link works once and expires soon. If you didn't ask to reset your password, you can ignore this email."],
  });
}

type ApplicationSummary = {
  userId: string;
  email: string;
  contactName: string;
  tradingName: string;
  businessType: string;
  legalName: string | null;
  address: string;
  phone: string;
  website: string | null;
  companies: CompanyCheck | null;
  signupIp: string | null;
  signupCountry: string | null;
};

function companyLine(c: CompanyCheck | null): string {
  if (!c) return "Not a company (no Companies House check)";
  if (!c.checked) return `${c.number}: not checked (${c.reason}). Check it by hand.`;
  if (!c.found) return `${c.number}: not found`;
  return `${c.number}: ${c.name}, ${c.status}${c.incorporated ? `, incorporated ${c.incorporated}` : ""}${
    c.tradingNameMatches ? "" : " (trading name differs from registered name)"
  }`;
}

/** Tells the admin inbox there's an application to review. Never throws. */
export async function notifyAdminOfDealerApplication(a: ApplicationSummary): Promise<void> {
  try {
    const dashboard = `${ADMIN_SITE_URL}/admin/security#dealers`;
    await send(
      {
        to: ADMIN_ALERT_EMAIL,
        subject: `New dealer application: ${a.tradingName}`,
        paragraphs: [
          `${a.tradingName} has applied to list on DealerYard. Nothing goes live until you approve it.`,
          `Contact: ${a.contactName} <${a.email}>`,
          `Business: ${a.businessType}${a.legalName ? `, ${a.legalName}` : ""}`,
          `Companies House: ${companyLine(a.companies)}`,
          `Address: ${a.address}`,
          `Phone: ${formatUkPhone(a.phone)}${a.website ? ` · Website: ${a.website}` : ""}`,
          `Signed up from: ${a.signupCountry ?? "unknown country"}, IP ${a.signupIp ?? "unknown"}`,
        ],
        button: { href: dashboard, label: "Review application" },
      },
      { replyTo: a.email, from: `"DealerYard Applications" <${DY_ADDRESS}>` }
    );
  } catch (err) {
    console.error("Dealer application alert failed:", err);
  }
}

export type DealerDecision = "approved" | "rejected" | "suspended" | "reinstated";

/** Tells a dealer about a decision on their account. Throws on failure. */
export async function sendDealerDecisionEmail(
  to: string,
  firstName: string | null,
  tradingName: string,
  decision: DealerDecision,
  note: string | null
): Promise<void> {
  const greeting = `Hi ${firstName || "there"},`;
  const dealerPage = `${DY.url}/dealer`;
  const reason = note ? [`Reason: ${note}`] : [];

  if (decision === "approved" || decision === "reinstated") {
    await send({
      to,
      subject:
        decision === "approved"
          ? `${tradingName} is approved on DealerYard`
          : `${tradingName}'s DealerYard account is active again`,
      greeting,
      paragraphs: [
        decision === "approved"
          ? `Good news: we've checked ${tradingName} and your DealerYard account is approved.`
          : `We've lifted the suspension on ${tradingName}'s DealerYard account.`,
        DEALER_STOCK_OPEN
          ? `You can now add your stock by registration${CSV_UPLOAD_OPEN ? ", or by uploading a CSV file" : ""}.`
          : "Adding stock opens shortly. We'll email you as soon as you can list your cars.",
        ...(decision === "reinstated" && DEALER_STOCK_OPEN
          ? ["Your cars were paused during the suspension. Publish them again from your stock list."]
          : []),
      ],
      button: { href: dealerPage, label: "Go to your dealer account" },
      after: ["Listing is free during launch: no card and no contract."],
    });
    return;
  }

  if (decision === "rejected") {
    await send({
      to,
      subject: "Your DealerYard application",
      greeting,
      paragraphs: [
        `Thanks for applying to list ${tradingName} on DealerYard. We weren't able to approve the application.`,
        ...reason,
        `If you think this is a mistake or can send us more details, reply to this email or write to ${DY.contactEmail}.`,
      ],
    });
    return;
  }

  await send({
    to,
    subject: `${tradingName}'s DealerYard account is suspended`,
    greeting,
    paragraphs: [
      `We've suspended ${tradingName}'s DealerYard account, and your cars are no longer shown to buyers.`,
      ...reason,
      `If you think this is a mistake, reply to this email or write to ${DY.contactEmail}.`,
    ],
  });
}
