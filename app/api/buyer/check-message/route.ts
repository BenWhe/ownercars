import { NextRequest, NextResponse } from "next/server";
import { messageProblem } from "@/lib/buyers/signupMessage";
import { BUYER_ACCOUNTS_OPEN } from "@/lib/dealers/rules";
import { SITE_ID } from "@/lib/site/config";

// POST /api/buyer/check-message { body } (DealerYard only)
//
// Tells someone about a problem with their message before they fill in the
// sign-up form. It's checked again at sign-up and when it's sent.
export async function POST(req: NextRequest) {
  if (SITE_ID !== "dealeryard" || !BUYER_ACCOUNTS_OPEN) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { body } = (await req.json().catch(() => null)) ?? {};
  const error = messageProblem(typeof body === "string" ? body.trim() : "");
  return error ? NextResponse.json({ error }, { status: 422 }) : NextResponse.json({ ok: true });
}
