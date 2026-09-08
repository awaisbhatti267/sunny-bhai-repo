"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, LogIn, LogOut, PauseCircle, PlayCircle } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { PRESENCE_HEARTBEAT_INTERVAL_MS } from "@/lib/attendance-presence-constants";
import { todayLocalKey, toLocalDateKey } from "@/lib/dates";
import { formatClockTime } from "@/lib/utils";
import { DEFAULT_COMPANY_TIMEZONE } from "@/lib/timezone-display";

type Props = {
  employeeId: string;
  todayStatus: string | null;
  checkIn: string | null;
  checkOut: string | null;
  /** Attendance row date (ISO) — may differ from calendar today if open overnight */
  sessionDate?: string | null;
  /** Company Settings timezone (e.g. Asia/Karachi) */
  timeZone?: string | null;
};

function nowTime() {
  return new Date().toISOString();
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
  sessionDate: initialSessionDate = null,
  timeZone = DEFAULT_COMPANY_TIMEZONE,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [status, setStatus] = useState(todayStatus);
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [tracking, setTracking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sessionDateKey, setSessionDateKey] = useState(
    initialSessionDate
      ? toLocalDateKey(initialSessionDate)
      : todayLocalKey()
  );
  const checkInRef = useRef(initialCheckIn);
  const sessionBaseRef = useRef(0);
  const sessionBaseAtRef = useRef(0);
  const sessionDateRef = useRef(sessionDateKey);
  const today = todayLocalKey();

  const applyPresence = useCallback(
    (data: {
      sessionSeconds?: number;
      activeSeconds?: number;
      tracking?: boolean;
      paused?: boolean;
      attendance?: {
        date?: string | Date;
        checkIn?: string | null;
        checkOut?: string | null;
        status?: string;
      } | null;
    }) => {
      // Prefer active presence seconds (not wall-clock span while PC was off)
      const secs = data.sessionSeconds ?? data.activeSeconds ?? 0;
      setSessionSeconds(secs);
      sessionBaseRef.current = secs;
      sessionBaseAtRef.current = Date.now();
      if (typeof data.tracking === "boolean") setTracking(data.tracking);
      if (typeof data.paused === "boolean") setPaused(data.paused);
      if (data.attendance === null) {
        setCheckIn(null);
        checkInRef.current = null;
        setCheckOut(null);
        setStatus(null);
        sessionDateRef.current = todayLocalKey();
        setSessionDateKey(todayLocalKey());
        setSessionSeconds(0);
        setTracking(false);
        return;
      }
      if (data.attendance?.date) {
        const key = toLocalDateKey(data.attendance.date);
        sessionDateRef.current = key;
        setSessionDateKey(key);
      } else if (data.attendance?.checkIn) {
        const key = toLocalDateKey(data.attendance.checkIn);
        sessionDateRef.current = key;
        setSessionDateKey(key);
      }
      if (data.attendance?.checkIn) {
        const ci =
          typeof data.attendance.checkIn === "string"
            ? data.attendance.checkIn
            : new Date(data.attendance.checkIn).toISOString();
        setCheckIn(ci);
        checkInRef.current = ci;
      }
      if (data.attendance) {
        if (data.attendance.checkOut) {
          setCheckOut(
            typeof data.attendance.checkOut === "string"
              ? data.attendance.checkOut
              : new Date(data.attendance.checkOut).toISOString()
          );
        } else {
          setCheckOut(null);
        }
      }
      if (data.attendance?.status) setStatus(data.attendance.status);
    },
    []
  );

  const loadPresence = useCallback(async () => {
    const res = await apiFetch<{
      sessionSeconds?: number;
      activeSeconds?: number;
      spanSeconds?: number | null;
      tracking?: boolean;
      paused?: boolean;
      attendance?: {
        date?: string | Date;
        checkIn?: string | null;
        checkOut?: string | null;
        status?: string;
      } | null;
    }>("/api/attendance/presence/today");
    if (!res.ok || !res.data) return;
    applyPresence(res.data);
  }, [applyPresence]);

  const heartbeatInflight = useRef(false);
  const syncingFromServerRef = useRef(false);

  const sendHeartbeat = useCallback(async () => {
    if (!checkInRef.current || checkOut) return;
    // Keep beating while tab is hidden (YouTube / VS Code / other apps) —
    // only laptop sleep or fully closed browser stops JS and pauses time.
    if (heartbeatInflight.current) return;
    heartbeatInflight.current = true;
    try {
      const res = await apiFetch<{
        sessionSeconds?: number;
        activeSeconds?: number;
        spanSeconds?: number | null;
        tracking?: boolean;
        pausedState?: boolean;
        paused?: boolean;
      }>("/api/attendance/presence/heartbeat", {
        method: "POST",
        body: JSON.stringify({}),
      });
      if (!res.ok || !res.data) return;
      applyPresence({
        sessionSeconds: res.data.sessionSeconds ?? res.data.activeSeconds,
        tracking: res.data.tracking,
        paused: res.data.pausedState ?? res.data.paused,
      });
    } finally {
      heartbeatInflight.current = false;
    }
  }, [checkOut, applyPresence]);

  useEffect(() => {
    if (initialCheckIn) {
      setCheckIn(initialCheckIn);
      checkInRef.current = initialCheckIn;
    }
    if (initialCheckOut) {
      setCheckOut(initialCheckOut);
    }
    if (todayStatus) setStatus(todayStatus);
  }, [initialCheckIn, initialCheckOut, todayStatus]);

  useEffect(() => {
    void loadPresence();
  }, [loadPresence]);

  useEffect(() => {
    if (!checkIn || checkOut) return;

    void sendHeartbeat();
    const hbId = window.setInterval(
      () => void sendHeartbeat(),
      PRESENCE_HEARTBEAT_INTERVAL_MS
    );

    const onVis = () => {
      if (document.visibilityState === "visible") {
        // Freeze local tick until server sync — avoids brief wall-clock jump
        // (e.g. 13m → 2m) after returning from another tab.
        syncingFromServerRef.current = true;
        sessionBaseAtRef.current = Date.now();
        void (async () => {
          try {
            await loadPresence();
            await sendHeartbeat();
          } finally {
            syncingFromServerRef.current = false;
          }
        })();
      }
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      window.clearInterval(hbId);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [checkIn, checkOut, sendHeartbeat, loadPresence]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!checkInRef.current || checkOut) return;
      if (syncingFromServerRef.current) {
        setSessionSeconds(sessionBaseRef.current);
        return;
      }
      // Freeze while presence is paused (sleep / no heartbeat)
      if (!tracking || paused) {
        setSessionSeconds(sessionBaseRef.current);
        return;
      }
      const elapsed = Math.floor(
        (Date.now() - sessionBaseAtRef.current) / 1000
      );
      setSessionSeconds(sessionBaseRef.current + elapsed);
    }, 1000);
    return () => window.clearInterval(id);
  }, [checkIn, checkOut, tracking, paused]);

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
            date: sessionDateRef.current,
            checkIn: checkIn || time,
            checkOut: time,
            status: status || "PRESENT",
          };

    // Optimistic UI: stop timer / show punch immediately (do not wait 5–15s)
    if (mode === "in") {
      const ci = time;
      setCheckIn(ci);
      checkInRef.current = ci;
      setCheckOut(null);
      sessionDateRef.current = today;
      setSessionDateKey(today);
      setSessionSeconds(0);
      setTracking(true);
      setPaused(false);
      sessionBaseRef.current = 0;
      sessionBaseAtRef.current = Date.now();
    } else {
      setTracking(false);
      setPaused(false);
      if (sessionDateKey !== today) {
        setCheckIn(null);
        checkInRef.current = null;
        setCheckOut(null);
        setStatus(null);
        sessionDateRef.current = today;
        setSessionDateKey(today);
        setSessionSeconds(0);
      } else {
        setCheckOut(new Date().toISOString());
        // Freeze timer at current active total for this punch
        sessionBaseAtRef.current = Date.now();
      }
    }
    setLoading(false);

    const res = await apiFetch("/api/attendance", {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      setError(res.error || "Failed to update attendance");
      // Soft recover presence state on failure
      void loadPresence();
      return;
    }
    // Soft refresh — after check-in this resets timer to server (0 for new punch)
    void loadPresence();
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

  const isSessionRunning = !!checkIn && !checkOut;
  const isPaused = isSessionRunning && paused && !tracking;

  return (
    <div className="relative flex h-full min-h-[22rem] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-blue-900 to-blue-700 p-6 text-white shadow-lg">
      <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full bg-white/5" />
      <div className="absolute -left-10 bottom-0 h-32 w-32 rounded-full bg-blue-400/10" />
      <div className="relative flex flex-1 flex-col space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-blue-200 font-semibold">
              Today
            </p>
            <h2 className="text-xl font-bold mt-1">My Attendance</h2>
            <p className="text-sm text-blue-100 mt-1">
              {(() => {
                const key = sessionDateKey || today;
                const labelDate =
                  key === today
                    ? new Date()
                    : new Date(
                        Number(key.slice(0, 4)),
                        Number(key.slice(5, 7)) - 1,
                        Number(key.slice(8, 10))
                      );
                return labelDate.toLocaleDateString("en-PK", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                });
              })()}
              {sessionDateKey !== today && checkIn && !checkOut ? (
                <span className="block text-[11px] text-amber-200 mt-0.5">
                  Open session from earlier day — clock out to finish
                </span>
              ) : null}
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
                Work session
              </p>
              {isSessionRunning ? (
                isPaused ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-200">
                    <PauseCircle className="w-3.5 h-3.5" /> Paused
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-200">
                    <PlayCircle className="w-3.5 h-3.5" /> Running
                  </span>
                )
              ) : null}
            </div>
            <p className="text-3xl font-bold tabular-nums tracking-tight">
              {formatDuration(sessionSeconds)}
            </p>
            <p className="text-[11px] text-blue-100/90">
              {isPaused
                ? "Time paused — laptop was off or asleep. Open this page to resume."
                : "Time counts while you work — continues in VS Code, other tabs, or apps. Pauses only when laptop sleeps or shuts down."}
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
                ? formatClockTime(checkIn, timeZone, true)
                : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-white/10 border border-white/10 px-4 py-3">
            <p className="text-[11px] text-blue-200 flex items-center gap-1">
              <LogOut className="w-3 h-3" /> Check-out
            </p>
            <p className="text-lg font-semibold mt-1">
              {checkOut
                ? formatClockTime(checkOut, timeZone, true)
                : "—"}
            </p>
          </div>
        </div>

        {error && (
          <p className="text-xs bg-red-500/20 border border-red-400/30 text-red-100 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            disabled={loading || (!!checkIn && !checkOut)}
            onClick={() => void clock("in")}
            className="inline-flex min-w-[140px] flex-1 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-blue-50 disabled:opacity-50"
          >
            <Clock className="h-4 w-4" />
            {isSessionRunning ? "Checked in" : "Clock in"}
          </button>
          <button
            type="button"
            disabled={loading || !checkIn || !!checkOut}
            onClick={() => void clock("out")}
            className="inline-flex min-w-[140px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-400 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
            {checkOut ? "Checked out" : "Clock out"}
          </button>
        </div>
      </div>
    </div>
  );
}
