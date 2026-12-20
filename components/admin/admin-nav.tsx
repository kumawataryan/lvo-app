"use client";

import { Fragment } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  CalendarClock,
  ChevronRight,
  CreditCard,
  Layers,
  LayoutDashboard,
  Languages,
  LayoutGrid,
  Mail,
  MailCheck,
  HeartPulse,
  TrendingUp,
  Receipt,
  Search,
  Download,
  Shapes,
  ShieldCheck,
  ShoppingBag,
  Users,
  type LucideIcon,
} from "lucide-react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { AccountAvatar } from "@/components/admin/account-avatar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

type Leaf = { title: string; href: string; badgeKey?: "instagramPending" };
type NavItem = Leaf & { icon: LucideIcon; adminOnly?: boolean; children?: Leaf[] };
type NavSection = { label: string; items: NavItem[] };

const NAV: NavSection[] = [
  {
    label: "Analytics",
    items: [
      { title: "Overview", href: "/admin", icon: LayoutDashboard, adminOnly: true },
      { title: "Growth", href: "/admin/growth", icon: TrendingUp, adminOnly: true },
      { title: "Downloads", href: "/admin/downloads", icon: Download, adminOnly: true },
      { title: "Search insights", href: "/admin/searches", icon: Search, adminOnly: true },
    ],
  },
  {
    label: "Sales",
    items: [
      {
        title: "Subscriptions",
        href: "/admin/subscriptions",
        icon: CreditCard,
        adminOnly: true,
        children: [
          { title: "Paid plans", href: "/admin/subscriptions" },
          { title: "Instagram", href: "/admin/subscriptions/instagram", badgeKey: "instagramPending" },
          { title: "Given free", href: "/admin/subscriptions/given" },
        ],
      },
      { title: "Payments", href: "/admin/sales/payments", icon: Receipt, adminOnly: true },
      { title: "Subscription health", href: "/admin/sales/health", icon: HeartPulse, adminOnly: true },
      { title: "Email customers", href: "/admin/sales/email", icon: Mail, adminOnly: true },
      { title: "Automatic emails", href: "/admin/sales/automations", icon: CalendarClock, adminOnly: true },
      { title: "Email results", href: "/admin/sales/email-results", icon: MailCheck, adminOnly: true },
    ],
  },
  {
    label: "People",
    items: [
      { title: "Users", href: "/admin/users", icon: Users, adminOnly: true },
      { title: "Team", href: "/admin/team", icon: ShieldCheck, adminOnly: true },
    ],
  },
  {
    label: "Catalog",
    items: [
      {
        title: "Templates",
        href: "/admin/templates",
        icon: LayoutGrid,
        children: [
          { title: "All templates", href: "/admin/templates" },
          { title: "Published", href: "/admin/templates?status=published" },
          { title: "Drafts", href: "/admin/templates?status=draft" },
          { title: "Add template", href: "/admin/templates/new" },
        ],
      },
      { title: "Categories", href: "/admin/categories", icon: Shapes },
      { title: "Sets", href: "/admin/sets", icon: Layers, adminOnly: true },
    ],
  },
  {
    label: "Site",
    items: [
      { title: "Redirects", href: "/admin/redirects", icon: ArrowLeftRight, adminOnly: true },
      { title: "Translations", href: "/admin/translations", icon: Languages, adminOnly: true },
      { title: "Affiliate products", href: "/admin/affiliate-products", icon: ShoppingBag, adminOnly: true },
    ],
  },
];

type Badges = { instagramPending: number };

// Menu rows: roomy, rounded, and a solid Lovely-purple pill for the page you're on.
const ITEM = "h-10 rounded-lg px-3 text-[14px] text-sidebar-foreground hover:bg-white/5 hover:text-white data-active:bg-brand! data-active:font-semibold data-active:text-white! group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-[11px]! group-data-[collapsible=icon]:[&>span]:hidden [&_svg]:size-[18px]";
// Counts that need someone (pending Instagram requests): white on the dark sidebar, readable on any row.
const COUNT = "rounded-md bg-white px-1.5 text-[11px] font-bold tabular-nums leading-5 text-[#1b1433]";

/** True when the link is the page being shown. Query links (e.g. drafts) match only with the same query. */
function useIsCurrent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (href: string) => {
    const [path, query] = href.split("?");
    if (pathname !== path) return false;
    const wanted = new URLSearchParams(query);
    if (!query) return !searchParams.get("status");
    return [...wanted].every(([key, value]) => searchParams.get(key) === value);
  };
}

function sectionsFor(isAdmin: boolean) {
  return NAV.map((section) => ({ ...section, items: section.items.filter((item) => isAdmin || !item.adminOnly) })).filter((section) => section.items.length);
}

