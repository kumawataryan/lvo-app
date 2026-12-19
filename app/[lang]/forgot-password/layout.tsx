import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";

// The page itself runs in the browser, so its title lives here.
export async function generateMetadata() {
  const t = await getTranslations("auth");
  return { title: t("metaForgotTitle") };
}

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
