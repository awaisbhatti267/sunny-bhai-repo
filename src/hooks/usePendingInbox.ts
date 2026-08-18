"use client";

import { useCallback, useEffect, useState } from "react";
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

const TTL_MS = 30_000;

let cache: { at: number; data: PendingPayload } | null = null;
let inflight: Promise<PendingPayload> | null = null;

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

/** Shared client inbox for Topbar bell + Sidebar badges (30s TTL, deduped). */
export function usePendingInbox() {
  const pathname = usePathname();
  const [total, setTotal] = useState(cache?.data.total ?? 0);
  const [items, setItems] = useState<PendingInboxItem[]>(
    cache?.data.items ?? []
  );
  const [byHref, setByHref] = useState<Record<string, number>>(
    cache?.data.byHref ?? {}
  );
  const [loading, setLoading] = useState(false);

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
  }, [load, pathname]);

  useEffect(() => {
    const t = window.setInterval(() => void load(false), 45_000);
    return () => window.clearInterval(t);
  }, [load]);

  return {
    total,
    items,
    byHref,
    loading,
    refresh: () => load(true),
  };
}
