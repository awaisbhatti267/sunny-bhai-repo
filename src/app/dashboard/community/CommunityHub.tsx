"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Hash,
  MessageCircle,
  Pencil,
  Search,
  Send,
  Trash2,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CommunityWorkspace,
  type CommunityChannelDTO,
} from "./CommunityChat";

type RailMode = "channels" | "people" | "hr" | "dms";

type DmMsg = {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  authorId: string;
  author: {
    id: string;
    name: string | null;
    email: string;
    role: string;
    avatar: string | null;
  };
};

type Person = {
  userId: string;
  name: string;
  avatar: string | null;
  role: string;
  position: string;
  department: string | null;
};

type DmConversation = {
  id: string;
  updatedAt: string;
  unreadCount?: number;
  peer: Person;
  lastMessage: {
    body: string;
    createdAt: string;
    authorId: string;
  } | null;
};

const EDIT_WINDOW_MS = 10 * 60 * 1000;

function formatTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function initials(name: string) {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function Avatar({
  name,
  avatar,
  size = "md",
}: {
  name: string;
  avatar: string | null;
  size?: "sm" | "md";
}) {
  const cls = size === "sm" ? "h-8 w-8 text-[10px]" : "h-10 w-10 text-xs";
  if (avatar) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatar}
        alt=""
        className={cn(cls, "rounded-full object-cover shrink-0")}
      />
    );
  }
  return (
    <div
      className={cn(
        cls,
        "rounded-full bg-sky-100 text-sky-800 font-semibold flex items-center justify-center shrink-0"
      )}
    >
      {initials(name)}
    </div>
  );
}

