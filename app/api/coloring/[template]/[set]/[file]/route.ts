import { getCardsByIds } from "@/lib/templates/cached";
import { getColoring, openDrawing } from "@/lib/templates/coloring";
import { coloringAccess } from "@/lib/templates/coloring-access";

// Gives out the drawings of the crafts that can be colored online. Free crafts are for everyone; the drawing of a paid
// one only for people with a plan. The small ones, for choosing a page, are too small to be worth more than their
// address, which only the page made for such people has.

const nothing = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(_request: Request, { params }: { params: Promise<{ template: string; set: string; file: string }> }) {
  const { template, set, file } = await params;
  const [, page, small] = /^([1-9]\d{0,3})(-small)?\.(?:webp|png)$/.exec(file) ?? [];
  const coloring = page ? await getColoring(template) : null;
  if (!coloring || coloring.set !== set || !file.endsWith(`.${coloring.type}`) || !coloring.pages.some((one) => one.page === Number(page))) return nothing(404);
  try {
    const [card] = await getCardsByIds([template]);
    if (!card) return nothing(404);
    if (!small && !card.isFree && !(await coloringAccess()).paid) return nothing(403);
    // Browsers keep it for good: a new file for the craft makes a new set, with addresses of its own. The host's own copy,
    // which is for everyone, lasts a day: a free craft can become a paid one.
    const keep = small || card.isFree ? "public, max-age=31536000, immutable, s-maxage=86400" : "private, max-age=31536000, immutable";
    return new Response(await openDrawing(`${template}/${set}/${file}`), { headers: { "Content-Type": `image/${coloring.type}`, "Cache-Control": keep, "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    console.error(error);
    return nothing(500);
  }
}
