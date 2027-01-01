import { NextRequest, NextResponse } from "next/server";
import { nextConfirmationDueDate } from "@/lib/adverts/lifecycle";
import { ensureForecourt } from "@/lib/forecourt/load";
import { SITE, SITE_ID } from "@/lib/site/config";
import { sendStockPublishedNotice } from "@/lib/stock/emails";
import { listStock } from "@/lib/stock/list";
import { requireDealer, UUID } from "@/lib/stock/dealer";
import { ACTION_FROM, isStockAction, planAction, resultMessage } from "@/lib/stock/rules";

// POST /api/stock/actions { action, ids }
//
// Publish, pause, mark sold, delete or confirm one car or many. Cars that
// can't be changed are left alone and the reply says why.

const NOT_ASKED = {
  availability_confirmation_token: null,
  availability_check_sent_at: null,
  availability_reminder_due_at: null,
  availability_reminder_sent_at: null,
  availability_pause_due_at: null,
};

export async function POST(req: NextRequest) {
  const access = await requireDealer();
  if (!access.ok) return access.response;
  const { admin, user, dealer } = access;

  let body: { action?: unknown; ids?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const action = body?.action;
  const ids = Array.isArray(body?.ids) ? [...new Set(body.ids.filter((v): v is string => typeof v === "string" && UUID.test(v)))] : [];
  if (!isStockAction(action) || !ids.length || ids.length > 300) {
    return NextResponse.json({ error: "Choose at least one car." }, { status: 400 });
  }

  // The dealer's own cars only, whatever ids were sent.
  const { data: found, error: findError } = await admin
    .from("adverts")
    .select("id, status, published_at, advert_photos(id)")
    .eq("site", SITE_ID)
    .eq("seller_id", user.id)
    .in("id", ids);
  const { count: live, error: liveError } = await admin
    .from("adverts")
    .select("id", { count: "exact", head: true })
    .eq("site", SITE_ID)
    .eq("seller_id", user.id)
    .eq("status", "published");

  const withMessages = new Map<string, number>();
  let messagesError = null;
  if (action === "delete" && found?.length) {
    // One count each: a single query would stop at the database's row limit
    // and could miss a car that has messages.
    const counts = await Promise.all(
      found.map((c) => admin.from("messages").select("id", { count: "exact", head: true }).eq("advert_id", c.id))
    );
    counts.forEach((r, i) => {
      if (r.error || r.count === null) messagesError = r.error ?? new Error("no count");
      else withMessages.set(found[i].id, r.count);
    });
  }
  if (findError || liveError || live === null || messagesError) {
    return NextResponse.json({ error: "We couldn't check your stock. Please try again." }, { status: 500 });
  }

  const order = new Map(ids.map((id, i) => [id, i]));
  const rows = (found ?? [])
    .sort((a, b) => order.get(a.id)! - order.get(b.id)!)
    .map((c) => ({ id: c.id, status: c.status, photos: c.advert_photos?.length ?? 0, messages: withMessages.get(c.id) ?? 0 }));
  const { apply, skipped } = planAction(action, rows, live);

  let done = 0;
  if (apply.length) {
    const now = new Date();
    const nowIso = now.toISOString();
    const from = [...ACTION_FROM[action]];
    const change = async (chosen: string[], update: Record<string, unknown>) => {
      if (!chosen.length) return true;
      const { data, error } = await admin
        .from("adverts")
        .update({ ...update, updated_at: nowIso })
        .eq("site", SITE_ID)
        .eq("seller_id", user.id)
        .in("id", chosen)
        .in("status", from)
        .select("id");
      if (error) console.error(`Stock ${action} failed:`, error.message);
      done += data?.length ?? 0;
      return !error;
    };

    let ok = true;
    if (action === "publish") {
      const live = {
        ...NOT_ASKED,
        status: "published",
        payment_status: "paid", // as a free OwnerCars listing records it
        paused_at: null,
        sold_at: null,
        last_availability_confirmed_at: nowIso,
        next_availability_check_at: nextConfirmationDueDate(now),
      };
      // Pausing and publishing again doesn't make an old advert look new.
      const isNew = new Set((found ?? []).filter((c) => !c.published_at).map((c) => c.id));
      ok = await change(apply.filter((id) => isNew.has(id)), { ...live, published_at: nowIso });
      ok = (await change(apply.filter((id) => !isNew.has(id)), live)) && ok;
      if (done) {
        await ensureForecourt(admin, user.id, dealer.trading_name);
        await sendStockPublishedNotice(dealer.trading_name, done);
      }
    } else if (action === "pause") {
      ok = await change(apply, { ...NOT_ASKED, status: "paused", paused_at: nowIso });
    } else if (action === "sold") {
      ok = await change(apply, { ...NOT_ASKED, status: "sold", sold_at: nowIso, next_availability_check_at: null });
    } else if (action === "confirm") {
      ok = await change(apply, {
        ...NOT_ASKED,
        last_availability_confirmed_at: nowIso,
        next_availability_check_at: nextConfirmationDueDate(now),
      });
    } else {
      const { error: photoError } = await admin.from("advert_photos").delete().in("advert_id", apply);
      const { data, error } = photoError
        ? { data: null, error: photoError }
        : await admin
            .from("adverts")
            .delete()
            .eq("site", SITE_ID)
            .eq("seller_id", user.id)
            .in("id", apply)
            .in("status", from)
            .select("id");
      if (error) console.error("Stock delete failed:", error.message);
      ok = !error;
      done = data?.length ?? 0;
      // Then the picture files. If this fails the cars are still gone.
      for (const car of data ?? []) {
        try {
          const bucket = admin.storage.from("advert-photos");
          const { data: files } = await bucket.list(car.id);
          if (files?.length) await bucket.remove(files.map((f) => `${car.id}/${f.name}`));
        } catch (err) {
          console.error("Deleting photo files failed:", err);
        }
      }
    }
    if (!ok) {
      return NextResponse.json({ error: "Something went wrong part-way. Refresh the page to see your stock." }, { status: 500 });
    }
  }

  return NextResponse.json({
    message: resultMessage(action, done, skipped, SITE.contactEmail),
    done,
    cars: await listStock(admin, user.id),
  });
}
