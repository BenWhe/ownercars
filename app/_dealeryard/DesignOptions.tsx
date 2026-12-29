"use client";

// TEMPORARY, PREVIEW ONLY. Lets Ben compare banner photos on the real page.
// The layout only renders it on Vercel previews. Delete this file and the
// photos he doesn't pick once he's chosen.

import { useEffect, useState } from "react";

const PHOTOS = ["stock", "glass", "warm", "above"] as const;
const KEY = "dy-option-photo-v2";

export default function DesignOptions() {
  const [chosen, setChosen] = useState<string>(PHOTOS[0]);

  function apply(value: string) {
    document.documentElement.dataset.photo = value;
    setChosen(value);
    try {
      window.localStorage.setItem(KEY, value);
    } catch {
      // Private browsing: the choice just isn't remembered.
    }
  }

  useEffect(() => {
    // A link can carry the choice (?photo=2); otherwise the last one is kept.
    const timer = window.setTimeout(() => {
      const asked = Number(new URLSearchParams(window.location.search).get("photo"));
      let value: string | null = PHOTOS[asked - 1] ?? null;
      try {
        value ??= window.localStorage.getItem(KEY);
      } catch {
        // As above.
      }
      if (PHOTOS.some((p) => p === value)) apply(value as string);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="dy-options" role="region" aria-label="Photo options (preview only)">
      <span>Photo</span>
      {PHOTOS.map((name, i) => (
        <button key={name} type="button" aria-label={`Photo ${i + 1}`} aria-pressed={chosen === name} onClick={() => apply(name)}>
          {i + 1}
        </button>
      ))}
    </div>
  );
}
