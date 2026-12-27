"use client";

import { Drawer } from "@base-ui/react/drawer";
import { useEffect, useRef, type ReactNode } from "react";

import { TWICE_MS } from "@/lib/coloring/taps";

import { lexend } from "./font";
import { Icon } from "./icons";

export const SheetTitle = Drawer.Title;
export const SheetDescription = Drawer.Description;

/**
 * What opens over the coloring tool: from the bottom edge on phones, where it can be dragged down again, and a card in
 * the middle of larger screens. It needs a SheetTitle inside, shown or for screen readers only.
 */
export function Sheet({ open, onClose, className = "", children }: { open: boolean; onClose: () => void; className?: string; children: ReactNode }) {
  const openedAt = useRef(0);
  useEffect(() => { if (open) openedAt.current = performance.now(); }, [open]);
  return (
    <Drawer.Root open={open} onOpenChange={(next) => { if (!next && performance.now() - openedAt.current > TWICE_MS) onClose(); }}>
      <Drawer.Portal>
        {/* Over the photo too, which is a dialog itself. */}
        <Drawer.Backdrop forceRender className="coloring-shade" />
        <Drawer.Viewport className="coloring-sheet-place">
          <Drawer.Popup className={`${lexend.variable} coloring-look coloring-sheet ${className}`}>{children}</Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

/** The round cross in a sheet's corner. */
export const SheetClose = ({ label }: { label: string }) => <Drawer.Close aria-label={label} className="coloring-sheet-close"><Icon name="close" size={30} /></Drawer.Close>;
