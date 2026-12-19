"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import type { PlanDay } from "@/lib/downloads/quota-shared";

/** For people with a plan who reached one of the day's two limits: more tomorrow, and what they can still get now. The number is not shown. */
export function PlanLimitSheet({ day, onClose }: { day: PlanDay; onClose: () => void }) {
  const [open, setOpen] = useState(true);
  const t = useTranslations("subscription");
  const tCommon = useTranslations("common");
  const kind = day.free ? "free" : "premium";
  const other = day.free ? "premium" : "free";
  const otherLeft = day.free ? day.premiumLeft : day.freeLeft;
  return (
    <Drawer open={open} onOpenChange={setOpen} onOpenChangeComplete={(isOpen) => { if (!isOpen) onClose(); }}>
      <DrawerContent>
        <DrawerTitle className="text-xl font-semibold tracking-tight">{t("planLimit.title")}</DrawerTitle>
        <DrawerDescription className="mt-1 text-sm leading-6 text-black/60">{t("planLimit.moreTomorrow", { kind })}</DrawerDescription>
        <ul className="mt-4 space-y-2 rounded-2xl bg-[#f2f2f2] p-4 text-sm leading-5 text-black/75">
          {otherLeft > 0 ? <li>{t("planLimit.stillToday", { kind: other })}</li> : null}
          <li>{t("planLimit.again")}</li>
        </ul>
        <button type="button" onClick={() => setOpen(false)} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-black text-sm font-semibold text-white transition active:scale-[0.99]">{tCommon("ok")}</button>
      </DrawerContent>
    </Drawer>
  );
}
