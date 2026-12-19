"use client";

import { useState, type ReactNode } from "react";
import { EmailIcon, EmailShareButton, FacebookIcon, FacebookShareButton, LinkedinIcon, LinkedinShareButton, PinterestIcon, PinterestShareButton, ThreadsIcon, ThreadsShareButton, TwitterIcon, TwitterShareButton, WhatsappIcon, WhatsappShareButton } from "react-share";
import { Check, Link2, Share } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import type { Template } from "@/components/craft-app";
import { localizeHref, type Locale } from "@/i18n/config";
import { countShare } from "@/lib/templates/counts-client";

/** Something to share: its address, a short name, the message that goes with it, and a picture for Pinterest. */
export type ShareLink = { url: string; name: string; title: string; image?: string };

/** Where a craft can be shared. */
export function ShareOptionsGrid({ template, onClose, variant }: { template: Template; onClose: () => void; variant?: "popover" | "sheet" }) {
  // Always the craft's own page, also when sharing from a card in a feed.
  const t = useTranslations("sharing");
  // In the sharer's language, so the friend lands on the same page they saw.
  const path = localizeHref(`/t/${template.slug}`, useLocale() as Locale);
  const url = typeof window === "undefined" ? path : `${window.location.origin}${path}`;
  return <ShareLinkGrid link={{ url, name: template.name, title: t("craftText", { name: template.name }), image: template.thumbnailUrl ?? template.galleryImages[0] }} onClose={onClose} variant={variant} onShared={() => countShare(template.slug)} />;
}

/**
 * The places a link can be sent to. `sheet` is the roomier layout for the phone bottom sheet: the two things people
 * do most (copy the link, open the phone's own share menu) come first as full-width buttons, then the apps.
 * `onShared` runs when the link was copied, sent from the phone's share menu, or an app was opened to send it.
 */
export function ShareLinkGrid({ link, onClose, variant = "popover", onShared }: { link: ShareLink; onClose: () => void; onShared?: () => void; variant?: "popover" | "sheet" }) {
  const t = useTranslations("sharing");
  const { url, name, title, image = url } = link;
  const sheet = variant === "sheet";
  const size = sheet ? 52 : 42;
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      onShared?.();
      setTimeout(onClose, 900);
    } catch {
      // Clipboard blocked (old browser or no permission): the phone's share menu can still copy it.
      if (canShare) await navigator.share({ title: name, url }).then(onShared, () => undefined);
    }
  };

  const shareNatively = async () => {
    // Closing the menu without choosing anything is not a share.
    await navigator.share({ title: name, text: title, url }).then(onShared, () => undefined);
    onClose();
  };

  const quickButton = `flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[0.98] ${sheet ? "h-12 text-sm" : "h-10 text-[13px]"}`;

  return (
    <div className={sheet ? "space-y-5" : "space-y-3"}>
      <div className="flex gap-2">
        <button type="button" onClick={() => void copyLink()} className={`${quickButton} ${copied ? "bg-emerald-100 text-emerald-800" : "bg-[#f2f2f2] text-black"}`}>
          {copied ? <Check className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" /> : <Link2 className="h-4 w-4" aria-hidden="true" />}
          <span aria-live="polite">{copied ? t("linkCopied") : t("copyLink")}</span>
        </button>
        {canShare ? (
          <button type="button" onClick={() => void shareNatively()} className={`${quickButton} bg-black text-white`}>
            <Share className="h-4 w-4" aria-hidden="true" />
            {t("more")}
          </button>
        ) : null}
      </div>
      <div onClickCapture={(event) => { if ((event.target as HTMLElement).closest("button")) onShared?.(); }} className={`grid grid-cols-4 gap-x-2 ${sheet ? "gap-y-5" : "gap-y-4"}`}>
        <ShareOption label="WhatsApp">
          <WhatsappShareButton url={url} title={title} aria-label={t("shareOn", { app: "WhatsApp" })}><WhatsappIcon size={size} round /></WhatsappShareButton>
        </ShareOption>
        <ShareOption label="Facebook">
          <FacebookShareButton url={url} hashtag="#LVOCrafts" aria-label={t("shareOn", { app: "Facebook" })}><FacebookIcon size={size} round /></FacebookShareButton>
        </ShareOption>
        <ShareOption label="Pinterest">
          <PinterestShareButton url={url} media={image} description={title} aria-label={t("shareOn", { app: "Pinterest" })}><PinterestIcon size={size} round /></PinterestShareButton>
        </ShareOption>
        <ShareOption label={t("email")}>
          <EmailShareButton url={url} subject={name} body={title} aria-label={t("shareByEmail")}><EmailIcon size={size} round /></EmailShareButton>
        </ShareOption>
        <ShareOption label="X">
          <TwitterShareButton url={url} title={title} aria-label={t("shareOn", { app: "X" })}><TwitterIcon size={size} round /></TwitterShareButton>
        </ShareOption>
        <ShareOption label="Threads">
          <ThreadsShareButton url={url} title={title} aria-label={t("shareOn", { app: "Threads" })}><ThreadsIcon size={size} round /></ThreadsShareButton>
        </ShareOption>
        <ShareOption label="LinkedIn">
          <LinkedinShareButton url={url} title={name} summary={title} aria-label={t("shareOn", { app: "LinkedIn" })}><LinkedinIcon size={size} round /></LinkedinShareButton>
        </ShareOption>
      </div>
    </div>
  );
}

function ShareOption({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1.5 text-center text-xs font-medium text-black/60 [&>button]:transition [&>button]:active:scale-90">
      {children}
      <span>{label}</span>
    </div>
  );
}
