import "./globals.css";
import "./dealeryard.css";
import Link from "next/link";
import Header from "./components/Header";
import AuthSessionSync from "./components/AuthSessionSync";
import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo/site";
import { JsonLd, SITE_GRAPH } from "@/lib/seo/jsonld";
import { SITE_ID } from "@/lib/site/config";
import { BRAND, COMPANY } from "@/lib/site/brand";
import DesignOptions from "@/app/_dealeryard/DesignOptions";

// TEMPORARY: lets Ben compare design options on Vercel previews. Never live.
const SHOW_DESIGN_OPTIONS = SITE_ID === "dealeryard" && process.env.VERCEL_ENV === "preview";

const TITLE = BRAND.defaultTitle;
const DESCRIPTION = BRAND.defaultDescription;

// Site-wide defaults only. Every indexable page sets its own title,
// description, canonical and social tags via pageMetadata() in lib/seo/site.ts.
// Deliberately no canonical or og:url here: pages that don't set their own
// would inherit them and point at the homepage.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: `%s | ${BRAND.wordmark}`,
  },
  description: DESCRIPTION,
  // Served from public/brand/<site>/ via the rewrites in next.config.ts.
  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/x-icon", sizes: "16x16" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    siteName: BRAND.wordmark,
    type: "website",
    locale: "en_GB",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/opengraph-image.png"],
  },
  // A site that isn't launched yet stays out of search results entirely.
  ...(BRAND.indexable ? {} : { robots: { index: false, follow: false } }),
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-GB" data-site={SITE_ID}>
      <body>
        <JsonLd data={SITE_GRAPH} />
        {SITE_ID === "dealeryard" && (
          // DealerYard's heading font, fetched early so headings don't flicker.
          <link
            rel="preload"
            href="/brand/dealeryard/fonts/figtree.woff2"
            as="font"
            type="font/woff2"
            crossOrigin="anonymous"
          />
        )}

        {/* HEADER */}
        <AuthSessionSync />
        <Header />

        {children}

        {/* FOOTER */}
        <footer className="mk-footer">
          <div className="mk-footer-inner">
            <nav className="mk-footer-cols" aria-label="Footer">
              {BRAND.footerColumns.map((column) => (
                <section key={column.heading}>
                  <h2>{column.heading}</h2>
                  <ul>
                    {column.links.map((link) => (
                      <li key={link.href}><Link href={link.href}>{link.label}</Link></li>
                    ))}
                  </ul>
                </section>
              ))}
            </nav>
            <p className="mk-footer-legal">{BRAND.copyright}</p>
            <p className="mk-footer-legal">{COMPANY.legalLine}</p>
          </div>
        </footer>

        {SHOW_DESIGN_OPTIONS && <DesignOptions />}
        <Analytics />
      </body>
    </html>
  );
}
