import { ExternalLink } from "lucide-react";
import type { WishlistItem } from "@/contracts";
import { isSafeHttpUrl, formatGel, linkHost } from "@/lib/format";
import { ka } from "@/i18n/ka";

/** Opens in a new tab; never leaks the referrer or passes SEO weight. Only http(s) links are rendered. */
export function ProductLink({ url }: { url: string }) {
  if (!isSafeHttpUrl(url)) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-ink px-3 py-2 text-sm font-semibold text-white hover:border-brand"
    >
      <ExternalLink size={16} aria-hidden="true" className="shrink-0 text-brand" />
      <span className="truncate" dir="ltr">
        {linkHost(url)}
      </span>
      <span className="sr-only">{ka.wishlist.openLink}</span>
    </a>
  );
}

export function WishlistItemBody({ item }: { item: WishlistItem }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 break-words font-semibold">{item.name}</p>
        {item.priceGel !== null && item.priceGel !== undefined ? (
          <span className="shrink-0 whitespace-nowrap font-bold text-white">{formatGel(item.priceGel)}</span>
        ) : null}
      </div>
      {item.note ? <p className="mt-1 whitespace-pre-line break-words text-sm text-muted">{item.note}</p> : null}
      {item.url ? <ProductLink url={item.url} /> : null}
    </>
  );
}

/** Read-only wishlist, used for the recipient and for /people/[userId]. */
export function WishlistView({ items, emptyText }: { items: WishlistItem[]; emptyText: string }) {
  if (items.length === 0) {
    return <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-muted">{emptyText}</p>;
  }
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item.id} className="min-w-0 rounded-lg border border-line bg-surface-2 p-3.5">
          <WishlistItemBody item={item} />
        </li>
      ))}
    </ul>
  );
}
