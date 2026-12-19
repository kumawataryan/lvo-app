"use client";

import { useTranslations } from "next-intl";

// Shown if a page can't load (for example, the database is briefly unreachable).
export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useTranslations();
  return (
    <main className="flex h-dvh flex-col items-center justify-center bg-white px-6 text-center text-black">
      <h1 className="text-lg font-semibold tracking-tight">{t("errors.loadFailedTitle")}</h1>
      <p className="mt-1 text-sm text-black/60">{t("errors.loadFailedBody")}</p>
      <button type="button" onClick={retry} className="mt-5 h-12 rounded-xl bg-brand px-6 text-sm font-semibold text-white transition active:scale-95">{t("common.tryAgain")}</button>
    </main>
  );
}
