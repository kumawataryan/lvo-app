import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";

export async function generateMetadata() {
  const t = await getTranslations("errors");
  return { title: t("notFoundMeta") };
}

// Shown for an address that doesn't exist (a mistyped link, or something that was removed).
export default async function NotFound() {
  const t = await getTranslations("errors");
  return (
    <main className="flex h-dvh flex-col items-center justify-center bg-white px-6 text-center text-black">
      <h1 className="text-lg font-semibold tracking-tight">{t("notFoundTitle")}</h1>
      <p className="mt-1 text-sm text-black/60">{t("notFoundBody")}</p>
      <Link prefetch={false} href="/" className="mt-5 flex h-12 items-center rounded-xl bg-brand px-6 text-sm font-semibold text-white transition active:scale-95">{t("goHome")}</Link>
    </main>
  );
}
