"use client";

import type { ReactNode } from "react";
import { EmailIcon, EmailShareButton, FacebookIcon, FacebookShareButton, LinkedinIcon, LinkedinShareButton, PinterestIcon, PinterestShareButton, ThreadsIcon, ThreadsShareButton, TwitterIcon, TwitterShareButton, WhatsappIcon, WhatsappShareButton } from "react-share";
import { Share2 } from "lucide-react";

import type { Template } from "@/components/craft-app";

export function ShareOptionsGrid({ template, onClose }: { template: Template; onClose: () => void }) {
  const url = typeof window === "undefined" ? `/t/${template.slug}` : window.location.href;
  const title = `Make ${template.name} with Lovely Vibes Only.`;

  const shareToInstagram = async () => {
    if (navigator.share) {
      await navigator.share({ title: template.name, text: `${title} ${url}` }).catch(() => undefined);
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(url).catch(() => undefined);
    }
    onClose();
  };

  return (
    <div className="grid grid-cols-4 gap-x-2 gap-y-4">
      <ShareOption label="WhatsApp">
        <WhatsappShareButton url={url} title={title} aria-label="Share on WhatsApp"><WhatsappIcon size={42} round /></WhatsappShareButton>
      </ShareOption>
      <ShareOption label="Facebook">
        <FacebookShareButton url={url} hashtag="#LVOCrafts" aria-label="Share on Facebook"><FacebookIcon size={42} round /></FacebookShareButton>
      </ShareOption>
      <ShareOption label="Twitter">
        <TwitterShareButton url={url} title={title} aria-label="Share on Twitter"><TwitterIcon size={42} round /></TwitterShareButton>
      </ShareOption>
      <ShareOption label="LinkedIn">
        <LinkedinShareButton url={url} title={template.name} summary={title} aria-label="Share on LinkedIn"><LinkedinIcon size={42} round /></LinkedinShareButton>
      </ShareOption>
      <ShareOption label="Threads">
        <ThreadsShareButton url={url} title={title} aria-label="Share on Threads"><ThreadsIcon size={42} round /></ThreadsShareButton>
      </ShareOption>
      <ShareOption label="Instagram">
        <button type="button" aria-label="Share on Instagram" onClick={shareToInstagram} className="flex h-[42px] w-[42px] items-center justify-center rounded-full bg-gradient-to-br from-[#feda75] via-[#d62976] to-[#4f5bd5] text-white"><Share2 className="h-5 w-5" /></button>
      </ShareOption>
      <ShareOption label="Pinterest">
        <PinterestShareButton url={url} media={url} description={title} aria-label="Share on Pinterest"><PinterestIcon size={42} round /></PinterestShareButton>
      </ShareOption>
      <ShareOption label="Email">
        <EmailShareButton url={url} subject={template.name} body={title} aria-label="Share by email"><EmailIcon size={42} round /></EmailShareButton>
      </ShareOption>
    </div>
  );
}

function ShareOption({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1.5 text-center text-[11px] font-medium text-black/58">
      {children}
      <span>{label}</span>
    </div>
  );
}
