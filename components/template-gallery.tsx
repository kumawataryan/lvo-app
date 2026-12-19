"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";

import type { Template } from "@/components/craft-app";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel";

/** `start`: the picture shown first. `plain`: the pictures are small already and are shown as they are. `footer`: sits under them. */
export function TemplateGallery({ template, onClose, start = 0, plain = false, footer = null }: { footer?: ReactNode; template: Template; onClose: () => void; start?: number; plain?: boolean }) {
  const t = useTranslations("gallery");
  const galleryImages = template.galleryImages;
  const [activeImage, setActiveImage] = useState(start);
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const multiple = galleryImages.length > 1;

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
        <button type="button" aria-label={t("close")} onClick={onClose} className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-black shadow-lg transition hover:bg-white/90 active:scale-90"><X className="h-5 w-5" strokeWidth={2.25} /></button>
      </div>

      <div onClick={closeOnBackdrop} className="relative mx-auto flex min-h-0 w-full max-w-3xl flex-1 items-center px-3 py-2">
        <Carousel opts={{ align: "start", loop: multiple, startIndex: start }} setApi={setCarouselApi} className="w-full">
          <CarouselContent>
            {galleryImages.map((imageSrc, index) => (
              <CarouselItem key={`${imageSrc}-${index}`}>
                <div className="relative h-[58dvh] w-full sm:h-[68dvh]">
                  <Image src={imageSrc} alt={template.galleryAltText[index] || t("imageAlt", { name: template.name, number: index + 1 })} fill sizes="(min-width: 640px) 768px, 100vw" unoptimized={plain} className="object-contain" preload={index === start} />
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
        <div onClick={closeOnBackdrop} className="flex shrink-0 gap-2 overflow-x-auto px-4 [&>*:first-child]:ml-auto [&>*:last-child]:mr-auto pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {galleryImages.map((imageSrc, index) => (
            <button
              key={`${imageSrc}-thumb-${index}`}
              type="button"
              aria-label={t("goToImage", { number: index + 1 })}
              aria-current={index === activeImage}
              onClick={() => carouselApi?.scrollTo(index)}
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl transition hover:opacity-100 ${index === activeImage ? "opacity-100 ring-2 ring-white ring-offset-2 ring-offset-black/40" : "opacity-60 active:opacity-90"}`}
            >
              <Image src={imageSrc} alt="" fill sizes="64px" unoptimized={plain} className="object-cover" />
            </button>
          ))}
        </div>
      ) : null}
      {footer ? <div className="shrink-0 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">{footer}</div> : null}
    </div>
  );
}
