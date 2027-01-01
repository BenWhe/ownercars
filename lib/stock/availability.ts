import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { ADVERT_STATUS, pauseDueDate, reminderDueDate } from "@/lib/adverts/lifecycle";
import { SITE_ID } from "@/lib/site/config";
import { sendStillForSaleEmail } from "@/lib/stock/emails";

// DealerYard's monthly "is it still for sale?" check. Same timing as
// OwnerCars' (asked after 30 days, reminded 7 days later, paused 3 days after
// that), but one email per dealer instead of one per car, answered on the
// stock page. Run by the daily cron.

type Row = { id: string; title: string | null; seller_id: string; seller_email: string };

function byDealer(rows: Row[]): Row[][] {
  const groups = new Map<string, Row[]>();
  for (const row of rows) groups.set(row.seller_id, [...(groups.get(row.seller_id) ?? []), row]);
  return [...groups.values()];
}

export async function runStockChecks(admin: SupabaseClient, now = new Date()) {
  const nowIso = now.toISOString();
  const result = { checksSent: 0, remindersSent: 0, paused: 0, errors: [] as string[] };

  const live = () =>
    admin
      .from("adverts")
      .select("id, title, seller_id, seller_email")
      .eq("site", SITE_ID)
      .eq("status", ADVERT_STATUS.PUBLISHED)
      .not("seller_email", "is", null)
      .order("seller_id")
      .limit(1000);

  const ask = async (rows: Row[] | null, reminder: boolean) => {
    for (const group of byDealer(rows ?? [])) {
      try {
        await sendStillForSaleEmail(group[0].seller_email, group.map((c) => c.title || "Untitled car"), reminder);
        for (const car of group) {
          const { error } = await admin
            .from("adverts")
            .update(
              reminder
                ? { availability_reminder_sent_at: nowIso, availability_pause_due_at: pauseDueDate(now) }
                : {
                    // Marks the car as asked about. Never sent anywhere: dealers answer on their stock page.
                    availability_confirmation_token: crypto.randomUUID(),
                    availability_check_sent_at: nowIso,
                    availability_reminder_due_at: reminderDueDate(now),
                  }
            )
            .eq("site", SITE_ID)
            .eq("id", car.id)
            .eq("status", ADVERT_STATUS.PUBLISHED);
          if (error) throw error;
        }
        result[reminder ? "remindersSent" : "checksSent"] += 1;
      } catch (err) {
        result.errors.push(`${reminder ? "reminder" : "check"} ${group[0].seller_id}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  };

  // Pauses first, so a car is never reminded about and paused in one run.
  const { data: paused, error: pauseError } = await admin
    .from("adverts")
    .update({
      status: ADVERT_STATUS.PAUSED,
      paused_at: nowIso,
      availability_confirmation_token: null,
      updated_at: nowIso,
    })
    .eq("site", SITE_ID)
    .eq("status", ADVERT_STATUS.PUBLISHED)
    .lte("availability_pause_due_at", nowIso)
    .not("availability_confirmation_token", "is", null)
    .select("id");
  if (pauseError) result.errors.push(`pause: ${pauseError.message}`);
  result.paused = paused?.length ?? 0;

  const reminders = await live()
    .lte("availability_reminder_due_at", nowIso)
    .is("availability_reminder_sent_at", null)
    .not("availability_confirmation_token", "is", null);
  if (reminders.error) result.errors.push(`reminders: ${reminders.error.message}`);
  await ask(reminders.data as Row[] | null, true);

  const checks = await live().lte("next_availability_check_at", nowIso).is("availability_confirmation_token", null);
  if (checks.error) result.errors.push(`checks: ${checks.error.message}`);
  await ask(checks.data as Row[] | null, false);

  return result;
}
