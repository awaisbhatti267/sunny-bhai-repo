"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, LogIn, LogOut, PauseCircle, PlayCircle } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { PRESENCE_HEARTBEAT_INTERVAL_MS } from "@/lib/attendance-presence-constants";

type Props = {
  employeeId: string;
  todayStatus: string | null;
  checkIn: string | null;
  checkOut: string | null;
};

function nowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function formatDuration(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function EmployeeClockCard({
  employeeId,
  todayStatus,
  checkIn: initialCheckIn,
  checkOut: initialCheckOut,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [status, setStatus] = useState(todayStatus);
  const [activeSeconds, setActiveSeconds] = useState(0);
  const [spanSeconds, setSpanSeconds] = useState(0);
  const [tracking, setTracking] = useState(false);
  const [paused, setPaused] = useState(false);
  const lastActivityAt = useRef(Date.now());
  const activeBaseRef = useRef({ seconds: 0, at: Date.now(), tracking: false });
  const today = new Date().toISOString().split("T")[0];

  const applyPresence = useCallback(
    (data: {
      activeSeconds?: number;
      spanSeconds?: number | null;
      tracking?: boolean;
      paused?: boolean;
      pausedState?: boolean;
      attendance?: {
        checkIn?: string | null;
        checkOut?: string | null;
        status?: string;
      } | null;
    }) => {
      const isTracking = !!data.tracking;
      const isPaused = !!(data.paused ?? data.pausedState);
      const secs = data.activeSeconds ?? 0;
      setActiveSeconds(secs);
      setSpanSeconds(data.spanSeconds ?? 0);
      setTracking(isTracking);
      setPaused(isPaused);
      activeBaseRef.current = {
        seconds: secs,
        at: Date.now(),
        tracking: isTracking,
      };
      if (data.attendance?.checkIn) {
        setCheckIn(
          typeof data.attendance.checkIn === "string"
            ? data.attendance.checkIn
            : new Date(data.attendance.checkIn).toISOString()
        );
      }
      if (data.attendance?.checkOut) {
        setCheckOut(
          typeof data.attendance.checkOut === "string"
            ? data.attendance.checkOut
            : new Date(data.attendance.checkOut).toISOString()
        );
      }
      if (data.attendance?.status) setStatus(data.attendance.status);
    },
    []
  );

  const loadPresence = useCallback(async () => {
    const res = await apiFetch<{
      activeSeconds?: number;
      spanSeconds?: number | null;
      tracking?: boolean;
      paused?: boolean;
      attendance?: {
        checkIn?: string | null;
        checkOut?: string | null;
        status?: string;
      } | null;
    }>("/api/attendance/presence/today");
    if (!res.ok || !res.data) return;
    applyPresence(res.data);
  }, [applyPresence]);

  const sendHeartbeat = useCallback(async () => {
    if (!checkIn || checkOut) return;
    const idleMs = Date.now() - lastActivityAt.current;
    const res = await apiFetch<{
      activeSeconds?: number;
      spanSeconds?: number | null;
      tracking?: boolean;
      paused?: boolean;
      pausedState?: boolean;
    }>("/api/attendance/presence/heartbeat", {
      method: "POST",
      body: JSON.stringify({ idleMs }),
    });
    if (!res.ok || !res.data) return;
    applyPresence(res.data);
  }, [applyPresence, checkIn, checkOut]);

  useEffect(() => {
    setCheckIn(initialCheckIn);
    setCheckOut(initialCheckOut);
    setStatus(todayStatus);
  }, [initialCheckIn, initialCheckOut, todayStatus]);

  useEffect(() => {
    void loadPresence();
  }, [loadPresence]);

  useEffect(() => {
    const mark = () => {
      lastActivityAt.current = Date.now();
    };
    const events = ["mousemove", "keydown", "click", "scroll", "touchstart"] as const;
    for (const e of events) window.addEventListener(e, mark, { passive: true });
    return () => {
      for (const e of events) window.removeEventListener(e, mark);
    };
  }, []);

  useEffect(() => {
    if (!checkIn || checkOut) return;

    void sendHeartbeat();
    const id = window.setInterval(
      () => void sendHeartbeat(),
      PRESENCE_HEARTBEAT_INTERVAL_MS
    );

    const onVis = () => {
      if (document.visibilityState === "visible") {
        lastActivityAt.current = Date.now();
        void sendHeartbeat();
        void loadPresence();
      }
    };
    document.addEventListener("visibilitychange", onVis);

    const onHide = () => {
      const body = JSON.stringify({ reason: "TAB_CLOSE" });
      if (navigator.sendBeacon) {
        navigator.sendBeacon(
          "/api/attendance/presence/pause",
          new Blob([body], { type: "application/json" })
        );
      }
    };
    window.addEventListener("pagehide", onHide);

    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onHide);
    };
  }, [checkIn, checkOut, sendHeartbeat, loadPresence]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const base = activeBaseRef.current;
      if (base.tracking) {
        const extra = (Date.now() - base.at) / 1000;
        setActiveSeconds(base.seconds + extra);
      }
      if (checkIn && !checkOut) {
        setSpanSeconds(
          Math.max(0, (Date.now() - new Date(checkIn).getTime()) / 1000)
        );
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [checkIn, checkOut]);

  const clock = async (mode: "in" | "out") => {
    setLoading(true);
    setError("");
    const time = nowTime();
    const body =
      mode === "in"
        ? {
            employeeId,
            date: today,
            checkIn: time,
            status: "PRESENT",
          }
        : {
            employeeId,
            date: today,
            checkIn: checkIn
              ? new Date(checkIn).toTimeString().slice(0, 5)
              : time,
            checkOut: time,
            status: status || "PRESENT",
          };

    const res = await apiFetch("/api/attendance", {
      method: "POST",
      body: JSON.stringify(body),
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed to update attendance");
      return;
    }
    if (mode === "in") {
      setCheckIn(new Date().toISOString());
      setCheckOut(null);
      await sendHeartbeat();
      await loadPresence();
    } else {
      setCheckOut(new Date().toISOString());
      setTracking(false);
      await loadPresence();
    }
    router.refresh();
  };

  const statusLabel = status ?? "Not marked";
  const statusColor = !status
    ? "bg-slate-100 text-slate-600"
    : status === "PRESENT" || status === "WORK_FROM_HOME"
      ? "bg-emerald-100 text-emerald-800"
      : status === "LATE"
        ? "bg-amber-100 text-amber-800"
        : "bg-rose-100 text-rose-800";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-blue-900 to-blue-700 text-white p-6 shadow-lg">
      <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-white/5" />
      <div className="absolute -left-10 bottom-0 w-32 h-32 rounded-full bg-blue-400/10" />
      <div className="relative space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-blue-200 font-semibold">
              Today
            </p>
            <h2 className="text-xl font-bold mt-1">My Attendance</h2>
            <p className="text-sm text-blue-100 mt-1">
              {new Date().toLocaleDateString("en-PK", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </p>
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-full ${statusColor}`}
          >
            {statusLabel.replace(/_/g, " ")}
          </span>
        </div>

        {checkIn && (
          <div className="rounded-xl bg-white/10 border border-white/10 px-4 py-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-blue-200 uppercase tracking-wide font-semibold">
                Active work time
              </p>
              {tracking ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-200">
                  <PlayCircle className="w-3.5 h-3.5" /> Tracking
                </span>
              ) : paused || (checkIn && !checkOut) ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-200">
                  <PauseCircle className="w-3.5 h-3.5" /> Paused (PC / tab away)
                </span>
              ) : null}
            </div>
            <p className="text-3xl font-bold tabular-nums tracking-tight">
              {formatDuration(activeSeconds)}
            </p>
            <p className="text-[11px] text-blue-100/90">
              Clock span {formatDuration(spanSeconds)} · only active time counts
              for work hours (pauses when laptop sleeps, closes, or goes idle)
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-white/10 border border-white/10 px-4 py-3">
            <p className="text-[11px] text-blue-200 flex items-center gap-1">
              <LogIn className="w-3 h-3" /> Check-in
            </p>
            <p className="text-lg font-semibold mt-1">
              {checkIn
                ? new Date(checkIn).toLocaleTimeString("en-PK", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-white/10 border border-white/10 px-4 py-3">
            <p className="text-[11px] text-blue-200 flex items-center gap-1">
              <LogOut className="w-3 h-3" /> Check-out
            </p>
            <p className="text-lg font-semibold mt-1">
              {checkOut
                ? new Date(checkOut).toLocaleTimeString("en-PK", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "—"}
            </p>
          </div>
        </div>

        {error && (
          <p className="text-xs bg-red-500/20 border border-red-400/30 text-red-100 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading || !!checkIn}
            onClick={() => void clock("in")}
            className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 bg-white text-slate-900 font-semibold text-sm rounded-xl px-4 py-2.5 hover:bg-blue-50 disabled:opacity-50"
          >
            <Clock className="w-4 h-4" />
            {checkIn ? "Checked in" : "Clock in"}
          </button>
          <button
            type="button"
            disabled={loading || !checkIn || !!checkOut}
            onClick={() => void clock("out")}
            className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 bg-blue-500 text-white font-semibold text-sm rounded-xl px-4 py-2.5 hover:bg-blue-400 disabled:opacity-50"
          >
            <LogOut className="w-4 h-4" />
            {checkOut ? "Checked out" : "Clock out"}
          </button>
        </div>
      </div>
    </div>
  );
}
