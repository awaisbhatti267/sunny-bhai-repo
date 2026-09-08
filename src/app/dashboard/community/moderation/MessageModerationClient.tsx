"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  MessageSquareWarning,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Participant = {
  userId: string;
  name: string;
  avatar: string | null;
  role: string;
  position: string;
  department: string | null;
};

type AdminConversation = {
  id: string;
  title: string;
  messageCount: number;
  updatedAt: string;
  participants: Participant[];
  lastMessage: {
    id: string;
    body: string;
    createdAt: string;
    authorId: string;
    authorName: string;
  } | null;
};

type Msg = {
  id: string;
  body: string;
  createdAt: string;
  authorId: string;
  author: {
    id: string;
    name: string | null;
    email: string;
    role: string;
    avatar: string | null;
  };
};

function formatTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function MessageModerationClient() {
  const [conversations, setConversations] = useState<AdminConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [msgsLoading, setMsgsLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadConversations = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/community/admin/dms", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load conversations");
      setConversations((data.conversations || []) as AdminConversation[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (conversationId: string) => {
    setMsgsLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/community/dms/${conversationId}/messages`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load messages");
      setMessages((data.messages || []) as Msg[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load messages");
      setMessages([]);
    } finally {
      setMsgsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (activeId) void loadMessages(activeId);
    else setMessages([]);
  }, [activeId, loadMessages]);

  const active = conversations.find((c) => c.id === activeId) || null;

  const filtered = conversations.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.title.toLowerCase().includes(q) ||
      c.participants.some(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.role.toLowerCase().includes(q) ||
          (p.department || "").toLowerCase().includes(q)
      ) ||
      (c.lastMessage?.body || "").toLowerCase().includes(q)
    );
  });

  const deleteMessage = async (messageId: string) => {
    if (!activeId) return;
    if (!confirm("Delete this message permanently?")) return;
    setBusyId(messageId);
    setError("");
    try {
      const res = await fetch(
        `/api/community/dms/${activeId}/messages/${messageId}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Delete failed");
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      setNotice("Message deleted");
      void loadConversations();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  };

  const deleteConversation = async (conversationId: string, title: string) => {
    if (
      !confirm(
        `Delete the entire conversation “${title}”? All messages will be removed.`
      )
    ) {
      return;
    }
    setBusyId(conversationId);
    setError("");
    try {
      const res = await fetch(`/api/community/dms/${conversationId}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Delete failed");
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      if (activeId === conversationId) {
        setActiveId(null);
        setMessages([]);
      }
      setNotice(
        `Conversation deleted${
          typeof data.deletedMessages === "number"
            ? ` (${data.deletedMessages} messages)`
            : ""
        }`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
            <Link
              href="/dashboard/community"
              className="inline-flex items-center gap-1 hover:text-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Community
            </Link>
          </div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <MessageSquareWarning className="h-5 w-5 text-amber-600" />
            Message moderation
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Super Admin only — view every employee DM and delete any message or
            full conversation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadConversations()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      {(error || notice) && (
        <p
          className={cn(
            "rounded-xl border px-3 py-2 text-sm",
            error
              ? "border-red-100 bg-red-50 text-red-700"
              : "border-emerald-100 bg-emerald-50 text-emerald-800"
          )}
        >
          {error || notice}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)] min-h-[70vh]">
        <aside className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col">
          <div className="p-3 border-b border-slate-100">
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3 h-4 w-4 shrink-0 text-slate-400"
                aria-hidden
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search people or text…"
                className="w-full rounded-xl border-2 border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[var(--brand-primary)] focus:shadow-[0_0_0_3px_var(--brand-primary-ring)]"
              />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {filtered.length} conversation{filtered.length === 1 ? "" : "s"}
            </p>
          </div>
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading…
              </div>
            ) : filtered.length === 0 ? (
              <p className="py-16 text-center text-sm text-slate-500">
                No conversations found
              </p>
            ) : (
              filtered.map((c) => (
                <div
                  key={c.id}
                  className={cn(
                    "border-b border-slate-50 px-3 py-3 hover:bg-slate-50",
                    activeId === c.id && "bg-amber-50/70"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setActiveId(c.id)}
                    className="w-full text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-800 leading-snug">
                        {c.title}
                      </p>
                      <span className="shrink-0 text-[10px] text-slate-400">
                        {formatTime(c.updatedAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                      {c.lastMessage
                        ? `${c.lastMessage.authorName}: ${c.lastMessage.body}`
                        : "No messages"}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {c.messageCount} message{c.messageCount === 1 ? "" : "s"} ·{" "}
                      {c.participants.map((p) => p.role.replace(/_/g, " ")).join(" / ")}
                    </p>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => void deleteConversation(c.id, c.title)}
                    className="mt-2 inline-flex items-center gap-1 rounded-lg border border-red-100 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                  >
                    {busyId === c.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Trash2 className="h-3 w-3" />
                    )}
                    Delete conversation
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>

        <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col min-h-[420px]">
          {!activeId || !active ? (
            <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-slate-500">
              Select a conversation to read every message and delete any of them.
            </div>
          ) : (
            <>
              <div className="border-b border-slate-100 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">{active.title}</p>
                  <p className="text-xs text-slate-500">
                    {active.participants
                      .map(
                        (p) =>
                          `${p.name} (${p.role.replace(/_/g, " ")}${
                            p.department ? ` · ${p.department}` : ""
                          })`
                      )
                      .join(" · ")}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === active.id}
                  onClick={() => void deleteConversation(active.id, active.title)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete entire conversation
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/60">
                {msgsLoading ? (
                  <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading messages…
                  </div>
                ) : messages.length === 0 ? (
                  <p className="py-16 text-center text-sm text-slate-500">
                    No messages in this conversation
                  </p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-700">
                            {m.author.name || m.author.email}{" "}
                            <span className="font-normal text-slate-400">
                              · {m.author.role.replace(/_/g, " ")} ·{" "}
                              {formatTime(m.createdAt)}
                            </span>
                          </p>
                          <p className="mt-1 text-sm text-slate-800 whitespace-pre-wrap break-words">
                            {m.body}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busyId === m.id}
                          onClick={() => void deleteMessage(m.id)}
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-red-100 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          title="Delete message"
                        >
                          {busyId === m.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Trash2 className="h-3 w-3" />
                          )}
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
