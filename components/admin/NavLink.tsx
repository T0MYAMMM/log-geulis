"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

import type { AdminNavItem } from "./nav-config";

/**
 * One sidebar entry.  Active when the current pathname matches the item's
 * href (exact for the root "/", prefix otherwise).  The active treatment
 * mirrors the reference dashboard: a brand-tinted fill, brand text, and an
 * inset left accent bar.  Collapsed (desktop icon-rail) hides the label.
 */
export function NavLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: AdminNavItem;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname() ?? "/";
  const active =
    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={item.label}
      aria-current={active ? "page" : undefined}
      className={clsx(
        "relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors",
        collapsed && "md:justify-center md:px-0",
        active
          ? "bg-accent-soft font-semibold text-accent shadow-[inset_2px_0_0_0_var(--brand)]"
          : "font-medium text-fg/75 hover:bg-bg-3 hover:text-fg",
      )}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" />
      <span className={clsx("truncate", collapsed && "md:hidden")}>
        {item.label}
      </span>
    </Link>
  );
}
