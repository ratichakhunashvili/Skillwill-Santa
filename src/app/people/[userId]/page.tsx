import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPerson } from "@/server/people/service";
import { requireViewer } from "@/components/layout/viewer";
import { Avatar } from "@/components/ui/avatar";
import { WishlistView } from "@/components/wishlist/wishlist-view";
import { ka } from "@/i18n/ka";
import { isUuid } from "@/lib/format";

type Params = Promise<{ userId: string }>;

export default function PersonPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={null}>
      <PersonContent params={params} />
    </Suspense>
  );
}

async function PersonContent({ params }: { params: Params }) {
  const { userId } = await params;
  if (!isUuid(userId)) notFound();
  await requireViewer(`/people/${userId}`);
  const found = await getPerson(userId);
  if (!found) notFound();
  const { person, wishlist } = found;

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/people" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-white">
        <ArrowLeft size={16} aria-hidden="true" />
        {ka.people.back}
      </Link>
      <div className="mb-5 flex min-w-0 items-center gap-3">
        <Avatar name={person.displayName} image={person.image} size={56} />
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-extrabold leading-tight">{person.displayName}</h1>
          <p className="text-sm text-muted">{ka.people.wishlistOf(person.displayName)}</p>
        </div>
      </div>
      <WishlistView items={wishlist} emptyText={ka.event.emptyWishlist} />
    </div>
  );
}
