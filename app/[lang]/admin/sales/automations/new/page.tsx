import { PageHeader } from "@/components/admin/widgets";
import { requireAdmin } from "@/lib/admin/access";
import { TRIGGERS } from "@/lib/email/custom-automations";

import { AutomationEditor } from "../automation-editor";

export const metadata = { title: "New automatic email" };

export default async function NewAutomationPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="New automatic email" description="Pick the moment, write the email, then switch it on. The daily run sends it to each person once." />
      <AutomationEditor triggers={TRIGGERS.map((trigger) => ({ ...trigger }))} />
    </>
  );
}
