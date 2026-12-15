"use client";

import * as React from "react";
import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";

const Drawer = DrawerPrimitive.Root;
const DrawerTitle = DrawerPrimitive.Title;
const DrawerDescription = DrawerPrimitive.Description;

// The sheet on phones (a floating card at the bottom, or at the top) and the centred dialog it becomes on wider screens.
const POPUP_BOTTOM = "mb-[max(0.5rem,env(safe-area-inset-bottom))] w-[calc(100%-1rem)] md:mb-0 md:w-full max-h-[78dvh] overflow-y-auto overscroll-contain rounded-[28px] bg-white px-5 pb-6 pt-3 text-black outline-none shadow-[0_18px_50px_-12px_rgba(0,0,0,.6)] touch-auto [transform:translateY(var(--drawer-swipe-movement-y))] transition-[transform,opacity] duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-[swiping]:select-none data-[ending-style]:translate-y-[calc(100%+1rem)] data-[starting-style]:translate-y-[calc(100%+1rem)] data-[ending-style]:duration-[calc(var(--drawer-swipe-strength)*400ms)] md:max-h-[85dvh] md:rounded-2xl md:px-6 md:pb-6 md:pt-6 md:shadow-[0_24px_60px_rgba(0,0,0,0.25)] md:data-[ending-style]:translate-y-0 md:data-[ending-style]:scale-95 md:data-[ending-style]:opacity-0 md:data-[starting-style]:translate-y-0 md:data-[starting-style]:scale-95 md:data-[starting-style]:opacity-0";
const POPUP_TOP = "mt-[max(0.5rem,env(safe-area-inset-top))] w-[calc(100%-1rem)] md:mt-0 md:w-full max-h-[78dvh] overflow-y-auto overscroll-contain rounded-[28px] bg-white px-5 pb-6 pt-3 text-black outline-none shadow-[0_18px_50px_-12px_rgba(0,0,0,.6)] touch-auto [transform:translateY(var(--drawer-swipe-movement-y))] transition-[transform,opacity] duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-[swiping]:select-none data-[ending-style]:-translate-y-[calc(100%+1rem)] data-[starting-style]:-translate-y-[calc(100%+1rem)] data-[ending-style]:duration-[calc(var(--drawer-swipe-strength)*400ms)] md:max-h-[85dvh] md:rounded-2xl md:px-6 md:pb-6 md:pt-6 md:shadow-[0_24px_60px_rgba(0,0,0,0.25)] md:data-[ending-style]:translate-y-0 md:data-[ending-style]:scale-95 md:data-[ending-style]:opacity-0 md:data-[starting-style]:translate-y-0 md:data-[starting-style]:scale-95 md:data-[starting-style]:opacity-0";

const DrawerContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof DrawerPrimitive.Popup> & { widthClassName?: string; /** Phones only: "top" hangs the sheet from the top edge, for content with a text box, so the keyboard never covers it. */ placement?: "bottom" | "top"; /** For a sheet opened from the download limit popup, which is above normal sheets. */ overPopup?: boolean }
>(({ className = "", widthClassName = "max-w-[430px]", placement = "bottom", overPopup = false, children, ...props }, ref) => (
  <DrawerPrimitive.Portal>
    <DrawerPrimitive.Backdrop className={`fixed inset-0 ${overPopup ? "z-[2310]" : "z-[2100]"} min-h-dvh bg-black/30 backdrop-blur-md transition-opacity duration-300 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0`} />
    <DrawerPrimitive.Viewport className={`fixed inset-0 ${overPopup ? "z-[2311]" : "z-[2101]"} flex justify-center md:items-center md:p-6 ${placement === "top" ? "items-start" : "items-end"}`}>
      <DrawerPrimitive.Popup
        ref={ref}
        className={`${placement === "top" ? POPUP_TOP : POPUP_BOTTOM} ${widthClassName} ${className}`}
        {...props}
      >
        {/* Phones: the sheet floats above the bottom edge like the onboarding card, and can be dragged down to close. */}
        {placement === "top" ? null : <div aria-hidden="true" className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-black/15 md:hidden" />}
        {children}
      </DrawerPrimitive.Popup>
    </DrawerPrimitive.Viewport>
  </DrawerPrimitive.Portal>
));
DrawerContent.displayName = "DrawerContent";

export { Drawer, DrawerContent, DrawerDescription, DrawerTitle };
