import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { pageMeta } from "@/lib/seo";

// The title of the page lives here.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal");
  return pageMeta({ title: t("privacy.metaTitle"), description: t("privacy.metaDescription"), path: "/privacy-policy", locale: await getLocale() });
}

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
