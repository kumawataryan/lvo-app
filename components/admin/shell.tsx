import { Suspense, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { ExternalLink, Plus } from "lucide-react";

import { AdminBreadcrumbs, AdminSidebar } from "@/components/admin/admin-nav";
import { TranslationNotice } from "@/components/admin/translation-notice";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

export function AdminShell({ isAdmin, userId, email, instagramPending, sidebarOpen, children }: { isAdmin: boolean; userId: string; email: string; instagramPending: number; sidebarOpen: boolean; children: ReactNode }) {
  return (
    <TooltipProvider>
      {/* The site's body never scrolls (the app pages are fixed screens), so the dashboard scrolls inside itself. */}
      <SidebarProvider defaultOpen={sidebarOpen} style={{ "--sidebar-width-icon": "4rem" } as CSSProperties} className="admin-root h-dvh min-h-0 overflow-hidden bg-sidebar text-black">
        {/* Not inside Suspense: it must hydrate together with SidebarProvider, whose phone/desktop answer it reads. */}
        <AdminSidebar isAdmin={isAdmin} userId={userId} email={email} badges={{ instagramPending }} />
        <SidebarInset className="min-h-0 min-w-0 overflow-hidden bg-white md:my-2 md:mr-2 md:rounded-xl">
          <header className="flex h-16 shrink-0 items-center gap-3 px-3 md:px-6">
            <SidebarTrigger className="size-10 rounded-lg bg-[#f2f2f2] hover:bg-[#e9e9e9]" />
            <Suspense fallback={null}><AdminBreadcrumbs /></Suspense>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <Link href="/" aria-label="View site" className="inline-flex size-10 items-center justify-center rounded-lg bg-[#f2f2f2] text-black/70 transition hover:text-black active:scale-95 sm:w-auto sm:gap-1.5 sm:px-3.5 sm:text-sm sm:font-semibold">
                <ExternalLink className="h-4 w-4" /><span className="hidden sm:inline">View site</span>
              </Link>
              <Link href="/admin/templates/new" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-black px-3.5 text-sm font-semibold text-white transition active:scale-95">
                <Plus className="h-4 w-4" /><span className="hidden sm:inline">Add template</span>
              </Link>
            </div>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
            {/* Full width on phones, tablets and laptops; on very wide screens the content stops growing and centres. */}
            <div className="mx-auto w-full max-w-[1400px] px-4 pb-[calc(32px+env(safe-area-inset-bottom))] pt-2 md:px-6">{children}</div>
          </div>
        </SidebarInset>
        <TranslationNotice />
      </SidebarProvider>
    </TooltipProvider>
  );
}
