import type { ReactNode } from "react";

/** Page heading: bold, 40/52 from tablet width; 32/40 on phones so long Georgian words fit at 320 px. */
export function PageHeading({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="break-words text-[2rem] font-bold leading-10 sm:text-display">{title}</h1>
        {sub ? <div className="mt-1 text-base text-muted">{sub}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
