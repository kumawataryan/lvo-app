import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { FREE_DAILY_DOWNLOADS, PLAN_DAILY_DOWNLOADS } from "@/lib/downloads/quota-shared";
import { INSTAGRAM_HANDLE } from "@/lib/instagram/config";
import { INVITE_BONUS, INVITE_MAX_REWARDS } from "@/lib/invites/shared";

import { LegalShell } from "../legal-shell";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-9">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-4 text-base leading-7 text-black/70">{children}</div>
    </section>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <span className="font-medium text-black">{children}</span>;
}

const Mail = () => <a href="mailto:hi@lovely.diy" className="underline">hi@lovely.diy</a>;

// The marks used inside the texts: <label>…</label>, <mail></mail>, <br></br> and <privacy>…</privacy>.
const marks = {
  label: (chunks: ReactNode) => <Label>{chunks}</Label>,
  mail: () => <Mail />,
  br: () => <br />,
  privacy: (chunks: ReactNode) => <Link prefetch={false} href="/privacy-policy" className="underline">{chunks}</Link>,
};

// The text is long and only read here, so it is rendered on the server and never sent to the browser as a dictionary.
export default async function TermsAndConditionsPage() {
  const legal = await getTranslations("legal");
  const t = await getTranslations("legal.terms");
  const s = await getTranslations("legal.terms.sections");

  return (
    <LegalShell>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <p className="mt-2 text-sm text-black/60">{t("updated")}</p>

      <p className="mt-6 text-base leading-7 text-black/70">{t.rich("intro", marks)}</p>

      <Section title={s("eligibility.title")}>
        <p>{s("eligibility.age")}</p>
        <p>{s.rich("eligibility.accuracy", marks)}</p>
        <p>{s.rich("eligibility.deviceLimit", marks)}</p>
      </Section>

      <Section title={s("kidsProfiles.title")}>
        <p>{s("kidsProfiles.limit")}</p>
        <p>{s("kidsProfiles.confirm")}</p>
      </Section>

      <Section title={s("freeAccess.title")}>
        <p>{s.rich("freeAccess.templates", { ...marks, freeDaily: FREE_DAILY_DOWNLOADS })}</p>
        <p>{s.rich("freeAccess.invites", { ...marks, inviteBonus: INVITE_BONUS, inviteMax: INVITE_MAX_REWARDS })}</p>
        <p>{s.rich("freeAccess.trial", marks)}</p>
      </Section>

      <Section title={s("billing.title")}>
        <p>{s("billing.plans")}</p>
        <p>{s.rich("billing.renewal", marks)}</p>
        <p>{s.rich("billing.priceChanges", marks)}</p>
        <p>{s.rich("billing.lifetime", marks)}</p>
        <p>{s.rich("billing.limits", { ...marks, planDaily: PLAN_DAILY_DOWNLOADS })}</p>
        <p>{s.rich("billing.failed", marks)}</p>
      </Section>

      <Section title={s("instagram.title")}>
        <p>{s("instagram.unlock", { handle: INSTAGRAM_HANDLE })}</p>
        <p>{s("instagram.link")}</p>
      </Section>

      <Section title={s("cancellation.title")}>
        <p>{s("cancellation.intro")}</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>{s.rich("cancellation.razorpay", marks)}</li>
          <li>{s.rich("cancellation.paypal", marks)}</li>
        </ul>
        <p>{s("cancellation.outro")}</p>
      </Section>

      <Section title={s("refunds.title")}>
        <p>{s.rich("refunds.body", marks)}</p>
      </Section>

      <Section title={s("downloading.title")}>
        <p>{s("downloading.files")}</p>
        <p>{s("downloading.kept")}</p>
      </Section>

      <Section title={s("license.title")}>
        <p>{s("license.grant")}</p>
        <p>{s("license.restrictions")}</p>
      </Section>

      <Section title={s("intellectualProperty.title")}>
        <p>{s("intellectualProperty.body")}</p>
      </Section>

      <Section title={s("contributors.title")}>
        <p>{s("contributors.agreement")}</p>
        <p>{s("contributors.confirm")}</p>
      </Section>

      <Section title={s("copyright.title")}>
        <p>{s.rich("copyright.body", marks)}</p>
      </Section>

      <Section title={s("acceptableUse.title")}>
        <p>{s("acceptableUse.body")}</p>
      </Section>

      <Section title={s("safety.title")}>
        <p>{s("safety.activity")}</p>
        <p>{s("safety.liability")}</p>
      </Section>

      <Section title={s("shopping.title")}>
        <p>{s("shopping.body")}</p>
      </Section>

      <Section title={s("serviceChanges.title")}>
        <p>{s("serviceChanges.body")}</p>
      </Section>

      <Section title={s("thirdParty.title")}>
        <p>{s("thirdParty.body")}</p>
      </Section>

      <Section title={s("termination.title")}>
        <p>{s("termination.suspend")}</p>
        <p>{s.rich("termination.deletion", marks)}</p>
      </Section>

      <Section title={s("warranties.title")}>
        <p>{s("warranties.body")}</p>
      </Section>

      <Section title={s("liability.title")}>
        <p>{s("liability.limit")}</p>
        <p>{s("liability.exceptions")}</p>
      </Section>

      <Section title={s("indemnification.title")}>
        <p>{s("indemnification.body")}</p>
      </Section>

      <Section title={s("communications.title")}>
        <p>{s("communications.body")}</p>
      </Section>

      <Section title={s("forceMajeure.title")}>
        <p>{s("forceMajeure.body")}</p>
      </Section>

      <Section title={s("assignment.title")}>
        <p>{s("assignment.body")}</p>
      </Section>

      <Section title={s("law.title")}>
        <p>{s.rich("law.body", marks)}</p>
      </Section>

      <Section title={s("termsChanges.title")}>
        <p>{s("termsChanges.body")}</p>
      </Section>

      <Section title={s("general.title")}>
        <p>{s("general.body")}</p>
      </Section>

      <Section title={s("contact.title")}>
        <p>{s("contact.intro")}</p>
        <p>{legal.rich("address", marks)}</p>
      </Section>
    </LegalShell>
  );
}
