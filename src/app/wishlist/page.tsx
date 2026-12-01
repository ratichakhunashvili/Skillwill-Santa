import { Eye } from "lucide-react";
import { Suspense } from "react";
import { listWishlist } from "@/server/wishlist/read";
import { requireViewer } from "@/components/layout/viewer";
import { Card } from "@/components/ui/card";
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
      {/* Directory visibility is explained on the editor itself. */}
      <Card tone="gold" pad={false} className="mb-6 flex items-start gap-3 p-4">
        <Eye size={22} aria-hidden="true" className="mt-0.5 shrink-0" />
        <p className="min-w-0 text-base font-bold">{ka.wishlist.ownerNote}</p>
      </Card>
      <WishlistEditor items={items} />
    </div>
  );
}
