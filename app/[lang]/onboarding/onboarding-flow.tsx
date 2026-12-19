"use client";

import { track } from "@/lib/analytics/client";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { ArrowRight, Bell, Check, Download, EllipsisVertical, LoaderCircle, Menu, MonitorOff, Plus, Scissors, Share } from "lucide-react";

import { KidAvatar } from "@/components/kid-avatar";
import { KidFields, freshKid, kidReady, saveKids, toKidDraft, type KidDraft } from "@/components/kid-fields";
import { PlanOffer } from "@/components/plan-offer";
import { ErrorNote, Footer, PrimaryButton, TextButton, Title } from "@/components/step-ui";
import { enablePush, pushSupported } from "@/lib/search/client";
import { fetchTemplatePage } from "@/lib/templates/client";
import { craftMinutes } from "@/lib/templates/highlights-shared";
import { templateQueryString, type TemplateQuery } from "@/lib/templates/page-query";
import type { PublishedTemplate } from "@/lib/templates/types";
import type { FamilyOnboarding } from "@/lib/onboarding/server";
import { AFTER_SETUP_COOKIE, ONBOARDING_STEPS, toUserRole, type OnboardingStep, type UserRole } from "@/lib/onboarding/steps";
import { craftImage } from "@/lib/templates/craft-image";
import { toast } from "@/components/ui/toast";
import { VideoStage } from "@/components/video-stage";

type Kid = KidDraft;
type Screen = OnboardingStep;
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** The steps that show the progress bar. */
const STEPS: Screen[] = ["role", "details"];
type Translate = ReturnType<typeof useTranslations<"onboarding">>;
const ROLES: { id: UserRole; label: "role.parent" | "role.teacher" | "role.school" | "role.other"; hint: "role.parentHint" | "role.teacherHint" | "role.schoolHint" | "role.otherHint" }[] = [
  { id: "parent", label: "role.parent", hint: "role.parentHint" },
  { id: "teacher", label: "role.teacher", hint: "role.teacherHint" },
  { id: "school", label: "role.school", hint: "role.schoolHint" },
  { id: "other", label: "role.other", hint: "role.otherHint" },
];
const CONFETTI = ["#ff7bac", "#ffd23f", "#5be0a1", "#6c9bff", "#a78bfa", "#ff8a3d"];

const DESKTOP = "(min-width: 1033px)";
const subscribeDesktop = (listener: () => void) => { const query = window.matchMedia(DESKTOP); query.addEventListener("change", listener); return () => query.removeEventListener("change", listener); };

const buzz = (ms = 10) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };
const ageOf = (kid: Kid | undefined) => (kid?.birthYear ? new Date().getFullYear() - Number(kid.birthYear) : null);

/** The ages the saved kids should get crafts for: from the youngest to the oldest. */
function craftAges(kids: Kid[]): Pick<TemplateQuery, "ageMin" | "ageMax"> {
  const ages = kids.map(ageOf).filter((age): age is number => age !== null && Number.isFinite(age)).map((age) => Math.min(Math.max(age, 0), 16));
  return ages.length ? { ageMin: Math.min(...ages), ageMax: Math.max(...ages) } : {};
}

const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

// Off for now: onboarding does not ask people to install the app. Set to true to bring the install step back.
const OFFER_INSTALL: boolean = false;

/**
 * How this device can install the app. Browsers differ: some hand us an install prompt, the rest need the person
 * to use a menu, and the menu is in a different place on each. Null means this browser cannot install at all.
 */
