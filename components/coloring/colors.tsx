"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type WheelEvent } from "react";

import { luminance, mixerColor, PALETTES, shades, type PaletteId, type Swatch } from "@/lib/coloring/palettes";

import { Icon } from "./icons";
import { Slider } from "./slider";

/** Their own colors are a palette too: the ones used in this picture, and the ones they mixed. */
export type AnyPalette = PaletteId | "mine";
/** A chosen color: one of a palette, and which of its five shades. */
export type ChosenColor = { palette: AnyPalette; base: string; shade: number };
export const hexOf = ({ base, shade }: ChosenColor) => shades(base)[shade];

/** Where a palette's color itself is among its shades. */
export const PLAIN = 2;
export const swatchesOf = (palette: AnyPalette, mine: string[]): Swatch[] => (palette === "mine" ? mine.map((hex) => ({ hex })) : (PALETTES.find(({ id }) => id === palette) ?? PALETTES[0]).swatches);
/** Too light to be seen on white without an edge. */
export const isLight = (hex: string) => luminance(hex) > 232;
/** Black on light colors, white on dark ones. */
export const inkOn = (hex: string) => (luminance(hex) > 150 ? "#1C1C21" : "#FFFFFF");

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A second tap this soon after a color was picked is the same tap of a quick finger, not another color. */
const SAME_TAP_MS = 320;
/** About how wide a color is, on phones and on larger screens. They are never squeezed: what does not fit is scrolled to. */
const WIDE_ON_PHONES = 50, WIDE = 62;

/**
 * The row of colors, across the whole screen. It begins with the button for all palettes (`children`), and the colors follow
 * without a gap. The chosen one opens into its shades. If not all colors fit, the row ends with half a one, so it is plain to
 * see that there are more. On a computer a row that fits stands in the middle of the screen.
 */
export function ColorStrip({ palette, swatches, chosen, onPick, children }: { palette: AnyPalette; swatches: Swatch[]; chosen: ChosenColor; onPick: (color: ChosenColor, index: number) => void; children: ReactNode }) {
  const t = useTranslations("coloring");
  const rowRef = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  /** How wide a color is, and how many whole ones are in view. The row always rests where a whole one follows the button. */
  const fits = useRef({ pitch: 50, whole: 6 });
  const pickedAt = useRef(-Infinity);
  /** Where on the screen the color was when it was tapped. */
  const tapped = useRef<number | null>(null);
  const shown = useRef<AnyPalette | null>(null);
  const settling = useRef(0);

  const selected = chosen.palette === palette ? swatches.findIndex(({ hex }) => hex === chosen.base) : -1;
  const { shade } = chosen;
  /** Whether there are more colors before and after the ones in view. */
  const [more, setMore] = useState({ before: false, after: true });
  const look = useCallback(() => {
    const strip = ref.current;
    if (!strip) return;
    const before = strip.scrollLeft > 4, after = strip.scrollLeft < strip.scrollWidth - strip.clientWidth - 4;
    setMore((known) => (known.before === before && known.after === after ? known : { before, after }));
  }, []);
  /** Brings the chosen color and its shades into view: with two others before them, or, `gently`, only as far as it takes. */
  const reveal = useCallback((gently = false) => {
    const strip = ref.current, group = strip?.querySelector<HTMLElement>(".coloring-shades");
    if (!strip || !group) return;
    const { pitch, whole } = fits.current, from = group.offsetLeft;
    const left = Math.min(from, Math.max(from + group.offsetWidth - whole * pitch, gently ? strip.scrollLeft : from - 2 * pitch));
    strip.scrollTo({ left, behavior: gently && !calm() ? "smooth" : "instant" });
  }, []);
  /** The button, some whole colors, and about half of one fill the row, unless all fit. In whole pixels, so that no hairline of another color is left at the button. */
  const measure = useCallback(() => {
    const row = rowRef.current, strip = ref.current;
    if (!row || !strip) return;
    const edge = parseFloat(getComputedStyle(row).paddingLeft), width = row.clientWidth - edge;
    // All of them, if they need not be more than a trifle narrower for it.
    const tabs = strip.querySelectorAll(".coloring-tab").length, each = Math.min(WIDE, Math.floor((width - edge) / (tabs + 1)));
    const all = window.matchMedia("(min-width: 1033px)").matches && each >= WIDE - 4;
    const whole = all ? tabs : Math.max(4, Math.round(width / (window.matchMedia("(min-width: 560px)").matches ? WIDE : WIDE_ON_PHONES) - 1.5));
    const pitch = all ? each : Math.floor(width / (whole + 1.5));
    fits.current = { pitch, whole };
    row.style.setProperty("--pitch", `${pitch}px`);
    row.style.setProperty("--whole", `${whole}`);
    row.style.setProperty("--lead", `${all ? Math.floor((row.clientWidth - (tabs + 1) * pitch) / 2 - edge) : 0}px`);
  }, []);
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const watch = new ResizeObserver(() => { measure(); reveal(); look(); });
    watch.observe(row);
    return () => watch.disconnect();
  }, [measure, look, reveal]);

  useLayoutEffect(() => {
    const strip = ref.current;
    if (!strip) return;
    const another = shown.current !== palette;
    shown.current = palette;
    measure();
    if (selected < 0) { if (another) strip.scrollTo({ left: 0, behavior: "instant" }); look(); return; }
    const tab = strip.querySelector<HTMLElement>('[aria-pressed="true"]');
    // Opening its shades moves everything beside it. It stays under the finger, and moves only if its shades are cut off.
    window.clearTimeout(settling.current);
    strip.style.scrollSnapType = "none";
    if (tab && tapped.current !== null) strip.scrollLeft += tab.getBoundingClientRect().left - tapped.current;
    tapped.current = null;
    reveal(!another);
    look();
    settling.current = window.setTimeout(() => { strip.style.scrollSnapType = ""; }, 700);
  }, [palette, selected, shade, swatches.length, measure, look, reveal]);
  useEffect(() => () => window.clearTimeout(settling.current), []);

  const wheel = (event: WheelEvent<HTMLDivElement>) => {
    const strip = event.currentTarget;
    strip.style.scrollSnapType = "none";
    // It only knows up and down; here that means left and right.
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) strip.scrollLeft += event.deltaY;
    window.clearTimeout(settling.current);
    settling.current = window.setTimeout(() => { strip.style.scrollSnapType = ""; }, 200);
  };
  const pick = (event: MouseEvent<HTMLButtonElement>, index: number, next: number) => {
    const button = event.currentTarget;
    if (index !== selected && event.timeStamp - pickedAt.current < SAME_TAP_MS) return;
    pickedAt.current = event.timeStamp;
    tapped.current = button.getBoundingClientRect().left;
    onPick({ palette, base: swatches[index].hex, shade: next }, index);
  };
  /** On to the next colors; from the last ones back to the first. */
  const further = () => {
    const strip = ref.current;
    if (!strip) return;
    const { pitch, whole } = fits.current;
    strip.scrollTo({ left: more.after ? strip.scrollLeft + (whole - 1) * pitch : 0, behavior: calm() ? "instant" : "smooth" });
  };

  return (
    <div ref={rowRef} data-before={more.before} className="coloring-colors">
      {children}
      <div ref={ref} role="group" aria-label={t("colors.label")} onWheel={wheel} onScroll={look} className="coloring-strip">
        {swatches.map(({ hex, name }, index) => {
          const label = name ? t(`colors.${name}`) : palette === "mine" ? t("colors.mine", { number: index + 1 }) : t("colors.numbered", { palette: t(`palettes.${palette}`), number: index + 1 });
          if (index !== selected) return <button key={hex} type="button" aria-label={label} data-light={isLight(hex)} onClick={(event) => pick(event, index, PLAIN)} className="coloring-tab" style={{ background: hex }} />;
          return (
            <div key={hex} role="group" aria-label={label} className="coloring-shades">
              {shades(hex).map((tone, number) => (
                <button
                  key={number} type="button" aria-pressed={number === shade} aria-label={t("colors.shade", { color: label, number: number + 1 })} data-light={isLight(tone)} data-between={number % 2 === 1}
                  onClick={(event) => pick(event, index, number)} className="coloring-tab coloring-shade-tab" style={{ background: tone }}
                >
                  {number === shade ? <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill={inkOn(tone)} /></svg> : null}
                </button>
              ))}
            </div>
          );
        })}
      </div>
      {/* Only for fingers and mice: with the keyboard every color is reached anyway. */}
      {more.before || more.after ? <button type="button" aria-hidden="true" tabIndex={-1} data-back={!more.after} onClick={further} className="coloring-more"><Icon name="arrow" size={28} /></button> : null}
    </div>
  );
}

