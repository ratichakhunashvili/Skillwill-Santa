"use client";

import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addItemAction, deleteItemAction, moveItemAction, updateItemAction } from "@/app/actions/wishlist";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormError } from "@/components/ui/field";
import type { ActionResult, WishlistItem, WishlistItemInput } from "@/contracts";
import { errorMessage, ka } from "@/i18n/ka";
import { ItemForm } from "./item-form";
import { WishlistPanel, WishlistItemBody } from "./wishlist-view";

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

  function focusAddForm() {
    const field = document.getElementById("new-item-name");
    field?.scrollIntoView({ block: "center" });
    field?.focus();
  }

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="mb-4 text-xl font-bold leading-7">{ka.wishlist.addTitle}</h2>
        <ItemForm idPrefix="new-item" submitLabel={ka.wishlist.add} pending={pending} onSubmit={add} />
      </Card>

      {message ? <FormError>{message}</FormError> : null}

      <WishlistPanel id="my-wishlist" title={ka.wishlist.title}>
        {items.length === 0 ? (
          <div className="py-4">
            <p className="text-base">{ka.wishlist.emptyOwner}</p>
            <div className="mt-3">
              <Button onClick={focusAddForm}>{ka.wishlist.addAction}</Button>
            </div>
          </div>
        ) : (
          <>
            <p className="py-2 text-meta text-muted">{ka.wishlist.itemsCount(items.length)}</p>
            <ul className="divide-y-2 divide-plum/25">
              {items.map((item, index) => (
                <li key={item.id} className="min-w-0 py-3">
                  {editingId === item.id ? (
                    <div className="rounded-xl bg-snow p-3">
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
                    </div>
                  ) : (
                    <>
                      <WishlistItemBody item={item} />
                      <div className="mt-2 flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={ka.wishlist.moveUp}
                          title={ka.wishlist.moveUp}
                          disabled={pending || index === 0}
                          onClick={() => run(() => moveItemAction(item.id, "up"))}
                        >
                          <ArrowUp size={20} aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={ka.wishlist.moveDown}
                          title={ka.wishlist.moveDown}
                          disabled={pending || index === items.length - 1}
                          onClick={() => run(() => moveItemAction(item.id, "down"))}
                        >
                          <ArrowDown size={20} aria-hidden="true" />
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
          </>
        )}
      </WishlistPanel>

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
