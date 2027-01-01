"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

export function DyGallery({ photos, title }: { photos: string[]; title: string }) {
  const [shown, setShown] = useState(0);
  if (!photos.length) return <div className="dy-gallery-main"><p className="dy-no-photo">No photo yet</p></div>;
  const go = (step: number) => setShown((shown + step + photos.length) % photos.length);
  return (
    <div className="dy-gallery">
      <div className="dy-gallery-main">
        <img src={photos[shown]} alt={`${title}, photo ${shown + 1} of ${photos.length}`} fetchPriority="high" />
        {photos.length > 1 && (
          <>
            <button type="button" className="dy-gallery-step" aria-label="Previous photo" onClick={() => go(-1)}>‹</button>
            <button type="button" className="dy-gallery-step is-next" aria-label="Next photo" onClick={() => go(1)}>›</button>
          </>
        )}
      </div>
      {photos.length > 1 && (
        <ul className="dy-gallery-thumbs">
          {photos.map((src, i) => (
            <li key={src}>
              <button type="button" aria-label={`Show photo ${i + 1}`} aria-current={i === shown} onClick={() => setShown(i)}>
                <img src={src} alt="" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// What the buyer has written is kept in their browser while they sign up or
// sign in, so they don't have to write it twice.
const draftKey = (advertId: string) => `dealeryard-draft-${advertId}`;
function keepDraft(advertId: string, text: string) {
  try {
    if (text.trim()) localStorage.setItem(draftKey(advertId), text);
    else localStorage.removeItem(draftKey(advertId));
  } catch {
    // Storage can be switched off; the message just isn't kept.
  }
}

export function DyMessageForm({
  advertId,
  dealer,
  signedIn,
  justConfirmed,
}: {
  advertId: string;
  dealer: string;
  signedIn: boolean;
  justConfirmed: boolean;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [notice, setNotice] = useState<{ text: string; account?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const back = encodeURIComponent(`/advert/${advertId}#message`);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const kept = localStorage.getItem(draftKey(advertId));
        if (kept) setText((now) => now || kept);
      } catch {
        // No storage, no draft.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [advertId]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return setNotice({ text: "Write a message first." });
    if (!signedIn) return router.push(`/create-buyer-account?next=${back}`);
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ advertId, body: text.trim() }),
      });
      const result = await res.json();
      if (res.ok) {
        keepDraft(advertId, "");
        return router.push(`/messages/${result.threadId}`);
      }
      if (res.status === 401) return router.push(`/login?next=${back}`);
      setNotice({
        text: result.error || "We couldn't send your message. Please try again.",
        account: result.code === "POSTCODE_REQUIRED" || result.code === "PROFILE_INCOMPLETE",
      });
    } catch {
      setNotice({ text: "We couldn't send your message. Please try again." });
    }
    setBusy(false);
  }

  return (
    <form className="dy-message" id="message" onSubmit={send}>
      {justConfirmed && <p className="dy-confirmed" role="status">Your email is confirmed. You can send your message now.</p>}
      <label htmlFor="dealer-message">Message {dealer}</label>
      <textarea
        id="dealer-message"
        rows={4}
        maxLength={5000}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          keepDraft(advertId, e.target.value);
          setNotice(null);
        }}
      />
      {notice && (
        <p role="alert">
          {notice.text} {notice.account && <Link href="/account">Go to your account</Link>}
        </p>
      )}
      <button className="mk-btn mk-btn-secondary" disabled={busy}>
        {busy ? "Sending…" : signedIn ? "Send message" : "Continue"}
      </button>
      {!signedIn && (
        <p className="dy-message-help">
          You&apos;ll need a free account to send it. Already have one? <Link href={`/login?next=${back}`}>Sign in</Link>
        </p>
      )}
    </form>
  );
}
