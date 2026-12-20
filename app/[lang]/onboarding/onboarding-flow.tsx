"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { ArrowRight, Plus } from "lucide-react";

import { KidFields, freshKid, kidReady, saveKids, toKidDraft, type KidDraft } from "@/components/kid-fields";
import { ErrorNote, Footer, PrimaryButton, TextButton, Title } from "@/components/step-ui";
import { fetchTemplatePage } from "@/lib/templates/client";
import { templateQueryString } from "@/lib/templates/page-query";
import type { PublishedTemplate } from "@/lib/templates/types";
import type { FamilyOnboarding } from "@/lib/onboarding/server";
import { dismissProfilePrompt } from "@/lib/onboarding/profile-prompt";
import { toUserRole, type OnboardingStep, type UserRole } from "@/lib/onboarding/steps";
import { craftImage } from "@/lib/templates/craft-image";
import { VideoStage } from "@/components/video-stage";

// The profile: who someone is and their children. Nobody has to fill it in. A new account goes straight to the
// crafts, and is offered this page later (after a first download, and from the "add your child" places on home).

type Kid = KidDraft;
/** The two screens of the profile. Accounts from when setup was longer may have a later step saved: they continue on the second. */
type Screen = Extract<OnboardingStep, "role" | "details">;
const STEPS: Screen[] = ["role", "details"];
const ROLES: { id: UserRole; label: "role.parent" | "role.teacher" | "role.school" | "role.other"; hint: "role.parentHint" | "role.teacherHint" | "role.schoolHint" | "role.otherHint" }[] = [
  { id: "parent", label: "role.parent", hint: "role.parentHint" },
  { id: "teacher", label: "role.teacher", hint: "role.teacherHint" },
  { id: "school", label: "role.school", hint: "role.schoolHint" },
  { id: "other", label: "role.other", hint: "role.otherHint" },
];

const DESKTOP = "(min-width: 1033px)";
const subscribeDesktop = (listener: () => void) => { const query = window.matchMedia(DESKTOP); query.addEventListener("change", listener); return () => query.removeEventListener("change", listener); };

const buzz = (ms = 10) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

/* ---------- saved progress ----------
   The role and each child are saved to the account as they are entered, so coming back continues where they
   stopped, on any device. What is still being typed (a child not saved yet) is kept on this device only. */

type Progress = { screen: Screen; role: UserRole | null; pendingKids: Kid[]; onboardingKid: Kid };
const noSubscribe = () => () => {};
const isKid = (value: unknown): value is Kid => Boolean(value) && typeof value === "object" && typeof (value as Kid).name === "string" && typeof (value as Kid).birthYear === "string" && typeof (value as Kid).avatar === "string";

/** Where to continue. The first question is never asked twice. */
function resumeScreen(local: Progress | null, savedStep: OnboardingStep | null, family: FamilyOnboarding): Screen {
  return local?.screen === "details" || (savedStep && savedStep !== "role") || (local?.role ?? family.role) ? "details" : "role";
}

/** The progress kept on this device, or null when there is none or it is not from these screens. */
function readProgress(raw: string): Progress | null {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as Partial<Progress>;
    if (!saved.screen || !STEPS.includes(saved.screen) || !isKid(saved.onboardingKid) || !Array.isArray(saved.pendingKids) || !saved.pendingKids.every(isKid)) return null;
    return { screen: saved.screen, role: toUserRole(saved.role), pendingKids: saved.pendingKids.slice(0, 4), onboardingKid: saved.onboardingKid };
  } catch { return null; }
}

type FlowProps = { initialFamily: FamilyOnboarding; /** The step saved to the account. */ savedStep?: OnboardingStep | null; /** Where they came from, and go back to when done or when they leave. */ next?: string; /** Keeps saved progress apart for each account on a shared device. */ userId?: string };

/** Reads the saved progress first (only the browser has it), then shows the flow from the right step. */
export function OnboardingFlow(props: FlowProps) {
  const storageKey = `lovely:onboarding:${props.userId ?? "guest"}`;
  const raw = useSyncExternalStore(noSubscribe, () => { try { return localStorage.getItem(storageKey) ?? ""; } catch { return ""; } }, () => null);
  // Before the browser takes over there is nothing to resume from yet, so only the backdrop is shown.
  if (raw === null) return <main aria-busy="true" className="fixed inset-0 bg-[#1c1a24] min-[1033px]:bg-white" />;
  return <Flow {...props} storageKey={storageKey} resume={readProgress(raw)} />;
}

