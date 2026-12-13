"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";

import { useSignedInHint } from "@/components/phone-hint";
import { setSignedInHint, usePrintLayerWanted } from "@/lib/print-drag/store";

// The dock and its pieces are loaded only once a page shows craft cards.
const PrintDock = dynamic(() => import("@/components/print-dock").then((module) => module.PrintDock), { ssr: false });

/** Sits in the layout. Drag a craft card to the bottom of the screen to print it (see lib/print-drag). */
export function PrintDragLayer() {
  const signedIn = useSignedInHint();
  useEffect(() => { setSignedInHint(signedIn); }, [signedIn]);
  return usePrintLayerWanted() ? <PrintDock /> : null;
}
