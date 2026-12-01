import type { ReactNode } from "react";

export type FactRow = { label: string; value: ReactNode };

/** Label and value rows of a draw ticket (წილისყრა, მონაწილეები, ბიუჯეტი, გაცვლის დღე). */
export function FactRows({ rows, className = "" }: { rows: FactRow[]; className?: string }) {
  return (
    <dl className={`space-y-1 ${className}`}>
      {rows.map((row) => (
        <div key={row.label} className="flex items-baseline justify-between gap-4">
          <dt className="shrink-0 text-base">{row.label}</dt>
          <dd className="min-w-0 break-words text-right text-base font-bold">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
