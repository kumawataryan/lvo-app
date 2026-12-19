import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { SERVER_ONLY_NAMESPACES, isLocale } from "@/i18n/config";
import { TranslationsBridge } from "@/i18n/outside-react";
import { PhoneHintProvider } from "@/components/phone-hint";
import { METADATA_BASE, ROBOTS, SITE_NAME, SITE_SHORT_NAME, pageMeta } from "@/lib/seo";
import type { Metadata, Viewport } from "next";
import "../globals.css";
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

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  return {
  ...pageMeta({ locale: isLocale(lang) ? lang : undefined }),
  metadataBase: METADATA_BASE,
  // Pages give a short title ("Sets"); the site name is added after it.
  title: { default: SITE_NAME, template: `%s | ${SITE_SHORT_NAME}` },
  applicationName: SITE_SHORT_NAME,
  // Not public yet. Remove this, and the X-Robots-Tag header in next.config.ts, to let search engines in.
  robots: ROBOTS,
  other: {
    "google-adsense-account": "ca-pub-6918828347390330",
  },
  };
}

export const viewport: Viewport = { themeColor: "#ffffff" };

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  // Only the languages we speak. Anything else that lands here (a mistyped address) is not a page.
  if (!isLocale(lang)) notFound();
  // The texts Client Components need. Long server-only texts stay out of the page.
  const messages = Object.fromEntries(Object.entries(await getMessages()).filter(([namespace]) => !SERVER_ONLY_NAMESPACES.includes(namespace)));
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
    <html lang={lang} suppressHydrationWarning className={cn("h-full antialiased", "font-sans", geist.variable)}>
      <body suppressHydrationWarning className="h-full overflow-hidden">
        <NextIntlClientProvider messages={messages}>
        <TranslationsBridge />
        <Suspense fallback={null}><RouteProgress /></Suspense>
        <PhoneHintProvider phone={phone} signedIn={signedIn} userId={user?.id ?? null} underReview={underReview} currency={country && country !== "IN" ? "USD" : "INR"}><Toaster timeout={2500}><StoryPlayerProvider>{children}</StoryPlayerProvider><DownloadLimitPaywall /><PrintPrompt /><PaperSizePrompt /><PrintDragLayer /><MakingLayer /><TipsButton /></Toaster></PhoneHintProvider>
        <AnalyticsConsent />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
