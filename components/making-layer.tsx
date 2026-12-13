"use client";

import dynamic from "next/dynamic";

import { useMaking } from "@/lib/making/store";
import { usePrintAsk } from "@/lib/printing/client";
import { usePageChoice } from "@/lib/printing/page-choice";

// Loaded with the first download or print.
const MakingShow = dynamic(() => import("@/components/making-show").then((module) => module.MakingShow), { ssr: false });

/** Sits in the layout. Plays the show while a craft is downloaded or got ready to print; it steps aside for the print sheets. */
export function MakingLayer() {
  const making = useMaking();
  const asking = Boolean(usePrintAsk());
  const choosing = Boolean(usePageChoice());
  return making ? <MakingShow key={making.id} making={making} aside={asking || choosing} /> : null;
}
