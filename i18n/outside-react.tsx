"use client";

import { createTranslator, useLocale, useMessages, type Messages, type NamespaceKeys, type NestedKeyOf } from "next-intl";

import type { Locale } from "@/i18n/config";

// Texts for browser code that runs outside React (a download started from a plain function, a toast from a store),
// where the useTranslations hook is not available.

let current: { locale: Locale; messages: Messages } | null = null;

/** Rendered once in the root layout: remembers the language and texts of the page on screen. */
export function TranslationsBridge() {
  const locale = useLocale();
  const messages = useMessages() as Messages;
  // Set while rendering, not in an effect, so the texts are there before any child's effect asks for them.
  // The browser shows one page in one language, so this shared value can't be wrong there.
  // eslint-disable-next-line react-hooks/globals
  current = { locale, messages };
  return null;
}

/**
 * `useTranslations` for code outside React: `translator("printing")("ready")`. Call it when the text is needed
 * (in a click handler, an effect, a store action), never while a component renders and never at the top of a file.
 */
export function translator<Namespace extends NamespaceKeys<Messages, NestedKeyOf<Messages>>>(namespace: Namespace) {
  if (!current) throw new Error("translator() was called before the page was shown.");
  return createTranslator<Messages, Namespace>({ locale: current.locale, messages: current.messages, namespace });
}
