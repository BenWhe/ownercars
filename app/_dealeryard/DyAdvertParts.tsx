"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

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

export function DyMessageForm({ advertId, dealer }: { advertId: string; dealer: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return setNotice("Write a message first.");
    setBusy(true);
    setNotice("");
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ advertId, body: text.trim() }),
      });
      const result = await res.json();
      if (res.ok) return router.push(`/messages/${result.threadId}`);
      setNotice(result.error || "We couldn't send your message. Please try again.");
    } catch {
      setNotice("We couldn't send your message. Please try again.");
    }
    setBusy(false);
  }

  return (
    <form className="dy-message" onSubmit={send}>
      <label htmlFor="dealer-message">Message {dealer}</label>
      <textarea id="dealer-message" rows={4} value={text} onChange={(e) => setText(e.target.value)} />
      {notice && <p role="alert">{notice}</p>}
      <button className="mk-btn mk-btn-secondary" disabled={busy}>{busy ? "Sending…" : "Send message"}</button>
    </form>
  );
}
