import { notFound } from "next/navigation";
import { AdminList } from "@/components/santa/admin-list";
import { PageHeading } from "@/components/ui/page-heading";
import { ka } from "@/i18n/ka";
import { formatTbilisi } from "@/lib/format";
import { requireAdmin } from "@/server/auth/session";
import { getAdminOverview } from "@/server/santa/participants";

export default async function AdminPage() {
  const admin = await requireAdmin();
  const overview = await getAdminOverview(admin.id);
  if (!overview) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeading title={ka.admin.title} sub={ka.admin.count(overview.count)} />
      <AdminList
        adminId={admin.id}
        count={overview.count}
        drawnAtText={overview.drawnAt ? formatTbilisi(overview.drawnAt) : null}
        participants={overview.participants}
      />
    </div>
  );
}
