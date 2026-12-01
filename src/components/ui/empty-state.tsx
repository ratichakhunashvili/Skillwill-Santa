import type { ReactNode } from "react";
import { Parcel } from "./logo";

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-plum bg-snow px-5 py-10 text-center">
      <Parcel size={48} />
      <h2 className="mt-4 text-xl font-bold leading-7">{title}</h2>
      {text ? <p className="mt-1.5 max-w-sm text-muted">{text}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
