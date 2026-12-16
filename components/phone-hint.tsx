"use client";

import { createContext, useContext, type ReactNode } from "react";

// Whether the request came from a phone, read from the User-Agent on the server. It lets the first HTML
// already use the phone layout (e.g. the two-column feed), so nothing rearranges once the page wakes up.
const PhoneHintContext = createContext(false);

// Whether the request carried a sign-in, read from its cookie on the server, so the first HTML already
// shows the signed-in look of shared parts (the top bar leaves out the logo) without a flash.
const SignedInHintContext = createContext(false);

// The signed-in person's account id (null when signed out), so their avatar is in the first HTML too.
const UserIdContext = createContext<string | null>(null);

// Whether their Instagram subscription is waiting for our check.
const UnderReviewContext = createContext(false);

// The currency of the prices: rupees in India (and when the country is unknown), dollars elsewhere.
const CurrencyContext = createContext<"INR" | "USD">("INR");

export function PhoneHintProvider({ phone, signedIn = false, userId = null, underReview = false, currency = "INR", children }: { currency?: "INR" | "USD"; phone: boolean; signedIn?: boolean; userId?: string | null; underReview?: boolean; children: ReactNode }) {
  return <PhoneHintContext.Provider value={phone}><SignedInHintContext.Provider value={signedIn}><UserIdContext.Provider value={userId}><UnderReviewContext.Provider value={underReview}><CurrencyContext.Provider value={currency}>{children}</CurrencyContext.Provider></UnderReviewContext.Provider></UserIdContext.Provider></SignedInHintContext.Provider></PhoneHintContext.Provider>;
}

export const useUnderReviewHint = () => useContext(UnderReviewContext);

export const useCurrencyHint = () => useContext(CurrencyContext);

export const useUserId = () => useContext(UserIdContext);

export const useSignedInHint = () => useContext(SignedInHintContext);

export const usePhoneHint = () => useContext(PhoneHintContext);
