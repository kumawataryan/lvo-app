import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import { LOCALE_COOKIE, defaultLocale, locales } from "./i18n/config";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

// Languages: pages live in app/[lang]. English keeps its plain addresses ("/sets" is served by "/en/sets"), other
// languages show their prefix ("/es/sets"). All of it is done by the rewrites and redirects below, which cost no function call.
const otherLocales = locales.filter((locale) => locale !== defaultLocale);
// A page address without a language. The API, build files and addresses that already carry a language are left out.
const notAPage = ["api", "_next", ...locales];
const pages = (skip: string[] = []) => `/:path((?!(?:${[...notAPage, ...skip].join("|")})(?:/|$)).+)`;
// The same, also leaving out files ("/sw.js", "/avatars/fox.png") and the admin dashboard, which is English only.
const visitorPages = `/:path((?!(?:${[...notAPage, "admin", "opengraph-image"].join("|")})(?:/|$))(?!.*\\.[a-z0-9]+$).+)`;

const nextConfig: NextConfig = {
  // Lets phones/iPads on the local network load the dev server's JavaScript. Without this the page
  // renders but never starts (blank or frozen screens) whenever the device's local IP changes.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "127.0.0.1", "*.local"],
  // The admin pages moved into the /admin dashboard. Old links (bookmarks, emails already sent) still work.
  async redirects() {
    return [
      { source: "/templates/manage", destination: "/admin/templates", permanent: false },
      { source: "/templates/categories", destination: "/admin/categories", permanent: false },
      { source: "/templates/sets", destination: "/admin/sets", permanent: false },
      { source: "/templates/redirects", destination: "/admin/redirects", permanent: false },
      { source: "/templates/affiliate-products", destination: "/admin/affiliate-products", permanent: false },
      { source: "/templates/instagram", destination: "/admin/subscriptions/instagram", permanent: false },
      { source: "/templates/search-insights", destination: "/admin/searches", permanent: false },
      { source: "/templates/new", destination: "/admin/templates/new", permanent: false },
      { source: "/templates/:id/edit", destination: "/admin/templates/:id/edit", permanent: false },
      // English has no prefix.
      { source: `/${defaultLocale}`, destination: "/", permanent: false },
      { source: `/${defaultLocale}/:path*`, destination: "/:path*", permanent: false },
      ...otherLocales.flatMap((locale) => {
        // Someone who picked this language (the cookie is set by the language picker) and follows a plain link,
        // e.g. from an email or a sign-in callback, comes back in their language.
        const picked = { has: [{ type: "cookie" as const, key: LOCALE_COOKIE, value: locale }], permanent: false };
        // A first visit from a browser set to this language starts in it. The admin dashboard is English only.
        const browser = { has: [{ type: "header" as const, key: "accept-language", value: `${locale}.*` }], missing: [{ type: "cookie" as const, key: LOCALE_COOKIE }], permanent: false };
        return [
          { source: "/", destination: `/${locale}`, ...picked },
          { source: visitorPages, destination: `/${locale}/:path`, ...picked },
          { source: "/", destination: `/${locale}`, ...browser },
          { source: visitorPages, destination: `/${locale}/:path`, ...browser },
        ];
      }),
    ];
  },
  async rewrites() {
    return [
      { source: "/", destination: `/${defaultLocale}` },
      { source: pages(), destination: `/${defaultLocale}/:path` },
    ];
  },
  // Site is not public yet: ask crawlers not to index or follow anything, including non-HTML assets.
  async headers() {
    // Pictures in /public never change under the same name, so browsers keep them for a month instead of asking
    // the CDN again on every visit (each of those checks is a billed request).
    const keep = [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }];
    return [
      { source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/avatars/:path*", headers: keep },
      { source: "/icons/:path*", headers: keep },
      { source: "/coloring/:path+", headers: keep },
      { source: "/instagram/:path*", headers: keep },
      { source: "/affiliate/:path*", headers: keep },
      { source: "/lovely-logo.png", headers: keep },
    ];
  },
  // Keep visited pages in the client router cache so back/forward and repeat taps are instant.
  experimental: { staleTimes: { dynamic: 30, static: 300 } },
  images: {
    // Vercel's image CDN keeps optimized images for 31 days instead of re-fetching/re-optimizing them.
    minimumCacheTTL: 60 * 60 * 24 * 31,
    // Each size of each image is a billed transformation, so only the sizes the layout really uses are offered.
    deviceSizes: [384, 640, 828, 1200],
    imageSizes: [64, 128, 256],
    localPatterns: [
      {
        pathname: "/**",
        search: "",
      },
      {
        pathname: "/api/dropbox/content",
      },
    ],
    remotePatterns: [
      ...(supabaseUrl ? [{
        protocol: "https" as const,
        hostname: new URL(supabaseUrl).hostname,
        pathname: "/storage/v1/object/public/template-media/**",
      }] : []),
      {
        protocol: "https" as const,
        hostname: "www.google.com",
        pathname: "/s2/favicons",
      },
      {
        protocol: "https" as const,
        hostname: "i.ytimg.com",
        pathname: "/vi/**",
      },
    ],
  },
};

export default withNextIntl(nextConfig);
