"use client";

import "./coloring.css";

import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties } from "react";

import { toast } from "@/components/ui/toast";
import { useRouter } from "@/i18n/navigation";
import type { BrushKind } from "@/lib/coloring/brushes";
import { ColoringEngine } from "@/lib/coloring/engine";
import { Keeper } from "@/lib/coloring/keeper";
import { mixerColor } from "@/lib/coloring/palettes";
import type { OpenPicture } from "@/lib/coloring/pictures";
import { keepMixed, setPreferences, usePreferences } from "@/lib/coloring/preferences";
import { lift, playBack, playCheer, playColor, playFill, playForward, playTap, rub, setSound, wakeSound } from "@/lib/coloring/sound";
import { ColoringStage, type Choices, type Tool } from "@/lib/coloring/stage";
import { TWICE_MS } from "@/lib/coloring/taps";
import type { FillKind } from "@/lib/coloring/textures";
import type { Thing, Workshop } from "@/lib/coloring/things";
import { readWork, type Sheet } from "@/lib/coloring/works";
import { useDownloadLimitOpen } from "@/lib/downloads/quota-client";
import { goBack } from "@/lib/go-back";

import { ColorStrip, hexOf, Mixer, Palettes, PLAIN, swatchesOf, type AnyPalette, type ChosenColor } from "./colors";
import { lexend } from "./font";
import { GoldenTicket } from "./golden-ticket";
import { BrushIcon, EraserIcon, FillIcon, Icon, PaletteIcon } from "./icons";
import { Photo } from "./photo";
import { Settings } from "./settings";
import { Sliders, SLIDERS_AT_HAND, type SlidersPlace } from "./sliders";
import { fetchWorkshop, openWorkshop, ThingPicture, WorkshopContext } from "./thing-picture";
import { Tray } from "./tray";

const TOOLS: Tool[] = ["fill", "brush", "eraser"];
/** Leaving waits for the picture to be saved, but never longer than this. */
const LONGEST_WAIT_MS = 2500;
/** After this many strokes and fills, two fingers are shown how to zoom. */
const HINT_AFTER = 3;
const MOST_USED = 18;
/** After a choice the page waits this long, for the second tap of a quick finger. */
const SECOND_TAP_MS = 350;
const TOOL_IN_HAND = '.coloring-tool[aria-pressed="true"]';

/** For those with a keyboard: what opens takes over from its button, and gives back to it when it closes. */
const goOnFrom = (next: string) => {
  if (document.activeElement?.matches(":focus-visible")) window.requestAnimationFrame(() => document.querySelector<HTMLElement>(next)?.focus({ preventScroll: true }));
};

/** Until the picture is there. */
const NONE: OpenPicture = { id: "", name: "", src: "", width: 3, height: 4, craft: { slug: "", page: 1, only: true } };

type Opened = { engine: ColoringEngine; stage: ColoringStage; keeper: Keeper };

