"use client";

import NextLink from "next/link";
import { usePathname as useNextPathname, useRouter as useNextRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { useMemo, type ComponentProps } from "react";

import { localizeHref, stripLocale, type Locale } from "@/i18n/config";

// Drop-in versions of next/link and the next/navigation hooks that keep visitors in their language.
// Write addresses the plain way ("/sets"); the language prefix is added here.

/** next/link, staying in the visitor's language. Pass `locale` to link to the same page in another one. */
export function Link({ href, locale, ...props }: Omit<ComponentProps<typeof NextLink>, "locale"> & { locale?: Locale }) {
  const current = useLocale() as Locale;
  return <NextLink href={typeof href === "string" ? localizeHref(href, locale ?? current) : href} {...props} />;
}

/** useRouter from next/navigation, staying in the visitor's language. */
export function useRouter() {
  const router = useNextRouter();
  const locale = useLocale() as Locale;
  return useMemo(() => ({
    ...router,
    push: (href: string, options?: Parameters<typeof router.push>[1]) => router.push(localizeHref(href, locale), options),
    replace: (href: string, options?: Parameters<typeof router.replace>[1]) => router.replace(localizeHref(href, locale), options),
    prefetch: (href: string, options?: Parameters<typeof router.prefetch>[1]) => router.prefetch(localizeHref(href, locale), options),
  }), [router, locale]);
}

/** usePathname from next/navigation, without the language: "/es/sets" reads as "/sets". */
export function usePathname() {
  return stripLocale(useNextPathname());
}
