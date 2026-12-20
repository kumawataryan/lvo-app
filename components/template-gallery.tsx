"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";

import type { Template } from "@/components/craft-app";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel";

/** One set of pictures in the gallery. With more than one set, the gallery has a tab for each. */
export type GallerySet = { id: string; /** On its tab. */ label: string; images: string[]; /** What each picture shows; a missing one gets a general description. */ alts?: string[]; /** The pictures are small already and are shown as they are. */ plain?: boolean; /** Sits under the pictures. */ footer?: ReactNode };

/**
 * `start`: the picture shown first. `plain`: the pictures are small already and are shown as they are. `footer`: sits under them.
 * `sets`: several sets of pictures (the photos, the pages to print) in this one gallery, with tabs to move between them.
 * They take the place of the template's own pictures.
 */
export function TemplateGallery({ template, onClose, start = 0, plain = false, footer = null, sets, startSet }: { footer?: ReactNode; template: Template; onClose: () => void; start?: number; plain?: boolean; sets?: GallerySet[]; /** The id of the set shown first. */ startSet?: string }) {
  const t = useTranslations("gallery");
  const tabs = sets?.length ? sets : null;
  const [activeSet, setActiveSet] = useState(() => Math.max(0, tabs?.findIndex((set) => set.id === startSet) ?? 0));
  const current = tabs?.[activeSet];
  const galleryImages = current?.images ?? template.galleryImages;
  const asIs = current ? Boolean(current.plain) : plain;
  const under = current ? current.footer ?? null : footer;
  const altText = current ? current.alts ?? [] : template.galleryAltText;
  // Only the set the gallery opened on starts at a picture other than its first.
  const [firstImage, setFirstImage] = useState(start);
  const [activeImage, setActiveImage] = useState(start);
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const multiple = galleryImages.length > 1;
  const showSet = (index: number) => {
    if (index === activeSet) return;
    setActiveSet(index);
    setFirstImage(0);
    setActiveImage(0);
  };

  useEffect(() => {
    if (!carouselApi) return;
    const updateActiveImage = () => setActiveImage(carouselApi.selectedScrollSnap());
    carouselApi.on("select", updateActiveImage);
    carouselApi.on("reInit", updateActiveImage);
    return () => {
      carouselApi.off("select", updateActiveImage);
      carouselApi.off("reInit", updateActiveImage);
    };
  }, [carouselApi]);

  // The page behind stays put while the gallery is open.
  useEffect(() => {
    const body = document.body;
    const previous = body.style.overscrollBehavior;
    body.style.overscrollBehavior = "none";
    return () => { body.style.overscrollBehavior = previous; };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowLeft") carouselApi?.scrollPrev();
      else if (event.key === "ArrowRight") carouselApi?.scrollNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [carouselApi, onClose]);

  const closeOnBackdrop = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={t("label", { name: template.name })} className="fixed inset-0 z-[2200] flex flex-col bg-black/55 backdrop-blur-2xl duration-200 animate-in fade-in motion-reduce:animate-none">
      <div onClick={closeOnBackdrop} className="flex shrink-0 items-center justify-between px-4 pt-[calc(1rem+env(safe-area-inset-top))]">
        <span aria-live="polite" className="flex h-12 min-w-14 items-center justify-center rounded-xl bg-black/40 px-3 text-center text-sm font-semibold tabular-nums text-white">
          {activeImage + 1}/{galleryImages.length}
        </span>
        {tabs && tabs.length > 1 ? (
          <div role="tablist" aria-label={t("label", { name: template.name })} className="mx-2 flex h-12 min-w-0 items-center gap-1 rounded-xl bg-black/40 p-1">
            {tabs.map((set, index) => (
              <button key={set.id} type="button" role="tab" aria-selected={index === activeSet} onClick={() => showSet(index)} className={`h-full min-w-0 truncate rounded-lg px-3.5 text-sm font-semibold transition active:scale-95 ${index === activeSet ? "bg-white text-black" : "text-white/80 hover:text-white"}`}>{set.label}</button>
            ))}
          </div>
        ) : null}
        <button type="button" aria-label={t("close")} onClick={onClose} className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-black shadow-lg transition hover:bg-white/90 active:scale-90"><X className="h-5 w-5" strokeWidth={2.25} /></button>
      </div>

      <div onClick={closeOnBackdrop} className="relative mx-auto flex min-h-0 w-full max-w-3xl flex-1 items-center px-3 py-2">
        {/* Each set has a carousel of its own, so changing tabs starts the other set from its first picture. */}
        <Carousel key={current?.id ?? "pictures"} opts={{ align: "start", loop: multiple, startIndex: firstImage }} setApi={setCarouselApi} className="w-full">
          <CarouselContent>
            {galleryImages.map((imageSrc, index) => (
              <CarouselItem key={`${imageSrc}-${index}`}>
                <div className="relative h-[58dvh] w-full sm:h-[68dvh]">
                  <Image src={imageSrc} alt={altText[index] || t("imageAlt", { name: template.name, number: index + 1 })} fill sizes="(min-width: 640px) 768px, 100vw" unoptimized={asIs} className="object-contain" preload={index === firstImage} />
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
          {multiple ? (
            <>
              <CarouselPrevious className="absolute left-1 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-xl bg-white text-black shadow-lg transition hover:bg-white/90 active:scale-90 disabled:opacity-30 [&_svg]:h-5 [&_svg]:w-5" />
              <CarouselNext className="absolute right-1 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-xl bg-white text-black shadow-lg transition hover:bg-white/90 active:scale-90 disabled:opacity-30 [&_svg]:h-5 [&_svg]:w-5" />
            </>
          ) : null}
        </Carousel>
      </div>

      {multiple ? (
        <div onClick={closeOnBackdrop} className={`flex shrink-0 gap-2 overflow-x-auto px-4 [&>*:first-child]:ml-auto [&>*:last-child]:mr-auto ${under ? "pb-3" : "pb-[calc(1rem+env(safe-area-inset-bottom))]"} pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}>
          {galleryImages.map((imageSrc, index) => (
            <button
              key={`${imageSrc}-thumb-${index}`}
              type="button"
              aria-label={t("goToImage", { number: index + 1 })}
              aria-current={index === activeImage}
              onClick={() => carouselApi?.scrollTo(index)}
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl transition hover:opacity-100 ${index === activeImage ? "opacity-100 ring-2 ring-white ring-offset-2 ring-offset-black/40" : "opacity-60 active:opacity-90"}`}
            >
              <Image src={imageSrc} alt="" fill sizes="64px" unoptimized={asIs} className="object-cover" />
            </button>
          ))}
        </div>
      ) : null}
      {under ? <div className="shrink-0 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">{under}</div> : null}
    </div>
  );
}