export function AdminSidebar({ isAdmin, userId, email, badges }: { isAdmin: boolean; userId: string; email: string; badges: Badges }) {
  const pathname = usePathname();
  const isCurrent = useIsCurrent();
  const { isMobile, setOpenMobile } = useSidebar();
  // On phones the sidebar is a sheet: close it once a page is picked.
  const close = () => { if (isMobile) setOpenMobile(false); };

  return (
    <Sidebar collapsible="icon" className="group-data-[side=left]:border-r-0">
      <SidebarHeader className="px-3 pt-4 group-data-[collapsible=icon]:items-center">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" className="h-12 rounded-xl hover:bg-white/5 group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center" render={<Link href={isAdmin ? "/admin" : "/admin/templates"} onClick={close} />}>
              <span className={`flex aspect-square size-9 shrink-0 group-data-[collapsible=icon]:size-10 items-center justify-center overflow-hidden rounded-lg bg-white `}>
                <Image src="/lovely-logo.png" alt="" width={36} height={36} className="size-7 object-contain" />
              </span>
              <span className="grid flex-1 text-left leading-tight">
                <span className="truncate text-[15px] font-semibold tracking-tight text-white">Lovely</span>
                <span className="truncate text-xs text-sidebar-foreground/70">{isAdmin ? "Studio admin" : "Template editor"}</span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="px-1.5 pt-2 group-data-[collapsible=icon]:px-0">
        {sectionsFor(isAdmin).map((section) => (
          <SidebarGroup key={section.label} className="py-1.5 group-data-[collapsible=icon]:px-3">
            <SidebarGroupLabel className="text-[11px] tracking-wide text-sidebar-foreground/45">{section.label}</SidebarGroupLabel>
            <SidebarMenu className="gap-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                if (!item.children) {
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton tooltip={item.title} isActive={isCurrent(item.href)} className={ITEM} render={<Link href={item.href} onClick={close} />}>
                        <Icon />
                        <span>{item.title}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                }
                const inside = pathname.startsWith(item.href);
                const badgeTotal = item.children.reduce((sum, child) => sum + (child.badgeKey ? badges[child.badgeKey] : 0), 0);
                return (
                  <Collapsible key={item.title} defaultOpen={inside} className="group/collapsible" render={<SidebarMenuItem />}>
                    <CollapsibleTrigger render={<SidebarMenuButton tooltip={item.title} className={`${ITEM} ${inside ? "text-white" : ""}`} />}>
                      <Icon />
                      <span>{item.title}</span>
                      <ChevronRight className="ml-auto opacity-60 group-data-[collapsible=icon]:hidden transition-transform duration-200 group-data-[open]/collapsible:rotate-90" />
                    </CollapsibleTrigger>
                    {badgeTotal ? <SidebarMenuBadge className={`right-8 top-2.5! ${COUNT} group-data-[open]/collapsible:hidden`}>{badgeTotal}</SidebarMenuBadge> : null}
                    <CollapsibleContent>
                      <SidebarMenuSub className="mx-0 ml-[19px] mt-1 gap-0.5 border-l-sidebar-border px-0 pl-3">
                        {item.children.map((child) => {
                          const count = child.badgeKey ? badges[child.badgeKey] : 0;
                          return (
                            <SidebarMenuSubItem key={child.href}>
                              <SidebarMenuSubButton isActive={isCurrent(child.href)} className="h-8 rounded-md text-sidebar-foreground hover:bg-white/5 hover:text-white data-active:bg-white/10! data-active:font-semibold data-active:text-white!" render={<Link href={child.href} onClick={close} />}>
                                <span>{child.title}</span>
                                {count ? <span className={`ml-auto ${COUNT}`}>{count}</span> : null}
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          );
                        })}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </Collapsible>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="p-3">
        <div className="flex items-center gap-3 rounded-xl bg-white/[0.06] p-2.5 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
          <AccountAvatar userId={userId} size={32} />
          <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
            <span className="block truncate text-[13px] font-medium text-white">{email}</span>
            <Link href="/" className="text-xs text-sidebar-foreground/70 underline-offset-2 hover:text-white hover:underline">Back to Lovely</Link>
          </span>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

/** "Subscriptions › Instagram" for the page being shown, from the same list the sidebar uses. */
export function AdminBreadcrumbs() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const trail: { title: string; href?: string }[] = [];
  for (const section of NAV) {
    for (const item of section.items) {
      const child = item.children?.filter((leaf) => leaf.href.split("?")[0] === pathname).find((leaf) => {
        const query = leaf.href.split("?")[1];
        return query ? [...new URLSearchParams(query)].every(([key, value]) => searchParams.get(key) === value) : !searchParams.get("status");
      });
      if (child) {
        trail.push({ title: item.title, href: child.href === item.href ? undefined : item.href }, ...(child.title === "All templates" || child.title === "Paid plans" ? [] : [{ title: child.title }]));
      } else if (item.href === pathname) {
        trail.push({ title: item.title });
      }
    }
    if (trail.length) break;
  }
  if (!trail.length) trail.push({ title: "Admin" });

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {trail.map((crumb, index) => (
          <Fragment key={crumb.title}>
            {index ? <BreadcrumbSeparator /> : null}
            <BreadcrumbItem className="min-w-0">
              {crumb.href && index < trail.length - 1 ? <BreadcrumbLink render={<Link href={crumb.href} />}>{crumb.title}</BreadcrumbLink> : <BreadcrumbPage className="truncate">{crumb.title}</BreadcrumbPage>}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
