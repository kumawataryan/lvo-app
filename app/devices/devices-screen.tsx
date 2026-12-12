"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Monitor, Smartphone } from "lucide-react";

import { AuthShell, AuthTitle, Notice } from "@/components/auth-shell";
import { loadSupabase } from "@/lib/supabase/lazy";

export type Device = { id: string; userAgent: string; lastActiveAt: string; current: boolean; hasSlot: boolean };

/** "Chrome on Windows" from a browser's user agent; the order matters, since most browsers also claim to be others. */
function describeDevice(userAgent: string) {
  const system = /iPhone|iPod/.test(userAgent) ? "iPhone" : /iPad/.test(userAgent) ? "iPad" : /Android/.test(userAgent) ? "Android" : /Windows/.test(userAgent) ? "Windows" : /Mac OS X|Macintosh/.test(userAgent) ? "Mac" : /CrOS/.test(userAgent) ? "Chromebook" : /Linux/.test(userAgent) ? "Linux" : null;
  const browser = /Edg(e|A|iOS)?\//.test(userAgent) ? "Edge" : /OPR\/|Opera/.test(userAgent) ? "Opera" : /SamsungBrowser/.test(userAgent) ? "Samsung Internet" : /Firefox|FxiOS/.test(userAgent) ? "Firefox" : /Chrome|CriOS/.test(userAgent) ? "Chrome" : /Safari/.test(userAgent) ? "Safari" : null;
  return { name: browser && system ? `${browser} on ${system}` : browser ?? system ?? "Unknown device", phone: /iPhone|iPod|Android|Mobile/.test(userAgent) };
}

function lastActive(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 5) return "Active now";
  if (minutes < 60) return `Active ${minutes} minutes ago`;
  if (minutes < 60 * 24) return `Active ${Math.round(minutes / 60)} hours ago`;
  return `Active on ${new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`;
}

export function DevicesScreen({ devices, next }: { devices: Device[]; next: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const current = devices.find((device) => device.current);
  // This device is signed in but both of the account's slots are taken by other devices.
  const waiting = current ? !current.hasSlot : false;

  const signOutDevice = async (device: Device) => {
    if (busy) return;
    setBusy(device.id);
    setMessage(null);
    const supabase = await loadSupabase();
    const { error } = await supabase.rpc("sign_out_device", { p_session_id: device.id });
    if (error) {
      setBusy(null);
      setMessage("That didn’t work. Try again.");
      return;
    }
    if (waiting) {
      const { data: status } = await supabase.rpc("device_status");
      // A full page load, so everything starts fresh with this device now allowed in.
      if (status === "ok") return window.location.assign(next);
    }
    router.refresh();
    setBusy(null);
  };

  const signOutHere = async () => {
    if (busy) return;
    setBusy("here");
    await (await loadSupabase()).auth.signOut({ scope: "local" });
    router.replace("/login");
    router.refresh();
  };

  return (
    <AuthShell back={waiting ? undefined : { label: "Back", href: next }}>
      <AuthTitle sub={waiting ? "Sign out of one of them to use Lovely here." : "Your account can be signed in on 2 devices at a time."}>
        {waiting ? "You’re already signed in on 2 devices" : "Your devices"}
      </AuthTitle>

      <ul className="mt-4 space-y-2.5 min-[1033px]:mt-8 min-[1033px]:space-y-3">
        {devices.map((device) => {
          const { name, phone } = describeDevice(device.userAgent);
          const Icon = phone ? Smartphone : Monitor;
          return (
            <li key={device.id} className="flex items-center gap-3 rounded-2xl bg-[#f2f2f2] px-4 py-3 min-[1033px]:px-5 min-[1033px]:py-4">
              <Icon className="h-5 w-5 shrink-0 text-black/55" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{name}</p>
                <p className="text-sm text-black/60">{device.current ? "This device" : lastActive(device.lastActiveAt)}</p>
              </div>
              {device.current ? null : (
                <button type="button" onClick={() => signOutDevice(device)} disabled={busy !== null} className="flex h-10 min-w-[84px] shrink-0 items-center justify-center rounded-xl bg-black px-4 text-sm font-semibold text-white transition enabled:hover:bg-neutral-800 active:scale-[.97] disabled:opacity-40">
                  {busy === device.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : "Sign out"}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {message ? <Notice>{message}</Notice> : null}

      <button type="button" onClick={signOutHere} disabled={busy !== null} className="mt-2 h-10 w-full text-left text-sm font-semibold text-black/55 transition hover:text-black/70 disabled:opacity-40 min-[1033px]:mt-4 min-[1033px]:h-12 min-[1033px]:text-base">
        {waiting ? "Sign out of this device instead" : "Sign out of this device"}
      </button>
    </AuthShell>
  );
}
