"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Viewport-safe modal panel. Caller renders backdrop + open state.
 */
export function ModalShell({
  children,
  className,
  labelledBy,
  onBackdropClick,
}: {
  children: ReactNode;
  className?: string;
  labelledBy?: string;
  onBackdropClick?: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-slate-900/40"
      role="presentation"
      onClick={onBackdropClick}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={cn(
          "w-[calc(100%-0.5rem)] sm:w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto",
          "bg-white rounded-2xl shadow-xl border border-slate-200",
          className
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
