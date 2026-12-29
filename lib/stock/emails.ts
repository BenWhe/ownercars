import "server-only";

import { sendDealerYardEmail } from "@/lib/dealers/emails";
import { SITE, SITES } from "@/lib/site/config";

const ADMIN_ALERT_EMAIL = process.env.ADMIN_ALERT_EMAIL ?? SITES.ownercars.contactEmail;

/** Tells the admin address that a dealer has put cars live: one email however many cars. Never throws. */
export async function sendStockPublishedNotice(tradingName: string, count: number): Promise<void> {
  try {
    await sendDealerYardEmail({
      to: ADMIN_ALERT_EMAIL,
      subject: `${tradingName} published ${count} ${count === 1 ? "car" : "cars"} on ${SITE.name}`,
      paragraphs: [`${tradingName} has just put ${count} ${count === 1 ? "car" : "cars"} live on ${SITE.name}.`],
    });
  } catch (err) {
    console.error("Stock published notice failed:", err);
  }
}

/** Asks a dealer whether their cars are still for sale: one email however many cars. */
export async function sendStillForSaleEmail(to: string, titles: string[], reminder: boolean): Promise<void> {
  const n = titles.length;
  const some = `${n} of your cars ${n === 1 ? "is" : "are"}`;
  const shown = titles.slice(0, 10).join(", ") + (n > 10 ? ` and ${n - 10} more` : "");
  await sendDealerYardEmail({
    to,
    subject: reminder ? `Reminder: are these cars still for sale?` : `Are these cars still for sale?`,
    paragraphs: [
      `Please confirm that ${some} still for sale: ${shown}.`,
      reminder
        ? "If we don't hear from you in the next three days we'll pause them, so buyers don't enquire about cars that have gone. You can publish them again at any time."
        : "We check once a month, so buyers don't enquire about cars that have gone.",
    ],
    button: { href: `${SITE.url}/stock?show=confirm`, label: "Check your stock" },
  });
}
