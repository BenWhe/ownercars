"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { keepDraft, readDraft } from "@/lib/buyers/draft";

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

export function DyMessageForm({
  advertId,
  dealer,
  signedIn,
  justConfirmed,
  unsent,
}: {
  advertId: string;
  dealer: string;
  signedIn: boolean;
  justConfirmed: boolean;
  /** A message saved at sign-up that couldn't be sent. */
  unsent: string;
}) {
  const router = useRouter();
  const [text, setText] = useState(unsent);
  const [notice, setNotice] = useState<{ text: string; account?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const back = encodeURIComponent(`/advert/${advertId}#message`);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setText((now) => now || readDraft(advertId));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [advertId]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return setNotice({ text: "Write a message first." });
    setBusy(true);
    setNotice(null);
    if (!signedIn) {
      // Say so now if it can't be sent, not after they've filled in the form.
      const check = await fetch("/api/buyer/check-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      }).catch(() => null);
      const problem = check?.status === 422 ? (await check.json()).error : null;
      if (!problem) return router.push(`/create-buyer-account?next=${back}`);
      setNotice({ text: problem });
      return setBusy(false);
    }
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
      {justConfirmed && (
        <p className="dy-confirmed" role="status">
          {unsent
            ? "Your email is confirmed, but your message hasn't been sent. Please press Send message to try again."
            : "Your email is confirmed. You can send your message now."}
        </p>
      )}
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
        {busy ? (signedIn ? "Sending…" : "Checking…") : signedIn ? "Send message" : "Continue"}
      </button>
      {!signedIn && (
        <p className="dy-message-help">
          You&apos;ll need a free account to send it. Already have one? <Link href={`/login?next=${back}`}>Sign in</Link>
        </p>
      )}
    </form>
  );
}
