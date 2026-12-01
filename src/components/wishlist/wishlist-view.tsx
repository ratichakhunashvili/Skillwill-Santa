import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Parcel } from "@/components/ui/logo";
import type { WishlistItem } from "@/contracts";
import { ka } from "@/i18n/ka";
import { buttonClasses } from "@/components/ui/button";
import { formatGel, isSafeHttpUrl, linkHost } from "@/lib/format";

/** Blush wishlist panel: title, a small parcel, a rule, then the content. */
export function WishlistPanel({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <Card tone="blush" aria-labelledby={id} role="region">
      <div className="flex items-center justify-between gap-3 border-b-2 border-plum pb-3">
        <h2 id={id} className="min-w-0 break-words text-xl font-bold leading-7">
          {title}
        </h2>
        <Parcel size={32} />
      </div>
      <div className="pt-1">{children}</div>
    </Card>
  );
}

/** Opens in a new tab; never leaks the referrer or passes SEO weight. Only http(s) links are rendered. */
export function ProductLink({ url }: { url: string }) {
  if (!isSafeHttpUrl(url)) return null;
  return (
    <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className={buttonClasses("secondary", "sm")}
      >
        {ka.wishlist.productLink} <span aria-hidden="true">↗</span>
      </a>
      <span className="min-w-0 max-w-full truncate text-meta text-muted" dir="ltr">
        {linkHost(url)}
      </span>
    </div>
  );
}

export function WishlistItemBody({ item }: { item: WishlistItem }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 break-words text-base font-bold">{item.name}</p>
        {item.priceGel !== null && item.priceGel !== undefined ? (
          <span className="shrink-0 whitespace-nowrap font-bold">{formatGel(item.priceGel)}</span>
        ) : null}
      </div>
      {item.note ? <p className="mt-0.5 whitespace-pre-line break-words text-meta text-muted">{item.note}</p> : null}
      {item.url ? <ProductLink url={item.url} /> : null}
    </>
  );
}

/**
 * Read-only wishlist of the recipient, seen only by that recipient's Santa. An empty list shows the
 * third-person empty state alone, with no action.
 */
export function WishlistView({ items, emptyText }: { items: WishlistItem[]; emptyText: string }) {
  if (items.length === 0) {
    return <p className="py-4 text-base text-muted">{emptyText}</p>;
  }
  return (
    <ul className="divide-y-2 divide-plum/25">
      {items.map((item) => (
        <li key={item.id} className="min-w-0 py-3">
          <WishlistItemBody item={item} />
        </li>
      ))}
    </ul>
  );
}
