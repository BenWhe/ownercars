// What a buyer has written to a dealer, kept in their browser while they sign
// up or sign in. Also held in memory, for browsers with storage switched off.

const memory = new Map<string, string>();
const key = (advertId: string) => `dealeryard-draft-${advertId}`;

export function keepDraft(advertId: string, text: string) {
  const kept = text.trim() ? text : "";
  memory.set(advertId, kept);
  try {
    if (kept) localStorage.setItem(key(advertId), kept);
    else localStorage.removeItem(key(advertId));
  } catch {
    // Memory still has it until the page is closed.
  }
}

export function readDraft(advertId: string): string {
  try {
    return localStorage.getItem(key(advertId)) ?? memory.get(advertId) ?? "";
  } catch {
    return memory.get(advertId) ?? "";
  }
}
