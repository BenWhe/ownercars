"use client";

import Link from "next/link";
import { useState } from "react";
import PhotoUploader from "@/app/components/PhotoUploader";
import type { Photo } from "@/lib/stock/list";
import { MAX_PHOTOS, type CarInput } from "@/lib/stock/rules";
import CarForm from "./CarForm";

const SAYS: Record<string, string> = {
  draft: "This car is a draft. Buyers can't see it yet.",
  published: "This car is live.",
  paused: "This car is paused. Buyers can't see it.",
  sold: "This car is marked as sold. Buyers can't see it.",
};

/** One car's photos and details, and the button that puts it on sale. */
export default function CarEditor({
  id,
  car,
  initial,
  initialStatus,
}: {
  id: string;
  car: CarInput;
  initial: Photo[];
  initialStatus: string;
}) {
  const [unsaved, setUnsaved] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>(initial);
  const [status, setStatus] = useState(initialStatus);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function call(path: string, method: string, body: unknown) {
    setBusy(true);
    setNotice("");
    try {
      const res = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      return result;
    } catch (err) {
      setNotice((err instanceof Error && err.message) || "Something went wrong. Please try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function act(action: "publish" | "pause") {
    const result = await call("/api/stock/actions", "POST", { action, ids: [id] });
    if (!result) return;
    if (result.done) setStatus(action === "publish" ? "published" : "paused");
    else setNotice(result.message);
  }

  async function makeMain(index: number) {
    const result = await call(`/api/stock/${id}/photos`, "PUT", { first: photos[index].id });
    if (result) setPhotos(result.photos);
  }

  const live = status === "published";
  // Shown above the photos and again below the form, so "Changes saved" is
  // never mistaken for "on sale".
  const goLive = (
    <section className="dy-golive">
      <p>
        {SAYS[status]}
        {!live && !photos.length && " Add at least one photo to publish it."}
        {unsaved && (live ? " Save your changes to update the advert." : " Save your changes before you publish.")}
      </p>
      <div className="dy-actions">
        {live ? (
          <>
            <Link className="mk-btn mk-btn-primary" href={`/advert/${id}`}>View advert</Link>
            <button type="button" className="mk-btn mk-btn-secondary" disabled={busy} onClick={() => act("pause")}>Pause</button>
          </>
        ) : (
          <button type="button" className="mk-btn mk-btn-primary" disabled={busy || unsaved || !photos.length} onClick={() => act("publish")}>
            Publish
          </button>
        )}
      </div>
      <p role="alert" hidden={!notice}>{notice}</p>
    </section>
  );

  return (
    <>
      {goLive}

      <section className="ca-card" id="photos">
        <h2>Photos</h2>
        <p className="ca-card-sub">Up to {MAX_PHOTOS}. The first is the main one buyers see.</p>
        <PhotoUploader
          advertId={id}
          photos={photos}
          onPhotosChange={setPhotos}
          maxPhotos={MAX_PHOTOS}
          showPlateTip={false}
          onMovePhoto={makeMain}
        />
      </section>

      <CarForm id={id} initial={car} onUnsaved={setUnsaved} />
      <div className="dy-golive-end">{goLive}</div>
    </>
  );
}
