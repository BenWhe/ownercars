// DealerYard's line icons. One grid (40 × 40), one stroke, drawn from the
// trade: a windscreen price card, a number plate, a showroom. They sit beside
// a heading that says the same thing, so they're hidden from screen readers.

import type { ReactNode } from "react";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="dy-icon"
      viewBox="0 0 40 40"
      width="40"
      height="40"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** Windscreen price card showing £0. */
export function IconPrice() {
  return (
    <Icon>
      <path d="M4 25.5 9.4 12a3 3 0 0 1 2.8-1.9h15.6a3 3 0 0 1 2.8 1.9L36 25.5" />
      <path d="M2.5 25.5h35" />
      <rect x="12" y="16" width="16" height="13.5" rx="2" fill="var(--dy-icon-fill, #fff)" />
      <text x="20" y="26.2" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="currentColor" stroke="none">
        £0
      </text>
    </Icon>
  );
}

/** Number plate. */
export function IconPlate() {
  return (
    <Icon>
      <rect x="2.5" y="12" width="35" height="16" rx="3" />
      <path d="M8 12v16" />
      <text x="23" y="23.6" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="currentColor" stroke="none">
        REG
      </text>
    </Icon>
  );
}

/** Message with a tick. */
export function IconMessage() {
  return (
    <Icon>
      <path d="M7 6.5h26a3 3 0 0 1 3 3v15a3 3 0 0 1-3 3H19l-8 6.5v-6.5H7a3 3 0 0 1-3-3v-15a3 3 0 0 1 3-3Z" />
      <path d="m14 17 4.5 4.5L27 13" />
    </Icon>
  );
}

/** Showroom with a car in the window. */
export function IconShowroom() {
  return (
    <Icon>
      <path d="M4 33.5V13L36 7v26.5" />
      <path d="M2 33.5h36" />
      <path d="M11 28.5v-4l2.6-5a2 2 0 0 1 1.8-1.1h9.2a2 2 0 0 1 1.8 1.1l2.6 5v4Z" />
      <path d="M11 24.5h18" />
    </Icon>
  );
}

/** Clipboard with a tick. */
export function IconChecked() {
  return (
    <Icon>
      <rect x="7" y="7" width="26" height="29" rx="3" />
      <path d="M15 4h10v6H15z" fill="var(--dy-icon-fill, #fff)" />
      <path d="m14 23 4.5 4.5L27 19" />
    </Icon>
  );
}

/** Map pin. */
export function IconAddress() {
  return (
    <Icon>
      <path d="M20 36.5S33 25.2 33 15.8a13 13 0 0 0-26 0C7 25.2 20 36.5 20 36.5Z" />
      <circle cx="20" cy="15.8" r="4.7" />
    </Icon>
  );
}
