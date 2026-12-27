// Icons for the navbar, filters and categories: minimal rounded outline icons (Lucide), drawn in the
// current text colour so they turn white on selected (brand) buttons.

import type React from "react";
import {
  Amphora, BookA, LayoutGrid, BookOpen, Box, Cake, Calculator, ClipboardList, Flame, FlaskConical, Flower, Flower2, Gift,
  GraduationCap, Hammer, Hand, Mars, MessageCircle, MoonStar, Palette, PartyPopper, PawPrint, PenLine,
  Pencil, Plus, Puzzle, Recycle, Rocket, Scissors, Search, Shapes, Snowflake, Sofa,
  Sparkles, Sun, UserRound, Users, Venus, WandSparkles, type LucideIcon,
} from "lucide-react";

type IconProps = { className?: string };

const STROKE = 1.8;

function outline(Icon: LucideIcon, defaultClassName = "h-5 w-5 shrink-0") {
  function OutlineIcon({ className = defaultClassName }: IconProps) {
    return <Icon aria-hidden="true" className={className} strokeWidth={STROKE} />;
  }
  return OutlineIcon;
}

/* Navigation */
/** The home mark, drawn for this site: a soft-cornered house with an arched door, in the same line weight as the other icons. */
export function HomeIcon({ className = "h-5 w-5 shrink-0" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M4.55 10.5 10.6 5.2a2.1 2.1 0 0 1 2.8 0l6.05 5.3c.5.4.75 1 .75 1.6v6.3a2.35 2.35 0 0 1-2.35 2.35H6.15A2.35 2.35 0 0 1 3.8 18.4v-6.3c0-.6.25-1.2.75-1.6Z" />
      <path d="M9.75 20.75v-4.4a2.25 2.25 0 0 1 4.5 0v4.4" />
    </svg>
  );
}
export const CategoriesIcon = outline(LayoutGrid, "h-5 w-5 shrink-0");
export const SearchIcon = outline(Search, "h-5 w-5 shrink-0");
export const ProfileIcon = outline(UserRound, "h-5 w-5 shrink-0");
export const AddIcon = outline(Plus, "h-5 w-5 shrink-0");
/**
 * The mark for a person's own library (saved, liked and downloaded crafts together), drawn for this site: a card with
 * a heart on it and the edge of another card behind, in the same line weight as the other icons.
 */
export function SavedIcon({ className = "h-5 w-5 shrink-0" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M7.25 3.75h9.5" />
      <rect x="3.75" y="7.25" width="16.5" height="13.5" rx="3.25" />
      <path d="M12 17.6c-2.45-1.5-3.9-2.8-3.9-4.45a2.05 2.05 0 0 1 3.9-.9 2.05 2.05 0 0 1 3.9.9c0 1.65-1.45 2.95-3.9 4.45Z" />
    </svg>
  );
}
/** The mark for new crafts, drawn for this site: one soft four-point star with a small twinkle beside it, in the same line weight as the other icons. */
export function NewIcon({ className = "h-5 w-5 shrink-0" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M10.25 5.25c.45 4.3 2.45 6.3 6.75 6.75-4.3.45-6.3 2.45-6.75 6.75-.45-4.3-2.45-6.3-6.75-6.75 4.3-.45 6.3-2.45 6.75-6.75Z" />
      <path d="M18.75 3.5v4M16.75 5.5h4" />
    </svg>
  );
}

/** The plan mark, drawn for this site: a crown with soft points over a band, in the same line weight as the other icons. */
export function CrownIcon({ className = "h-5 w-5 shrink-0" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3.75 7.9 8.2 11.5 12 4.75l3.8 6.75 4.45-3.6-1.55 8.75a1.35 1.35 0 0 1-1.33 1.1H6.63a1.35 1.35 0 0 1-1.33-1.1L3.75 7.9Z" />
      <path d="M7 20.75h10" />
    </svg>
  );
}
export const MoonIcon = outline(MoonStar, "h-5 w-5 shrink-0");

/* Filters and sorting */
export const CakeIcon = outline(Cake);
export const CraftShapesIcon = outline(Shapes);
export const GiftIcon = outline(Gift);
export const BoyIcon = outline(Mars);
export const GirlIcon = outline(Venus);
export const FlameIcon = outline(Flame);
export const SparkleIcon = outline(Sparkles);

/* Difficulty: custom toy-block icons, so the level reads at a glance:
   one block (Easy), two blocks (Medium), a three-block pyramid (Advanced). */
export type DifficultyLevel = "Easy" | "Medium" | "Advanced";

