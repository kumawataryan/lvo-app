import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { pageMeta } from "@/lib/seo";

// The page itself runs in the browser, so its title lives here.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("contact");
  return pageMeta({ title: t("metaTitle"), description: t("metaDescription"), path: "/contact", locale: await getLocale() });
}

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
