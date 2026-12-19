import { notFound } from "next/navigation";

import { PageHeader } from "@/components/admin/widgets";
import { requireAdmin } from "@/lib/admin/access";
import { draftOf, listAutomations, TRIGGERS } from "@/lib/email/custom-automations";

import { AutomationEditor } from "../automation-editor";

export const metadata = { title: "Edit automatic email" };

export default async function EditAutomationPage({ params }: PageProps<"/[lang]/admin/sales/automations/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const automation = (await listAutomations())?.find((row) => row.id === id);
  if (!automation) notFound();
  return (
    <>
      <PageHeader title={automation.name} description="Changes apply from the next daily run. People who already got it won't get it again." />
      <AutomationEditor
        initial={{ id: automation.id, name: automation.name, trigger: automation.trigger, days: automation.days, enabled: automation.enabled, draft: draftOf(automation) }}
        triggers={TRIGGERS.map((trigger) => ({ ...trigger }))}
      />
    </>
  );
}
