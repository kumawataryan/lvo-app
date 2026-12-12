"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";

import { CraftWall, craftImage } from "@/components/craft-wall";
import { hasInteracted, subscribeToInteraction } from "@/lib/navigation/interaction";
import { loadVimeoPlayerApi, type VimeoPlayerInstance } from "@/lib/vimeo/player-api";
import { parseVideoEmbedUrl, vimeoPlayerSrc } from "@/lib/templates/video-embed";
import type { PublishedTemplate } from "@/lib/templates/types";

const MAX_VIDEOS = 3;

/**
 * The desktop side panel: a full-bleed craft video that plays on its own and moves to the next one when it ends,
 * with the logo and tagline over it. While the crafts are still loading it stays a calm dark panel, so nothing else
 * flashes up first; the wall of crafts only appears if the crafts arrived and none of them has a Vimeo video.
 */
export function VideoStage({ crafts }: { crafts: PublishedTemplate[] }) {
  const videos = useMemo(
    () => crafts.flatMap((craft) => {
      const embed = craft.videoEmbedUrl ? parseVideoEmbedUrl(craft.videoEmbedUrl) : null;
      return embed?.provider === "vimeo" ? [{ craft, src: vimeoPlayerSrc(embed, true) }] : [];
    }).slice(0, MAX_VIDEOS),
    [crafts],
  );
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [ratio, setRatio] = useState(9 / 16);
  const [playing, setPlaying] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);
  // The player waits until the page has loaded and gone quiet, and the visitor has moved, touched or typed, so the
  // form is usable first and the video never competes with the page for the connection; the poster shows meanwhile.
  const [quiet, setQuiet] = useState(false);
  const interacted = useSyncExternalStore(subscribeToInteraction, hasInteracted, () => false);
  const ready = quiet && interacted;
  const frame = useRef<HTMLIFrameElement>(null);
  const count = videos.length;
  const current = count ? videos[index % count] : null;
  const currentId = current?.craft.id;

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    let idle = 0, timer = 0;
    const start = () => {
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(() => setQuiet(true), { timeout: 2000 });
      else timer = window.setTimeout(() => setQuiet(true), 400);
    };
    if (document.readyState === "complete") start(); else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      if (idle) window.cancelIdleCallback(idle);
      window.clearTimeout(timer);
    };
  }, []);

  // Drives the current video: reports progress, and moves on when it ends (or after a while if it can't be controlled).
  useEffect(() => {
    if (!currentId || reduceMotion || !ready) return;
    let cancelled = false;
    let player: VimeoPlayerInstance | null = null;
    const next = () => { if (!cancelled) { setPlaying(false); setProgress(0); setIndex((value) => (value + 1) % count); } };
    const fallback = window.setTimeout(next, 90_000);
    loadVimeoPlayerApi().then((Vimeo) => {
      if (cancelled || !frame.current) return;
      player = new Vimeo.Player(frame.current);
      player.on("playing", () => { if (!cancelled) setPlaying(true); });
      player.on("timeupdate", (data: { seconds?: number; duration?: number }) => {
        const { seconds = 0, duration = 0 } = data;
        if (!cancelled && duration) setProgress(Math.min(1, seconds / duration));
      });
      player.on("ended", () => { window.clearTimeout(fallback); next(); });
      Promise.all([player.getVideoWidth(), player.getVideoHeight()]).then(([width, height]) => { if (!cancelled && width && height) setRatio(width / height); }).catch(() => {});
      // If the video can't play (blocked or failed), don't sit on it forever.
      player.on("error", () => { window.clearTimeout(fallback); window.setTimeout(next, 4000); });
    }).catch(() => {
      window.clearTimeout(fallback);
      window.setTimeout(next, 12_000);
    });
    return () => {
      cancelled = true;
      window.clearTimeout(fallback);
      player?.destroy().catch(() => {});
    };
  }, [currentId, reduceMotion, count, ready]);

  // No crafts yet means they are still on their way: keep the video look instead of flashing the wall.
  const loading = crafts.length === 0;
  const video = Boolean(current) || loading;
  const poster = current ? craftImage(current.craft) : null;

  return (
    <>
      {current ? (
        <div aria-hidden className="absolute inset-0 overflow-hidden bg-[#1c1a24]">
          <div key={current.craft.id} className="absolute inset-0 duration-700 animate-in fade-in motion-reduce:animate-none">
            {poster ? <Image src={poster} alt="" fill sizes="(min-width: 1033px) 44vw, 100vw" loading="eager" fetchPriority={index === 0 ? "high" : "auto"} className="object-cover" /> : null}
            {!reduceMotion && ready ? (
              <div className="absolute inset-0 [container-type:size]">
                <iframe
                  ref={frame}
                  src={current.src}
                  title=""
                  tabIndex={-1}
                  allow="autoplay; encrypted-media"
                  className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 border-0 transition-opacity duration-700 ${playing ? "opacity-100" : "opacity-0"}`}
                  style={{ width: `max(100cqw, calc(100cqh * ${ratio}))`, height: `max(100cqh, calc(100cqw / ${ratio}))` }}
                />
              </div>
            ) : null}
          </div>
          <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/60 via-black/20 to-transparent min-[1033px]:h-40 min-[1033px]:from-black/55 min-[1033px]:via-black/15" />
          <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
        </div>
      ) : loading ? <div aria-hidden className="absolute inset-0 bg-[#1c1a24]" /> : <CraftWall crafts={crafts} />}

      {/* Desktop logo, top-left. Phones draw theirs in the text block below. Either one leads home. */}
      <Link prefetch={false} href="/" aria-label="Lovely home" className="absolute left-12 top-10 z-20 hidden rounded-lg transition active:scale-95 min-[1033px]:block"><Image src="/lovely-logo.png" alt="Lovely" width={400} height={126} sizes="102px" preload className={`h-8 w-auto ${video ? "brightness-0 invert" : ""}`} /></Link>

      <div className={`absolute inset-x-0 top-0 z-10 flex flex-col p-5 pt-[max(1.5rem,env(safe-area-inset-top))] min-[1033px]:bottom-0 min-[1033px]:top-auto min-[1033px]:p-12 ${video ? "text-white" : ""}`}>
        {video ? null : <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-72 min-[1033px]:block bg-gradient-to-t from-[#f4f3f0] via-[#f4f3f0]/90 to-transparent" />}
        {/* Phones: just the logo at the top; the card below carries the words. Desktop adds the tagline and progress pills. */}
        <Link prefetch={false} href="/" aria-label="Lovely home" className="relative self-center rounded-lg transition active:scale-95 min-[1033px]:hidden"><Image src="/lovely-logo.png" alt="Lovely" width={400} height={126} sizes="102px" preload className={`h-8 w-auto ${video ? "brightness-0 invert" : ""}`} /></Link>
        <p className="relative hidden text-[34px] font-bold leading-[1.1] tracking-tight min-[1033px]:block">Ready-to-print crafts<br />for any day.</p>
        {current ? (
          <div className="relative mt-6 hidden gap-1.5 min-[1033px]:flex" aria-hidden>
            {videos.map(({ craft }, bar) => (
              <span key={craft.id} className={`h-1 overflow-hidden rounded-full bg-white/35 transition-[width] duration-500 ${bar === index % count ? "w-12" : "w-4"}`}>
                <span className="block h-full origin-left rounded-full bg-white" style={{ transform: `scaleX(${bar < index % count ? 1 : bar === index % count ? progress : 0})` }} />
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </>
  );
}
