"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

export type PendingInboxItem = {
  key: string;
  label: string;
  count: number;
  href: string;
};

type PendingPayload = {
  total: number;
  items: PendingInboxItem[];
  byHref: Record<string, number>;
};

type SeenMap = Record<string, number>;

const TTL_MS = 30_000;
const SEEN_STORAGE_KEY = "emphcm-pending-inbox-seen-v1";

let cache: { at: number; data: PendingPayload } | null = null;
let inflight: Promise<PendingPayload> | null = null;

/** Shared seen map so Topbar bell + Sidebar stay in sync. */
let seenUserKey = "";
let seenCounts: SeenMap = {};
const seenListeners = new Set<() => void>();

function emitSeen() {
  seenListeners.forEach((l) => l());
}

function ensureSeenLoaded(userKey: string) {
  if (seenUserKey === userKey) return;
  seenUserKey = userKey;
  seenCounts = readSeen(userKey);
}

function subscribeSeen(cb: () => void) {
  seenListeners.add(cb);
  return () => {
    seenListeners.delete(cb);
  };
}

function getSeenSnapshot(): SeenMap {
  return seenCounts;
}

function setSeenCounts(userKey: string, counts: SeenMap) {
  seenUserKey = userKey;
  seenCounts = counts;
  writeSeen(userKey, counts);
  emitSeen();
}

function countsFromPayload(data: PendingPayload): SeenMap {
  const map: SeenMap = {};
  for (const item of data.items) {
    map[item.key] = item.count;
  }
  return map;
}

function readSeen(userKey: string): SeenMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { userKey?: string; counts?: SeenMap };
    if (parsed.userKey !== userKey) return {};
    return parsed.counts ?? {};
  } catch {
    return {};
  }
}

function writeSeen(userKey: string, counts: SeenMap) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      SEEN_STORAGE_KEY,
      JSON.stringify({ userKey, counts, at: Date.now() })
    );
  } catch {
    /* ignore quota */
  }
}

function unseenFrom(data: PendingPayload, seen: SeenMap): {
  unseenTotal: number;
  unseenItems: PendingInboxItem[];
  unseenByHref: Record<string, number>;
} {
  let unseenTotal = 0;
  const unseenItems: PendingInboxItem[] = [];
  const unseenByHref: Record<string, number> = {};

  for (const item of data.items) {
    const prev = seen[item.key] ?? 0;
    const delta = Math.max(0, item.count - prev);
    if (delta > 0) {
      unseenTotal += delta;
      const row = { ...item, count: delta };
      unseenItems.push(row);
      unseenByHref[item.href] = (unseenByHref[item.href] ?? 0) + delta;
    }
  }

  return { unseenTotal, unseenItems, unseenByHref };
}

async function fetchPending(force = false): Promise<PendingPayload> {
  const now = Date.now();
  if (!force && cache && now - cache.at < TTL_MS) {
    return cache.data;
  }
  if (!force && inflight) return inflight;

  inflight = (async () => {
    const res = await fetch("/api/notifications/pending", { cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as Partial<PendingPayload> & {
      success?: boolean;
    };
    const data: PendingPayload = {
      total: json.total ?? 0,
      items: json.items ?? [],
      byHref: json.byHref ?? {},
    };
    if (res.ok) {
      cache = { at: Date.now(), data };
    }
    return data;
  })();

  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

/**
 * Shared inbox for Topbar bell + Sidebar badges (Leave, Help Desk, Alerts, Community, …).
 * Both use unseen delta — clear after visit/open; return only when count rises again.
 */
export function usePendingInbox(userKey = "default") {
  const pathname = usePathname();
  const [total, setTotal] = useState(cache?.data.total ?? 0);
  const [items, setItems] = useState<PendingInboxItem[]>(
    cache?.data.items ?? []
  );
  const [byHref, setByHref] = useState<Record<string, number>>(
    cache?.data.byHref ?? {}
  );
  const [loading, setLoading] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const seen = useSyncExternalStore(
    subscribeSeen,
    getSeenSnapshot,
    () => ({}) as SeenMap
  );

  useEffect(() => {
    ensureSeenLoaded(userKey);
    emitSeen();
    setHydrated(true);
  }, [userKey]);

  // Cross-tab sync
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== SEEN_STORAGE_KEY) return;
      seenUserKey = "";
      ensureSeenLoaded(userKey);
      emitSeen();
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [userKey]);

  const load = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const data = await fetchPending(force);
      setTotal(data.total);
      setItems(data.items);
      setByHref(data.byHref);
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

  const payload = useMemo<PendingPayload>(
    () => ({ total, items, byHref }),
    [total, items, byHref]
  );

  const { unseenTotal, unseenItems, unseenByHref } = useMemo(
    () =>
      hydrated
        ? unseenFrom(payload, seen)
        : { unseenTotal: 0, unseenItems: [], unseenByHref: {} },
    [payload, seen, hydrated]
  );

  const markAllSeen = useCallback(() => {
    ensureSeenLoaded(userKey);
    setSeenCounts(userKey, countsFromPayload(payload));
  }, [payload, userKey]);

  const markHrefSeen = useCallback(
    (pathname: string) => {
      ensureSeenLoaded(userKey);
      const matches = items.filter((i) => {
        if (pathname === i.href) return true;
        // Don't treat every /dashboard/* visit as clearing home-only items (e.g. alerts)
        if (i.href === "/dashboard") return false;
        return pathname.startsWith(i.href + "/");
      });
      if (matches.length === 0) return;
      const next = { ...seenCounts };
      for (const item of matches) {
        next[item.key] = item.count;
      }
      setSeenCounts(userKey, next);
    },
    [items, userKey]
  );

  // Visiting a queue page clears that category (Leave, Help Desk, Expense, …)
  useEffect(() => {
    if (!hydrated || items.length === 0) return;
    markHrefSeen(pathname);
  }, [pathname, hydrated, items, markHrefSeen]);

  return {
    total,
    items,
    byHref,
    unseenTotal,
    unseenItems,
    unseenByHref,
    loading,
    refresh: () => load(true),
    markAllSeen,
    markHrefSeen,
  };
}
