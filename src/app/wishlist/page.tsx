import { Eye } from "lucide-react";
import { Suspense } from "react";
import { listWishlist } from "@/server/wishlist/read";
import { requireViewer } from "@/components/layout/viewer";
import { PageHeading } from "@/components/ui/page-heading";
import { WishlistEditor } from "@/components/wishlist/wishlist-editor";
import { ka } from "@/i18n/ka";

export default function WishlistPage() {
  return (
    <Suspense fallback={null}>
      <WishlistContent />
    </Suspense>
  );
}

async function WishlistContent() {
  const user = await requireViewer("/wishlist");
  const items = await listWishlist(user.id);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeading title={ka.wishlist.title} />
      <p className="mb-5 flex items-start gap-2.5 rounded-lg border border-brand/40 bg-brand/10 px-3.5 py-3 text-sm font-semibold">
        <Eye size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-brand" />
        {ka.wishlist.publicBanner}
      </p>
      <WishlistEditor items={items} />
    </div>
  );
}
