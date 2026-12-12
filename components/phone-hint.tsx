"use client";

import { createContext, useContext, type ReactNode } from "react";

// Whether the request came from a phone, read from the User-Agent on the server. It lets the first HTML
// already use the phone layout (e.g. the two-column feed), so nothing rearranges once the page wakes up.
const PhoneHintContext = createContext(false);

// Whether the request carried a sign-in, read from its cookie on the server, so the first HTML already
// shows the signed-in look of shared parts (the top bar leaves out the logo) without a flash.
const SignedInHintContext = createContext(false);

export function PhoneHintProvider({ phone, signedIn = false, children }: { phone: boolean; signedIn?: boolean; children: ReactNode }) {
  return <PhoneHintContext.Provider value={phone}><SignedInHintContext.Provider value={signedIn}>{children}</SignedInHintContext.Provider></PhoneHintContext.Provider>;
}

export const useSignedInHint = () => useContext(SignedInHintContext);

export const usePhoneHint = () => useContext(PhoneHintContext);
