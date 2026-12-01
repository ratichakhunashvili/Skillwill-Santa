import type { ReactNode } from "react";
import { PixelMark } from "./pixel";

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line px-5 py-10 text-center">
      <PixelMark size={32} />
      <h2 className="mt-4 text-lg font-bold">{title}</h2>
      {text ? <p className="mt-1.5 max-w-sm text-muted">{text}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
