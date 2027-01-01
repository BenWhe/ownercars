"use client";

import Link from "next/link";
import { useState } from "react";
import PhotoUploader from "@/app/components/PhotoUploader";
import type { Photo } from "@/lib/stock/list";
import { MAX_PHOTOS, type CarInput } from "@/lib/stock/rules";
import CarForm from "./CarForm";

const SAYS: Record<string, string> = {
  draft: "This car is a draft. Add photos, check the details, then publish it.",
  published: "This car is live.",
  paused: "This car is paused. Buyers can't see it.",
  sold: "This car is marked as sold. Buyers can't see it.",
};

/** One car's photos and details. Publish, in the form, saves and goes live in one step. */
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
    if (!result) return false;
    if (result.done) setStatus(action === "publish" ? "published" : "paused");
    else setNotice(result.message);
    return !!result.done;
  }

  async function makeMain(index: number) {
    const result = await call(`/api/stock/${id}/photos`, "PUT", { first: photos[index].id });
    if (result) setPhotos(result.photos);
  }

  // Called by the form once the details are saved.
  async function publish() {
    if (await act("publish")) window.scrollTo({ top: 0 });
  }

  const live = status === "published";
  return (
    <>
      <section className="dy-golive">
        <p role="status">{SAYS[status]}</p>
        {live && (
          <div className="dy-actions">
            <Link className="mk-btn mk-btn-primary" href={`/advert/${id}`}>View advert</Link>
            <button type="button" className="mk-btn mk-btn-secondary" disabled={busy} onClick={() => act("pause")}>Pause</button>
          </div>
        )}
        <p role="alert" hidden={!notice}>{notice}</p>
      </section>

      <section className="ca-card" id="photos">
        <h2>Photos</h2>
        <p className="ca-card-sub">Up to {MAX_PHOTOS}. The first is the main one buyers see. Photos save as you add them.</p>
        <PhotoUploader
          advertId={id}
          photos={photos}
          onPhotosChange={setPhotos}
          maxPhotos={MAX_PHOTOS}
          showPlateTip={false}
          onMovePhoto={makeMain}
        />
      </section>

      <CarForm id={id} initial={car} live={live} hasPhotos={photos.length > 0} onPublish={publish} />
    </>
  );
}
