"use client";

import { Link } from "@/i18n/navigation";
import { useRouter } from "@/i18n/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";

import { InstagramScene } from "@/components/tip-scenes";
import { AuthShell } from "@/components/auth-shell";
import { ColoringInPlan } from "@/components/coloring/in-plan";
import { translator } from "@/i18n/outside-react";
import { ErrorNote, PrimaryButton, TextButton, Title } from "@/components/step-ui";
import {
  INSTAGRAM_BILLING_HELP_URL,
  INSTAGRAM_DM_URL,
  INSTAGRAM_HANDLE,
  INSTAGRAM_PROFILE_URL,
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

// The links look like the shared buttons (components/step-ui).
const primaryLink = "flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-black text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(0,0,0,.55)] transition hover:bg-neutral-800 active:scale-[.98]";
const secondaryButton = "flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#f2f2f2] text-[15px] font-semibold text-black transition hover:bg-[#e9e9e9] active:scale-[.98] disabled:opacity-40";
const smallLink = "flex h-12 items-center whitespace-nowrap text-sm font-medium text-black/60 transition hover:text-black";
const subtext = "mt-2 text-[15px] leading-relaxed text-black/60 min-[1033px]:mt-3 min-[1033px]:text-base";
// Dates in the visitor's language: "19 December 2026", "19 de diciembre de 2026".
const formatDate = (value: string, locale: string) => new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(value));
// Bold parts of a sentence: the account names.
const bold = { b: (chunks: ReactNode) => <span className="font-semibold text-black">{chunks}</span> };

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
    return { ok: false, data: { error: translator("instagram")("tookTooLong") } };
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

/** The Instagram route, in the same frame as onboarding and sign-in: craft videos on the left, or behind the card on phones. */
export function InstagramScreen({ initial: serverState }: { initial: InstagramState | null }) {
  const router = useRouter();
  const tCommon = useTranslations("common");
  const [editing, setEditing] = useState(false);
  // Set the moment the server confirms a request, so the page moves on without waiting for a reload.
  const [submitted, setSubmitted] = useState<InstagramState | null>(null);
  const initial = submitted ?? serverState;
  const onSubmitted = (next: InstagramState) => {
    setSubmitted(next);
    setEditing(false);
    router.refresh();
  };
  // We have answered: the rest of the site may still be remembered as "under review", so fetch it again.
  const answered = serverState?.status === "approved" || serverState?.status === "rejected";
  useEffect(() => { if (answered) router.refresh(); }, [answered, router]);
  const showWizard = editing || !initial || initial.status === "started" || initial.status === "rejected";

  const [step, setStep] = useState<Step>(1);
  // Coming back from Instagram reloads the page on some phones; pick up at the step they left.
  const resuming = initial?.status === "started" && !editing;
  useEffect(() => {
    if (!resuming) return;
    const saved = Number(window.sessionStorage.getItem(STEP_KEY));
    const timeout = window.setTimeout(() => setStep(saved === 3 ? 3 : 2), 0);
    return () => window.clearTimeout(timeout);
  }, [resuming]);
  const goTo = (next: Step) => {
    setStep(next);
    window.sessionStorage.setItem(STEP_KEY, String(next));
  };
  const changeUsername = () => { setStep(1); setEditing(true); };

  // Leaving goes home rather than back in history: after signing in, the page before this one is the sign-in page,
  // which would send them straight back here.
  const back = showWizard && step > 1 ? () => goTo((step - 1) as Step) : editing ? () => setEditing(false) : () => router.push("/");

  return (
    <AuthShell back={{ label: tCommon("back"), onClick: back }} progress={showWizard ? <Dots step={step} /> : undefined}>
      {showWizard ? (
        <Wizard initial={initial} step={step} goTo={goTo} onCancelEdit={editing ? () => setEditing(false) : undefined} onSubmitted={onSubmitted} />
      ) : initial.status === "pending" ? (
        <Pending state={initial} onChangeUsername={changeUsername} />
      ) : (
        <Approved state={initial} onChangeUsername={changeUsername} onSubmitted={onSubmitted} />
      )}
    </AuthShell>
  );
}

