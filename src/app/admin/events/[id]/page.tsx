import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ADMIN_GIFT_FILTERS, type AdminGiftFilter } from "@/contracts";
import { requireAdmin } from "@/server/auth/session";
import { getAdminEventStats, listGiftRowsPage } from "@/server/draw/assignment";
import { getEventForViewer } from "@/server/events/service";
import { BulkActions } from "@/components/admin/bulk-actions";
import { GiftRows } from "@/components/admin/gift-rows";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { ka } from "@/i18n/ka";
import { isUuid } from "@/lib/format";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function AdminEventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <AdminEventContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const first = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? "") : (v ?? ""));

function href(id: string, q: string, filter: AdminGiftFilter, page: number): string {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (filter !== "all") p.set("filter", filter);
  if (page > 1) p.set("page", String(page));
  const s = p.toString();
  return `/admin/events/${id}${s ? `?${s}` : ""}`;
}

async function AdminEventContent({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  // Non-admins get notFound() from requireAdmin. Real names and pairs are shown here only, one page at a time.
  const admin = await requireAdmin(`/admin/events/${id}`);
  const sp = await searchParams;
  const q = first(sp.q).trim().slice(0, 100);
  const rawFilter = first(sp.filter);
  const filter = (ADMIN_GIFT_FILTERS as readonly string[]).includes(rawFilter) ? (rawFilter as AdminGiftFilter) : "all";
  const wantedPage = Number.parseInt(first(sp.page), 10);

  const event = await getEventForViewer(admin.id, id);
  if (!event) notFound();
  const drawn = event.status === "drawn";
  const [stats, result] = drawn
    ? await Promise.all([
        getAdminEventStats(admin.id, id),
        listGiftRowsPage(admin.id, id, { q, filter, page: Number.isFinite(wantedPage) ? wantedPage : 1 }),
      ])
    : [null, null];
  const s = stats?.get(id);

  return (
    <div>
      <Link
        href="/admin"
        className="mb-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-3 text-base font-bold underline-offset-4 hover:underline"
      >
        <ArrowLeft size={18} aria-hidden="true" />
        {ka.admin.backToAdmin}
      </Link>
      <PageHeading title={event.name} sub={ka.admin.sub} />

      {!drawn || !s || !result ? (
        <p className="text-base text-muted">{event.status === "cancelled_too_few" ? ka.admin.cancelledNote : ka.admin.notDrawnYet}</p>
      ) : (
        <div className="space-y-5">
          <Card>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
              <Stat label={ka.admin.statTotal} value={s.total} />
              <Stat label={ka.admin.statReady} value={s.ready} testId="admin-stat-ready" />
              <Stat label={ka.admin.statApproved} value={s.approved} />
              <Stat label={ka.admin.statNotReady} value={s.notReady} />
            </dl>
            <div className="mt-4">
              <BulkActions eventId={id} ready={s.ready} emailsUnsent={s.emailsUnsent} />
            </div>
          </Card>

          <form method="get" action={`/admin/events/${id}`} role="search" className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
            <div className="min-w-0">
              <label htmlFor="admin-q" className="mb-1.5 block text-base font-bold">
                {ka.admin.searchLabel}
              </label>
              <Input id="admin-q" name="q" type="search" defaultValue={q} placeholder={ka.admin.searchPlaceholder} maxLength={100} />
            </div>
            <div className="min-w-0">
              <label htmlFor="admin-filter" className="mb-1.5 block text-base font-bold">
                {ka.admin.filterLabel}
              </label>
              <select
                id="admin-filter"
                name="filter"
                defaultValue={filter}
                className="block min-h-12 w-full min-w-0 rounded-lg border-2 border-plum bg-snow px-3.5 py-2.5 text-base text-plum"
              >
                {ADMIN_GIFT_FILTERS.map((f) => (
                  <option key={f} value={f}>
                    {ka.admin.filters[f]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button type="submit" className={buttonClasses("primary", "md")}>
                {ka.admin.applySearch}
              </button>
              {q || filter !== "all" ? (
                <Link href={`/admin/events/${id}`} className={buttonClasses("secondary", "md")}>
                  {ka.admin.resetSearch}
                </Link>
              ) : null}
            </div>
          </form>

          <p className="text-meta text-muted" data-testid="admin-found">
            {ka.admin.foundCount(result.total)}
          </p>
          <GiftRows rows={result.rows} />

          {result.pageCount > 1 ? (
            <nav aria-label={ka.admin.pagination} className="flex flex-wrap items-center justify-between gap-3">
              {result.page > 1 ? (
                <Link href={href(id, q, filter, result.page - 1)} className={buttonClasses("secondary", "sm")} data-testid="admin-prev">
                  {ka.admin.prevPage}
                </Link>
              ) : (
                <span />
              )}
              <span className="text-base font-bold" data-testid="admin-page">
                {ka.admin.pageOf(result.page, result.pageCount)}
              </span>
              {result.page < result.pageCount ? (
                <Link href={href(id, q, filter, result.page + 1)} className={buttonClasses("secondary", "sm")} data-testid="admin-next">
                  {ka.admin.nextPage}
                </Link>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, testId }: { label: string; value: number; testId?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-meta text-muted">{label}</dt>
      <dd className="text-xl font-bold" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}
