"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// Decisions on a dealer application. Reject and suspend need a reason,
// which is emailed to the dealer, so they open a small reason box first.

type Props = { userId: string; status: string; tradingName: string };

const LABELS: Record<string, string> = {
  approved: "Approved. The dealer has been emailed.",
  rejected: "Rejected. The dealer has been emailed.",
  suspended: "Suspended and cars paused. The dealer has been emailed.",
};

export default function DealerButtons({ userId, status, tradingName }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [asking, setAsking] = useState<"reject" | "suspend" | null>(null);
  const [note, setNote] = useState("");
  // Once decided, hide the buttons until the page refreshes with the new status.
  const [decided, setDecided] = useState(false);

  async function act(action: string, reason = "") {
    setBusy(true);
    setResult(null);
    const res = await fetch("/api/admin/dealers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, userId, note: reason }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setResult(data.error ?? "Something went wrong.");
      return;
    }
    const label = action === "reinstate" ? "Reinstated. The dealer has been emailed." : LABELS[data.status] ?? "Done.";
    setResult(data.emailed === false ? `${label.split(".")[0]}. The email to the dealer failed; contact them directly.` : label);
    setAsking(null);
    setNote("");
    setDecided(true);
    router.refresh();
  }

  if (asking) {
    return (
      <div className="sec-actions sec-actions--stack">
        <label className="sec-reason">
          {asking === "reject" ? `Why isn't ${tradingName} being approved?` : `Why is ${tradingName} being suspended?`}
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="This is included in the email to the dealer."
          />
        </label>
        <div className="sec-actions">
          <button className="sec-btn danger" disabled={busy || !note.trim()} onClick={() => act(asking, note)}>
            {asking === "reject" ? "Reject and email dealer" : "Suspend, pause cars and email dealer"}
          </button>
          <button className="sec-btn" disabled={busy} onClick={() => { setAsking(null); setNote(""); }}>
            Cancel
          </button>
        </div>
        {result && <span className="sec-result">{result}</span>}
      </div>
    );
  }

  if (decided) {
    return <div className="sec-actions">{result && <span className="sec-result">{result}</span>}</div>;
  }

  return (
    <div className="sec-actions">
      {status === "pending" && (
        <>
          <button className="sec-btn approve" disabled={busy} onClick={() => act("approve")}>
            Approve and email dealer
          </button>
          <button className="sec-btn danger" disabled={busy} onClick={() => setAsking("reject")}>
            Reject…
          </button>
        </>
      )}
      {status === "approved" && (
        <button className="sec-btn danger" disabled={busy} onClick={() => setAsking("suspend")}>
          Suspend…
        </button>
      )}
      {status === "suspended" && (
        <button className="sec-btn" disabled={busy} onClick={() => act("reinstate")}>
          Reinstate
        </button>
      )}
      {result && <span className="sec-result">{result}</span>}
    </div>
  );
}
