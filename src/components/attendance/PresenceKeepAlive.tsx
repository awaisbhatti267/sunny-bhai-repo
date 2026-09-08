"use client";

import { useSession } from "next-auth/react";
import { useEffect, useRef } from "react";
import { PRESENCE_HEARTBEAT_INTERVAL_MS } from "@/lib/attendance-presence-constants";

/**
 * Dashboard-wide presence heartbeat while checked in.
 * Keeps time running when the user is on other apps/tabs or other dashboard
 * pages — only real laptop sleep/shutdown (no JS) stops heartbeats.
 */
export function PresenceKeepAlive() {
  const { status } = useSession();
  const inflight = useRef(false);

  useEffect(() => {
    if (status !== "authenticated") return;

    const beat = async () => {
      if (inflight.current) return;
      inflight.current = true;
      try {
        await fetch("/api/attendance/presence/heartbeat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
          credentials: "same-origin",
          keepalive: true,
        });
      } catch {
        // Ignore network blips — grace window covers gaps
      } finally {
        inflight.current = false;
      }
    };

    void beat();
    const id = window.setInterval(() => void beat(), PRESENCE_HEARTBEAT_INTERVAL_MS);

    const onVis = () => {
      if (document.visibilityState === "visible") void beat();
    };
    document.addEventListener("visibilitychange", onVis);

    const onPageHide = () => {
      // Last stamp before tab close / navigation away from the app
      try {
        void fetch("/api/attendance/presence/heartbeat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
          credentials: "same-origin",
          keepalive: true,
        });
      } catch {
        /* ignore */
      }
    };
    window.addEventListener("pagehide", onPageHide);

    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [status]);

  return null;
}
