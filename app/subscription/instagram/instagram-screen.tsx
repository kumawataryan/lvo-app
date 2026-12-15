"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Check, CheckCircle2, Clock, Copy, LoaderCircle } from "lucide-react";

import { InstagramGlyph } from "@/components/instagram-glyph";
import { BackButton } from "@/components/back-button";
import {
  INSTAGRAM_BILLING_HELP_URL,
  INSTAGRAM_DM_URL,
  INSTAGRAM_HANDLE,
  INSTAGRAM_PROFILE_URL,
  REJECT_REASONS,
  type InstagramStatus,
  type RejectReason,
} from "@/lib/instagram/config";

export type InstagramState = {
  username: string;
  code: string;
  status: InstagramStatus;
  accessUntil: string | null;
  rejectReason: RejectReason | null;
  /** Worked out on the server so the page doesn't depend on the device clock. */
  active: boolean;
  endingSoon: boolean;
};

type Step = 1 | 2 | 3;
// Remembers the wizard step while the user hops over to Instagram and back.
const STEP_KEY = "lvo-instagram-step";

const primaryButton = "flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-black text-base font-semibold text-white shadow-[0_8px_24px_rgba(0,0,0,0.16)] transition active:scale-[0.99] disabled:opacity-40";
const secondaryButton = "flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#f2f2f2] text-sm font-semibold text-black transition active:scale-[0.99] disabled:opacity-40";
const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

type ApiResult = { error?: string; code?: string; username?: string; status?: InstagramStatus };

/** POST with a time limit, so a stalled request (common right after switching back from the Instagram app) ends in a retry message, not an endless spinner. */
async function postJson(url: string, body?: unknown): Promise<{ ok: boolean; data: ApiResult }> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const data = (await response.json().catch(() => ({}))) as ApiResult;
    return { ok: response.ok, data };
  } catch {
    return { ok: false, data: { error: "That took too long. Check your connection and tap again." } };
  }
}

function pendingState(from: InstagramState | null, username: string, code: string): InstagramState {
  return {
    username,
    code,
    status: "pending",
    accessUntil: from?.accessUntil ?? null,
    rejectReason: null,
    active: from?.active ?? false,
    endingSoon: from?.endingSoon ?? false,
  };
}