export function CommunityHub({
  initialChannels,
  canCreate,
  currentUserId,
  canModerate,
}: {
  initialChannels: CommunityChannelDTO[];
  canCreate: boolean;
  currentUserId: string;
  canModerate: boolean;
}) {
  const [mode, setMode] = useState<RailMode>("channels");
  const [peopleQuery, setPeopleQuery] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [conversations, setConversations] = useState<DmConversation[]>([]);
  const [dmUnreadTotal, setDmUnreadTotal] = useState(0);
  const [channelUnreadTotal, setChannelUnreadTotal] = useState(0);
  const [activeDmId, setActiveDmId] = useState<string | null>(null);
  const [activePeer, setActivePeer] = useState<Person | null>(null);
  const [dmMessages, setDmMessages] = useState<DmMsg[]>([]);
  const [dmText, setDmText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [nowTick, setNowTick] = useState(() => Date.now());
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastDmAt = useRef<string | undefined>(undefined);

  const loadConversations = useCallback(async () => {
    const res = await fetch("/api/community/dms", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    const list = (data.conversations || []) as DmConversation[];
    setConversations(list);
    setDmUnreadTotal(
      typeof data.unreadTotal === "number"
        ? data.unreadTotal
        : list.reduce((sum, c) => sum + (c.unreadCount || 0), 0)
    );
  }, []);

  const onChannelUnreadChange = useCallback((n: number) => {
    setChannelUnreadTotal(n);
  }, []);

  const loadPeople = useCallback(async (q: string, hrOnly: boolean) => {
    setPeopleLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (hrOnly) params.set("hrOnly", "1");
      const res = await fetch(`/api/community/people?${params}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok) setPeople(data.people || []);
    } finally {
      setPeopleLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode === "people" || mode === "hr") {
      const t = window.setTimeout(
        () => void loadPeople(peopleQuery, mode === "hr"),
        300
      );
      return () => window.clearTimeout(t);
    }
  }, [mode, peopleQuery, loadPeople]);

  useEffect(() => {
    void loadConversations();
    // Channels tab: rare DM badge refresh; DM/people: more often
    const ms = mode === "channels" ? 30_000 : 20_000;
    const id = window.setInterval(() => void loadConversations(), ms);
    return () => window.clearInterval(id);
  }, [loadConversations, mode]);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const loadDmMessages = useCallback(async (conversationId: string) => {
    setError(null);
    const res = await fetch(
      `/api/community/dms/${conversationId}/messages?limit=50`,
      { cache: "no-store" }
    );
    const data = await res.json();
    if (!res.ok) {
      setDmMessages([]);
      setError(data.error || "Failed to load");
      return;
    }
    setDmMessages(data.messages || []);
    lastDmAt.current = data.messages?.[data.messages.length - 1]?.createdAt;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId ? { ...c, unreadCount: 0 } : c
      )
    );
  }, []);

  useEffect(() => {
    if (activeDmId) void loadDmMessages(activeDmId);
    else setDmMessages([]);
  }, [activeDmId, loadDmMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [dmMessages.length, activeDmId]);

  useEffect(() => {
    lastDmAt.current = dmMessages[dmMessages.length - 1]?.createdAt;
  }, [dmMessages]);

  useEffect(() => {
    if (!activeDmId) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const last = lastDmAt.current;
        const qs = last
          ? `?after=${encodeURIComponent(last)}`
          : "?limit=50";
        const res = await fetch(
          `/api/community/dms/${activeDmId}/messages${qs}`,
          { cache: "no-store" }
        );
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!data.messages?.length) return;
        setDmMessages((prev) => {
          if (!last) return data.messages;
          const map = new Map(prev.map((m) => [m.id, m]));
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
  }, [activeDmId]);

  async function openDmWith(person: Person) {
    setError(null);
    const res = await fetch("/api/community/dms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ peerUserId: person.userId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to start chat");
      return;
    }
    setActiveDmId(data.conversation.id);
    setActivePeer(data.conversation.peer || person);
    setMode("dms");
    await loadConversations();
  }

  async function sendDm() {
    if (!activeDmId || !dmText.trim() || sending) return;
    const body = dmText.trim();
    setSending(true);
    setError(null);
    setDmText("");
    const tempId = `temp-${Date.now()}`;
    const optimistic = {
      id: tempId,
      body,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      authorId: currentUserId,
      conversationId: activeDmId,
      author: {
        id: currentUserId,
        name: null as string | null,
        email: "",
        role: "",
        avatar: null as string | null,
      },
    };
    setDmMessages((prev) => [...prev, optimistic]);
    lastDmAt.current = optimistic.createdAt;
    try {
      const res = await fetch(`/api/community/dms/${activeDmId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDmMessages((prev) => prev.filter((m) => m.id !== tempId));
        setDmText(body);
        setError(data.error || "Failed to send");
        return;
      }
      if (data.message) {
        setDmMessages((prev) =>
          prev.map((m) => (m.id === tempId ? data.message : m))
        );
        lastDmAt.current = data.message.createdAt;
      }
    } catch {
      setDmMessages((prev) => prev.filter((m) => m.id !== tempId));
      setDmText(body);
      setError("Network error");
    } finally {
      setSending(false);
    }
  }

  async function saveEdit() {
    if (!editingId || !activeDmId) return;
    const body = editText.trim();
    if (!body) return;
    const res = await fetch(
      `/api/community/dms/${activeDmId}/messages/${editingId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed");
      return;
    }
    setDmMessages((prev) =>
      prev.map((m) => (m.id === data.message.id ? data.message : m))
    );
    setEditingId(null);
    setEditText("");
  }

  async function deleteMsg(id: string) {
    if (!canModerate || !activeDmId) return;
    if (!window.confirm("Delete this message?")) return;
    const res = await fetch(
      `/api/community/dms/${activeDmId}/messages/${id}`,
      { method: "DELETE" }
    );
    if (res.ok) setDmMessages((prev) => prev.filter((m) => m.id !== id));
  }

  const tabs: {
    id: RailMode;
    label: string;
    icon: typeof Hash;
    badge?: number;
  }[] = [
    {
      id: "channels",
      label: "Channels",
      icon: Hash,
      badge: channelUnreadTotal,
    },
    { id: "people", label: "People", icon: Users, badge: dmUnreadTotal },
    { id: "hr", label: "Message HR", icon: Briefcase },
    { id: "dms", label: "Chats", icon: MessageCircle, badge: dmUnreadTotal },
  ];

  if (mode === "channels") {
    return (
      <div className="space-y-3">
        {canModerate && (
          <Link
            href="/dashboard/community/moderation"
            className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 hover:bg-amber-100"
          >
            <span>
              <span className="font-semibold">Message moderation</span>
              <span className="text-amber-800/80"> — view & delete any employee DM</span>
            </span>
            <span className="font-semibold text-amber-800">Open →</span>
          </Link>
        )}
        <ModeTabs mode={mode} setMode={setMode} tabs={tabs} />
        <CommunityWorkspace
          initialChannels={initialChannels}
          canCreate={canCreate}
          currentUserId={currentUserId}
          canModerate={canModerate}
          onUnreadChange={onChannelUnreadChange}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {canModerate && (
        <Link
          href="/dashboard/community/moderation"
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 hover:bg-amber-100"
        >
          <span>
            <span className="font-semibold">Message moderation</span>
            <span className="text-amber-800/80"> — view & delete any employee DM</span>
          </span>
          <span className="font-semibold text-amber-800">Open →</span>
        </Link>
      )}
      <ModeTabs mode={mode} setMode={setMode} tabs={tabs} />

      <div className="flex h-[calc(100vh-10rem)] min-h-[480px] rounded-2xl border border-slate-200/80 bg-[#f4f6f8] overflow-hidden shadow-sm">
        <aside className="w-full sm:w-[300px] shrink-0 flex flex-col border-r border-slate-200/80 bg-[#1e293b] text-slate-100">
          <div className="px-4 pt-4 pb-3 border-b border-white/10">
            <h2 className="text-base font-semibold text-white">
              {mode === "hr"
                ? "Message HR"
                : mode === "dms"
                  ? "Your chats"
                  : "People"}
            </h2>
            {(mode === "people" || mode === "hr") && (
              <div className="relative mt-3">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={peopleQuery}
                  onChange={(e) => setPeopleQuery(e.target.value)}
                  placeholder={
                    mode === "hr" ? "Search HR…" : "Search by name or position…"
                  }
                  className="w-full rounded-lg bg-white/10 border border-white/10 pl-8 pr-3 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/50"
                />
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-2 py-3">
            {mode === "dms" ? (
              conversations.length === 0 ? (
                <p className="px-2 text-xs text-slate-400">
                  No chats yet. Open People and message a colleague.
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {conversations.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDmId(c.id);
                          setActivePeer(c.peer);
                        }}
                        className={cn(
                          "w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                          activeDmId === c.id
                            ? "bg-sky-500/25 text-white"
                            : "text-slate-300 hover:bg-white/10"
                        )}
                      >
                        <Avatar name={c.peer.name} avatar={c.peer.avatar} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              "text-sm truncate",
                              (c.unreadCount || 0) > 0
                                ? "font-semibold text-white"
                                : "font-medium"
                            )}
                          >
                            {c.peer.name}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {c.lastMessage?.body || c.peer.position}
                          </p>
                        </div>
                        {(c.unreadCount || 0) > 0 && (
                          <span className="shrink-0 min-w-[1.125rem] h-[1.125rem] px-1 rounded-full bg-sky-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                            {c.unreadCount! > 9 ? "9+" : c.unreadCount}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )
            ) : peopleLoading ? (
              <p className="px-2 text-xs text-slate-400">Loading…</p>
            ) : people.length === 0 ? (
              <p className="px-2 text-xs text-slate-400">
                {mode === "hr"
                  ? "No HR users found. Ask Admin to add an HR Manager."
                  : "No people match your search."}
              </p>
            ) : (
              <ul className="space-y-0.5">
                {people.map((p) => (
                  <li key={p.userId}>
                    <button
                      type="button"
                      onClick={() => void openDmWith(p)}
                      className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                    >
                      <Avatar name={p.name} avatar={p.avatar} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{p.name}</p>
                        <p className="text-[11px] text-slate-400 truncate flex items-center gap-1">
                          <UserRound className="h-3 w-3 shrink-0" />
                          {p.position}
                          {p.department ? ` · ${p.department}` : ""}
                        </p>
                      </div>
                      <MessageCircle className="h-3.5 w-3.5 shrink-0 opacity-60" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        <section className="flex-1 flex flex-col min-w-0 bg-[#fafbfc]">
          {!activeDmId || !activePeer ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
              <div className="w-14 h-14 rounded-2xl bg-slate-200/80 flex items-center justify-center mb-4">
                <MessageCircle className="h-7 w-7 text-slate-500" />
              </div>
              <h2 className="text-lg font-semibold text-slate-800">
                Private messages
              </h2>
              <p className="text-sm text-slate-500 mt-1 max-w-sm">
                Pick a person from the left to start a 1:1 conversation.
              </p>
            </div>
          ) : (
            <>
              <header className="shrink-0 px-4 py-3 border-b border-slate-200 bg-white/90 flex items-center gap-3">
                <Avatar name={activePeer.name} avatar={activePeer.avatar} />
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-slate-900 truncate">
                    {activePeer.name}
                  </h2>
                  <p className="text-xs text-slate-500 truncate">
                    {activePeer.position}
                    {activePeer.department ? ` · ${activePeer.department}` : ""}
                  </p>
                </div>
              </header>

              <div
                className="flex-1 overflow-y-auto px-4 py-4 space-y-3"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 1px 1px, rgba(148,163,184,0.18) 1px, transparent 0)",
                  backgroundSize: "18px 18px",
                }}
              >
                {dmMessages.length === 0 ? (
                  <p className="text-center text-sm text-slate-500 py-12">
                    Say hello to {activePeer.name.split(" ")[0]}.
                  </p>
                ) : (
                  dmMessages.map((m) => {
                    const mine = m.authorId === currentUserId;
                    const editable =
                      mine &&
                      nowTick - +new Date(m.createdAt) <= EDIT_WINDOW_MS;
                    const editing = editingId === m.id;
                    return (
                      <div
                        key={m.id}
                        className={cn(
                          "flex gap-2 group",
                          mine ? "justify-end" : "justify-start"
                        )}
                      >
                        {!mine && (
                          <Avatar
                            name={activePeer.name}
                            avatar={activePeer.avatar}
                            size="sm"
                          />
                        )}
                        <div
                          className={cn(
                            "max-w-[78%] rounded-2xl px-3.5 py-2 text-sm shadow-sm",
                            mine
                              ? "bg-sky-600 text-white rounded-br-md"
                              : "bg-white border border-slate-200 text-slate-800 rounded-bl-md"
                          )}
                        >
                          {editing ? (
                            <div className="space-y-2 min-w-[180px]">
                              <textarea
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
                                rows={3}
                                className="w-full resize-none rounded-lg px-2 py-1.5 text-sm border bg-white text-slate-900"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => void saveEdit()}
                                  className="text-xs font-medium px-2 py-1 rounded-md bg-white text-sky-700"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="text-xs px-2 py-1 text-sky-100"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="whitespace-pre-wrap break-words">
                              {m.body}
                            </p>
                          )}
                          <div
                            className={cn(
                              "mt-1 text-[10px] flex items-center gap-2",
                              mine
                                ? "text-sky-100 justify-end"
                                : "text-slate-400"
                            )}
                          >
                            <span>{formatTime(m.createdAt)}</span>
                            {!editing && (editable || canModerate) && (
                              <span className="inline-flex gap-1 opacity-70 group-hover:opacity-100">
                                {editable && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingId(m.id);
                                      setEditText(m.body);
                                    }}
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </button>
                                )}
                                {canModerate && (
                                  <button
                                    type="button"
                                    onClick={() => void deleteMsg(m.id)}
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
                    void sendDm();
                  }}
                >
                  <textarea
                    value={dmText}
                    onChange={(e) => setDmText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void sendDm();
                      }
                    }}
                    rows={2}
                    maxLength={2000}
                    placeholder={`Message ${activePeer.name}…`}
                    className="flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/35"
                  />
                  <button
                    type="submit"
                    disabled={sending || !dmText.trim()}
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
      </div>
    </div>
  );
}

function ModeTabs({
  mode,
  setMode,
  tabs,
}: {
  mode: RailMode;
  setMode: (m: RailMode) => void;
  tabs: {
    id: RailMode;
    label: string;
    icon: typeof Hash;
    badge?: number;
  }[];
}) {
  return (
    <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200 w-fit">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => setMode(t.id)}
          className={cn(
            "relative inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors",
            mode === t.id
              ? "bg-white text-sky-800 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          )}
        >
          <span className="relative inline-flex">
            <t.icon className="h-3.5 w-3.5" />
            {(t.badge || 0) > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[0.9rem] h-[0.9rem] px-0.5 rounded-full bg-sky-500 text-white text-[9px] font-bold flex items-center justify-center leading-none ring-2 ring-slate-100">
                {t.badge! > 9 ? "9+" : t.badge}
              </span>
            )}
          </span>
          {t.label}
        </button>
      ))}
    </div>
  );
}
