import { MAX_PREVIEW_PAGES } from "@/lib/templates/previews-shared";

// Draws the pictures of a craft's pages, in the browser of whoever adds or manages it. They are too small to print well
// and carry the site's name across them, so they can be public while the printable itself stays private.

const WIDTH = 560;

async function mark(picture: Blob) {
  const bitmap = await createImageBitmap(picture);
  const scale = Math.min(1, WIDTH / bitmap.width, (WIDTH * 1.5) / bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw pictures.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // Rows of the name, slanted, over the whole page. Dark with a light edge, so it shows on any colour.
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(-Math.PI / 7);
  context.font = "600 30px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineWidth = 3;
  context.strokeStyle = "rgba(255,255,255,0.45)";
  context.fillStyle = "rgba(0,0,0,0.2)";
  const reach = Math.hypot(canvas.width, canvas.height) / 2;
  for (let y = -Math.ceil(reach / 120) * 120, row = 0; y <= reach; y += 120, row++) {
    for (let x = -Math.ceil(reach / 230) * 230 + (row % 2) * 115; x <= reach; x += 230) {
      context.strokeText("lovely.diy", x, y);
      context.fillText("lovely.diy", x, y);
    }
  }
  const result = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.74));
  canvas.width = canvas.height = 0;
  if (!result) throw new Error("A page could not be drawn.");
  return result;
}

/** The marked pictures of a printable's first pages. Null for a file without pages (a ZIP). */
export async function drawPreviews(file: Blob): Promise<{ pictures: Blob[]; pageCount: number } | null> {
  const start = new TextDecoder("latin1").decode(await file.slice(0, 1024).arrayBuffer());
  if (start.startsWith("PK")) return null;
  if (!start.includes("%PDF-")) return { pictures: [await mark(file)], pageCount: 1 };
  const { openPdf } = await import("@/lib/printing/pdf-pages");
  const pdf = await openPdf(file);
  try {
    const pictures: Blob[] = [];
    // One at a time: these files can be big.
    for (let index = 0; index < Math.min(pdf.count, MAX_PREVIEW_PAGES); index++) pictures.push(await mark(await pdf.thumbnail(index, WIDTH)));
    return { pictures, pageCount: pdf.count };
  } finally {
    await pdf.close();
  }
}

/** Draws and stores the previews of one craft. Without `file`, its stored printable is fetched first. */
export async function makePreviews(templateId: string, file?: Blob, signal?: AbortSignal) {
  const address = `/api/templates/mine/${templateId}/previews`;
  let printable = file;
  if (!printable) {
    const link = await fetch(address, { signal });
    const { url, error } = await link.json() as { url?: string; error?: string };
    if (!link.ok || !url) throw new Error(error || "Unable to open the printable.");
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error("Unable to open the printable.");
    printable = await response.blob();
  }
  const drawn = await drawPreviews(printable);
  if (!drawn) return;
  signal?.throwIfAborted();
  const form = new FormData();
  form.set("pageCount", String(drawn.pageCount));
  drawn.pictures.forEach((picture, index) => form.append("page", picture, `${index + 1}.jpg`));
  const response = await fetch(address, { method: "POST", body: form, signal });
  if (!response.ok) throw new Error((await response.json().catch(() => null) as { error?: string } | null)?.error || "Couldn’t save the page previews.");
}
