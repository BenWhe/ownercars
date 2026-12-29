import { NextRequest, NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin/session";
import { createAdminClient } from "@/lib/messages/send";
import { DEALER_TRANSITIONS, type DealerStatus } from "@/lib/dealers/rules";
import { sendDealerDecisionEmail, type DealerDecision } from "@/lib/dealers/emails";
import { ADVERT_STATUS } from "@/lib/adverts/lifecycle";

// POST /api/admin/dealers { action, userId, note? }  (signed-in admin only)
//
//   approve    pending   → approved   (dealer can list)
//   reject     pending   → rejected   (note is emailed as the reason)
//   suspend    approved  → suspended  (all their DealerYard cars are paused)
//   reinstate  suspended → approved   (cars stay paused; the dealer republishes)
//
// Each decision is emailed to the dealer from DealerYard.

const DECISION_EMAIL: Record<string, DealerDecision> = {
  approve: "approved",
  reject: "rejected",
  suspend: "suspended",
  reinstate: "reinstated",
};

export async function POST(req: NextRequest) {
  const adminUser = await getAdminUser();
  if (!adminUser) return NextResponse.json({ error: "Not authorised." }, { status: 403 });

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Server configuration error." }, { status: 500 });

  let body: { action?: string; userId?: string; note?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const action = body.action ?? "";
  const transition = DEALER_TRANSITIONS[action];
  if (!transition) return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  if (!body.userId) return NextResponse.json({ error: "userId is required." }, { status: 400 });

  const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";
  if ((action === "reject" || action === "suspend") && !note) {
    return NextResponse.json({ error: "Please give a reason. It's included in the email to the dealer." }, { status: 400 });
  }

  const now = new Date().toISOString();
  // Only move from an allowed status, so two clicks or two admins can't
  // apply a decision twice.
  const { data: updated, error } = await admin
    .from("dealer_profiles")
    .update({
      status: transition.to,
      status_note: note || null,
      reviewed_at: now,
      reviewed_by: adminUser.id,
      updated_at: now,
    })
    .eq("user_id", body.userId)
    .in("status", transition.from as DealerStatus[])
    .select("user_id, trading_name");

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!updated?.length) {
    return NextResponse.json({ error: "That application has already been decided. Refresh the page." }, { status: 409 });
  }

  if (action === "suspend") {
    // A suspended dealer's cars come down straight away.
    // site-scope: explicit — pauses this dealer's DealerYard adverts only.
    const { error: pauseError } = await admin
      .from("adverts")
      .update({ status: ADVERT_STATUS.PAUSED })
      .eq("seller_id", body.userId)
      .eq("site", "dealeryard")
      .eq("status", ADVERT_STATUS.PUBLISHED);
    if (pauseError) console.error("Pausing suspended dealer's adverts failed:", pauseError);
  }

  let emailed = true;
  try {
    const { data } = await admin.auth.admin.getUserById(body.userId);
    const email = data?.user?.email;
    const meta = (data?.user?.user_metadata ?? {}) as Record<string, unknown>;
    const firstName =
      (typeof meta.first_name === "string" && meta.first_name) ||
      (typeof meta.full_name === "string" ? meta.full_name.split(" ")[0] : null) ||
      null;
    if (!email) throw new Error("No email on file");
    await sendDealerDecisionEmail(email, firstName, updated[0].trading_name, DECISION_EMAIL[action], note || null);
  } catch (err) {
    emailed = false;
    console.error("Dealer decision email failed:", err);
  }

  return NextResponse.json({ ok: true, status: transition.to, emailed });
}
