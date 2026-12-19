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

/** The flag shown for each language. A new language needs one here. */
const FLAGS: Record<Locale, () => React.ReactNode> = { en: UnitedStates, es: Spain, de: Germany, ja: Japan, fr: France };

/** The flag that stands for a language, as a small picture with square corners. Decorative: the language's name is always beside it or in the label. */
export function Flag({ locale, className = "h-3.5 w-[21px]" }: { locale: Locale; className?: string }) {
  const Picture = FLAGS[locale];
  return <span aria-hidden="true" className={`inline-block shrink-0 overflow-hidden ring-1 ring-black/10 ${className}`}><Picture /></span>;
}
