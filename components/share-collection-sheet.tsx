"use client";

import { useState } from "react";
import { Link2, LoaderCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { ShareLinkGrid } from "@/components/share-options";
import { localizeHref, type Locale } from "@/i18n/config";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";

export type CollectionLink = { slug: string; name: string; /** The real name is kept private: friends see the standard one, in their language. */ hidden?: boolean };

/** Shares a collection by link. The link is only made once the owner asks for it, after reading what others will see. */
export function ShareCollectionSheet({ collectionId, publicName, link, onLinkChange, onClose }: { collectionId: string; /** The name friends see. */ publicName: string; link: CollectionLink | null; onLinkChange: (link: CollectionLink | null) => void; onClose: () => void }) {
  const t = useTranslations("sharing");
  const locale = useLocale() as Locale;
  const [busy, setBusy] = useState(false);
  const shownName = link ? (link.hidden ? t("privateName") : link.name) : publicName;
  const [error, setError] = useState<string | null>(null);

  const send = async (method: "POST" | "DELETE") => {
    setBusy(true);
    setError(null);
    const result = await fetch(`/api/collections/${collectionId}/share`, { method })
      .then(async (response) => ({ ok: response.ok, data: (await response.json()) as { share?: CollectionLink; error?: string } }))
      .catch(() => null);
    setBusy(false);
    if (!result?.ok) setError(result?.data.error ?? t("failed"));
    else onLinkChange(result.data.share ?? null);
  };

  return (
    <Drawer open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DrawerContent>
        <DrawerTitle className="text-xl font-semibold tracking-tight">{t("collectionTitle")}</DrawerTitle>
        <DrawerDescription className="mt-1 text-sm leading-6 text-black/60">
          {t("collectionBody", { name: shownName })}
        </DrawerDescription>
        {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
        <div className="mt-5">
          {link ? (
            <>
              <ShareLinkGrid variant="sheet" onClose={onClose} link={{ url: `${window.location.origin}${localizeHref(`/c/${link.slug}`, locale)}`, name: shownName, title: t("collectionText", { name: shownName }) }} />
              <button type="button" disabled={busy} onClick={() => void send("DELETE")} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#f2f2f2] text-sm font-semibold text-red-600 transition active:scale-[0.99] disabled:opacity-50">{busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}{t("stopSharing")}</button>
            </>
          ) : (
            <button type="button" disabled={busy} onClick={() => void send("POST")} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-black text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-50">{busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Link2 className="h-4 w-4" aria-hidden="true" />}{t("createLink")}</button>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
