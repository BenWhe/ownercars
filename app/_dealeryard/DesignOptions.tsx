"use client";

// TEMPORARY, PREVIEW ONLY. Lets Ben compare the two heading fonts and the two
// banner photos on any page. The layout only renders it on Vercel previews.
// Delete this file, the "Option B" font and the second photo once he's chosen.

import { useEffect, useState } from "react";

const CHOICES = {
  heading: [
    { value: "a", label: "Font A" },
    { value: "b", label: "Font B" },
  ],
  photo: [
    { value: "yard", label: "Photo 1" },
    { value: "dusk", label: "Photo 2" },
  ],
} as const;

type Key = keyof typeof CHOICES;

export default function DesignOptions() {
  const [chosen, setChosen] = useState<Record<Key, string>>({ heading: "a", photo: "yard" });

  function apply(key: Key, value: string) {
    document.documentElement.dataset[key] = value;
    setChosen((c) => ({ ...c, [key]: value }));
    try {
      window.localStorage.setItem(`dy-option-${key}`, value);
    } catch {
      // Private browsing: the choice just isn't remembered.
    }
  }

  useEffect(() => {
    // A link can carry the choice (?heading=b&photo=dusk); otherwise the last one is kept.
    const params = new URLSearchParams(window.location.search);
    const timer = window.setTimeout(() => {
      (Object.keys(CHOICES) as Key[]).forEach((key) => {
        let value = params.get(key);
        try {
          value ??= window.localStorage.getItem(`dy-option-${key}`);
        } catch {
          // As above.
        }
        if (CHOICES[key].some((c) => c.value === value)) apply(key, value as string);
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="dy-options" role="region" aria-label="Design options (preview only)">
      {(Object.keys(CHOICES) as Key[]).map((key) => (
        <div key={key}>
          {CHOICES[key].map((c) => (
            <button key={c.value} type="button" aria-pressed={chosen[key] === c.value} onClick={() => apply(key, c.value)}>
              {c.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
