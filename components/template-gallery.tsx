"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { X } from "lucide-react";

import type { Template } from "@/components/craft-app";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel";

export function TemplateGallery({ template, onClose }: { template: Template; onClose: () => void }) {
  const galleryImages = template.galleryImages;
  const [activeImage, setActiveImage] = useState(0);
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

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const previousHtmlBackground = html.style.backgroundColor;
    const previousBodyBackground = body.style.backgroundColor;
    const previousBodyOverscroll = body.style.overscrollBehavior;

    html.style.backgroundColor = "#000000";
    body.style.backgroundColor = "#000000";
    body.style.overscrollBehavior = "none";

    return () => {
      html.style.backgroundColor = previousHtmlBackground;
      body.style.backgroundColor = previousBodyBackground;
      body.style.overscrollBehavior = previousBodyOverscroll;
    };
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
    <div role="dialog" aria-modal="true" aria-label={`${template.name} gallery`} className="fixed inset-0 z-[2000] flex flex-col bg-black">
      <div className="flex shrink-0 items-center justify-between px-4 pt-[calc(1rem+env(safe-area-inset-top))]">
        <span aria-live="polite" className="flex h-9 min-w-12 items-center justify-center rounded-full bg-white/10 px-3 text-center text-xs font-semibold tabular-nums text-white backdrop-blur-md">
          {activeImage + 1}/{galleryImages.length}
        </span>
        <button type="button" aria-label="Close gallery" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition active:scale-90"><X className="h-5 w-5" /></button>
      </div>

      <div onClick={closeOnBackdrop} className="relative mx-auto flex min-h-0 w-full max-w-3xl flex-1 items-center px-3 py-2">
        <Carousel opts={{ align: "start", loop: multiple }} setApi={setCarouselApi} className="w-full">
          <CarouselContent>
            {galleryImages.map((imageSrc, index) => (
              <CarouselItem key={`${imageSrc}-${index}`}>
                <div className="relative h-[58dvh] w-full sm:h-[68dvh]">
                  <Image src={imageSrc} alt={template.galleryAltText[index] || `${template.name} image ${index + 1}`} fill sizes="(min-width: 640px) 768px, 100vw" className="object-contain" priority={index === 0} />
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
          {multiple ? (
            <>
              <CarouselPrevious className="absolute left-1 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition active:scale-90 disabled:opacity-30 sm:flex" />
              <CarouselNext className="absolute right-1 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition active:scale-90 disabled:opacity-30 sm:flex" />
            </>
          ) : null}
        </Carousel>
      </div>

      {multiple ? (
        <div className="flex shrink-0 justify-center gap-2 overflow-x-auto px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {galleryImages.map((imageSrc, index) => (
            <button
              key={`${imageSrc}-thumb-${index}`}
              type="button"
              aria-label={`Go to image ${index + 1}`}
              aria-current={index === activeImage}
              onClick={() => carouselApi?.scrollTo(index)}
              className={`relative h-13 w-13 shrink-0 overflow-hidden rounded-lg transition ${index === activeImage ? "opacity-100 ring-2 ring-white" : "opacity-45 active:opacity-75"}`}
            >
              <Image src={imageSrc} alt="" fill sizes="52px" className="object-cover" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