export function InstagramScreen({ initial: serverState }: { initial: InstagramState | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  // Set the moment the server confirms a request, so the page moves on without waiting for a reload.
  const [submitted, setSubmitted] = useState<InstagramState | null>(null);
  const initial = submitted ?? serverState;
  const onSubmitted = (next: InstagramState) => {
    setSubmitted(next);
    setEditing(false);
    router.refresh();
  };
  const showWizard = editing || !initial || initial.status === "started" || initial.status === "rejected";

  return (
    <main className="fixed inset-0 h-[100dvh] w-screen overflow-y-auto overscroll-contain bg-white text-black">
      <div className="mx-auto w-full max-w-xl px-5 pb-[calc(32px+env(safe-area-inset-bottom))] md:px-6">
        {showWizard ? (
          <Wizard initial={initial} onCancelEdit={editing ? () => setEditing(false) : undefined} onSubmitted={onSubmitted} />
        ) : initial.status === "pending" ? (
          <><BackBar /><Pending state={initial} onChangeUsername={() => setEditing(true)} /></>
        ) : (
          <><BackBar /><Approved state={initial} onChangeUsername={() => setEditing(true)} onSubmitted={onSubmitted} /></>
        )}
      </div>
    </main>
  );
}

/** The page's only navigation: a back arrow. On desktop it is in the screen's top left corner, as on other pages, not over the narrow column. Without onBack it leaves the page. */
function BackBar({ onBack, label }: { onBack?: () => void; label?: string }) {
  const router = useRouter();
  const leave = () => { if (window.history.length > 1) router.back(); else router.push("/"); };
  return (
    <div className="flex items-center gap-3 pb-3 pt-4 md:max-[1033px]:pt-6 min-[1033px]:pt-16">
      <div className="min-[1033px]:absolute min-[1033px]:left-5 min-[1033px]:top-3"><BackButton onClick={onBack ?? leave} /></div>
      {label ? <span className="text-xs font-semibold text-black/55">{label}</span> : null}
    </div>
  );
}

function Wizard({ initial, onCancelEdit, onSubmitted }: { initial: InstagramState | null; onCancelEdit?: () => void; onSubmitted: (next: InstagramState) => void }) {
  const router = useRouter();
  const resuming = initial?.status === "started" && !onCancelEdit;
  const [step, setStep] = useState<Step>(1);
  const [username, setUsername] = useState(initial?.username ?? "");
  const [code, setCode] = useState(resuming ? initial.code : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Coming back from Instagram reloads the page on some phones; pick up at the step they left.
  useEffect(() => {
    if (!resuming) return;
    const saved = Number(window.sessionStorage.getItem(STEP_KEY));
    const timeout = window.setTimeout(() => setStep(saved === 3 ? 3 : 2), 0);
    return () => window.clearTimeout(timeout);
  }, [resuming]);

  const goTo = (next: Step) => {
    setError("");
    setStep(next);
    window.sessionStorage.setItem(STEP_KEY, String(next));
  };

  const saveUsername = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const { ok, data } = await postJson("/api/instagram-access/start", { username });
    setBusy(false);
    if (!ok || !data.code) {
      setError(data.error || "Something went wrong. Please try again.");
      return;
    }
    // Already waiting or approved with this username: nothing more to do here.
    if (data.status === "pending" || data.status === "approved") {
      window.sessionStorage.removeItem(STEP_KEY);
      router.refresh();
      onCancelEdit?.();
      return;
    }
    setUsername(data.username ?? username);
    setCode(data.code);
    goTo(2);
  };

  const submit = async () => {
    setBusy(true);
    setError("");
    const { ok, data } = await postJson("/api/instagram-access/submit");
    setBusy(false);
    if (!ok) {
      setError(data.error || "Something went wrong. Please try again.");
      return;
    }
    window.sessionStorage.removeItem(STEP_KEY);
    onSubmitted(pendingState(initial, data.username ?? username, data.code ?? code));
  };

  return (
    <section>
      <BackBar
        label={`Step ${step} of 3`}
        onBack={step > 1 ? () => goTo((step - 1) as Step) : onCancelEdit}
      />

      {initial?.status === "rejected" && step === 1 && initial.rejectReason ? (
        <p role="status" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {REJECT_REASONS[initial.rejectReason]} Please check the details and try again.
        </p>
      ) : null}

      {step === 1 ? (
        <form onSubmit={saveUsername}>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">Unlock with Instagram</h1>
          <p className="mt-2 text-sm leading-6 text-black/55">
            Subscribe to <span className="font-semibold text-black">@{INSTAGRAM_HANDLE}</span> on Instagram and get every printable here too. We check each subscription by hand and unlock your account within a few hours. First, which Instagram account will you subscribe with?
          </p>
          <label className="mt-6 block">
            <span className="mb-2 block text-sm font-medium">Your Instagram username</span>
            <div className="flex h-14 items-center rounded-2xl bg-[#f2f2f2] pl-4 text-base ring-black/10 focus-within:ring-2">
              <span className="shrink-0 text-black/55">@</span>
              <input
                required
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                inputMode="text"
                maxLength={60}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="your_username"
                className="h-full min-w-0 flex-1 bg-transparent pr-4 outline-none"
              />
            </div>
          </label>
          {error ? <p role="alert" className="mt-3 text-sm font-medium text-red-600">{error}</p> : null}
          <button type="submit" disabled={busy || !username.trim()} className={`${primaryButton} mt-6`}>
            {busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : null}Continue
          </button>
          {onCancelEdit ? <button type="button" onClick={onCancelEdit} className={`${secondaryButton} mt-2`}>Cancel</button> : null}
        </form>
      ) : null}

      {step === 2 ? (
        <div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">Subscribe on Instagram</h1>
          <p className="mt-2 text-sm leading-6 text-black/55">
            Open <span className="font-semibold text-black">@{INSTAGRAM_HANDLE}</span>, tap <span className="font-semibold text-black">Subscribe</span> and complete the payment in Instagram. Then come back here.
          </p>
          <ol className="mt-6 space-y-3 text-sm text-black/70">
            {["Open our Instagram profile", "Tap Subscribe and pay in Instagram", "Come back to this page"].map((item, index) => (
              <li key={item} className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black text-xs font-semibold text-white">{index + 1}</span>
                {item}
              </li>
            ))}
          </ol>
          <a href={INSTAGRAM_PROFILE_URL} target="_blank" rel="noopener noreferrer" className={`${primaryButton} mt-7`}>
            <InstagramGlyph />Open Instagram
          </a>
          <button type="button" onClick={() => goTo(3)} className={`${secondaryButton} mt-2`}>I&apos;ve subscribed, next</button>
          <p className="mt-4 text-center text-xs text-black/55">Signed in on Instagram as @{username}? Use that account to subscribe.</p>
        </div>
      ) : null}

      {step === 3 ? <DmStep code={code} busy={busy} error={error} onSent={() => void submit()} /> : null}
    </section>
  );
}

function CodeBox({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }).catch(() => undefined);
  };
  return (
    <div className="mt-6 flex items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-black/15 px-5 py-4">
      <span className="font-mono text-2xl font-semibold tracking-wider">{code}</span>
      <button type="button" onClick={copy} className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#f2f2f2] px-3 text-sm font-semibold transition active:scale-95">
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function DmStep({ code, busy, error, onSent }: { code: string; busy: boolean; error: string; onSent: () => void }) {
  return (
    <div>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">DM us this code</h1>
      <p className="mt-2 text-sm leading-6 text-black/55">
        Send this code to <span className="font-semibold text-black">@{INSTAGRAM_HANDLE}</span> from the account you subscribed with. It tells us which Lovely.diy account to unlock.
      </p>
      <CodeBox code={code} />
      <a
        href={INSTAGRAM_DM_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => { void navigator.clipboard?.writeText(code).catch(() => undefined); }}
        className={`${primaryButton} mt-6`}
      >
        <InstagramGlyph />Copy code &amp; open DM
      </a>
      {error ? <p role="alert" className="mt-3 text-center text-sm font-medium text-red-600">{error}</p> : null}
      <button type="button" disabled={busy} onClick={onSent} className={`${secondaryButton} mt-2`}>
        {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}I&apos;ve sent it
      </button>
    </div>
  );
}

function Pending({ state, onChangeUsername }: { state: InstagramState; onChangeUsername: () => void }) {
  return (
    <section>
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700"><Clock className="h-7 w-7" /></span>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight">Request received!</h1>
      <p className="mt-2 text-sm leading-6 text-black/55">
        We&apos;re checking that <span className="font-semibold text-black">@{state.username}</span> subscribes to @{INSTAGRAM_HANDLE}. We&apos;ll email you when your account is unlocked, usually within a few hours.
        {state.active && state.accessUntil ? ` Your current access continues until ${dateFormat.format(new Date(state.accessUntil))}.` : ""}
      </p>
      <p className="mt-6 text-xs font-semibold text-black/55">Haven&apos;t sent the DM yet? Send this code to @{INSTAGRAM_HANDLE}:</p>
      <CodeBox code={state.code} />
      <a href={INSTAGRAM_DM_URL} target="_blank" rel="noopener noreferrer" onClick={() => { void navigator.clipboard?.writeText(state.code).catch(() => undefined); }} className={`${secondaryButton} mt-3`}>
        <InstagramGlyph className="h-4 w-4" />Copy code &amp; open DM
      </a>
      <Link prefetch={false} href="/browse" className={`${primaryButton} mt-6`}>Browse free templates</Link>
      <button type="button" onClick={onChangeUsername} className="mt-4 w-full text-center text-sm font-medium text-black/60 underline underline-offset-2">Entered the wrong username?</button>
    </section>
  );
}

function Approved({ state, onChangeUsername, onSubmitted }: { state: InstagramState; onChangeUsername: () => void; onSubmitted: (next: InstagramState) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const until = state.accessUntil ? dateFormat.format(new Date(state.accessUntil)) : "";

  const confirmStillSubscribed = async () => {
    setBusy(true);
    setError("");
    const { ok, data } = await postJson("/api/instagram-access/submit");
    setBusy(false);
    if (!ok) {
      setError(data.error || "Something went wrong. Please try again.");
      return;
    }
    onSubmitted(pendingState(state, state.username, state.code));
  };

  return (
    <section>
      {state.active ? (
        <>
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><CheckCircle2 className="h-7 w-7" /></span>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight">You&apos;re in!</h1>
          <p className="mt-2 text-sm leading-6 text-black/55">All printables are unlocked until <span className="font-semibold text-black">{until}</span>. We renew it every month while you stay subscribed on Instagram.</p>
        </>
      ) : (
        <>
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f2f2f2]"><InstagramGlyph className="h-7 w-7" /></span>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight">Your access ended</h1>
          <p className="mt-2 text-sm leading-6 text-black/55">Your Instagram access ended on {until}. Still subscribed to @{INSTAGRAM_HANDLE}? Let us know and we&apos;ll unlock it again.</p>
        </>
      )}

      <dl className="mt-6 divide-y divide-black/[0.06] rounded-2xl bg-[#f2f2f2] px-4 text-sm">
        <div className="flex justify-between gap-3 py-3"><dt className="text-black/60">Plan</dt><dd className="font-medium">Instagram subscription</dd></div>
        <div className="flex justify-between gap-3 py-3"><dt className="text-black/60">Instagram</dt><dd className="truncate font-medium">@{state.username}</dd></div>
        <div className="flex justify-between gap-3 py-3"><dt className="text-black/60">{state.active ? "Active until" : "Ended"}</dt><dd className="font-medium">{until}</dd></div>
      </dl>

      {error ? <p role="alert" className="mt-4 text-center text-sm font-medium text-red-600">{error}</p> : null}
      {!state.active || state.endingSoon ? (
        <button type="button" disabled={busy} onClick={() => void confirmStillSubscribed()} className={`${primaryButton} mt-6`}>
          {busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : null}I&apos;m still subscribed
        </button>
      ) : (
        <Link prefetch={false} href="/browse" className={`${primaryButton} mt-6`}>Browse templates</Link>
      )}
      {!state.active ? (
        <a href={INSTAGRAM_PROFILE_URL} target="_blank" rel="noopener noreferrer" className={`${secondaryButton} mt-2`}><InstagramGlyph className="h-4 w-4" />Subscribe again on Instagram</a>
      ) : null}

      <button type="button" onClick={onChangeUsername} className="mt-5 w-full text-center text-sm font-medium text-black/60 underline underline-offset-2">Changed your Instagram username?</button>
      <p className="mx-auto mt-6 max-w-xs text-center text-xs leading-snug text-black/55">
        Instagram bills this subscription. To cancel or ask for a refund, use{" "}
        <a href={INSTAGRAM_BILLING_HELP_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Instagram&apos;s settings</a>.
      </p>
    </section>
  );
}
