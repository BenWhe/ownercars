import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/site/brand";
import { SITE_URL } from "@/lib/seo/site";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || SITE_URL;

  // Not launched yet: keep every crawler out.
  if (!BRAND.indexable) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/admin",
        "/dashboard",
        "/account",
        "/messages",
        "/payment-success",
        "/payment-cancelled",
        "/adverts/reconfirm",
        "/edit-advert/",
        "/publish-advert/",
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
