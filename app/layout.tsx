import { headers } from "next/headers";
import { PhoneHintProvider } from "@/components/phone-hint";
import { METADATA_BASE, SITE_NAME, SITE_SHORT_NAME, pageMeta } from "@/lib/seo";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { StoryPlayerProvider } from "@/components/story-player";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/toast";
import { RouteProgress } from "@/components/route-progress";
import { Suspense } from "react";
import { AnalyticsConsent } from "@/components/analytics-consent";
import { DownloadLimitPaywall } from "@/components/download-limit-paywall";
import { PrintPrompt } from "@/components/print-prompt";
import { PaperSizePrompt } from "@/components/paper-size-prompt";
import { PrintDragLayer } from "@/components/print-drag-layer";
import { MakingLayer } from "@/components/making-layer";
import { TipsButton } from "@/components/tips-button";
import { getSessionUser } from "@/lib/auth/session";
import { getInstagramForPage } from "@/lib/instagram/server";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  ...pageMeta(),
  metadataBase: METADATA_BASE,
  // Pages give a short title ("Sets"); the site name is added after it.
  title: { default: SITE_NAME, template: `%s | ${SITE_SHORT_NAME}` },
  applicationName: SITE_SHORT_NAME,
  // Not public yet. Remove this, and the X-Robots-Tag header in next.config.ts, to let search engines in.
  robots: { index: false, follow: false },
  other: {
    "google-adsense-account": "ca-pub-6918828347390330",
  },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Phones get the phone layout in the very first HTML. Tablets and computers pick theirs up in the browser.
  const requestHeaders = await headers();
  const phone = /Mobi/i.test(requestHeaders.get("user-agent") ?? "");
  // A sign-in cookie on the request: signed-in visitors get the top bar without the logo.
  const signedIn = /(?:^|;\s*)sb-[^=]*-auth-token/.test(requestHeaders.get("cookie") ?? "");
  // Whose avatar to show. Signed-out visitors have nothing to look up.
  const user = signedIn && isSupabaseConfigured() ? await getSessionUser(await createSupabaseAuthServerClient()) : null;
  // While we check their Instagram subscription, no page asks them to subscribe.
  const underReview = user ? (await getInstagramForPage(user.id))?.status === "pending" : false;
  const country = requestHeaders.get("x-vercel-ip-country");
  return (
    <html lang="en" suppressHydrationWarning className={cn("h-full antialiased", "font-sans", geist.variable)}>
      <body suppressHydrationWarning className="h-full overflow-hidden">
        <Suspense fallback={null}><RouteProgress /></Suspense>
        <PhoneHintProvider phone={phone} signedIn={signedIn} userId={user?.id ?? null} underReview={underReview} currency={country && country !== "IN" ? "USD" : "INR"}><Toaster timeout={2500}><StoryPlayerProvider>{children}</StoryPlayerProvider><DownloadLimitPaywall /><PrintPrompt /><PaperSizePrompt /><PrintDragLayer /><MakingLayer /><TipsButton /></Toaster></PhoneHintProvider>
        <AnalyticsConsent />
      </body>
    </html>
  );
}
