"use client";

import { useCallback, useEffect, useState } from "react";

export type UserInboxItem = {
  id: string;
  type: string;
  title: string;
  message: string;
  href: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
};

type InboxPayload = {
  unreadCount: number;
  notifications: UserInboxItem[];
};

const EMPTY: InboxPayload = { unreadCount: 0, notifications: [] };
const TTL_MS = 30_000;

let cache: { at: number; data: InboxPayload } | null = null;
let inflight: Promise<InboxPayload> | null = null;

async function fetchInbox(force = false): Promise<InboxPayload> {
  const now = Date.now();
  if (!force && cache && now - cache.at < TTL_MS) return cache.data;
  if (!force && inflight) return inflight;

  inflight = (async () => {
    const res = await fetch("/api/notifications/inbox", { cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as Partial<InboxPayload> & {
      success?: boolean;
    };
    const data: InboxPayload = {
      unreadCount: json.unreadCount ?? 0,
      notifications: json.notifications ?? [],
    };
    if (res.ok) cache = { at: Date.now(), data };
    return data;
  })();

  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

export function invalidateUserInboxCache() {
  cache = null;
}

export function useUserInbox() {
  const [unreadCount, setUnreadCount] = useState(cache?.data.unreadCount ?? 0);
  const [notifications, setNotifications] = useState<UserInboxItem[]>(
    cache?.data.notifications ?? EMPTY.notifications
  );
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const data = await fetchInbox(force);
      setUnreadCount(data.unreadCount);
      setNotifications(data.notifications);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    const t = window.setInterval(() => void load(false), 45_000);
    return () => window.clearInterval(t);
  }, [load]);

  const markAllRead = useCallback(async () => {
    if (unreadCount === 0) return;
    setUnreadCount(0);
    setNotifications((prev) =>
      prev.map((n) => (n.readAt ? n : { ...n, readAt: new Date().toISOString() }))
    );
    if (cache) {
      cache = {
        at: Date.now(),
        data: {
          unreadCount: 0,
          notifications: (cache.data.notifications ?? []).map((n) =>
            n.readAt ? n : { ...n, readAt: new Date().toISOString() }
          ),
        },
      };
    }
    try {
      await fetch("/api/notifications/inbox", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
    } catch {
      /* ignore */
    }
  }, [unreadCount]);

  return {
    unreadCount,
    notifications,
    loading,
    refresh: () => load(true),
    markAllRead,
  };
}
