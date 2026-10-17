"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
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
  sessionDate?: string | null;
  timeZone?: string | null;
  /** Compact hero CTA only (header Clock In button). */
  variant?: "hero" | "card";
};

function nowTime() {
  return new Date().toISOString();
}

function formatDurationHuman(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}h ${m} m`;
}

export function EmpFigmaClockPanel({
  employeeId,
  todayStatus,
  checkIn: initialCheckIn,
  checkOut: initialCheckOut,
  sessionDate: initialSessionDate = null,
  timeZone = DEFAULT_COMPANY_TIMEZONE,
  variant = "card",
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
    initialSessionDate ? toLocalDateKey(initialSessionDate) : todayLocalKey()
  );
  const checkInRef = useRef(initialCheckIn);
  const sessionBaseRef = useRef(0);
  const sessionBaseAtRef = useRef(0);
  const sessionDateRef = useRef(sessionDateKey);
  const today = todayLocalKey();
  const heartbeatInflight = useRef(false);
  const syncingFromServerRef = useRef(false);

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

  const sendHeartbeat = useCallback(async () => {
    if (!checkInRef.current || checkOut) return;
    if (heartbeatInflight.current) return;
    heartbeatInflight.current = true;
    try {
      const res = await apiFetch<{
        sessionSeconds?: number;
        activeSeconds?: number;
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
    setCheckIn(initialCheckIn);
    checkInRef.current = initialCheckIn;
    setCheckOut(initialCheckOut);
    setStatus(todayStatus);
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

    if (mode === "in") {
      setCheckIn(time);
      checkInRef.current = time;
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
      void loadPresence();
      return;
    }
    void loadPresence();
    router.refresh();
  };

  const isSessionRunning = !!checkIn && !checkOut;
  const canClockIn = !loading && !(!!checkIn && !checkOut);
  const canClockOut = !loading && !!checkIn && !checkOut;

  if (variant === "hero") {
    return (
      <div className="flex flex-col items-end gap-1">
        <button
          type="button"
          disabled={!canClockIn && !canClockOut}
          onClick={() => void clock(isSessionRunning ? "out" : "in")}
          className="rounded-xl bg-[var(--fig-brand-yellow)] px-6 py-3 text-base font-semibold text-[var(--fig-text)] shadow-[var(--fig-shadow-soft)] disabled:opacity-50"
        >
          {isSessionRunning ? "Clock Out" : "Clock In"}
        </button>
        {error ? (
          <p className="text-xs text-red-600">{error}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white p-5 shadow-[var(--fig-shadow-soft)]">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--fig-muted)]">Working Hours</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[var(--fig-text)]">
            {checkIn ? formatDurationHuman(sessionSeconds) : "0h 0 m"}
          </p>
        </div>
        {isSessionRunning ? (
          <span className="rounded-full bg-[var(--fig-nav-active)] px-3 py-1 text-xs font-medium text-[var(--fig-text)]">
            Clocked in
            {checkIn
              ? ` · ${formatClockTime(checkIn, timeZone, true)}`
              : ""}
          </span>
        ) : null}
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-[#F7F8FA] px-4 py-3">
          <p className="text-xs text-[var(--fig-muted)]">Clock In</p>
          <p className="mt-1 text-lg font-semibold text-[var(--fig-text)]">
            {checkIn ? formatClockTime(checkIn, timeZone, true) : "-------"}
          </p>
        </div>
        <div className="rounded-xl bg-[#F7F8FA] px-4 py-3">
          <p className="text-xs text-[var(--fig-muted)]">Clock Out</p>
          <p className="mt-1 text-lg font-semibold text-[var(--fig-text)]">
            {checkOut ? formatClockTime(checkOut, timeZone, true) : "-------"}
          </p>
        </div>
      </div>

      {error ? (
        <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      ) : null}

      <div className="flex gap-2">
        <button
          type="button"
          disabled={!canClockIn}
          onClick={() => void clock("in")}
          className="flex-1 rounded-xl bg-[var(--fig-brand-yellow)] px-4 py-2.5 text-sm font-semibold text-[var(--fig-text)] disabled:opacity-50"
        >
          Clock In
        </button>
        <button
          type="button"
          disabled={!canClockOut}
          onClick={() => void clock("out")}
          className="flex-1 rounded-xl border border-[var(--fig-border-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--fig-text)] disabled:opacity-50"
        >
          Clock Out
        </button>
      </div>
    </div>
  );
}
