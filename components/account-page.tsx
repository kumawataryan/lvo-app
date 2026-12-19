import type { ReactNode } from "react";

import { HistoryBackButton } from "@/components/history-back-button";

/**
 * The frame of every page reached from the profile (Kids, Invoices, Your devices…), so they all start the same way:
 * on wide screens the back button alone in the top corner, then the page's title under it, at the top of the centred
 * column; on phones the back button with the title centred beside it.
 */
export function AccountPage({ backLabel, backHref = "/profile", title, intro, actions, bottomNav = false, phoneTitle = false, children }: {
  /** What a screen reader says for the back button, e.g. "Back to profile". Leave it out for a page with no way back. */
  backLabel?: string;
  /** Where back leads when there is no page to go back to (opened from a link or a new tab). Otherwise it returns to the page they came from. */
  backHref?: string;
  title: string;
  /** A line under the title. */
  intro?: ReactNode;
  /** Buttons for the page as a whole, shown level with the title on the right. */
  actions?: ReactNode;
  /** The page has the app's bottom navigation on phones and tablets, so it shows no back button, title or line under it there. */
  bottomNav?: boolean;
  /** On phones and tablets, show the title in full at the top of the page instead of in the bar (a collection's name, a long title). */
  phoneTitle?: boolean;
  children: ReactNode;
}) {
  // With nothing to go back to, phones need no bar: the title sits at the top of the page in full, however long it is.
  const noBar = bottomNav || !backLabel;
  const titleBelow = phoneTitle || !backLabel;
  // A page under the bottom navigation starts straight at its content on phones and tablets: no bar, no title, no line under it.
  const bare = bottomNav && !phoneTitle;

  return (
    <main className="fixed inset-0 overflow-y-auto bg-white text-black">
      <div className="w-full px-4 pb-16 pt-[max(0.75rem,env(safe-area-inset-top))] min-[1033px]:px-5">
        {/* Phones keep the app's usual bar: the back button with the title centred in the same row. */}
        <header className={`relative h-14 items-center justify-center min-[1033px]:justify-start ${noBar ? "hidden min-[1033px]:flex" : "flex"}`}>
          {backLabel ? <HistoryBackButton label={backLabel} fallbackHref={backHref} className="absolute left-0 min-[1033px]:static" /> : null}
          {titleBelow ? null : <h1 className="max-w-[calc(100%-8rem)] truncate text-base font-semibold min-[1033px]:hidden">{title}</h1>}
        </header>
        <div className={`mx-auto w-full max-w-2xl min-[1033px]:mt-4 min-[1033px]:max-w-3xl ${noBar ? "mt-1" : "mt-4"}`}>
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              {/* Wide screens: the back button stays alone in the corner, and the title starts the column. */}
              <h1 className={`mb-1 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere] ${titleBelow ? "" : bottomNav ? "sr-only min-[1033px]:not-sr-only" : "hidden min-[1033px]:block"}`}>{title}</h1>
              {intro ? <div className={`text-sm text-black/55 ${bare ? "hidden min-[1033px]:block" : ""}`}>{intro}</div> : null}
            </div>
            {actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}
          </div>
          <div className={actions || (intro && !bare) ? "mt-5" : intro ? "min-[1033px]:mt-5" : "min-[1033px]:mt-4"}>{children}</div>
        </div>
      </div>
    </main>
  );
}
