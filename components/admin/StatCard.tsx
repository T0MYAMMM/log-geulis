import type { ComponentType, SVGProps } from "react";

/**
 * Dashboard stat tile — the reference dashboard's KPI card: rounded-xl
 * card surface, soft shadow, muted label, large display value.
 */
export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted">
        {Icon ? <Icon className="h-3.5 w-3.5" /> : null}
        {label}
      </div>
      <p className="mt-2.5 font-display text-[28px] font-semibold leading-none tracking-tight">
        {value}
      </p>
      {hint ? <p className="mt-2 truncate text-[11px] text-muted">{hint}</p> : null}
    </div>
  );
}
