import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Horizontal scroll wrapper for wide data tables.
 * Drop-in replacement for `bg-white border … overflow-hidden` table cards.
 */
export function ResponsiveTable({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "w-full max-w-full overflow-x-auto bg-white border border-slate-200 rounded-xl",
        className
      )}
    >
      {children}
    </div>
  );
}
