"use client";

import { useEffect, type ReactNode } from "react";

type Event = { kind: "view" | "call"; id: string } | { kind: "page" | "call"; slug: string };

/** Adds one to the dealer's totals. Nothing about the visitor is sent or kept. */
function count(event: Event) {
  fetch("/api/count", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(event),
    keepalive: true, // still sent when the phone app opens
  }).catch(() => {});
}

export function CountPage({ slug }: { slug: string }) {
  useEffect(() => count({ kind: "page", slug }), [slug]);
  return null;
}

export function CountView({ id }: { id: string }) {
  useEffect(() => count({ kind: "view", id }), [id]);
  return null;
}

/** A phone number that counts when it's pressed: for one car, or for the dealer's page. */
export function CallLink({
  phone,
  className,
  children,
  ...about
}: { phone: string; className?: string; children: ReactNode } & ({ id: string } | { slug: string })) {
  return (
    <a className={className} href={`tel:${phone}`} onClick={() => count({ kind: "call", ...about })}>
      {children}
    </a>
  );
}