type InstallWay = { prompt: true } | { prompt: false; steps: ReactNode[] } | null;
function installWay(hasPrompt: boolean, t: Translate): InstallWay {
  const site = () => <span className="font-semibold">lovely.diy</span>;
  const choose = (label: string) => t.rich("install.choose", { label, b: (text) => <span className="font-semibold">{text}</span> });
  if (isStandalone()) return null;
  if (hasPrompt) return { prompt: true };
  const ua = navigator.userAgent;
  const steps = (...items: ReactNode[]): InstallWay => ({ prompt: false, steps: items });
  // Apps like Instagram and Facebook open links in their own mini browser, which cannot install anything.
  const inApp = /Instagram|FBAN|FBAV|FB_IAB|Line\/|Twitter|LinkedInApp|Snapchat|Pinterest|; wv\)/.test(ua);
  const share = () => <Share className="h-5 w-5 shrink-0" aria-label={t("install.shareIcon")} />;
  const dots = () => <EllipsisVertical className="h-5 w-5 shrink-0" aria-label={t("install.menuIcon")} />;
  const bars = () => <Menu className="h-5 w-5 shrink-0" aria-label={t("install.menuIcon")} />;

  // iPads say they are a Mac, but a Mac has no touch screen.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
    const safari = !inApp && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/.test(ua);
    return safari ? steps(t.rich("install.tapShareSafari", { icon: share }), choose(t("install.iosAddToHome"))) : steps(t.rich("install.openInSafari", { site }), t.rich("install.tapShareBottom", { icon: share }), choose(t("install.iosAddToHome")));
  }
  if (/Android/.test(ua)) {
    if (inApp) return steps(t.rich("install.openInChrome", { site }), t.rich("install.tapMenuTop", { icon: dots }), choose(t("install.androidAddToHome")));
    if (/SamsungBrowser/.test(ua)) return steps(t.rich("install.tapMenuBottom", { icon: bars }), choose(t("install.samsungAddTo")), choose(t("install.samsungHome")));
    if (/Firefox/.test(ua)) return steps(t.rich("install.tapMenuFirefox", { icon: dots }), choose(t("install.firefoxAddToHome")));
    return steps(t.rich("install.tapMenuTop", { icon: dots }), choose(t("install.androidAddToHome")));
  }
  // Safari on a Mac (macOS 14 and later) installs from the Share menu.
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua)) return steps(t.rich("install.clickShareToolbar", { icon: share }), choose(t("install.macAddToDock")));
  // Desktop Chrome and Edge give a prompt when they can install; without one there is nothing to offer. Firefox cannot.
  return null;
}

/** Counts up to a number, so the figure lands instead of just appearing. Shows it at once for reduced motion. */
function CountUp({ to }: { to: number }) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const progress = instant ? 1 : Math.min(1, (now - start) / 900);
      setValue(Math.round(to * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <>{value}</>;
}


/* ---------- saved progress ----------
   Each step is saved to the account as it is reached (the role, each child, and the step itself), so coming back
   continues where they stopped, on any device. What is still being typed (a child not saved yet) is kept on this
   device only. */

type Progress = { screen: Screen; role: UserRole | null; pendingKids: Kid[]; onboardingKid: Kid };
const SCREENS: readonly Screen[] = ONBOARDING_STEPS;
/** Screens that come after the children were saved to the account. */
const AFTER_SAVE: Screen[] = ["value", "premium", "stay", "welcome"];
const noSubscribe = () => () => {};
const isKid = (value: unknown): value is Kid => Boolean(value) && typeof value === "object" && typeof (value as Kid).name === "string" && typeof (value as Kid).birthYear === "string" && typeof (value as Kid).avatar === "string";

/** Where to continue: whichever is further along, the step saved to the account or the one kept on this device. */
function resumeScreen(local: Progress | null, savedStep: Screen | null, family: FamilyOnboarding): Screen {
  // An account from before steps were saved: a role means the first step was done.
  const account = savedStep ?? (family.role ? "details" : "role");
  const device = local?.screen ?? "role";
  const furthest = SCREENS.indexOf(device) > SCREENS.indexOf(account) ? device : account;
  // The first step is never asked twice.
  return furthest === "role" && (local?.role ?? family.role) ? "details" : furthest;
}

/** The progress kept on this device, or null when there is none or it no longer fits the account (for example after a reset). */
function readProgress(raw: string, family: FamilyOnboarding): Progress | null {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as Partial<Progress>;
    if (!saved.screen || !SCREENS.includes(saved.screen) || !isKid(saved.onboardingKid) || !Array.isArray(saved.pendingKids) || !saved.pendingKids.every(isKid)) return null;
    // The later screens only exist once the role was saved to the account. Without it, start again.
    if (AFTER_SAVE.includes(saved.screen) && !family.role) return null;
    return { screen: saved.screen, role: toUserRole(saved.role), pendingKids: saved.pendingKids.slice(0, 4), onboardingKid: saved.onboardingKid };
  } catch { return null; }
}

/** What this device can be offered after the plans: installing the app and turning on notifications. */
const stayOfferFor = (hasInstallPrompt: boolean, t: Translate) => ({ install: OFFER_INSTALL ? installWay(hasInstallPrompt, t) : null, push: pushSupported() && Notification.permission === "default" });

