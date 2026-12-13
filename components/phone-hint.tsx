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

export function PhoneHintProvider({ phone, signedIn = false, userId = null, children }: { phone: boolean; signedIn?: boolean; userId?: string | null; children: ReactNode }) {
  return <PhoneHintContext.Provider value={phone}><SignedInHintContext.Provider value={signedIn}><UserIdContext.Provider value={userId}>{children}</UserIdContext.Provider></SignedInHintContext.Provider></PhoneHintContext.Provider>;
}

export const useUserId = () => useContext(UserIdContext);

export const useSignedInHint = () => useContext(SignedInHintContext);

export const usePhoneHint = () => useContext(PhoneHintContext);
