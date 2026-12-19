"use client";

import type { ReactNode } from "react";

import { TemplateTopBar, useAppShell } from "@/components/craft-app";

/** The frame around the Privacy Policy and the Terms: the top bar, which runs in the browser, around text rendered on the server. */
export function LegalShell({ children }: { children: ReactNode }) {
  const { subscribed } = useAppShell();

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-white text-black">
      <TemplateTopBar activeCategory="" onCategoryChange={() => undefined} subscribed={subscribed} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-4xl px-5 pb-16 pt-2">{children}</div>
      </div>
    </section>
  );
}