/** The same progress dots as onboarding. */
function Dots({ step }: { step: Step }) {
  const t = useTranslations("instagram");
  return (
    <div role="progressbar" aria-label={t("stepsLabel")} aria-valuemin={1} aria-valuemax={3} aria-valuenow={step} className="flex items-center gap-1.5">
      {[1, 2, 3].map((id) => <span key={id} className={`h-2 rounded-full transition-all duration-300 ${id === step ? "w-5 bg-black" : id < step ? "w-2 bg-black" : "w-2 bg-black/15"}`} />)}
    </div>
  );
}

function Wizard({ initial, step, goTo: moveTo, onCancelEdit, onSubmitted }: { initial: InstagramState | null; step: Step; goTo: (step: Step) => void; onCancelEdit?: () => void; onSubmitted: (next: InstagramState) => void }) {
  const router = useRouter();
  const t = useTranslations("instagram");
  const tCommon = useTranslations("common");
  const [username, setUsername] = useState(initial?.username ?? "");
  const [code, setCode] = useState(initial?.status === "started" && !onCancelEdit ? initial.code : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const goTo = (next: Step) => { setError(""); moveTo(next); };

  const saveUsername = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const { ok, data } = await postJson("/api/instagram-access/start", { username });
    setBusy(false);
    if (!ok || !data.code) {
      setError(data.error || tCommon("somethingWentWrong"));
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
      setError(data.error || tCommon("somethingWentWrong"));
      return;
    }
    window.sessionStorage.removeItem(STEP_KEY);
    onSubmitted(pendingState(initial, data.username ?? username, data.code ?? code));
  };

  return (
    <section key={step} className="pt-3 duration-300 animate-in fade-in slide-in-from-right-6 motion-reduce:animate-none min-[1033px]:pt-8">
      {initial?.status === "rejected" && step === 1 && initial.rejectReason ? (
        <p role="status" className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {t("rejectedRetry", { reason: t(`rejectReasons.${initial.rejectReason}`) })}
        </p>
      ) : null}

      {step === 1 ? (
        <form onSubmit={saveUsername}>
          <Title eyebrow={t("stepOf", { step: 1 })}>{t("usernameTitle")}</Title>
          <p className={subtext}>{t.rich("usernameBody", { ...bold, handle: INSTAGRAM_HANDLE })}</p>
          <InstagramScene className="mt-4" />
          <label className="mt-4 block">
            <span className="sr-only">{t("usernameLabel")}</span>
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
                placeholder={t("usernamePlaceholder")}
                className="h-full min-w-0 flex-1 bg-transparent pr-4 outline-none"
              />
            </div>
          </label>
          {error ? <ErrorNote>{error}</ErrorNote> : null}
          <PrimaryButton type="submit" loading={busy} disabled={!username.trim()} className="mt-3">{tCommon("continue")}</PrimaryButton>
          {onCancelEdit ? <TextButton onClick={onCancelEdit}>{tCommon("cancel")}</TextButton> : null}
        </form>
      ) : null}

      {step === 2 ? (
        <div>
          <Title eyebrow={t("stepOf", { step: 2 })}>{t("subscribeTitle", { handle: INSTAGRAM_HANDLE })}</Title>
          <p className={subtext}>{t.rich("subscribeBody", { ...bold, username })}</p>
          <a href={INSTAGRAM_PROFILE_URL} target="_blank" rel="noopener noreferrer" className={`${primaryLink} mt-5`}>{t("openInstagram")}</a>
          <button type="button" onClick={() => goTo(3)} className={`${secondaryButton} mt-2`}>{t("alreadySubscribed")}</button>
        </div>
      ) : null}

      {step === 3 ? <DmStep code={code} busy={busy} error={error} onSent={() => void submit()} /> : null}
    </section>
  );
}

function CodeBox({ code }: { code: string }) {
  const tCommon = useTranslations("common");
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }).catch(() => undefined);
  };
  return (
    <div className="mt-5 flex h-14 items-center justify-between gap-3 rounded-2xl bg-[#f2f2f2] pl-5 pr-2">
      <span className="font-mono text-xl font-semibold tracking-wider">{code}</span>
      <button type="button" onClick={copy} className="h-10 shrink-0 rounded-xl bg-white px-4 text-sm font-semibold transition active:scale-95">{copied ? tCommon("copied") : tCommon("copy")}</button>
    </div>
  );
}

