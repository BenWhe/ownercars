import type { NextConfig } from "next";

// Baseline security headers. A full Content-Security-Policy is left for a
// separate change: it needs testing against Stripe, Supabase and analytics.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self \"https://js.stripe.com\")" },
];

// Icons and the default social image live in public/brand/<site>/. These
// rewrites keep their public URLs (/icon.png, /favicon.ico…) the same on both
// sites. The site is fixed at build time, like lib/site/config.ts.
const SITE_ID = process.env.NEXT_PUBLIC_SITE_ID?.trim().toLowerCase() === "dealeryard" ? "dealeryard" : "ownercars";
const BRAND_FILES = ["icon.png", "apple-icon.png", "opengraph-image.png", "favicon.ico"];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["duls-mac-mini.local"],
  poweredByHeader: false,
  async rewrites() {
    return BRAND_FILES.map((file) => ({
      source: `/${file}`,
      destination: `/brand/${SITE_ID}/${file}`,
    }));
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
