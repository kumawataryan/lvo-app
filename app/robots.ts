import type { MetadataRoute } from "next";

import { SITE_INDEXABLE, SITE_URL } from "@/lib/seo";

/** /robots.txt. While the site isn't ready for search engines (SITE_INDEXABLE in lib/seo.ts), crawlers are asked to stay away. */
export default function robots(): MetadataRoute.Robots {
  if (!SITE_INDEXABLE) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/auth/", "/invoices", "/profile", "/saved", "/liked", "/devices", "/onboarding", "/login", "/forgot-password", "/invite/", "/c/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
