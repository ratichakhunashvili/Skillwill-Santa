"use client";

import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addItemAction, deleteItemAction, moveItemAction, updateItemAction } from "@/app/actions/wishlist";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import type { ActionResult, WishlistItem, WishlistItemInput } from "@/contracts";
import { errorMessage, ka } from "@/i18n/ka";
import { ItemForm } from "./item-form";
import { WishlistItemBody } from "./wishlist-view";

/** Owner's wishlist editor: add, edit, delete and reorder items. Order and content come from the server after each change. */
export function WishlistEditor({ items }: { items: WishlistItem[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<WishlistItem | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  /** Runs an action inside a transition and refreshes the server data on success. */
  function run<T>(action: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
    return new Promise((resolve) => {
      startTransition(async () => {
        const res = await action();
        if (res.ok) {
          setMessage(null);
          router.refresh();
        } else {
          setMessage(errorMessage(res.error));
        }
        resolve(res);
      });
    });
  }

  const add = async (input: WishlistItemInput) => run(() => addItemAction(input));

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="mb-4 text-lg font-bold">{ka.wishlist.addTitle}</h2>
        <ItemForm idPrefix="new-item" submitLabel={ka.wishlist.add} pending={pending} onSubmit={add} />
      </Card>

      {message ? (
        <p role="alert" className="rounded-lg border border-brand/60 bg-brand/10 px-3 py-2.5 text-sm font-medium">
          {message}
        </p>
      ) : null}

      {items.length === 0 ? (
        <EmptyState title={ka.wishlist.empty} text={ka.wishlist.emptyText} />
      ) : (
        <section aria-label={ka.wishlist.title}>
          <p className="mb-2 text-sm text-muted">{ka.wishlist.itemsCount(items.length)}</p>
          <ul className="space-y-2.5">
            {items.map((item, index) => (
              <li key={item.id} className="min-w-0 rounded-xl border border-line bg-surface p-3.5">
                {editingId === item.id ? (
                  <ItemForm
                    idPrefix={`edit-${item.id}`}
                    initial={item}
                    submitLabel={ka.common.save}
                    pending={pending}
                    onSubmit={async (input) => {
                      const res = await run(() => updateItemAction(item.id, input));
                      if (res.ok) setEditingId(null);
                      return res;
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <>
                    <WishlistItemBody item={item} />
                    <div className="mt-3 flex flex-wrap items-center justify-end gap-1.5 border-t border-line pt-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={ka.wishlist.moveUp}
                        title={ka.wishlist.moveUp}
                        disabled={pending || index === 0}
                        onClick={() => run(() => moveItemAction(item.id, "up"))}
                      >
                        <ArrowUp size={18} aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={ka.wishlist.moveDown}
                        title={ka.wishlist.moveDown}
                        disabled={pending || index === items.length - 1}
                        onClick={() => run(() => moveItemAction(item.id, "down"))}
                      >
                        <ArrowDown size={18} aria-hidden="true" />
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => setEditingId(item.id)} disabled={pending}>
                        <Pencil size={16} aria-hidden="true" />
                        {ka.common.edit}
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => setDeleting(item)} disabled={pending}>
                        <Trash2 size={16} aria-hidden="true" />
                        {ka.common.delete}
                      </Button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <ConfirmDialog
        open={deleting !== null}
        danger
        title={ka.wishlist.deleteConfirm}
        text={deleting?.name}
        confirmLabel={ka.common.delete}
        pending={pending}
        onConfirm={async () => {
          if (!deleting) return;
          await run(() => deleteItemAction(deleting.id));
          setDeleting(null);
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
