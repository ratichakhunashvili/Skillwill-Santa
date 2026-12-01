import { CalendarDays, Clock, Users, Wallet } from "lucide-react";
import type { ReactNode } from "react";

export function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border border-line bg-surface-2 px-3 py-2.5">
      <dt className="flex items-center gap-1.5 text-xs font-semibold text-muted">
        <span aria-hidden="true" className="text-brand">
          {icon}
        </span>
        {label}
      </dt>
      <dd className="mt-1 break-words text-base font-bold leading-snug">{children}</dd>
    </div>
  );
}

export const factIcons = {
  budget: <Wallet size={14} />,
  exchange: <CalendarDays size={14} />,
  draw: <Clock size={14} />,
  seats: <Users size={14} />,
};