type FlowProps = { initialFamily: FamilyOnboarding; /** The step saved to the account. */ savedStep?: Screen | null; showPlans?: boolean; inIndia?: boolean; /** Where to go when setup is done, instead of the home page (for example back to the Instagram steps). */ afterSetup?: string; /** Keeps saved progress apart for each account on a shared device. */ userId?: string };

/** Reads the saved progress first (only the browser has it), then shows the flow from the right step. */
export function OnboardingFlow(props: FlowProps) {
  const storageKey = `lovely:onboarding:${props.userId ?? "guest"}`;
  const raw = useSyncExternalStore(noSubscribe, () => { try { return localStorage.getItem(storageKey) ?? ""; } catch { return ""; } }, () => null);
  // Before the browser takes over there is nothing to resume from yet, so only the backdrop is shown.
  if (raw === null) return <main aria-busy="true" className="fixed inset-0 bg-[#1c1a24] min-[1033px]:bg-white" />;
  return <Flow {...props} storageKey={storageKey} resume={readProgress(raw, props.initialFamily)} />;
}

function Flow({ initialFamily, savedStep = null, showPlans = false, inIndia = true, afterSetup: destination, userId, storageKey, resume }: FlowProps & { storageKey: string; resume: Progress | null }) {
  const router = useRouter();
  const t = useTranslations("onboarding");
  const format = useFormatter();
  // "Mia & Leo" in English, "Mia y Leo" in Spanish.
  const joinNames = (names: string[]) => format.list(names, { type: "conjunction", style: "short" });
  const initialKids: Kid[] = initialFamily.kids.map(toKidDraft);
  // Drafts are only worth restoring from before the save; after it, the account holds the real children.
  const drafts = resume && !AFTER_SAVE.includes(resume.screen) ? resume : null;
  const [stayOffer, setStayOffer] = useState<{ install: InstallWay; push: boolean }>(() => stayOfferFor(false, t));
  const [screen, setScreen] = useState<Screen>(() => {
    const reached = resumeScreen(resume, savedStep, initialFamily);
    // Subscribers have no plans to see, and a device with nothing to offer skips that step too.
    const saved = !showPlans && (reached === "value" || reached === "premium") ? "stay" : reached;
    return saved === "stay" && !stayOffer.install && !stayOffer.push ? "welcome" : saved;
  });
  const [dir, setDir] = useState<"forward" | "back">("forward");
  const [role, setRole] = useState<UserRole | null>(resume?.role ?? initialFamily.role);
  const [parentName] = useState(initialFamily.parentName);
  const [kids, setKids] = useState<Kid[]>(initialKids);
  // Starting over keeps what was entered before: existing kids are preloaded and the last one is shown for editing.
  const [pendingKids, setPendingKids] = useState<Kid[]>(drafts?.pendingKids ?? initialKids.slice(0, -1));
  const [onboardingKid, setOnboardingKid] = useState<Kid>(() => drafts?.onboardingKid ?? initialKids.at(-1) ?? freshKid(0));
  // Every change of step or of what was typed is kept, so a reload or a later visit continues from here.
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify({ screen, role, pendingKids, onboardingKid } satisfies Progress)); } catch { /* storage unavailable: they simply start again */ }
  }, [storageKey, screen, role, pendingKids, onboardingKid]);
  // Each step is also saved to the account when it is reached, with the role once it is chosen. It is sent in the
  // background: if it fails, this device still remembers, and the next step sends again.
  useEffect(() => {
    void fetch("/api/onboarding/step", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ step: screen, role }), keepalive: true }).catch(() => undefined);
  }, [screen, role]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [crafts, setCrafts] = useState<PublishedTemplate[]>([]);
  const [picks, setPicks] = useState<PublishedTemplate[]>([]);
  // How many crafts suit these kids, as the catalogue reports it. Null until it is known.
  const [craftTotal, setCraftTotal] = useState<number | null>(null);
  const [installed, setInstalled] = useState(false);
  const [pushState, setPushState] = useState<"idle" | "busy" | "on" | "denied" | "failed">("idle");
  const installPrompt = useRef<InstallEvent | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ready = kidReady(onboardingKid);
  const kidNames = kids.map((kid) => kid.name.trim()).filter(Boolean);
  // How long one craft lasts at their age. With several children the youngest decides, so the time is never too much.
  const minutesPerCraft = craftMinutes(craftAges(kids).ageMin ?? null);
  // "for age 5", "for ages 3–6": the ages the craft count was worked out for.
  const kidAges = craftAges(kids);
  const ageLabel = kidAges.ageMin === undefined ? t("value.craftsEveryAge") : kidAges.ageMin === kidAges.ageMax ? t("value.craftsAge", { age: kidAges.ageMin }) : t("value.craftsAges", { min: kidAges.ageMin, max: kidAges.ageMax ?? kidAges.ageMin });
  // Who the crafts are for, in words: the kids by name, a teacher's class, or simply "your kids".
  const forWhom = kidNames.length ? joinNames(kidNames.slice(0, 2)) : role === "teacher" ? t("value.whoClass") : role === "school" ? t("value.whoSchool") : t("value.whoKids");
  // Who spends the time, for the sentence under the numbers.
  const spender = { who: kidNames[0] ? "name" : role === "teacher" ? "teacher" : role === "school" ? "school" : "other", name: kidNames[0] ?? "" };

  /** What to offer next, decided from what this device can really do. Nothing to offer means no extra screen. */
  const stayScreen = (): Screen => {
    const offer = stayOfferFor(Boolean(installPrompt.current), t);
    if (!offer.install && !offer.push) return "welcome";
    setStayOffer(offer);
    return "stay";
  };
  const go = (next: Screen, direction: "forward" | "back" = "forward") => { setDir(direction); setError(null); setScreen(next); };
  /** Lets a tap register visually before moving on. */
  const advance = (action: () => void) => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(action, 260); };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // The browser offers "install" once, early, so it is caught here and used later when the person taps.
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    const onInstallable = (event: Event) => { event.preventDefault(); installPrompt.current = event as InstallEvent; };
    window.addEventListener("beforeinstallprompt", onInstallable);
    return () => window.removeEventListener("beforeinstallprompt", onInstallable);
  }, []);

  // One early fetch feeds the craft videos and the craft picks shown on later screens.
  useEffect(() => {
    const controller = new AbortController();
    fetchTemplatePage(templateQueryString({ sort: "popular" }), 0, controller.signal).then((page) => setCrafts(page.data.filter(craftImage))).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if ((screen !== "value" && screen !== "welcome" && screen !== "premium") || picks.length) return;
    const controller = new AbortController();
    fetchTemplatePage(templateQueryString({ ...craftAges(kids), sort: "popular" }), 0, controller.signal).then((page) => { setCraftTotal(page.total); setPicks(page.data.filter(craftImage).slice(0, 4)); }).catch(() => {});
    return () => controller.abort();
  }, [screen, kids, picks.length]);

  function updateForm(patch: Partial<Kid>) {
    setError(null);
    setOnboardingKid((kid) => ({ ...kid, ...patch }));
  }

  /** Marks setup as finished. Until this runs, reloading or coming back always returns to onboarding. */
  const [finishing, setFinishing] = useState(false);
  // Where they go next: where they were headed before setup (the Instagram steps), back to what a friend shared
  // with them, or the home page.
  const afterSetup = useRef(destination ?? "/");
  // Kept for a day, so leaving part-way and coming back through the home page still ends on the Instagram steps.
  useEffect(() => {
    if (destination && userId) document.cookie = `${AFTER_SETUP_COOKIE}=instagram.${userId}; path=/; max-age=86400; samesite=lax`;
  }, [destination, userId]);
  async function finish() {
    setFinishing(true); setError(null);
    const result = await fetch("/api/onboarding/complete", { method: "POST" }).then((response) => (response.ok ? response.json() as Promise<{ next?: string | null; bonus?: number }> : null)).catch(() => null);
    const done = Boolean(result);
    if (result?.next && !destination) afterSetup.current = result.next;
    if (result?.bonus) toast.add({ title: t("bonusAdded", { count: result.bonus }), timeout: 6000 });
    setFinishing(false);
    if (!done) setError(t("finishFailed"));
    else {
      track("sign_up");
      document.cookie = `${AFTER_SETUP_COOKIE}=; path=/; max-age=0; samesite=lax`;
      try { localStorage.removeItem(storageKey); } catch { /* nothing saved */ }
    }
    return done;
  }

  async function finishOnboarding(items: Kid[]) {
    setSaving(true); setError(null);
    // Saved, but setup is not finished yet: that happens when they leave the last screen (see finish).
    const result = await saveKids(items, { parentName, role, complete: false });
    setSaving(false);
    if ("error" in result) { setError(result.error); return; }
    buzz(16); setKids(result.kids); go(showPlans ? "value" : stayScreen());
  }

  function addAnother() {
    if (!ready) return;
    buzz();
    const soFar = [...pendingKids, onboardingKid];
    setPendingKids(soFar);
    setOnboardingKid(freshKid(pendingKids.length + 1));
    go("details");
    // Each child is saved to the account as soon as it is added, not only at the end. In the background: the form
    // moves on at once, and the final save sends them all again anyway.
    void saveKids(soFar, { parentName, role, complete: false }).then((result) => {
      if ("error" in result || result.kids.length !== soFar.length) return;
      // The saved children come back with their ids; the ones still waiting here take them over.
      setPendingKids((items) => (items.length === soFar.length ? items.map((item, index) => ({ ...item, id: result.kids[index].id })) : items));
    });
  }

  function back() {
    if (screen === "details" && pendingKids.length) { setOnboardingKid(pendingKids.at(-1)!); setPendingKids((items) => items.slice(0, -1)); go("details", "back"); return; }
    if (screen === "details") go("role", "back");
  }

  const step = STEPS.indexOf(screen) + 1;
  // Unknown until the page is live in the browser. The video is mounted in one place only: the side panel on
  // desktop, or behind the welcome card on phones.
  const desktop = useSyncExternalStore(subscribeDesktop, () => window.matchMedia(DESKTOP).matches, () => null);
  return (
    <main className="fixed inset-0 overflow-y-auto bg-[#f4f3f0] text-black min-[1033px]:flex min-[1033px]:bg-white">
      {/* Desktop only: craft videos play beside the form. */}
      <aside className="sticky top-0 hidden h-dvh w-[44%] max-w-[680px] shrink-0 overflow-hidden bg-[#f4f3f0] min-[1033px]:block">
        {desktop ? <VideoStage crafts={crafts} /> : null}
      </aside>

      <div className={`relative flex min-h-dvh w-full flex-1 flex-col bg-white min-[1033px]:px-12 max-[1032px]:pt-24`}>
      {desktop === false ? <div className="fixed inset-0 overflow-hidden bg-[#1c1a24]"><VideoStage crafts={crafts} /></div> : <div aria-hidden className="fixed inset-0 bg-[#1c1a24] min-[1033px]:hidden" />}
      <div className="relative z-10 mb-[max(0.5rem,env(safe-area-inset-bottom))] mt-auto flex w-[calc(100%-1rem)] max-w-md flex-col self-center rounded-[28px] bg-white px-5 pt-5 shadow-[0_18px_50px_-12px_rgba(0,0,0,.6)] min-[1033px]:static min-[1033px]:mx-auto min-[1033px]:mb-0 min-[1033px]:mt-0 min-[1033px]:w-full min-[1033px]:max-w-xl min-[1033px]:flex-1 min-[1033px]:self-auto min-[1033px]:rounded-none min-[1033px]:shadow-none">
        <header className={`items-center justify-between min-[1033px]:absolute min-[1033px]:inset-x-0 min-[1033px]:top-0 min-[1033px]:flex min-[1033px]:h-auto min-[1033px]:px-10 min-[1033px]:justify-end min-[1033px]:pt-8 ${step ? "flex h-4" : "hidden"}`}>
          {step ? <div role="progressbar" aria-label={t("progressLabel")} aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step} className="flex items-center gap-1.5">{STEPS.map((id, index) => <span key={id} className={`h-2 rounded-full transition-all duration-300 ${index + 1 === step ? "w-5 bg-black" : index + 1 < step ? "w-2 bg-black" : "w-2 bg-black/15"}`} />)}</div> : null}
        </header>

        <div key={screen} className={`flex flex-col duration-300 min-[1033px]:flex-1 animate-in fade-in motion-reduce:animate-none min-[1033px]:justify-center min-[1033px]:pb-10 min-[1033px]:[&>section]:flex-none ${dir === "back" ? "slide-in-from-left-6" : "slide-in-from-right-6"}`}>
          {screen === "role" ? <section className="flex flex-1 flex-col pb-5 pt-3 min-[1033px]:pb-0 min-[1033px]:pt-8">
            <Title>{t("role.title")}</Title>
            <div className="mt-5 grid grid-cols-2 gap-3 min-[1033px]:mt-8" role="radiogroup" aria-label={t("role.groupLabel")}>
              {ROLES.map((option) => { const selected = role === option.id; return (
                <button key={option.id} type="button" role="radio" aria-checked={selected} onClick={() => { buzz(); setRole(option.id); advance(() => go("details")); }} className={`relative flex h-28 flex-col items-start justify-end rounded-3xl p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lg active:scale-[.98] min-[1033px]:h-44 min-[1033px]:p-6 ${selected ? "bg-black text-white" : "bg-[#f2f2f2]"}`}>
                  <span aria-hidden className={`absolute right-3.5 top-3.5 flex h-5 w-5 items-center justify-center rounded-full border-2 ${selected ? "border-white" : "border-black/25"}`}>{selected ? <span className="h-2.5 w-2.5 rounded-full bg-white duration-150 animate-in zoom-in-50" /> : null}</span>
                  <span className="text-lg font-semibold">{t(option.label)}</span><span className={`mt-0.5 text-sm ${selected ? "text-white/90" : "text-black/55"}`}>{t(option.hint)}</span>
                </button>
              ); })}
            </div>
          </section> : null}

          {screen === "details" ? <section className="flex flex-1 flex-col pt-3 min-[1033px]:pt-8">
            <Title>{role === "parent" || !role ? t("details.titleParent") : t("details.titleOther")}</Title>
            <div className="mt-6"><KidFields kid={onboardingKid} onChange={updateForm} autoFocus onEnter={() => { if (ready && !saving) void finishOnboarding([...pendingKids, onboardingKid]); }} /></div>
            {error ? <ErrorNote>{error}</ErrorNote> : null}
            <Footer>
              <PrimaryButton back={back} disabled={!ready} loading={saving} onClick={() => void finishOnboarding([...pendingKids, onboardingKid])}>{t("continue")} <ArrowRight className="h-4 w-4" /></PrimaryButton>
              {ready && pendingKids.length < 4 ? <TextButton disabled={saving} onClick={addAnother}><span className="inline-flex items-center gap-1.5"><Plus className="h-4 w-4" />{t("details.addAnother")}</span></TextButton> : null}
              {!ready && !kids.length && !pendingKids.length ? <TextButton disabled={saving} onClick={() => void finishOnboarding([])}>{role === "parent" || !role ? t("details.laterParent") : t("details.skip")}</TextButton> : null}
            </Footer>
          </section> : null}

          {/* Before any prices: what is waiting for their kids, and what it could replace. Skipping happens on the plans. */}
          {screen === "value" ? <section className="flex flex-1 flex-col items-center pt-2 text-center min-[1033px]:pt-8">
            {/* Their own crafts, fanned out, with the child in front. */}
            <div className="relative h-40 w-28 min-[1033px]:h-52 min-[1033px]:w-36" aria-hidden>
              {picks.slice(0, 3).map((craft, index) => <span key={craft.id} className={`absolute inset-0 overflow-hidden rounded-2xl border-4 border-white bg-[#f2f2f2] shadow-[0_12px_28px_-12px_rgba(0,0,0,.45)] duration-500 animate-in fade-in zoom-in-90 ${index === 0 ? "z-20" : index === 1 ? "z-10 -translate-x-[62%] -rotate-[10deg] scale-90" : "z-10 translate-x-[62%] rotate-[10deg] scale-90"}`}><Image src={craftImage(craft)!} alt="" fill sizes="144px" className="object-cover" /></span>)}
              {kids.length ? <span className="absolute -bottom-5 left-1/2 z-30 flex -translate-x-1/2 -space-x-3">{kids.slice(0, 3).map((kid, index) => <span key={kid.id ?? index} className="ob-hop rounded-full border-4 border-white bg-white" style={{ animationDelay: `${0.2 + index * 0.1}s` }}><KidAvatar avatar={kid.avatar} size={52} /></span>)}</span> : null}
            </div>

            <div className="mt-9"><Title eyebrow={t("value.eyebrow")}>{craftTotal ? t("value.titleCount", { count: craftTotal, who: forWhom }) : t("value.title", { who: forWhom })}</Title></div>

            {craftTotal ? <div className="mt-5 grid w-full grid-cols-2 gap-2 text-left duration-300 animate-in fade-in">
              <div className="rounded-3xl bg-[#f2f2f2] p-4">
                <Scissors className="h-5 w-5 text-black/55" />
                <p className="mt-3 text-4xl font-semibold leading-none tracking-tight tabular-nums"><CountUp to={craftTotal} /></p>
                <p className="mt-1.5 text-sm text-black/60">{ageLabel}</p>
              </div>
              <div className="rounded-3xl bg-black p-4 text-white">
                <MonitorOff className="h-5 w-5 text-white/50" />
                <p className="mt-3 text-4xl font-semibold leading-none tracking-tight tabular-nums"><CountUp to={Math.round((craftTotal * minutesPerCraft) / 60)} /><span className="ml-1 text-xl">{t("value.hours")}</span></p>
                <p className="mt-1.5 text-sm text-white/60">{t("value.awayFromScreens")}</p>
              </div>
            </div> : null}

            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-black/55">{craftTotal ? t("value.bodyMinutes", { minutes: minutesPerCraft, ...spender }) : t("value.bodyTime", spender)}</p>
            <Footer>
              <PrimaryButton onClick={() => go("premium")}>{t("value.cta")} <ArrowRight className="h-4 w-4" /></PrimaryButton>
            </Footer>
          </section> : null}

          {screen === "premium" ? <PlanOffer kids={kids} inIndia={inIndia} onPaid={() => { buzz(16); go(stayScreen()); }} onSignedOut={() => router.push("/login?next=/onboarding")} onSkip={() => go(stayScreen())} beforeLeaving={finish} /> : null}

          {screen === "stay" ? <section className="flex flex-1 flex-col pt-3 min-[1033px]:pt-8">
            <div className="flex items-center gap-4">
              {stayOffer.install
                ? <Image src="/icons/icon-192.png" alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-[18px] shadow-[0_8px_20px_-8px_rgba(0,0,0,.35)]" />
                : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[18px] bg-[#f2f2f2]"><Bell className="h-7 w-7" /></span>}
              <div className="min-w-0">
                <Title eyebrow={t("stay.eyebrow")}>{stayOffer.install ? t("stay.installTitle") : t("stay.alertsTitle")}</Title>
                <p className="mt-1 text-sm text-black/60">{stayOffer.install ? t("stay.installHint") : t("stay.alertsHint")}</p>
              </div>
            </div>

            {stayOffer.install ? <div className="mt-6">
              {installed ? <p className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-50 text-[15px] font-semibold text-emerald-700 duration-200 animate-in fade-in"><Check className="h-4 w-4" strokeWidth={3} />{t("stay.installed")}</p>
                : stayOffer.install.prompt ? <PrimaryButton onClick={async () => { const prompt = installPrompt.current; if (!prompt) return; buzz(); await prompt.prompt(); const { outcome } = await prompt.userChoice; installPrompt.current = null; if (outcome === "accepted") setInstalled(true); }}><Download className="h-4 w-4" />{t("stay.installApp")}</PrimaryButton>
                : <ol className="space-y-2">{stayOffer.install.steps.map((text, index) => <li key={index} className="flex h-14 items-center gap-2 rounded-2xl bg-[#f2f2f2] px-4 text-[15px] font-medium"><span className="mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black text-xs font-semibold text-white">{index + 1}</span>{text}</li>)}</ol>}
            </div> : null}

            {stayOffer.push ? <div className={stayOffer.install ? "mt-2" : "mt-6"}>
              {stayOffer.install ? <div className="flex h-14 items-center gap-3 rounded-2xl bg-[#f2f2f2] pl-4 pr-2">
                <Bell className="h-5 w-5 shrink-0" />
                <p className="min-w-0 flex-1 truncate text-[15px] font-medium">{t("stay.newCraftAlerts")}</p>
                {pushState === "on" ? <span className="flex items-center gap-1.5 pr-2 text-sm font-semibold text-emerald-700 duration-200 animate-in fade-in"><Check className="h-4 w-4" strokeWidth={3} />{t("stay.on")}</span>
                  : <button type="button" disabled={pushState === "busy"} onClick={async () => { buzz(); setPushState("busy"); setPushState(await enablePush()); }} className="flex h-10 shrink-0 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold transition active:scale-95 disabled:opacity-60">{pushState === "busy" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}{t("stay.turnOn")}</button>}
              </div>
                : pushState === "on" ? <p className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-50 text-[15px] font-semibold text-emerald-700 duration-200 animate-in fade-in"><Check className="h-4 w-4" strokeWidth={3} />{t("stay.notificationsOn")}</p>
                : <PrimaryButton loading={pushState === "busy"} onClick={async () => { buzz(); setPushState("busy"); setPushState(await enablePush()); }}><Bell className="h-4 w-4" />{t("stay.turnOnNotifications")}</PrimaryButton>}
              {pushState === "denied" ? <p className="mt-2 px-1 text-xs text-black/60">{t("stay.blocked")}</p> : pushState === "failed" ? <p className="mt-2 px-1 text-xs text-black/60">{t("stay.failed")}</p> : null}
            </div> : null}

            <Footer>
              {installed || pushState === "on" ? <PrimaryButton onClick={() => go("welcome")}>{t("continue")} <ArrowRight className="h-4 w-4" /></PrimaryButton> : <TextButton onClick={() => go("welcome")}>{t("stay.notNow")}</TextButton>}
            </Footer>
          </section> : null}

          {screen === "welcome" ? <section className="relative flex flex-1 flex-col items-center pt-3 text-center min-[1033px]:pt-8">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-full overflow-hidden">{Array.from({ length: 20 }, (_, i) => <span key={i} className="ob-confetti block h-2.5 w-1.5 rounded-[2px]" style={{ left: `${(i * 37) % 100}%`, background: CONFETTI[i % CONFETTI.length], animationDelay: `${(i % 7) * 0.12}s`, ["--ob-drift" as string]: `${((i % 5) - 2) * 18}px` }} />)}</div>
            {kids.length ? <div className="flex -space-x-3">{kids.slice(0, 5).map((kid, index) => <span key={kid.id ?? index} className="ob-hop rounded-full border-4 border-white bg-white" style={{ animationDelay: `${0.15 + index * 0.1}s` }}><KidAvatar avatar={kid.avatar} size={72} /></span>)}</div> : null}
            <h1 className="mt-6 text-[28px] font-semibold leading-tight tracking-tight min-[1033px]:text-4xl">{kidNames[0] ? t("welcome.titleKid", { name: kidNames[0] }) : parentName.trim() ? t("welcome.titleParent", { name: parentName.trim().split(" ")[0] }) : t("welcome.title")}</h1>
            <p className="mt-3 max-w-xs text-[15px] leading-relaxed text-black/55 max-[1032px]:hidden">{kids.length ? (kidNames[0] ? t("welcome.collectionNamed", { name: kidNames[0] }) : t("welcome.collection")) : t("welcome.addLater")}</p>
            {picks.length ? <div className="group mt-6 flex w-full flex-col items-center min-[1033px]:mt-8">
              <span className="text-sm font-semibold text-black/55">{kidNames.length ? t("welcome.bestFor", { names: joinNames(kidNames.slice(0, 2)) }) : t("welcome.pickedForYou")}</span>
              <span className="relative mt-4 block h-44 w-32 min-[1033px]:h-52 min-[1033px]:w-40" aria-hidden>
                {picks.slice(0, 3).map((craft, index) => <span key={craft.id} className={`absolute inset-0 overflow-hidden rounded-2xl border-4 border-white bg-[#f2f2f2] shadow-[0_12px_28px_-12px_rgba(0,0,0,.45)] transition-transform duration-300 ${index === 0 ? "z-20 group-hover:-translate-y-1" : index === 1 ? "z-10 -translate-x-[58%] -rotate-[9deg] scale-90 group-hover:-translate-x-[64%]" : "z-10 translate-x-[58%] rotate-[9deg] scale-90 group-hover:translate-x-[64%]"}`}><Image src={craftImage(craft)!} alt="" fill sizes="160px" className="object-cover" /></span>)}
              </span>
            </div> : null}
            <Footer>
              {error ? <ErrorNote>{error}</ErrorNote> : null}
              <PrimaryButton loading={finishing} onClick={async () => { if (!(await finish())) return; router.replace(afterSetup.current); router.refresh(); }}>{destination === "/subscription/instagram" ? t("welcome.continueInstagram") : t("welcome.startExploring")} <ArrowRight className="h-4 w-4" /></PrimaryButton>
            </Footer>
          </section> : null}

        </div>
      </div>
      </div>

    </main>
  );
}
