import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { pageMeta } from "@/lib/seo";

// The title of the page lives here.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal");
  return pageMeta({ title: t("terms.metaTitle"), description: t("terms.metaDescription"), path: "/terms-and-conditions", locale: await getLocale() });
}

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
