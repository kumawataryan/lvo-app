import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { AnalyticsChoice } from "@/components/analytics-consent";
import { SEARCH_ALERTS_ENABLED } from "@/lib/search/config";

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

// The marks used inside the texts: <label>…</label>, <mail></mail>, <br></br> and <choice></choice>.
const marks = {
  label: (chunks: ReactNode) => <Label>{chunks}</Label>,
  mail: () => <Mail />,
  br: () => <br />,
  choice: () => <AnalyticsChoice />,
};

// The text is long and only read here, so it is rendered on the server and never sent to the browser as a dictionary.
export default async function PrivacyPolicyPage() {
  const legal = await getTranslations("legal");
  const t = await getTranslations("legal.privacy");
  const s = await getTranslations("legal.privacy.sections");

  return (
    <LegalShell>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <p className="mt-2 text-sm text-black/60">{t("updated")}</p>

      <p className="mt-6 text-base leading-7 text-black/70">{t("intro1")}</p>
      <p className="mt-3 text-base leading-7 text-black/70">{t.rich("intro2", marks)}</p>

      <Section title={s("collect.title")}>
        <p>{s.rich("collect.account", marks)}</p>
        <p>{s.rich("collect.onboarding", marks)}</p>
        <p>{s.rich("collect.kids", marks)}</p>
        <p>{s.rich("collect.activity", marks)}</p>
        <p>{s.rich("collect.trials", marks)}</p>
        <p>{s.rich("collect.shared", marks)}</p>
        <p>{s.rich("collect.instagram", marks)}</p>
        <p>{s.rich("collect.emailOnly", marks)}</p>
        <p>{s.rich("collect.contactForm", marks)}</p>
        <p>{s.rich("collect.publicCounts", marks)}</p>
        <p>{s.rich(SEARCH_ALERTS_ENABLED ? "collect.searchesWithAlerts" : "collect.searches", marks)}</p>
        <p>{s.rich("collect.payment", marks)}</p>
        <p>{s.rich("collect.devices", marks)}</p>
        <p>{s.rich("collect.location", marks)}</p>
        <p>{s.rich("collect.logs", marks)}</p>
        <p>{s.rich("collect.analytics", marks)}</p>
      </Section>

      <Section title={s("cookies.title")}>
        <p>{s("cookies.intro")}</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>{s.rich("cookies.signIn", marks)}</li>
          <li>{s.rich("cookies.deviceCheck", marks)}</li>
          <li>{s.rich("cookies.invite", marks)}</li>
          <li>{s.rich("cookies.storage", marks)}</li>
          <li>{s.rich("cookies.analytics", marks)}</li>
          <li>{s.rich("cookies.payment", marks)}</li>
        </ul>
        <p>{s.rich("cookies.choice", marks)}</p>
        <p>{s("cookies.embedded")}</p>
      </Section>

      <Section title={s("use.title")}>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>{s("use.account")}</li>
          <li>{s("use.kids")}</li>
          <li>{s("use.payments")}</li>
          <li>{s("use.devices")}</li>
          <li>{s("use.emails")}</li>
          <li>{s(SEARCH_ALERTS_ENABLED ? "use.searchesWithAlerts" : "use.searches")}</li>
          <li>{s("use.analytics")}</li>
          <li>{s("use.totals")}</li>
          <li>{s("use.messages")}</li>
          <li>{s("use.security")}</li>
          <li>{s("use.legal")}</li>
        </ul>
        <p>{s("use.noSale")}</p>
      </Section>

      <Section title={s("children.title")}>
        <p>{s.rich("children.noDirectUse", marks)}</p>
        <p>{s.rich("children.enteredByParent", marks)}</p>
        <p>{s.rich("children.howUsed", marks)}</p>
        <p>{s.rich("children.authorization", marks)}</p>
        <p>{s.rich("children.india", marks)}</p>
        <p>{s.rich("children.otherJurisdictions", marks)}</p>
        <p>{s.rich("children.directContact", marks)}</p>
        <p>{s.rich("children.managing", marks)}</p>
      </Section>

      <Section title={s("legalBasis.title")}>
        <p>{s("legalBasis.intro")}</p>
        <p>{s.rich("legalBasis.india", marks)}</p>
        <p>{s.rich("legalBasis.europe", marks)}</p>
      </Section>

      <Section title={s("sharing.title")}>
        <p>{s("sharing.intro")}</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>{s.rich("sharing.supabase", marks)}</li>
          <li>{s.rich("sharing.vercel", marks)}</li>
          <li>{s.rich("sharing.brevo", marks)}</li>
          <li>{s.rich("sharing.payments", marks)}</li>
          <li>{s.rich("sharing.dropbox", marks)}</li>
          <li>{s.rich("sharing.google", marks)}</li>
          <li>{s.rich("sharing.instagram", marks)}</li>
          <li>{s.rich("sharing.video", marks)}</li>
          {SEARCH_ALERTS_ENABLED ? <li>{s.rich("sharing.push", marks)}</li> : null}
        </ul>
        <p>{s("sharing.outro")}</p>
      </Section>

      <Section title={s("transfers.title")}>
        <p>{s("transfers.body")}</p>
      </Section>

      <Section title={s("retention.title")}>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>{s.rich("retention.active", marks)}</li>
          <li>{s.rich("retention.cancelling", marks)}</li>
          <li>{s.rich("retention.downloads", marks)}</li>
          <li>{s.rich("retention.mailingList", marks)}</li>
          <li>{s.rich("retention.contact", marks)}</li>
          <li>{s.rich(SEARCH_ALERTS_ENABLED ? "retention.searchesWithAlerts" : "retention.searches", marks)}</li>
          <li>{s.rich("retention.source", marks)}</li>
          <li>{s.rich("retention.analytics", marks)}</li>
          <li>{s.rich("retention.deletion", marks)}</li>
          <li>{s.rich("retention.tax", marks)}</li>
          <li>{s.rich("retention.backups", marks)}</li>
          <li>{s.rich("retention.fraud", marks)}</li>
        </ul>
      </Section>

      <Section title={s("deletion.title")}>
        <p>{s.rich("deletion.how", marks)}</p>
        <p>{s("deletion.after")}</p>
      </Section>

      <Section title={s("rights.title")}>
        <p>{s.rich("rights.intro", marks)}</p>
        <p>{s.rich("rights.india", marks)}</p>
        <p>{s.rich("rights.europe", marks)}</p>
        <p>{s.rich("rights.california", marks)}</p>
      </Section>

      <Section title={s("security.title")}>
        <p>{s("security.body")}</p>
      </Section>

      <Section title={s("embeds.title")}>
        <p>{s.rich("embeds.videos", marks)}</p>
        <p>{s.rich("embeds.shopping", marks)}</p>
      </Section>

      <Section title={s("emails.title")}>
        <p>{s.rich("emails.account", marks)}</p>
        <p>{s.rich("emails.service", marks)}</p>
        <p>{s.rich("emails.promotional", marks)}</p>
        <p>{s("emails.through")}</p>
      </Section>

      <Section title={s("changes.title")}>
        <p>{s("changes.body")}</p>
      </Section>

      <Section title={s("contact.title")}>
        <p>{s("contact.intro")}</p>
        <p>{legal.rich("address", marks)}</p>
      </Section>
    </LegalShell>
  );
}
