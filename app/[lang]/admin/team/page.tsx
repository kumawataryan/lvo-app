import { PageHeader } from "@/components/admin/widgets";
import { requireAdmin } from "@/lib/admin/access";
import { listAllAuthUsers, teamRoleOf } from "@/lib/admin/users";

import { TeamScreen, type TeamMember } from "./team-screen";

export const metadata = { title: "Team" };

export default async function TeamPage() {
  const { user } = await requireAdmin();
  const accounts = await listAllAuthUsers();

  const members: TeamMember[] = accounts
    .flatMap((account) => {
      const role = teamRoleOf(account);
      return role ? [{ id: account.id, email: account.email ?? "No email", role, lastSeen: account.last_sign_in_at ?? null }] : [];
    })
    // Admins first, then editors, each alphabetical.
    .sort((a, b) => (a.role === b.role ? a.email.localeCompare(b.email) : a.role === "admin" ? -1 : 1));

  return (
    <>
      <PageHeader title="Team" description="People who can work in this dashboard. They need a Lovely account first." />
      <TeamScreen members={members} viewerId={user.id} />
    </>
  );
}
