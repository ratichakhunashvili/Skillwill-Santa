import { Search } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { searchPeople } from "@/server/people/service";
import { requireViewer } from "@/components/layout/viewer";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { ka } from "@/i18n/ka";

type SearchParams = Promise<{ q?: string | string[] }>;

export default function PeoplePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <PeopleContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PeopleContent({ searchParams }: { searchParams: SearchParams }) {
  const raw = (await searchParams).q;
  const first = Array.isArray(raw) ? raw[0] : raw;
  const q = (first ?? "").trim().slice(0, 80);
  const user = await requireViewer(q ? `/people?q=${encodeURIComponent(q)}` : "/people");
  // Results carry name, image and item count only: never email or event membership.
  const results = q ? await searchPeople(q, 20) : [];

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeading title={ka.people.title} sub={ka.people.hint} />

      <form action="/people" method="get" role="search" className="mb-6 flex gap-2">
        <label htmlFor="people-q" className="sr-only">
          {ka.people.searchLabel}
        </label>
        <Input
          id="people-q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder={ka.people.searchPlaceholder}
          autoComplete="off"
          maxLength={80}
        />
        <Button type="submit" aria-label={ka.people.search} className="shrink-0">
          <Search size={20} aria-hidden="true" />
          <span className="hidden sm:inline">{ka.people.search}</span>
        </Button>
      </form>

      {q ? (
        results.length === 0 ? (
          <EmptyState title={ka.people.noResults} text={ka.people.noResultsText} />
        ) : (
          <section aria-label={ka.people.resultsFor(q)}>
            <ul className="space-y-3">
              {results.map((p) => (
                <li key={p.userId}>
                  <Link
                    href={`/people/${p.userId}`}
                    className="block min-w-0 rounded-2xl transition-transform hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  >
                    <Card pad={false} className="flex min-w-0 items-center gap-3 p-3.5">
                      <Avatar name={p.displayName} image={p.image} size={48} />
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-base font-bold">
                          {p.displayName}
                          {p.userId === user.id ? <span className="font-normal text-muted"> · {ka.event.youLabel}</span> : null}
                        </span>
                        <span className="block text-meta text-muted">{ka.people.itemCount(p.itemCount)}</span>
                      </span>
                      <span className="shrink-0 text-base font-bold">
                        {ka.people.viewWishlist} <span aria-hidden="true">↗</span>
                      </span>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )
      ) : null}
    </div>
  );
}
