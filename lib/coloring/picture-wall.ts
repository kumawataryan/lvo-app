// The grid of pages to choose from (components/coloring/pages.tsx). It is as wide as the screen on every device, in straight
// columns of cards that are all the same size. Of the numbers of columns that suit a screen it has the one that leaves the
// fewest places empty in the last row.

/** The site's usual columns, for when there are too many pictures to have all in view: from this width on, so many. */
const USUAL = [[0, 2], [640, 3], [1024, 4], [1033, 5], [1280, 6], [1536, 8]] as const;
const MOST_ROWS = 10, GAP = 24;
/** On a screen as large as an iMac's (the room between its edges) at least so many stand side by side: fewer would be far too wide. */
const LARGE = 1800, sideBySide = (shape: number) => (shape < 1 ? 5 : 6);
/** A picture that is less wide is too small for small fingers. A phone has room for two that are a little smaller. */
const least = (across: number) => (across > 2 ? 168 : 150);

/**
 * The rows of so many pictures, as rules for `wall` (.picture-wall in globals.css has the rest). `shape` is how
 * wide a picture is by its height. All in CSS, so that the first paint is right on every screen.
 */
export function wallRules(wall: string, count: number, shape: number) {
  const columns = (across: number, more = "") => `${wall}{--across:${across};${more}}`;
  const empty = (across: number) => (across - (count % across)) % across;
  // The page scrolls, and the cards have the shape of the pictures.
  const scrolling = USUAL.map(([from, usual]) => {
    const others = [usual + 1, usual - 1].filter((across) => across > 2 && (from - 40 - (across - 1) * GAP) / across >= least(across));
    return `@media (min-width:${from}px){${columns([usual, ...others].reduce((best, across) => (empty(across) < empty(best) ? across : best)))}}`;
  });

  // Or all are in view, in as many rows as make them largest. With more rows fewer stand in each, which is better the less
  // wide a screen is for its height; from which shape of it on, is where the one is limited by its width as the other by its height.
  const ways: Array<{ rows: number; across: number }> = [];
  for (let rows = 1; rows <= Math.min(count, MOST_ROWS); rows++) {
    const across = Math.ceil(count / rows);
    if (across !== ways.at(-1)?.across) ways.push({ rows, across });
  }
  const inView = (some: typeof ways, atLeast = 0) => some.map(({ rows, across }, index) => {
    const from = some[index + 1] ? (across * shape) / some[index + 1].rows : 0, wide = least(across);
    return `@container (min-aspect-ratio:${from.toFixed(3)}) and (min-width:${Math.max(atLeast, across * wide + (across - 1) * GAP)}px) and (min-height:${Math.ceil((rows * wide) / shape + (rows - 1) * GAP)}px){${columns(across, `--rows:${rows};--stretch:1.14`)}}`;
  }).reverse();
  const large = ways.filter(({ across }) => across >= Math.min(count, sideBySide(shape)));
  return [...scrolling, ...inView(ways), ...inView(large, LARGE)].join("\n");
}
