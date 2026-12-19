"use client";

import { translator } from "@/i18n/outside-react";
import { loadImage } from "@/lib/templates/image-optimize";

// Craft photos from a phone are often 3–8 MB. They are only ever shown small (a sticker book, a card), so they are
// made 1280px at most on the long edge and re-encoded as WebP before upload: usually 80–250 KB. Re-encoding always,
// even for small files, also drops the photo's hidden details (EXIF), such as where it was taken: these are children.

const MAX_EDGE = 1280;
const QUALITY = 0.8;
/** The bucket refuses anything larger (supabase/migrations/202612180001_craft_completions.sql). */
const MAX_BYTES = 5 * 1024 * 1024;

export type OptimizedPhoto = { blob: Blob; extension: "webp" | "jpg"; width: number; height: number };

const encode = (canvas: HTMLCanvasElement, type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));

/** The photo, smaller and as WebP (JPEG on the few browsers that cannot write WebP). Throws when it cannot be read. */
export async function optimizeCraftPhoto(file: File): Promise<OptimizedPhoto> {
  const image = await loadImage(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error(translator("made")("photoNotPrepared"));
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);
  if ("close" in image) image.close();

  // A browser that cannot write WebP quietly gives a PNG instead, which would be far bigger: JPEG then.
  const webp = await encode(canvas, "image/webp");
  const result: OptimizedPhoto | null = webp?.type === "image/webp"
    ? { blob: webp, extension: "webp", width, height }
    : await encode(canvas, "image/jpeg").then((jpeg) => (jpeg ? { blob: jpeg, extension: "jpg" as const, width, height } : null));
  if (!result) throw new Error(translator("made")("photoNotPrepared"));
  if (result.blob.size > MAX_BYTES) throw new Error(translator("made")("photoTooLarge"));
  return result;
}