function DmStep({ code, busy, error, onSent }: { code: string; busy: boolean; error: string; onSent: () => void }) {
  const t = useTranslations("instagram");
  return (
    <div>
      <Title eyebrow={t("stepOf", { step: 3 })}>{t("codeTitle")}</Title>
      <p className={subtext}>{t.rich("codeBody", { ...bold, handle: INSTAGRAM_HANDLE })}</p>
      <CodeBox code={code} />
      <a href={INSTAGRAM_DM_URL} target="_blank" rel="noopener noreferrer" onClick={() => { void navigator.clipboard?.writeText(code).catch(() => undefined); }} className={`${primaryLink} mt-3`}>{t("copyAndOpenDm")}</a>
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <button type="button" disabled={busy} onClick={onSent} className={`${secondaryButton} mt-2`}>{busy ? t("sending") : t("sent")}</button>
    </div>
  );
}

function Pending({ state, onChangeUsername }: { state: InstagramState; onChangeUsername: () => void }) {
  const t = useTranslations("instagram");
  const locale = useLocale();
  return (
    <section className="pt-1">
      <Title>{t("pendingTitle")}</Title>
      <p className={subtext}>
        {t.rich("pendingBody", { ...bold, username: state.username })}
        {state.active && state.accessUntil ? ` ${t("pendingAccessContinues", { date: formatDate(state.accessUntil, locale) })}` : ""}
      </p>
      <p className="mt-5 text-sm font-medium text-black/60">{t("notSentYet")}</p>
      <div className="-mt-3"><CodeBox code={state.code} /></div>
      <Link prefetch={false} href="/" className={`${primaryLink} mt-3`}>{t("browseFree")}</Link>
      {state.active ? <ColoringInPlan className="mt-3" /> : null}
      <div className="mt-1 flex justify-center gap-6">
        <a href={INSTAGRAM_DM_URL} target="_blank" rel="noopener noreferrer" className={smallLink}>{t("openDm")}</a>
        <button type="button" onClick={onChangeUsername} className={smallLink}>{t("changeUsername")}</button>
      </div>
    </section>
  );
}

function Approved({ state, onChangeUsername, onSubmitted }: { state: InstagramState; onChangeUsername: () => void; onSubmitted: (next: InstagramState) => void }) {
  const t = useTranslations("instagram");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const until = state.accessUntil ? formatDate(state.accessUntil, locale) : "";

  const confirmStillSubscribed = async () => {
    setBusy(true);
    setError("");
    const { ok, data } = await postJson("/api/instagram-access/submit");
    setBusy(false);
    if (!ok) {
      setError(data.error || tCommon("somethingWentWrong"));
      return;
    }
    onSubmitted(pendingState(state, state.username, state.code));
  };

  return (
    <section className="pt-1">
      <Title>{state.active ? t("approvedTitle") : t("endedTitle")}</Title>
      {state.active ? (
        <p className={subtext}>{t.rich("approvedBody", { ...bold, username: state.username, date: until })}</p>
      ) : (
        <p className={subtext}>{t.rich("endedBody", { ...bold, username: state.username, handle: INSTAGRAM_HANDLE, date: until })}</p>
      )}

      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {!state.active || state.endingSoon ? (
        <PrimaryButton loading={busy} onClick={() => void confirmStillSubscribed()} className="mt-5">{t("stillSubscribed")}</PrimaryButton>
      ) : (
        <Link prefetch={false} href="/" className={`${primaryLink} mt-5`}>{t("browse")}</Link>
      )}
      {state.active ? <ColoringInPlan className="mt-3" /> : null}
      {!state.active ? <a href={INSTAGRAM_PROFILE_URL} target="_blank" rel="noopener noreferrer" className={`${secondaryButton} mt-2`}>{t("subscribeAgain")}</a> : null}

      <div className="mt-1 flex justify-center gap-6">
        <button type="button" onClick={onChangeUsername} className={smallLink}>{t("changeUsername")}</button>
        {/* Instagram bills this, so cancelling and refunds happen there. */}
        <a href={INSTAGRAM_BILLING_HELP_URL} target="_blank" rel="noopener noreferrer" className={smallLink}>{t("cancelOrRefund")}</a>
      </div>
    </section>
  );
}
