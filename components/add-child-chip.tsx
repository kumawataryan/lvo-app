"use client";

import { useState } from "react";
import Link from "next/link";
import Avatar from "boring-avatars";
import { Plus } from "lucide-react";

import { KidAvatar } from "@/components/kid-avatar";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { startNavigationProgress } from "@/lib/navigation/progress";

const SAMPLE_AVATARS = ["girls-01-poppy", "boys-01-sunny", "girls-03-zuri"];

const GREYS = ["#8a8a8a", "#b5b5b5", "#cfcfcf", "#dedede", "#a3a3a3"];

/** On the home tile, the place a child's picture will take: a grey face in a dashed circle. */
export function EmptyAvatar({ className }: { className: string }) {
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full border-dashed border-black/40 bg-white p-0.5 ${className}`}>
      <Avatar variant="beam" name="Poppy" colors={GREYS} className="h-full w-full rounded-full" />
    </span>
  );
}

/** In the add-child sheet, an empty place beside the sample pictures: a plus in an outlined circle. */
function AddCircle({ className }: { className: string }) {
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full border-current ${className}`}>
      <Plus className="h-[58%] w-[58%]" strokeWidth={2.25} />
    </span>
  );
}

/**
 * In the home filter row, where a child's own chip would be, for visitors who have not added one (signed out or in).
 * It opens a sheet that says what adding a child does before asking anyone to sign up.
 */
export function AddChildChip({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  // New people add their child during setup; those who already have an account go to the form after signing in.
  const href = signedIn ? "/kids/new" : `/login?join=1&next=${encodeURIComponent("/kids/new")}`;
  return (
    <>
      {/* As tall as the filter chips beside it but narrower, and with a dashed edge: it is something to do, not a filter. */}
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-[1.5px] border-dashed border-neutral-500 bg-[#f2f2f2] pl-3 pr-3.5 text-[15px] font-medium text-black transition hover:bg-[#e9e9e9] active:scale-95 min-[1033px]:h-14 min-[1033px]:rounded-[18px] min-[1033px]:pl-3.5 min-[1033px]:pr-4 min-[1033px]:text-sm">
        <Plus aria-hidden="true" className="h-5 w-5 shrink-0 text-neutral-600" strokeWidth={2.25} />
        Add child
      </button>
      {open ? (
        <Drawer open onOpenChange={setOpen}>
          <DrawerContent>
            <div aria-hidden="true" className="flex -space-x-3">
              {SAMPLE_AVATARS.map((avatar) => <KidAvatar key={avatar} avatar={avatar} size={56} className="ring-2 ring-white" />)}
              <AddCircle className="relative h-14 w-14 border-2 bg-white text-neutral-600 ring-2 ring-white" />
            </div>
            <DrawerTitle className="mt-4 text-xl font-semibold tracking-tight">Crafts picked for your child</DrawerTitle>
            <DrawerDescription className="mt-1 text-sm leading-6 text-black/60">Add your child’s first name and birth year. Their picture then sits at the top of this page, and one tap shows the crafts that suit their age.</DrawerDescription>
            <Link prefetch={false} href={href} onClick={() => startNavigationProgress(href)} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-black text-sm font-semibold text-white transition active:scale-[0.99]">Add your child</Link>
            {signedIn ? null : <p className="mt-3 text-center text-xs text-black/55">You’ll create a free account first.</p>}
          </DrawerContent>
        </Drawer>
      ) : null}
    </>
  );
}
