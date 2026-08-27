"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Hash,
  LogOut,
  MessageSquarePlus,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ModalShell } from "@/components/shared/ModalShell";

const EDIT_WINDOW_MS = 10 * 60 * 1000;

export type CommunityChannelDTO = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  type: string;
  departmentId: string | null;
  createdById: string;
  createdAt: string;
  memberCount: number;
  joined: boolean;
  lastActivityAt?: string | null;
  unreadCount?: number;
};

export type CommunityMessageDTO = {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  authorId: string;
  channelId: string | null;
  author: {
    id: string;
    name: string | null;
    email: string;
    role: string;
    avatar: string | null;
  };
};

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function displayName(author: CommunityMessageDTO["author"]) {
  return author.name?.trim() || author.email.split("@")[0] || "User";
}

function initials(author: CommunityMessageDTO["author"]) {
  const name = displayName(author);
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function isEdited(m: CommunityMessageDTO) {
  return +new Date(m.updatedAt) - +new Date(m.createdAt) > 1500;
}

function canEditOwn(m: CommunityMessageDTO, currentUserId: string, now: number) {
  if (m.authorId !== currentUserId) return false;
  return now - +new Date(m.createdAt) <= EDIT_WINDOW_MS;
}

export function CommunityWorkspace({
  initialChannels,
  canCreate,
  currentUserId,
  canModerate,
  onUnreadChange,
}: {
  initialChannels: CommunityChannelDTO[];
  canCreate: boolean;
  currentUserId: string;
  canModerate: boolean;
  onUnreadChange?: (unreadTotal: number) => void;
}) {
  const [channels, setChannels] = useState(initialChannels);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(
    () => initialChannels.find((c) => c.joined)?.id ?? null
  );
  const [messages, setMessages] = useState<CommunityMessageDTO[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createDesc, setCreateDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const [mobileListOpen, setMobileListOpen] = useState(true);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const bottomRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const lastCreatedAtRef = useRef<string | undefined>(undefined);

  const active = channels.find((c) => c.id === activeId) ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return channels;
    return channels.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.description || "").toLowerCase().includes(q)
    );
  }, [channels, query]);

  const joined = useMemo(() => {
    return filtered
      .filter((c) => c.joined)
      .slice()
      .sort(
        (a, b) =>
          +new Date(b.lastActivityAt || b.createdAt) -
            +new Date(a.lastActivityAt || a.createdAt) ||
          a.name.localeCompare(b.name)
      );
  }, [filtered]);

  const discover = useMemo(
    () => filtered.filter((c) => !c.joined),
    [filtered]
  );

  const refreshChannels = useCallback(async () => {
    const res = await fetch("/api/community/channels?fast=1", {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.channels)) setChannels(data.channels);
    if (typeof data.unreadTotal === "number") {
      onUnreadChange?.(data.unreadTotal);
    } else if (Array.isArray(data.channels)) {
      onUnreadChange?.(
        data.channels
          .filter((c: CommunityChannelDTO) => c.joined)
          .reduce(
            (sum: number, c: CommunityChannelDTO) =>
              sum + (c.unreadCount || 0),
            0
          )
      );
    }
  }, [onUnreadChange]);

  const loadMessages = useCallback(async (channelId: string, signal?: AbortSignal) => {
    setLoadingMsgs(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/community/channels/${channelId}/messages?limit=50`,
        { cache: "no-store", signal }
      );
      if (signal?.aborted) return;
      const data = await res.json();
      if (!res.ok) {
        setMessages([]);
        setError(data.error || "Failed to load messages");
        return;
      }
      setMessages(data.messages || []);
      lastCreatedAtRef.current =
        data.messages?.[data.messages.length - 1]?.createdAt;
      setChannels((prev) => {
        const next = prev.map((c) =>
          c.id === channelId ? { ...c, unreadCount: 0 } : c
        );
        onUnreadChange?.(
          next
            .filter((c) => c.joined)
            .reduce((sum, c) => sum + (c.unreadCount || 0), 0)
        );
        return next;
      });
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setError("Network error loading messages");
    } finally {
      if (!signal?.aborted) {
        setLoadingMsgs(false);
        stickToBottom.current = true;
      }
    }
  }, [onUnreadChange]);

  useEffect(() => {
    if (activeId && active?.joined) {
      const ac = new AbortController();
      void loadMessages(activeId, ac.signal);
      setMobileListOpen(false);
      return () => ac.abort();
    }
    setMessages([]);
  }, [activeId, active?.joined, loadMessages]);

  // Slow background refresh only (SSR already supplied initialChannels)
  useEffect(() => {
    const id = window.setInterval(() => void refreshChannels(), 25_000);
    return () => window.clearInterval(id);
  }, [refreshChannels]);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeId]);

  useEffect(() => {
    lastCreatedAtRef.current = messages[messages.length - 1]?.createdAt;
  }, [messages]);

  useEffect(() => {
    if (!activeId || !active?.joined) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const last = lastCreatedAtRef.current;
        const qs = last
          ? `?after=${encodeURIComponent(last)}`
          : "?limit=80";
        const res = await fetch(
          `/api/community/channels/${activeId}/messages${qs}`,
          { cache: "no-store" }
        );
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!data.messages?.length) return;
        setMessages((prev) => {
          if (!last) return data.messages;
          const map = new Map(prev.map((m: CommunityMessageDTO) => [m.id, m]));
          for (const m of data.messages) map.set(m.id, m);
          return Array.from(map.values()).sort(
            (a, b) => +new Date(a.createdAt) - +new Date(b.createdAt)
          );
        });
      } catch {
        /* ignore */
      }
    };
    const id = window.setInterval(poll, 10_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [activeId, active?.joined]);

  async function joinChannel(id: string) {
    setError(null);
    const res = await fetch(`/api/community/channels/${id}/join`, {
      method: "POST",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Failed to join");
      return;
    }
    await refreshChannels();
    setActiveId(id);
  }

  async function leaveChannel(id: string) {
    if (!window.confirm("Leave this channel?")) return;
    const res = await fetch(`/api/community/channels/${id}/leave`, {
      method: "POST",
    });
    if (!res.ok) return;
    await refreshChannels();
    if (activeId === id) {
      setActiveId(null);
      setMessages([]);
      setMobileListOpen(true);
    }
  }

  async function createChannel() {
    const name = createName.trim();
    if (!name || creating) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/community/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: createDesc.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create");
        return;
      }
      setShowCreate(false);
      setCreateName("");
      setCreateDesc("");
      await refreshChannels();
      if (data.channel?.id) setActiveId(data.channel.id);
    } catch {
      setError("Network error");
    } finally {
      setCreating(false);
    }
  }

  async function send() {
    if (!activeId || !active?.joined) return;
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    setText("");
    stickToBottom.current = true;
    const tempId = `temp-${Date.now()}`;
    const optimistic: CommunityMessageDTO = {
      id: tempId,
      body,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      authorId: currentUserId,
      channelId: activeId,
      author: {
        id: currentUserId,
        name: null,
        email: "",
        role: "",
        avatar: null,
      },
    };
    setMessages((prev) => [...prev, optimistic]);
    lastCreatedAtRef.current = optimistic.createdAt;
    try {
      const res = await fetch(`/api/community/channels/${activeId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setText(body);
        setError(data.error || "Failed to send");
        return;
      }
      if (data.message) {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? data.message : m))
        );
        lastCreatedAtRef.current = data.message.createdAt;
      }
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setText(body);
      setError("Network error — try again");
    } finally {
      setSending(false);
    }
  }

  async function saveEdit() {
    if (!editingId || !activeId || savingEdit) return;
    const body = editText.trim();
    if (!body) return;
    setSavingEdit(true);
    try {
      const res = await fetch(
        `/api/community/channels/${activeId}/messages/${editingId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update");
        return;
      }
      setMessages((prev) =>
        prev.map((m) => (m.id === data.message.id ? data.message : m))
      );
      setEditingId(null);
      setEditText("");
    } catch {
      setError("Network error");
    } finally {
      setSavingEdit(false);
    }
  }

  async function deleteMessage(id: string) {
    if (!canModerate || !activeId || deletingId) return;
    if (!window.confirm("Delete this message?")) return;
    setDeletingId(id);
    try {
      const res = await fetch(
        `/api/community/channels/${activeId}/messages/${id}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to delete");
        return;
      }
      setMessages((prev) => prev.filter((m) => m.id !== id));
    } catch {
      setError("Network error");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="flex h-[calc(100vh-7.5rem)] min-h-[480px] rounded-2xl border border-slate-200/80 bg-[#f4f6f8] overflow-hidden shadow-sm">
      {/* Left rail */}
      <aside
        className={cn(
          "w-full sm:w-[280px] shrink-0 flex flex-col border-r border-slate-200/80 bg-[#1e293b] text-slate-100",
          mobileListOpen ? "flex" : "hidden sm:flex"
        )}
      >
        <div className="px-4 pt-4 pb-3 border-b border-white/10">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                Community
              </p>
              <h1 className="text-base font-semibold text-white leading-tight">
                Channels
              </h1>
            </div>
            {canCreate && (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-white text-xs font-semibold px-2.5 py-1.5"
                title="Create channel"
              >
                <Plus className="h-3.5 w-3.5" />
                New
              </button>
            )}
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search channels…"
              className="w-full rounded-lg bg-white/10 border border-white/10 pl-8 pr-3 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/50"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-3 space-y-4">
          <section>
            <p className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Joined
            </p>
            {joined.length === 0 ? (
              <p className="px-2 text-xs text-slate-400">
                Join a channel below to start chatting.
              </p>
            ) : (
              <ul className="space-y-0.5">
                {joined.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setActiveId(c.id)}
                      className={cn(
                        "w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                        activeId === c.id
                          ? "bg-sky-500/25 text-white"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      )}
                    >
                      <Hash className="h-3.5 w-3.5 shrink-0 opacity-70" />
                      <span
                        className={cn(
                          "truncate font-medium",
                          (c.unreadCount || 0) > 0 && "font-semibold text-white"
                        )}
                      >
                        {c.name}
                      </span>
                      {(c.unreadCount || 0) > 0 ? (
                        <span className="ml-auto min-w-[1.125rem] h-[1.125rem] px-1 rounded-full bg-sky-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                          {c.unreadCount! > 9 ? "9+" : c.unreadCount}
                        </span>
                      ) : (
                        <span className="ml-auto text-[10px] text-slate-400 tabular-nums">
                          {c.memberCount}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <p className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Discover
            </p>
            {discover.length === 0 ? (
              <p className="px-2 text-xs text-slate-400">No more channels to join.</p>
            ) : (
              <ul className="space-y-0.5">
                {discover.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center gap-1 rounded-lg px-1.5 py-1 hover:bg-white/5"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveId(c.id)}
                      className="flex-1 flex items-center gap-2 min-w-0 px-1 py-1.5 text-left text-sm text-slate-300"
                    >
                      <Hash className="h-3.5 w-3.5 shrink-0 opacity-50" />
                      <span className="truncate">{c.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void joinChannel(c.id)}
                      className="shrink-0 text-[11px] font-semibold text-sky-300 hover:text-white px-2 py-1 rounded-md hover:bg-sky-500/30"
                    >
                      Join
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </aside>

      {/* Right chat */}
      <section
        className={cn(
          "flex-1 flex flex-col min-w-0 bg-[#fafbfc]",
          mobileListOpen ? "hidden sm:flex" : "flex"
        )}
      >
        {!active ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
            <div className="w-14 h-14 rounded-2xl bg-slate-200/80 flex items-center justify-center mb-4">
              <MessageSquarePlus className="h-7 w-7 text-slate-500" />
            </div>
            <h2 className="text-lg font-semibold text-slate-800">
              Pick a channel
            </h2>
            <p className="text-sm text-slate-500 mt-1 max-w-sm">
              Join a department or custom channel from the left, then start the conversation.
            </p>
            <button
              type="button"
              className="sm:hidden mt-4 text-sm text-sky-600 font-medium"
              onClick={() => setMobileListOpen(true)}
            >
              Browse channels
            </button>
          </div>
        ) : !active.joined ? (
          <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
            <button
              type="button"
              className="sm:hidden absolute top-3 left-3 text-sm text-sky-700"
              onClick={() => setMobileListOpen(true)}
            >
              ← Channels
            </button>
            <Hash className="h-10 w-10 text-slate-300 mb-3" />
            <h2 className="text-xl font-semibold text-slate-800">#{active.name}</h2>
            {active.description && (
              <p className="text-sm text-slate-500 mt-2 max-w-md">{active.description}</p>
            )}
            <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              {active.memberCount} members · {active.type.toLowerCase()}
            </p>
            <button
              type="button"
              onClick={() => void joinChannel(active.id)}
              className="mt-6 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold px-5 py-2.5 shadow-sm"
            >
              Join channel
            </button>
          </div>
        ) : (
          <>
            <header className="shrink-0 px-4 py-3 border-b border-slate-200 bg-white/90 backdrop-blur flex items-start justify-between gap-3">
              <div className="min-w-0">
                <button
                  type="button"
                  className="sm:hidden text-xs text-sky-700 mb-1"
                  onClick={() => setMobileListOpen(true)}
                >
                  ← Channels
                </button>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-1.5 truncate">
                  <Hash className="h-4 w-4 text-slate-400 shrink-0" />
                  {active.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {active.description ||
                    `${active.memberCount} members · edit your messages within 10 min`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void leaveChannel(active.id)}
                className="shrink-0 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 px-2 py-1.5 rounded-lg hover:bg-red-50"
                title="Leave channel"
              >
                <LogOut className="h-3.5 w-3.5" />
                Leave
              </button>
            </header>

            <div
              ref={listRef}
              className="flex-1 overflow-y-auto px-4 py-4 space-y-3"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 1px 1px, rgba(148,163,184,0.18) 1px, transparent 0)",
                backgroundSize: "18px 18px",
              }}
            >
              {loadingMsgs ? (
                <p className="text-sm text-slate-500 text-center py-10">Loading…</p>
              ) : messages.length === 0 ? (
                <div className="text-center py-16 text-slate-500 text-sm">
                  No messages yet. Say hello in #{active.name}.
                </div>
              ) : (
                messages.map((m) => {
                  const mine = m.authorId === currentUserId;
                  const editable = canEditOwn(m, currentUserId, nowTick);
                  const editing = editingId === m.id;
                  return (
                    <div
                      key={m.id}
                      className={cn(
                        "flex gap-2 group [content-visibility:auto] [contain-intrinsic-size:auto_64px]",
                        mine ? "justify-end" : "justify-start"
                      )}
                    >
                      {!mine && (
                        <div className="mt-1 h-8 w-8 shrink-0 rounded-full bg-slate-200 text-slate-700 text-[11px] font-semibold flex items-center justify-center">
                          {initials(m.author)}
                        </div>
                      )}
                      <div
                        className={cn(
                          "max-w-[78%] rounded-2xl px-3.5 py-2 text-sm shadow-sm",
                          mine
                            ? "bg-sky-600 text-white rounded-br-md"
                            : "bg-white border border-slate-200/90 text-slate-800 rounded-bl-md"
                        )}
                      >
                        {!mine && (
                          <div className="text-[11px] font-semibold text-slate-600 mb-0.5">
                            {displayName(m.author)}
                          </div>
                        )}
                        {editing ? (
                          <div className="space-y-2 min-w-[200px]">
                            <textarea
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              rows={3}
                              maxLength={2000}
                              className="w-full resize-none rounded-lg px-2.5 py-2 text-sm border bg-white text-slate-900 border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-400"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() => void saveEdit()}
                                className="text-xs font-medium px-2.5 py-1 rounded-md bg-white text-sky-700"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(null);
                                  setEditText("");
                                }}
                                className="text-xs px-2 py-1 rounded-md text-sky-100 hover:bg-sky-500/40 inline-flex items-center gap-1"
                              >
                                <X className="h-3 w-3" /> Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="whitespace-pre-wrap break-words leading-relaxed">
                            {m.body}
                          </p>
                        )}
                        <div
                          className={cn(
                            "mt-1 text-[10px] flex items-center gap-2",
                            mine ? "text-sky-100 justify-end" : "text-slate-400"
                          )}
                        >
                          <span>
                            {formatTime(m.createdAt)}
                            {isEdited(m) ? " · edited" : ""}
                          </span>
                          {!editing && (editable || canModerate) && (
                            <span className="inline-flex gap-1 opacity-70 group-hover:opacity-100">
                              {editable && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(m.id);
                                    setEditText(m.body);
                                  }}
                                  className="p-0.5 rounded hover:bg-black/10"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                              )}
                              {canModerate && (
                                <button
                                  type="button"
                                  disabled={deletingId === m.id}
                                  onClick={() => void deleteMessage(m.id)}
                                  className="p-0.5 rounded hover:bg-black/10"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <div className="shrink-0 border-t border-slate-200 bg-white p-3">
              {error && (
                <p className="text-xs text-red-600 mb-2 px-1">{error}</p>
              )}
              <form
                className="flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
              >
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  rows={2}
                  maxLength={2000}
                  placeholder={`Message #${active.name}…`}
                  className="flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/35 focus:border-sky-500 bg-slate-50/50"
                />
                <button
                  type="submit"
                  disabled={sending || !text.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-sm font-medium px-4 py-2.5"
                >
                  <Send className="h-4 w-4" />
                  Send
                </button>
              </form>
            </div>
          </>
        )}
      </section>

      {/* Create modal */}
      {showCreate && (
        <ModalShell
          labelledBy="create-channel-title"
          onBackdropClick={() => setShowCreate(false)}
          className="max-w-md p-5"
        >
          <div className="flex items-center justify-between mb-4">
            <h3
              id="create-channel-title"
              className="text-base font-semibold text-slate-900"
            >
              Create channel
            </h3>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Name
          </label>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-slate-400">#</span>
            <input
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
              placeholder="project-alpha"
              className="flex-1 min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Description (optional)
          </label>
          <textarea
            value={createDesc}
            onChange={(e) => setCreateDesc(e.target.value)}
            rows={2}
            maxLength={200}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40 mb-4"
          />
          {error && <p className="text-xs text-red-600 mb-3">{error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="text-sm px-3 py-2 rounded-xl text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={creating || !createName.trim()}
              onClick={() => void createChannel()}
              className="text-sm font-semibold px-4 py-2 rounded-xl bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {creating ? "Creating…" : "Create"}
            </button>
          </div>
        </ModalShell>
      )}
    </div>
  );
}