function Flow({ initialFamily, savedStep = null, next = "/", storageKey, resume }: FlowProps & { storageKey: string; resume: Progress | null }) {
  const router = useRouter();
  const t = useTranslations("onboarding");
  const initialKids: Kid[] = initialFamily.kids.map(toKidDraft);
  const [screen, setScreen] = useState<Screen>(() => resumeScreen(resume, savedStep, initialFamily));
  const [dir, setDir] = useState<"forward" | "back">("forward");
  const [role, setRole] = useState<UserRole | null>(resume?.role ?? initialFamily.role);
  const [parentName] = useState(initialFamily.parentName);
  // Children already on the account are preloaded, and the last one is shown for editing.
  const [pendingKids, setPendingKids] = useState<Kid[]>(resume?.pendingKids ?? initialKids.slice(0, -1));
  const [onboardingKid, setOnboardingKid] = useState<Kid>(() => resume?.onboardingKid ?? initialKids.at(-1) ?? freshKid(0));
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
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ready = kidReady(onboardingKid);

  const go = (to: Screen, direction: "forward" | "back" = "forward") => { setDir(direction); setError(null); setScreen(to); };
  /** Lets a tap register visually before moving on. */
  const advance = (action: () => void) => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(action, 260); };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // Feeds the craft videos beside (or behind) the form.
  useEffect(() => {
    const controller = new AbortController();
    fetchTemplatePage(templateQueryString({ sort: "popular" }), 0, controller.signal).then((page) => setCrafts(page.data.filter(craftImage))).catch(() => {});
    return () => controller.abort();
  }, []);

  function updateForm(patch: Partial<Kid>) {
    setError(null);
    setOnboardingKid((kid) => ({ ...kid, ...patch }));
  }

  /** Back to where they came from. */
  const leave = () => { router.replace(next); router.refresh(); };

  /** Leaves without answering. The profile is not asked for again on this device; home still offers "add your child". */
  function notNow() {
    dismissProfilePrompt();
    leave();
  }

  /** Saves the children (none is fine too) and the role, which also marks the profile as done. */
  async function finishOnboarding(items: Kid[]) {
    setSaving(true); setError(null);
    const result = await saveKids(items, { parentName, role });
    if ("error" in result) { setSaving(false); setError(result.error); return; }
    buzz(16);
    try { localStorage.removeItem(storageKey); } catch { /* nothing saved */ }
    leave();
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
  // desktop, or behind the card on phones.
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
        <header className={`items-center justify-between min-[1033px]:absolute min-[1033px]:inset-x-0 min-[1033px]:top-0 min-[1033px]:flex min-[1033px]:h-auto min-[1033px]:px-10 min-[1033px]:justify-end min-[1033px]:pt-8 flex h-4`}>
          <div role="progressbar" aria-label={t("progressLabel")} aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step} className="flex items-center gap-1.5">{STEPS.map((id, index) => <span key={id} className={`h-2 rounded-full transition-all duration-300 ${index + 1 === step ? "w-5 bg-black" : index + 1 < step ? "w-2 bg-black" : "w-2 bg-black/15"}`} />)}</div>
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
            <TextButton className="mt-2" onClick={notNow}>{t("stay.notNow")}</TextButton>
          </section> : null}

          {screen === "details" ? <section className="flex flex-1 flex-col pt-3 min-[1033px]:pt-8">
            <Title>{role === "parent" || !role ? t("details.titleParent") : t("details.titleOther")}</Title>
            <div className="mt-6"><KidFields kid={onboardingKid} onChange={updateForm} autoFocus onEnter={() => { if (ready && !saving) void finishOnboarding([...pendingKids, onboardingKid]); }} /></div>
            {error ? <ErrorNote>{error}</ErrorNote> : null}
            <Footer>
              <PrimaryButton back={back} disabled={!ready} loading={saving} onClick={() => void finishOnboarding([...pendingKids, onboardingKid])}>{t("continue")} <ArrowRight className="h-4 w-4" /></PrimaryButton>
              {ready && pendingKids.length < 4 ? <TextButton disabled={saving} onClick={addAnother}><span className="inline-flex items-center gap-1.5"><Plus className="h-4 w-4" />{t("details.addAnother")}</span></TextButton> : null}
              {!ready && !pendingKids.length ? <TextButton disabled={saving} onClick={() => void finishOnboarding([])}>{role === "parent" || !role ? t("details.laterParent") : t("details.skip")}</TextButton> : null}
            </Footer>
          </section> : null}

        </div>
      </div>
      </div>

    </main>
  );
}
