"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock } from "lucide-react";

interface ClockButtonProps {
  employeeId: string;
  isClockedIn: boolean;
  sessionDate?: string | null;
  checkIn?: string | null;
  currentStatus?: string | null;
}

export function ClockButton({ employeeId, isClockedIn, sessionDate, checkIn, currentStatus }: ClockButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const handleClock = async () => {
    setLoading(true);
    setError("");
    const now = new Date().toISOString();
    const today = new Date().toISOString().slice(0, 10);

    const body = isClockedIn
      ? {
          employeeId,
          date: sessionDate ?? today,
          checkIn: checkIn ?? now,
          checkOut: now,
          status: currentStatus ?? "PRESENT",
        }
      : {
          employeeId,
          date: today,
          checkIn: now,
          status: "PRESENT",
        };

    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Something went wrong");
      } else {
        router.refresh();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <button
        onClick={handleClock}
        disabled={loading}
        className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold transition-colors disabled:opacity-60 ${
          isClockedIn
            ? "bg-red-500 hover:bg-red-600 text-white shadow-sm shadow-red-200"
            : "bg-[#FFB900] hover:bg-[#CC9400] text-white shadow-sm shadow-amber-200"
        }`}
      >
        {loading ? (
          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        ) : (
          <Clock className="w-4 h-4" />
        )}
        {loading ? "Please wait..." : isClockedIn ? "Clock Out" : "Clock In"}
      </button>
      {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
    </div>
  );
}


