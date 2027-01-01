"use client";

import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { ABOUT_MAX, COLOURS, colourHex, HOURS_MAX, LOGO_MAX_BYTES, type Colour, type ForecourtInput } from "@/lib/forecourt/rules";

/** Shrinks a logo to at most 800 pixels, keeping a see-through background. */
async function prepareLogo(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 800 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("no image");
  return blob;
}

type Notice = { text: string; bad?: boolean } | null;

export default function ForecourtForm({ name, url, initial, initialLogo }: { name: string; url: string; initial: ForecourtInput; initialLogo: string | null }) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [logo, setLogo] = useState(initialLogo);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const [logoNotice, setLogoNotice] = useState<Notice>(null);
  const [copied, setCopied] = useState(false);
  const qr = useRef<HTMLCanvasElement>(null);
  const shortUrl = url.replace(/^https?:\/\/(www\.)?/, "");

  const set = (key: keyof ForecourtInput, value: string) => {
    setForm({ ...form, [key]: value });
    setNotice(null);
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy("save");
    setNotice(null);
    const res = await fetch("/api/forecourt", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) }).catch(() => null);
    const result = await res?.json().catch(() => null);
    setNotice(res?.ok ? { text: "Saved. Your page is up to date." } : { text: result?.error ?? "We couldn't save that. Check your connection and try again.", bad: true });
    setBusy("");
    router.refresh();
  }

  async function changeLogo(file: File | null) {
    setBusy("logo");
    setLogoNotice(null);
    try {
      let body: FormData | undefined;
      if (file) {
        const small = await prepareLogo(file).catch(() => null);
        if (!small || small.size > LOGO_MAX_BYTES) {
          setLogoNotice({ text: small ? "That logo is too detailed. Try a simpler or smaller one." : "We couldn't read that image. Please use a PNG, JPEG or WebP.", bad: true });
          return setBusy("");
        }
        body = new FormData();
        body.append("logo", small, "logo.png");
      }
      const res = await fetch("/api/forecourt", { method: file ? "POST" : "DELETE", body });
      const result = await res.json();
      if (res.ok) {
        setLogo(result.logo ?? null);
        setLogoNotice({ text: file ? "Logo added." : "Logo removed. Your page shows your name instead." });
      } else setLogoNotice({ text: result.error, bad: true });
    } catch {
      setLogoNotice({ text: "We couldn't save that. Check your connection and try again.", bad: true });
    }
    setBusy("");
  }

  function download() {
    const a = document.createElement("a");
    a.href = qr.current!.toDataURL("image/png");
    a.download = `${url.split("/").pop()}-qr-code.png`;
    a.click();
  }

  return (
    <>
      <section className="ca-card">
        <h2>Share your page</h2>
        <p className="ca-card-sub">Put it on your Facebook page, emails, business cards and forecourt. This address won&apos;t change.</p>
        <div className="dy-share">
          <div>
            <p className="dy-share-url">{shortUrl}</p>
            <div className="dy-actions">
              <button
                type="button"
                className="mk-btn mk-btn-primary"
                onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true), () => setCopied(false))}
              >
                {copied ? "Copied" : "Copy link"}
              </button>
              <button type="button" className="mk-btn mk-btn-secondary" onClick={download}>Download QR code</button>
              <button type="button" className="mk-btn mk-btn-secondary" onClick={() => window.print()}>Print a poster</button>
            </div>
          </div>
          <QRCodeSVG value={url} size={148} level="M" role="img" aria-label="QR code for your page" />
          <QRCodeCanvas ref={qr} value={url} size={1200} level="M" marginSize={4} hidden />
        </div>
      </section>

      <section className="ca-card">
        <h2>Your logo</h2>
        <p className="ca-card-sub">Shown at the top of your page on white. A PNG with a see-through background looks best.</p>
        <div className="dy-logo-row">
          <div className="dy-logo-box" style={{ color: colourHex(form.colour) }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the dealer's own upload */}
            {logo ? <img src={logo} alt="Your logo" /> : name}
          </div>
          <div className="dy-actions">
            <label className="mk-btn mk-btn-secondary dy-file">
              {busy === "logo" ? "Working…" : logo ? "Change logo" : "Add a logo"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={!!busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) changeLogo(file);
                }}
              />
            </label>
            {logo && <button type="button" className="mk-btn mk-btn-secondary" disabled={!!busy} onClick={() => changeLogo(null)}>Remove</button>}
          </div>
        </div>
        <p role={logoNotice?.bad ? "alert" : "status"} className={logoNotice?.bad ? "ca-field-error" : undefined}>{logoNotice?.text}</p>
      </section>

      <form className="ca-card dy-fc-form" onSubmit={save}>
        <h2>Colour and wording</h2>
        <fieldset>
          <legend>Your colour</legend>
          <div className="dy-colours">
            {(Object.keys(COLOURS) as Colour[]).map((key) => (
              <label key={key}>
                <input type="radio" name="colour" value={key} checked={form.colour === key} onChange={() => set("colour", key)} />
                <span style={{ background: COLOURS[key].hex }} aria-hidden="true" />
                {COLOURS[key].label}
              </label>
            ))}
          </div>
        </fieldset>
        <label htmlFor="fc-about">About your dealership</label>
        <textarea id="fc-about" rows={5} maxLength={ABOUT_MAX} value={form.about} onChange={(e) => set("about", e.target.value)} placeholder="How long you've been trading, what you specialise in, and what comes with every car." />
        <label htmlFor="fc-hours">Opening hours</label>
        <textarea id="fc-hours" rows={3} maxLength={HOURS_MAX} value={form.hours} onChange={(e) => set("hours", e.target.value)} placeholder={"Monday to Friday, 9am to 5.30pm\nSaturday, 9am to 4pm"} />
        <div className="dy-save">
          <button className="mk-btn mk-btn-primary" disabled={!!busy}>{busy === "save" ? "Saving…" : "Save"}</button>
          <p role={notice?.bad ? "alert" : "status"}>{notice?.text}</p>
        </div>
      </form>

      <div className="dy-poster" aria-hidden="true">
        <p>{name}</p>
        <strong>See all our cars</strong>
        <QRCodeSVG value={url} size={420} level="M" />
        <p>{shortUrl}</p>
      </div>
    </>
  );
}
