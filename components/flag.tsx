import type { Locale } from "@/i18n/config";

// Small flags drawn here, not emoji: Windows shows flag emoji as two letters.

// 13 stripes and 50 stars in the real proportions; at this size the stars are dots.
const STARS = Array.from({ length: 9 }, (_, row) => Array.from({ length: row % 2 ? 5 : 6 }, (_, column) => ({ x: (row % 2 ? 12.67 : 6.33) + column * 12.67, y: 5.38 + row * 5.38 }))).flat();

const UnitedStates = () => (
  <svg viewBox="0 0 190 100" preserveAspectRatio="xMinYMid slice" className="h-full w-full">
    <path d="M0,0h190v100h-190z" fill="#B22234" />
    <path d="M0,11.54h190M0,26.92h190M0,42.31h190M0,57.69h190M0,73.08h190M0,88.46h190" stroke="#fff" strokeWidth="7.69" />
    <path d="M0,0h76v53.85h-76z" fill="#3C3B6E" />
    {STARS.map((star) => <circle key={`${star.x}-${star.y}`} cx={star.x} cy={star.y} r="2.1" fill="#fff" />)}
  </svg>
);

const Spain = () => (
  <svg viewBox="0 0 3 2" preserveAspectRatio="none" className="h-full w-full">
    <path d="M0,0h3v2h-3z" fill="#AA151B" />
    <path d="M0,.5h3v1h-3z" fill="#F1BF00" />
  </svg>
);

const Germany = () => (
  <svg viewBox="0 0 3 3" preserveAspectRatio="none" className="h-full w-full">
    <path d="M0,0h3v1h-3z" fill="#000" />
    <path d="M0,1h3v1h-3z" fill="#DD0000" />
    <path d="M0,2h3v1h-3z" fill="#FFCE00" />
  </svg>
);

const Japan = () => (
  <svg viewBox="0 0 3 2" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
    <path d="M0,0h3v2h-3z" fill="#fff" />
    <circle cx="1.5" cy="1" r=".6" fill="#BC002D" />
  </svg>
);

const France = () => (
  <svg viewBox="0 0 3 2" preserveAspectRatio="none" className="h-full w-full">
    <path d="M0,0h1v2h-1z" fill="#0055A4" />
    <path d="M1,0h1v2h-1z" fill="#fff" />
    <path d="M2,0h1v2h-1z" fill="#EF4135" />
  </svg>
);

// Three bands and the wheel in the middle; at this size its 24 spokes are a ring with a dot.
const India = () => (
  <svg viewBox="0 0 3 2" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
    <path d="M0,0h3v2h-3z" fill="#fff" />
    <path d="M0,0h3v.667h-3z" fill="#FF9933" />
    <path d="M0,1.333h3v.667h-3z" fill="#138808" />
    <circle cx="1.5" cy="1" r=".24" fill="none" stroke="#000080" strokeWidth=".07" />
    <circle cx="1.5" cy="1" r=".06" fill="#000080" />
  </svg>
);

// The green field, the yellow diamond and the blue globe; at this size the band and stars are left out.
const Brazil = () => (
  <svg viewBox="0 0 20 14" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
    <path d="M0,0h20v14h-20z" fill="#009C3B" />
    <path d="M10,1.7L18.3,7L10,12.3L1.7,7z" fill="#FFDF00" />
    <circle cx="10" cy="7" r="3.5" fill="#002776" />
  </svg>
);

const Russia = () => (
  <svg viewBox="0 0 3 3" preserveAspectRatio="none" className="h-full w-full">
    <path d="M0,0h3v1h-3z" fill="#fff" />
    <path d="M0,1h3v1h-3z" fill="#0039A6" />
    <path d="M0,2h3v1h-3z" fill="#D52B1E" />
  </svg>
);

const Italy = () => (
  <svg viewBox="0 0 3 2" preserveAspectRatio="none" className="h-full w-full">
    <path d="M0,0h1v2h-1z" fill="#009246" />
    <path d="M1,0h1v2h-1z" fill="#fff" />
    <path d="M2,0h1v2h-1z" fill="#CE2B37" />
  </svg>
);

const Netherlands = () => (
  <svg viewBox="0 0 3 3" preserveAspectRatio="none" className="h-full w-full">
    <path d="M0,0h3v1h-3z" fill="#AE1C28" />
    <path d="M0,1h3v1h-3z" fill="#fff" />
    <path d="M0,2h3v1h-3z" fill="#21468B" />
  </svg>
);

/** The flag shown for each language. A new language needs one here. */
const FLAGS: Record<Locale, () => React.ReactNode> = { en: UnitedStates, es: Spain, de: Germany, ja: Japan, fr: France, hi: India, pt: Brazil, ru: Russia, it: Italy, nl: Netherlands };

/** The flag that stands for a language, as a small picture with square corners. Decorative: the language's name is always beside it or in the label. */
export function Flag({ locale, className = "h-3.5 w-[21px]" }: { locale: Locale; className?: string }) {
  const Picture = FLAGS[locale];
  return <span aria-hidden="true" className={`inline-block shrink-0 overflow-hidden ring-1 ring-black/10 ${className}`}><Picture /></span>;
}
