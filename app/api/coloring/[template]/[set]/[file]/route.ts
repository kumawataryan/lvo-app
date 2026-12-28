import { getCardsByIds } from "@/lib/templates/cached";
import { getColoring, openDrawing } from "@/lib/templates/coloring";
import { coloringAccess } from "@/lib/templates/coloring-access";
import { colorsOf } from "@/lib/templates/coloring-colors";

// Gives out the drawings of the crafts that can be colored online. Free crafts are for everyone; the drawings of a paid
// one, also the small ones for choosing a page, only for people with a plan. The pictures in colors, which a craft's own
// page shows, are for everyone: "<page>-colors.webp" is made here from the drawing.

const nothing = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(_request: Request, { params }: { params: Promise<{ template: string; set: string; file: string }> }) {
  const { template, set, file } = await params;
  const [, page, kind, type] = /^([1-9]\d{0,3})(-small|-colors)?\.(webp|png)$/.exec(file) ?? [], colors = kind === "-colors";
  const coloring = page ? await getColoring(template) : null;
  if (!coloring || coloring.set !== set || type !== (colors ? "webp" : coloring.type) || !coloring.pages.some((one) => one.page === Number(page))) return nothing(404);
  try {
    const [card] = await getCardsByIds([template]);
    if (!card) return nothing(404);
    if (!colors && !card.isFree && !(await coloringAccess()).paid) return nothing(403);
    // Browsers keep it for good: a new file for the craft makes a new set, with addresses of its own. The host's own copy,
    // which is for everyone, lasts a day: a free craft can become a paid one.
    const keep = colors || card.isFree ? "public, max-age=31536000, immutable, s-maxage=86400" : "private, max-age=31536000, immutable";
    const picture = colors ? await colorsOf(`${template}/${set}/${page}.${coloring.type}`) : await openDrawing(`${template}/${set}/${file}`);
    return new Response(picture, { headers: { "Content-Type": `image/${type}`, "Cache-Control": keep, "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    console.error(error);
    return nothing(500);
  }
}