/** All palettes, over the row of colors. */
export function Palettes({ palette, mine, onPick, onMix }: { palette: AnyPalette; mine: string[]; onPick: (palette: AnyPalette) => void; onMix: () => void }) {
  const t = useTranslations("coloring");
  return (
    <div role="group" aria-label={t("palettes.label")} className="coloring-popover coloring-all-palettes">
      <button type="button" onClick={onMix} className="coloring-palette"><Icon name="mix" size={44} /><span>{t("palettes.any")}</span></button>
      {([...(mine.length ? ["mine" as const] : []), ...PALETTES.map(({ id }) => id)]).map((id) => (
        <button key={id} type="button" aria-pressed={id === palette} onClick={() => onPick(id)} className="coloring-palette">
          <span aria-hidden="true" className="coloring-dots">{swatchesOf(id, mine).slice(0, 6).map(({ hex }) => <span key={hex} data-light={isLight(hex)} style={{ background: hex }} />)}</span>
          <span>{t(`palettes.${id}`)}</span>
        </button>
      ))}
    </div>
  );
}

/** Mixes any color: which one, and how dark. */
export function Mixer({ hue, dark, onMix, onBack }: { hue: number; dark: number; onMix: (hue: number, dark: number) => void; onBack: () => void }) {
  const t = useTranslations("coloring");
  const mixed = mixerColor(hue, dark);
  return (
    <div role="group" aria-label={t("palettes.any")} className="coloring-popover">
      <div className="coloring-picker">
        <div className="flex items-center gap-3">
          <button type="button" aria-label={t("picker.back")} onClick={onBack} className="coloring-round"><Icon name="back" size={30} /></button>
          <span role="img" aria-label={t("picker.chosen")} className="coloring-mixed" style={{ background: mixed }} />
        </div>
        <Slider label={t("picker.color")} value={hue} max={359} step={1} onChange={(next) => onMix(next, dark)} bar={<span className="coloring-tones" style={{ background: "linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }} />} knob={<span className="coloring-bead" style={{ background: mixerColor(hue, 0.5) }} />} />
        <Slider label={t("picker.tone")} value={dark} max={1} step={0.01} onChange={(next) => onMix(hue, next)} bar={<span className="coloring-tones" style={{ background: `linear-gradient(90deg, ${[0, 0.5, 1].map((tone) => mixerColor(hue, tone)).join(", ")})` }} />} knob={<span className="coloring-bead" style={{ background: mixed }} />} />
      </div>
    </div>
  );
}