function OutlineSvg({ className, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={className} fill="none" stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

// A rounded toy block with a dot on its face; (x, y) is the top-left corner.
function Block({ x, y }: { x: number; y: number }) {
  return (
    <>
      <rect x={x} y={y} width={7.5} height={7.5} rx={1.8} />
      <circle cx={x + 3.75} cy={y + 3.75} r={0.9} fill="currentColor" stroke="none" />
    </>
  );
}

const DIFFICULTY_BLOCKS: Record<DifficultyLevel, Array<[number, number]>> = {
  Easy: [[8.25, 13]],
  Medium: [[3.25, 13], [13.25, 13]],
  Advanced: [[3.25, 13], [13.25, 13], [8.25, 3]],
};

/** Without a level (the Difficulty filter before one is chosen) it shows the whole pyramid. */
export function DifficultyIcon({ level, className = "h-5 w-5 shrink-0" }: IconProps & { level?: DifficultyLevel | null }) {
  return (
    <OutlineSvg className={className}>
      {DIFFICULTY_BLOCKS[level ?? "Advanced"].map(([x, y]) => <Block key={`${x}-${y}`} x={x} y={y} />)}
    </OutlineSvg>
  );
}

/** The Difficulty filter before a level is chosen: a little staircase going up. */
export function DifficultyStepsIcon({ className = "h-5 w-5 shrink-0" }: IconProps) {
  return (
    <OutlineSvg className={className}>
      <path d="M3.5 20h5v-5h5v-5h5V5h2" />
      <path d="M3.5 20h17" />
    </OutlineSvg>
  );
}

/* The marks on a template's card, drawn for this site as one set: solid shapes with soft corners, so that they read when small and on any picture. */
function SolidSvg({ className = "h-4 w-4 shrink-0", children }: IconProps & { children: React.ReactNode }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" strokeLinejoin="round" className={className}>{children}</svg>;
}
/** One of the week's most downloaded crafts. */
export const FlameSolidIcon = (props: IconProps) => (
  <SolidSvg {...props}>
    <path fillRule="evenodd" d="M12.8 1.9c.5 3-.9 4.8-2.8 6.9-2.3 2.5-5 4.3-5 7.2a7 6.5 0 0 0 14 0c0-2.6-1-4.6-2.5-6.2-.3 1.1-.9 1.8-1.8 2.2.4-4.1-.1-7.7-1.9-10.1ZM12 20.3c-1.7 0-3-1.1-3-2.7s1.4-2.6 3-4.2c1.6 1.6 3 2.6 3 4.2s-1.3 2.7-3 2.7Z" />
  </SolidSvg>
);
/** A free craft. */
export const GiftSolidIcon = (props: IconProps) => (
  <SolidSvg {...props}>
    <path d="M11.1 7.3C10.3 4.7 9 3 7.3 3a2.15 2.15 0 0 0 0 4.3ZM12.9 7.3C13.7 4.7 15 3 16.7 3a2.15 2.15 0 0 1 0 4.3Z" />
    <path d="M4.7 8.5h6.4v3.9H3.2V10a1.5 1.5 0 0 1 1.5-1.5ZM12.9 8.5h6.4a1.5 1.5 0 0 1 1.5 1.5v2.4h-7.9ZM4.5 14h6.6v7H6.7a2.2 2.2 0 0 1-2.2-2.2ZM12.9 14h6.6v4.8a2.2 2.2 0 0 1-2.2 2.2h-4.4Z" />
  </SolidSvg>
);
/** Popular this month. */
export const StarSolidIcon = (props: IconProps) => (
  <SolidSvg {...props}>
    <path stroke="currentColor" strokeWidth={2.2} d="m12 4 2.35 5.05 5.5.7-4.05 3.8 1.05 5.45L12 16.3 7.15 19l1.05-5.45-4.05-3.8 5.5-.7Z" />
  </SolidSvg>
);
/** It has a video. */
export const PlaySolidIcon = (props: IconProps) => (
  <SolidSvg {...props}>
    <path stroke="currentColor" strokeWidth={2.6} d="M8.5 5.8v12.4l9.8-6.2Z" />
  </SolidSvg>
);
/** More to do with it. */
export const MoreSolidIcon = (props: IconProps) => (
  <SolidSvg {...props}>
    <circle cx="5.2" cy="12" r="2.1" />
    <circle cx="12" cy="12" r="2.1" />
    <circle cx="18.8" cy="12" r="2.1" />
  </SolidSvg>
);

/* Drawn for the filter row, in the same line weight as the other icons. */
/** The "new" sticker from a shop shelf: a burst with an N in it. */
export function NewStickerIcon({ className = "h-5 w-5 shrink-0" }: IconProps) {
  return (
    <OutlineSvg className={className}>
      <path d="M12.00 2.00L14.15 3.98L17.00 3.34L17.87 6.13L20.66 7.00L20.02 9.85L22.00 12.00L20.02 14.15L20.66 17.00L17.87 17.87L17.00 20.66L14.15 20.02L12.00 22.00L9.85 20.02L7.00 20.66L6.13 17.87L3.34 17.00L3.98 14.15L2.00 12.00L3.98 9.85L3.34 7.00L6.13 6.13L7.00 3.34L9.85 3.98Z" />
      <path d="M9.6 15V9l4.8 6V9" />
    </OutlineSvg>
  );
}

/** A boy's face: short hair swept to one side, and ears. */
export function BoyFaceIcon({ className = "h-5 w-5 shrink-0" }: IconProps) {
  return (
    <OutlineSvg className={className}>
      <path d="M5 11.5v2a7 7 0 0 0 14 0v-2" />
      <path d="M5 11.5C4 6 7 3 12 3s8 3 7 8.5c-3.8 0-6.7-.9-8-3-1.2 2-3.3 3-6 3Z" />
      <path d="M5 12.2a1.7 1.7 0 0 0 0 3.4M19 12.2a1.7 1.7 0 0 1 0 3.4" />
      <path d="M9.5 14.3v.01M14.5 14.3v.01M10.3 17.2c1 .7 2.4.7 3.4 0" />
    </OutlineSvg>
  );
}

/** A girl's face: hair parted in the middle, with two bunches. */
export function GirlFaceIcon({ className = "h-5 w-5 shrink-0" }: IconProps) {
  return (
    <OutlineSvg className={className}>
      <path d="M5.5 11.5v2a6.5 6.5 0 0 0 13 0v-2" />
      <path d="M5.5 11.5C5 6 7.5 3 12 3s7 3 6.5 8.5C15.5 11.3 13.3 10 12 7.5c-1.3 2.5-3.5 3.8-6.5 4Z" />
      <path d="M5.3 11.5C3 13 2 16 2.5 19.5c2-.2 3.6-1 4.4-2.5M18.7 11.5c2.3 1.5 3.3 4.5 2.8 8-2-.2-3.6-1-4.4-2.5" />
      <path d="M9.7 14.3v.01M14.3 14.3v.01M10.5 17.2c.9.6 2.1.6 3 0" />
    </OutlineSvg>
  );
}

/* Categories: matched by name first (so each subcategory gets its own), then the stored icon key. */
const CATEGORY_ICONS_BY_NAME: Record<string, LucideIcon> = {
  diy: Hammer,
  coloring: Palette,
  activities: Puzzle,
  drawing: Pencil,
  worksheets: ClipboardList,
  "craft classes": GraduationCap,
  stories: BookOpen,
  paper: Scissors,
  "paper crafts": Scissors,
  origami: Scissors,
  clay: Amphora,
  recycled: Recycle,
  decor: PartyPopper,
  "diy decor": PartyPopper,
  gifts: Gift,
  animals: PawPrint,
  nature: Flower2,
  mandalas: Flower,
  fantasy: WandSparkles,
  seasonal: Snowflake,
  tracing: PenLine,
  indoor: Sofa,
  outdoor: Sun,
  stem: Rocket,
  sensory: Hand,
  group: Users,
  people: UserRound,
  cartoons: MessageCircle,
  objects: Box,
  math: Calculator,
  literacy: BookA,
  science: FlaskConical,
  puzzles: Puzzle,
  painting: Palette,
};

const CATEGORY_ICONS_BY_KEY: Record<string, LucideIcon> = {
  hammer: Hammer,
  palette: Palette,
  puzzle: Puzzle,
  pencil: Pencil,
  "clipboard-list": ClipboardList,
  "graduation-cap": GraduationCap,
  "book-open": BookOpen,
};

export function CategoryOutlineIcon({ name, icon, className = "h-5 w-5 shrink-0" }: IconProps & { name?: string | null; icon?: string | null }) {
  const Icon = CATEGORY_ICONS_BY_NAME[(name ?? "").trim().toLowerCase()] ?? CATEGORY_ICONS_BY_KEY[icon ?? ""] ?? Shapes;
  return <Icon aria-hidden="true" className={className} strokeWidth={STROKE} />;
}
