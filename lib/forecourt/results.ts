import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { sendDealerYardEmail } from "@/lib/dealers/emails";
import { SITE, SITE_ID } from "@/lib/site/config";

// What DealerYard has done for a dealer: views, calls and messages. Calls are
// presses of the Call button; someone who dials the number by hand isn't counted.

export type CarResult = { id: string; title: string; live: boolean; views: number; calls: number; messages: number };
export type Results = { page: number; views: number; calls: number; messages: number; cars: CarResult[] };

const day = (d: Date) => d.toISOString().slice(0, 10);

/** Every row of a query, past the database's limit of 1,000 a time. */
async function all<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) return rows;
  }
}

/** One dealer's results from `from` up to, but not including, `to`. */
export async function dealerResults(admin: SupabaseClient, userId: string, from: Date, to: Date): Promise<Results> {
  const [cars, counts, messages] = await Promise.all([
    all<{ id: string; title: string | null; status: string }>((a, b) =>
      admin.from("adverts").select("id, title, status").eq("site", SITE_ID).eq("seller_id", userId).order("id").range(a, b)
    ),
    all<{ subject: string; kind: string; n: number }>((a, b) =>
      admin
        .from("dealer_counts")
        .select("subject, kind, n")
        .eq("seller_id", userId)
        .gte("day", day(from))
        .lt("day", day(to))
        .order("subject").order("kind").order("day")
        .range(a, b)
    ),
    all<{ advert_id: string; sender_id: string }>((a, b) =>
      admin
        .from("messages")
        .select("advert_id, sender_id")
        .eq("recipient_id", userId)
        .eq("status", "delivered")
        .gte("created_at", from.toISOString())
        .lt("created_at", to.toISOString())
        .order("id")
        .range(a, b)
    ),
  ]);

  const byId = new Map<string, CarResult>(
    cars.map((c) => [c.id, { id: c.id, title: c.title || "Untitled car", live: c.status === "published", views: 0, calls: 0, messages: 0 }])
  );
  let page = 0;
  let pageCalls = 0; // from the number on their own page, so not about one car
  for (const { subject, kind, n } of counts) {
    if (kind === "page") page += n;
    if (kind === "call" && subject === userId) pageCalls += n;
    const car = byId.get(subject);
    if (car && kind === "view") car.views += n;
    if (car && kind === "call") car.calls += n;
  }
  // One enquiry per person per car, however many messages they send.
  for (const key of new Set(messages.map((m) => `${m.advert_id} ${m.sender_id}`))) {
    const car = byId.get(key.split(" ")[0]);
    if (car) car.messages += 1;
  }

  const shown = [...byId.values()]
    .filter((c) => c.live || c.views || c.calls || c.messages)
    .sort((a, b) => b.messages + b.calls - (a.messages + a.calls) || b.views - a.views || a.title.localeCompare(b.title));
  const sum = (k: "views" | "calls" | "messages") => shown.reduce((t, c) => t + c[k], 0);
  return { page, views: sum("views"), calls: sum("calls") + pageCalls, messages: sum("messages"), cars: shown };
}

export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

/** On the 1st to the 7th, emails each dealer last month's results, once. Run daily. */
export async function sendMonthlyResults(admin: SupabaseClient, now = new Date()) {
  const result = { resultsSent: 0, errors: [] as string[] };
  if (now.getUTCDate() > 7) return result;
  const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const month = from.toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });

  const { data: due, error } = await admin
    .from("dealer_forecourts")
    .select("user_id")
    .or(`results_emailed_on.is.null,results_emailed_on.lt.${day(to)}`)
    .lt("created_at", to.toISOString())
    .limit(50);
  if (error) return { ...result, errors: [error.message] };

  for (const { user_id } of due ?? []) {
    try {
      // Claimed first, so two runs at once can't both send it.
      const { data: claimed } = await admin
        .from("dealer_forecourts")
        .update({ results_emailed_on: day(now) })
        .eq("user_id", user_id)
        .or(`results_emailed_on.is.null,results_emailed_on.lt.${day(to)}`)
        .select("user_id");
      if (!claimed?.length) continue;
      const { data: dealer } = await admin.from("dealer_profiles").select("trading_name, status").eq("user_id", user_id).maybeSingle();
      if (dealer?.status !== "approved") continue;
      const r = await dealerResults(admin, user_id, from, to);
      if (!r.cars.length) continue;
      const { data: account } = await admin.auth.admin.getUserById(user_id);
      if (!account.user?.email) continue;
      const top = r.cars.filter((c) => c.views || c.calls || c.messages).slice(0, 3);
      await sendDealerYardEmail({
        to: account.user.email,
        subject: `Your ${month} results on ${SITE.name}`,
        paragraphs: [
          `In ${month}, buyers looked at ${dealer.trading_name}'s cars ${count(r.views, "time")}, pressed Call ${count(r.calls, "time")} and sent ${count(r.messages, "enquiry", "enquiries")}.`,
          ...(top.length ? [`Most interest: ${top.map((c) => `${c.title} (${count(c.views, "view")})`).join(", ")}.`] : []),
        ],
        button: { href: `${SITE.url}/stock/results`, label: "See every car" },
      });
      result.resultsSent += 1;
    } catch (err) {
      result.errors.push(err instanceof Error ? err.message : String(err));
    }
  }
  return result;
}
