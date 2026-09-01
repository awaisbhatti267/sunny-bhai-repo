"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface LeaveReasonCellProps {
  reason: string | null;
}

export function LeaveReasonCell({ reason }: LeaveReasonCellProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (!reason) {
    return <td className="px-4 py-3 text-slate-400">—</td>;
  }

  const isLong = reason.length > 50;

  return (
    <td className="px-4 py-3 relative">
      <div className="flex items-center gap-2">
        <span className="text-slate-600 max-w-48 truncate">{reason}</span>
        {isLong && (
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="flex-shrink-0 p-1 hover:bg-slate-100 rounded-lg transition-colors"
            title="View full reason"
          >
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        )}
      </div>

      {isOpen && isLong && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-white border border-slate-200 rounded-lg shadow-lg p-3 w-72">
          <p className="text-sm text-slate-700 leading-relaxed break-words">
            {reason}
          </p>
          <button
            onClick={() => setIsOpen(false)}
            className="mt-2 text-xs text-slate-500 hover:text-slate-700 w-full text-center py-1 hover:bg-slate-50 rounded transition-colors"
          >
            Close
          </button>
        </div>
      )}
    </td>
  );
}
