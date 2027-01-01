import "server-only";

import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/messages/send";
import { lookupVehicle, MotNotFoundError } from "@/lib/mot/client";
import { readMotRecord, sameMake, type MotHistory } from "@/lib/mot/record";
import { SITE_ID } from "@/lib/site/config";

// DVSA's record, kept for a day so a busy advert doesn't ask every time.
const record = unstable_cache(
  async (registration: string) => {
    try {
      const found = await lookupVehicle(registration);
      return { make: String(found?.make ?? ""), history: readMotRecord(found) };
    } catch (err) {
      if (err instanceof MotNotFoundError) return null;
      throw err; // not kept, so the next visitor tries again
    }
  },
  ["mot-history-v1"],
  { revalidate: 86_400 }
);

/**
 * A live dealer car's MOT history, or null if DVSA has none or can't be
 * reached. Also null if DVSA's make differs: a mistyped registration must not
 * put another car's history on the advert. The registration stays on the server.
 */
export async function getMotHistory(advertId: string): Promise<MotHistory | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin
    .from("adverts")
    .select("registration, make")
    .eq("site", SITE_ID)
    .eq("id", advertId)
    .eq("status", "published")
    .maybeSingle();
  if (!data?.registration) return null;
  try {
    const found = await record(data.registration);
    return found && sameMake(found.make, data.make ?? "") ? found.history : null;
  } catch (err) {
    console.error("MOT history unavailable:", err instanceof Error ? err.message : err);
    return null;
  }
}