/** The coloring page: the picture, a row of colors and three tools. Everything else opens over it and goes away by itself. */
export function ColoringEditor({ picture: asked, work, subscribed }: { /** Without a plan there is a golden ticket that leads to them. */ subscribed: boolean; /** Null when only this device still has it: then the work brings its own. */ picture: OpenPicture | null; /** The one from "My art" to go on with. */ work: string | null }) {
  const t = useTranslations("coloring");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const { sound, inside, hideBrush, zoomShown, mixed } = usePreferences();
  // As it first came: loading the page's data again must not take the picture out of their hands.
  const [given] = useState(asked);
  /** What the work brought. It counts for more: the craft may have changed since. */
  const [brought, setBrought] = useState<OpenPicture | null>(null);
  const picture = brought ?? given ?? NONE;
  const { name } = picture;

  const [tool, setTool] = useState<Tool>("brush");
  /** The tool to go back to when a color is picked with the eraser in the hand. */
  const [before, setBefore] = useState<Tool>("brush");
  const [brush, setBrush] = useState<BrushKind>("paint");
  const [fill, setFill] = useState<FillKind>("solid");
  const [size, setSize] = useState(1);
  const [texture, setTexture] = useState(1);
  const [alpha, setAlpha] = useState(1);
  const [first, setFirst] = useState<ChosenColor>({ palette: "crayons", base: "#E23D3D", shade: PLAIN });
  /** The other end of a blend. */
  const [second, setSecond] = useState<ChosenColor>({ palette: "crayons", base: "#F9C22E", shade: PLAIN });
  /** Which of the two the row of colors is for. */
  const [slot, setSlot] = useState<0 | 1>(0);
  const [palette, setPalette] = useState<AnyPalette>("crayons");
  const [mixer, setMixer] = useState({ hue: 285, dark: 0.42 });
  const [mixing, setMixing] = useState<string | null>(null);
  /** The colors on this picture, for "My colors". */
  const [used, setUsed] = useState<string[]>([]);

  const [tray, setTray] = useState(false);
  const [popover, setPopover] = useState<"palettes" | "mixer" | null>(null);
  const [settings, setSettings] = useState(false);
  const [photo, setPhoto] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [hint, setHint] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const plansOpen = useDownloadLimitOpen() !== null;

  const [opened, setOpened] = useState<Opened | null>(null);
  const [workshop, setWorkshop] = useState<Workshop | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState({ undo: false, redo: false, colored: false });
  const [zoomed, setZoomed] = useState(false);

  const paperRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const usedRef = useRef<string[]>([]);
  const made = useRef(0);
  const warned = useRef(false);
  const hintTimer = useRef(0);
  /** When a tray or the palettes opened. */
  const openedAt = useRef(0);

  const color = hexOf(first), color2 = hexOf(second);
  const choices = useMemo<Choices>(() => ({ tool, brush, fill, color, color2, size, texture, alpha, inside, showBrush: !hideBrush }), [tool, brush, fill, color, color2, size, texture, alpha, inside, hideBrush]);
  const covered = tray || popover !== null;
  const blending = tool === "fill" && fill === "gradient";
  const mine = useMemo(() => [...new Set([...used, ...(mixing ? [mixing] : []), ...mixed])], [used, mixing, mixed]);

  // --- Opening the picture and keeping it ------------------------------------------------------------------------------

  /** Everything that lies over the page makes way. */
  const clearAway = () => {
    if (document.activeElement?.closest(".coloring-tray, .coloring-popover")) goOnFrom(popover ? ".coloring-palettes" : TOOL_IN_HAND);
    if (popover === "mixer" && mixing) keepMixed(mixing);
    setPopover(null);
    setTray(false);
    if (slot) { setSlot(0); setPalette(first.palette); }
  };
  const firstChoices = useEffectEvent(() => choices);
  const touched = useEffectEvent(() => {
    if (tray || popover) clearAway();
    window.clearTimeout(hintTimer.current);
    if (hint) setHint(false);
  });
  const viewed = useEffectEvent((changed: boolean) => {
    setZoomed(changed);
    // They found out by themselves.
    if (changed && !zoomShown) setPreferences({ zoomShown: true });
  });
  const colored = useEffectEvent((what: "fill" | "stroke") => {
    if (what === "fill") playFill("fill");
    const fresh = what === "fill" ? (fill === "gradient" ? [color, color2] : [color]) : tool === "brush" && brush !== "rainbow" ? [color] : [];
    if (fresh.some((hex) => !used.includes(hex))) setUsed([...new Set([...used, ...fresh])].slice(-MOST_USED));
    made.current += 1;
    if (made.current < HINT_AFTER || zoomShown || !window.matchMedia("(pointer: coarse)").matches) return;
    window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => { setHint(true); setPreferences({ zoomShown: true }); hintTimer.current = window.setTimeout(() => setHint(false), 5200); }, 900);
  });
  // Every save tries again, but it is said only once.
  const cannotKeep = useEffectEvent(() => { if (!warned.current) { warned.current = true; toast.add({ title: t("editor.notKept"), timeout: 9000 }); } });
  useEffect(() => { usedRef.current = used; }, [used]);

  useEffect(() => {
    const paper = paperRef.current, sheet = pageRef.current;
    if (!paper || !sheet) return;
    let gone = false;
    let close = () => {};

    const open = async () => {
      // The browser's Forward brings this page as it was first opened, but the address names the picture it became.
      const kept = new URLSearchParams(window.location.search).get("work") ?? work;
      // The address can name one that was deleted, or colored on another device: then it is a new page.
      const saved = kept ? await readWork(kept).catch((error) => { if (!given) throw error; return undefined; }) : undefined;
      let craft: Sheet | undefined = saved?.sheet;
      const opening = saved ? { ...saved.sheet, id: saved.picture, src: "", craft: saved.sheet } : given;
      if (!opening) {
        // Nor may it be opened new here: without the work, the address asks for a plan or says that the craft is gone.
        if (gone) return;
        const address = new URL(window.location.href);
        address.searchParams.delete("work");
        window.location.replace(address);
        return;
      }
      if (craft) setBrought(opening);
      else {
        const answer = await fetch(opening.src);
        if (!answer.ok) throw new Error(`The drawing did not come (${answer.status}).`);
        const { name, width, height } = opening;
        craft = { ...opening.craft, name, width, height, drawing: await answer.blob() };
      }
      if (gone) return;
      const address = URL.createObjectURL(craft.drawing);
      const engine = await ColoringEngine.open({ ...opening, src: address }, saved?.paint ?? null).finally(() => URL.revokeObjectURL(address));
      if (gone) { engine.close(); return; }

      const keeper = new Keeper(engine, { picture: opening.id, sheet: craft }, saved?.id ?? null, {
        // From now on a reload, or the browser's Back, opens this very picture again.
        onNamed: (id) => {
          if (gone) return;
          const address = new URL(window.location.href);
          address.searchParams.set("work", id);
          window.history.replaceState(null, "", `${address.pathname}${address.search}`);
        },
        onFailed: () => { if (!gone) cannotKeep(); },
        colors: () => usedRef.current,
      });
      const look = () => setPage({ undo: engine.canUndo, redo: engine.canRedo, colored: engine.colored });
      engine.onChange = () => { look(); keeper.touch(); };
      sheet.replaceChildren(...engine.sheets);
      const stage = new ColoringStage(paper, sheet, engine, firstChoices(), { onTouch: touched, onMade: colored, onRub: rub, onLift: lift, onView: viewed });

      // The app may be closed, or the phone locked, at any moment.
      const hide = () => { if (document.visibilityState === "hidden") void keeper.save(); };
      const goAway = () => void keeper.save();
      document.addEventListener("visibilitychange", hide);
      window.addEventListener("pagehide", goAway);
      close = () => {
        document.removeEventListener("visibilitychange", hide);
        window.removeEventListener("pagehide", goAway);
        stage.close();
        lift();
        void keeper.save().finally(() => engine.close());
      };
      look();
      if (saved?.colors) setUsed(saved.colors);
      setOpened({ engine, stage, keeper });
    };
    open().catch(() => { if (!gone) setFailed(true); });

    return () => { gone = true; close(); setOpened(null); };
  }, [given, work, attempt]);

  // The 3D tools come after the picture, so that they never keep it waiting.
  useEffect(() => {
    if (!opened) { fetchWorkshop().catch(() => {}); return; }
    let gone = false;
    void openWorkshop().then((made3d) => {
      if (gone || !made3d) return;
      setWorkshop(made3d);
      opened.stage.take(made3d.hand({ still: window.matchMedia("(prefers-reduced-motion: reduce)").matches }));
    });
    return () => { gone = true; };
  }, [opened]);

  // Before the choice, so that a tool picked in a tray shows itself once the tray has gone.
  useEffect(() => opened?.stage.cover(covered), [opened, covered]);
  useEffect(() => opened?.stage.choose(choices), [opened, choices]);
  useEffect(() => setSound(sound), [sound]);
  // A moment after the picture and the 3D tools have come, and before a finger can.
  useEffect(() => {
    if (!opened) return;
    const timer = window.setTimeout(wakeSound, 200);
    return () => window.clearTimeout(timer);
  }, [opened]);
  useEffect(() => () => window.clearTimeout(hintTimer.current), []);

  // --- What the buttons do -----------------------------------------------------------------------------------------------

  const undo = () => { if (opened?.engine.undo()) playBack(); };
  const redo = () => { if (opened?.engine.redo()) playForward(); };

  const pickTool = (next: Tool, { timeStamp }: { timeStamp: number }) => {
    const again = next === tool && tray && !popover;
    if (again && timeStamp - openedAt.current < TWICE_MS) return;
    playTap();
    clearAway();
    if (next !== "eraser") setBefore(next);
    setTool(next);
    // The eraser has only a size. Where that slider is in view anyway, there is nothing to open.
    if (again || (next === "eraser" && window.matchMedia(SLIDERS_AT_HAND).matches)) return;
    openedAt.current = timeStamp;
    setTray(true);
    goOnFrom('.coloring-tray :is([aria-pressed="true"], [role="slider"])');
  };
  const pickBrush = (kind: BrushKind) => { playTap(); setBrush(kind); clearAway(); opened?.stage.rest(SECOND_TAP_MS); };
  const pickFill = (kind: FillKind) => {
    playTap();
    setFill(kind);
    // A blend still needs its two colors.
    if (kind !== "gradient") { clearAway(); opened?.stage.rest(SECOND_TAP_MS); }
  };
  const pickSlot = (next: 0 | 1) => { playTap(); setSlot(next); setPalette((next ? second : first).palette); };

  const setColor = (next: ChosenColor) => {
    if (slot) setSecond(next); else setFirst(next);
    if (tool === "eraser") { setTool(before); setTray(false); }
  };
  const pickColor = (next: ChosenColor, index: number) => {
    playColor(index);
    if (popover === "mixer" && mixing) keepMixed(mixing);
    setPopover(null);
    setColor(next);
    goOnFrom('.coloring-strip [aria-pressed="true"]');
  };
  const pickPalette = (next: AnyPalette) => { playTap(); setPalette(next); setPopover(null); opened?.stage.rest(SECOND_TAP_MS); goOnFrom(".coloring-palettes"); };
  const turnTo = (side: "palettes" | "mixer") => { playTap(); if (side === "palettes" && mixing) keepMixed(mixing); setPopover(side); goOnFrom(".coloring-popover button"); };
  const togglePalettes = ({ timeStamp }: { timeStamp: number }) => {
    if (popover && timeStamp - openedAt.current < TWICE_MS) return;
    playTap();
    if (popover) { if (mixing) keepMixed(mixing); setPopover(null); return; }
    // A blend's colors come back when the palette is chosen.
    if (!blending) setTray(false);
    openedAt.current = timeStamp;
    setPopover("palettes");
    goOnFrom('.coloring-popover [aria-pressed="true"]');
  };
  const mix = (hue: number, dark: number) => {
    const hex = mixerColor(hue, dark);
    setMixer({ hue, dark });
    setMixing(hex);
    setPalette("mine");
    setColor({ palette: "mine", base: hex, shade: PLAIN });
  };

  const closeSettings = () => { setSettings(false); opened?.stage.rest(SECOND_TAP_MS); };
  const leave = async () => {
    const here = window.location.pathname;
    setLeaving(true);
    await Promise.race([opened?.keeper.save(), new Promise((resolve) => window.setTimeout(resolve, LONGEST_WAIT_MS))]);
    // Unless the phone's own Back was quicker: together they would go two pages back.
    if (window.location.pathname === here) goBack(router, "/color-online");
  };
  const takePhoto = () => {
    if (!opened) return;
    clearAway();
    opened.engine.settle();
    void opened.keeper.save();
    playCheer();
    setPhoto(true);
  };

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (settings || photo || plansOpen) return;
    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
      if (key === "z") { if (event.shiftKey) redo(); else undo(); }
      else if (key === "y") redo();
      else return;
      event.preventDefault();
    } else if (key === "escape") { if (tray || popover) clearAway(); else setHidden(false); }
    else if (key === "+" || key === "=") opened?.stage.zoomBy(1.4);
    else if (key === "-") opened?.stage.zoomBy(1 / 1.4);
    else if (key === "0") opened?.stage.home();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  // --- What is on the screen -----------------------------------------------------------------------------------------------

  const unit = useCallback(() => opened?.stage.unit ?? 0.31, [opened]);
  const sliders = (place: SlidersPlace) => <Sliders place={place} choices={choices} unit={unit} onSize={setSize} onTexture={setTexture} onAlpha={setAlpha} />;
  const swatches = swatchesOf(palette, mine);
  const art: Record<Tool, { thing: Thing; icon: React.ReactNode }> = {
    fill: { thing: { thing: "bucket", color }, icon: <FillIcon color={color} /> },
    brush: { thing: { thing: "paintbrush", color }, icon: <BrushIcon color={color} /> },
    eraser: { thing: { thing: "eraser" }, icon: <EraserIcon /> },
  };
  const paletteColors = Array.from({ length: 4 }, (_, index) => swatches[index]?.hex ?? "#E4E6EA");

  return (
    <WorkshopContext value={workshop}>
      <main className={`${lexend.variable} coloring-look coloring`} data-hidden={hidden} style={{ "--ratio": picture.width / picture.height } as CSSProperties}>
        <h1 className="sr-only">{name}</h1>
        <div className="coloring-side">
          <div className="coloring-nav">
            <button type="button" aria-label={t("editor.backToPictures")} disabled={leaving} onClick={() => { playTap(); void leave(); }} className="coloring-key coloring-top-key"><Icon name="back" /><span className="coloring-word">{t("editor.back")}</span></button>
            <button type="button" aria-label={t("editor.settings")} onClick={() => { playTap(); clearAway(); setSettings(true); }} className="coloring-key coloring-top-key"><Icon name="settings" /><span className="coloring-word">{t("editor.settings")}</span></button>
            {subscribed ? null : <GoldenTicket onOpen={clearAway} />}
          </div>
          <div role="group" aria-label={t("tools.label")} className="coloring-tools">
            {TOOLS.map((id) => (
              <button key={id} type="button" aria-label={t(`tools.${id}`)} aria-pressed={id === tool} aria-expanded={id === tool && tray && !popover} onClick={(event) => pickTool(id, event)} className="coloring-tool">
                <span className="coloring-tool-art"><ThingPicture thing={art[id].thing}>{art[id].icon}</ThingPicture></span>
                <span className="coloring-tool-word">{t(`tools.${id}`)}</span>
              </button>
            ))}
          </div>
        </div>
        <button type="button" aria-label={t("editor.takePhoto")} disabled={!opened || leaving} onClick={takePhoto} className="coloring-key coloring-photo"><Icon name="camera" size={44} /><span className="coloring-word">{t("editor.photo")}</span></button>
        <div className="coloring-history">
          <button type="button" aria-label={t("editor.undo")} disabled={!page.undo} onClick={undo} className="coloring-key coloring-top-key"><Icon name="undo" /><span className="coloring-word">{t("editor.undo")}</span></button>
          <button type="button" aria-label={t("editor.redo")} disabled={!page.redo} onClick={redo} className="coloring-key coloring-top-key"><Icon name="redo" /><span className="coloring-word">{t("editor.redo")}</span></button>
        </div>

        <div className="coloring-stage">
          <div ref={paperRef} role="img" aria-label={t("editor.page", { name })} className="coloring-paper">
            <div ref={pageRef} className="coloring-page" style={{ display: opened ? undefined : "none" }} />
          </div>
          {/* The paper is there from the first moment. One that was begun waits for its color, so that it never seems gone. */}
          {opened ? null : (
            <div className="coloring-paper">
              {failed ? (
                <div role="alert" className="coloring-notice">
                  <p className="text-[22px] font-semibold">{t("editor.failedTitle")}</p>
                  <p className="mt-1.5 text-(--quiet)">{t("editor.failedBody")}</p>
                  <button type="button" data-main="true" onClick={() => { setFailed(false); setAttempt(attempt + 1); }} className="coloring-wide">{tCommon("tryAgain")}</button>
                </div>
              ) : (
                <>
                  <svg aria-hidden="true" viewBox={`0 0 ${picture.width} ${picture.height}`} className="coloring-opening">
                    <rect width={picture.width} height={picture.height} rx={picture.width / 94} fill="#fff" stroke="var(--edge)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                    {work || !picture.src ? null : <image href={picture.src} width={picture.width} height={picture.height} />}
                  </svg>
                  <p role="status" className="coloring-notice"><LoaderCircle aria-hidden="true" className="size-9 text-(--quiet) motion-safe:animate-spin" /><span className="sr-only">{t("editor.opening")}</span></p>
                </>
              )}
            </div>
          )}

          {sliders("beside")}
          {hint ? (
            <svg role="img" aria-label={t("editor.zoomHint")} width="300" height="300" viewBox="0 0 300 300" fill="none" strokeLinecap="round" strokeLinejoin="round" className="coloring-hint">
              {[["#FFFFFF", 10], ["#1C1C21", 5]].map(([stroke, width]) => <path key={stroke} stroke={String(stroke)} strokeWidth={width} d="M92 62A106 106 0 0 1 226 74M226 74L222 50M226 74L202 76M208 238A106 106 0 0 1 74 226M74 226L78 250M74 226L98 224" />)}
              {[[66, 196], [234, 104]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="30" fill="#FFFFFF" fillOpacity=".75" stroke="#1C1C21" strokeWidth="4" />)}
            </svg>
          ) : null}
          {hidden && !settings ? <button type="button" aria-label={t("editor.showControls")} onClick={() => { playTap(); setHidden(false); opened?.stage.rest(SECOND_TAP_MS); goOnFrom(TOOL_IN_HAND); }} className="coloring-show"><Icon name="show" /></button> : null}
          {zoomed && !hint ? <button type="button" onClick={() => { playTap(); opened?.stage.home(); opened?.stage.rest(SECOND_TAP_MS); goOnFrom(TOOL_IN_HAND); }} className="coloring-whole"><Icon name="whole" size={30} /><span>{t("editor.wholePage")}</span></button> : null}
          {tray && !popover ? (
            <Tray tool={tool} brush={brush} fill={fill} color={color} color2={color2} texture={texture} slot={blending ? slot : null} onBrush={pickBrush} onFill={pickFill} onSlot={pickSlot}>{sliders("tray")}</Tray>
          ) : null}
        </div>
        {sliders("below")}

        <ColorStrip palette={palette} swatches={swatches} chosen={slot ? second : first} onPick={pickColor}>
          <button type="button" aria-label={t("palettes.now", { palette: t(`palettes.${palette}`) })} aria-expanded={popover !== null} onClick={togglePalettes} className="coloring-palettes">
            <span className="coloring-tool-art"><ThingPicture thing={{ thing: "palette", colors: paletteColors }}><PaletteIcon colors={paletteColors} /></ThingPicture></span>
          </button>
          {popover === "palettes" ? <Palettes palette={palette} mine={mine} onPick={pickPalette} onMix={() => turnTo("mixer")} /> : null}
          {popover === "mixer" ? <Mixer {...mixer} onMix={mix} onBack={() => turnTo("palettes")} /> : null}
        </ColorStrip>
      </main>

      <Settings open={settings} onClose={() => { playTap(); closeSettings(); }} onHide={() => { setHidden(true); closeSettings(); }} onStartAgain={opened && page.colored ? () => { opened.engine.clear(); playFill("wipe"); closeSettings(); } : undefined} />
      {photo && opened ? <Photo engine={opened.engine} fileName={`lovely-${picture.craft.slug}`} name={name} onClose={() => setPhoto(false)} /> : null}
    </WorkshopContext>
  );
}
