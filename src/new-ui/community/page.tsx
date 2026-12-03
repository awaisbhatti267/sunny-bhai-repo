"use client";

import { useEffect, useState, useRef } from "react";
import { Users, Send, Plus, Smile, Search } from "lucide-react";

type Channel = {
  id: string;
  name: string;
  memberCount: number;
  joined: boolean;
  unreadCount: number;
};

type Message = {
  id: string;
  content: string;
  createdAt: string;
  sender: { id: string; name: string; image?: string | null };
  isMine: boolean;
};

type Person = {
  id: string;
  name: string;
  image?: string | null;
  position?: string;
};

function Avatar({ name, src, size = "8" }: { name: string; src?: string | null; size?: string }) {
  const initials = name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  if (src) return <img src={src} alt={name} className={`w-${size} h-${size} rounded-full object-cover shrink-0`} />;
  return (
    <div className={`w-${size} h-${size} rounded-full bg-[#FFB900] flex items-center justify-center text-white text-xs font-bold shrink-0`}>
      {initials}
    </div>
  );
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

export default function NewCommunityPage() {
  const [activeTab, setActiveTab] = useState<"channels" | "chat" | "hr">("channels");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeChannel, setActiveChannel] = useState<Channel | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sending, setSending] = useState(false);
  const [currentUserId, setCurrentUserId] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [activePerson, setActivePerson] = useState<Person | null>(null);
  const [dmInput, setDmInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/community/channels")
      .then((r) => r.json())
      .then((d) => {
        const list = d.channels ?? [];
        setChannels(list);
        setCurrentUserId(d.currentUserId ?? "");
        const first = list.find((c: Channel) => c.joined);
        if (first) setActiveChannel(first);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (activeTab !== "chat") return;
    fetch("/api/community/people")
      .then((r) => r.json())
      .then((d) => setPeople(d.people ?? []))
      .catch(() => {});
  }, [activeTab]);

  useEffect(() => {
    if (!activeChannel) return;
    setMessages([]);
    fetch(`/api/community/channels/${activeChannel.id}/messages`)
      .then((r) => r.json())
      .then((d) => {
        const msgs = (d.messages ?? []).map((m: Message) => ({
          ...m,
          isMine: m.sender.id === currentUserId,
        }));
        setMessages(msgs);
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
      })
      .catch(() => {});
  }, [activeChannel, currentUserId]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || !activeChannel || sending) return;
    setSending(true);
    const text = input.trim();
    setInput("");
    try {
      const res = await fetch(`/api/community/channels/${activeChannel.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
      });
      const d = await res.json();
      if (d.message) {
        setMessages((prev) => [...prev, { ...d.message, isMine: true }]);
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
      }
    } catch { /* ignore */ }
    finally { setSending(false); }
  }

  async function leaveChannel(channelId: string) {
    await fetch(`/api/community/channels/${channelId}/leave`, { method: "POST" });
    setChannels((prev) => prev.map((c) => c.id === channelId ? { ...c, joined: false } : c));
    setActiveChannel(null);
  }

  async function joinChannel(channel: Channel) {
    await fetch(`/api/community/channels/${channel.id}/join`, { method: "POST" });
    setChannels((prev) => prev.map((c) => c.id === channel.id ? { ...c, joined: true } : c));
    setActiveChannel({ ...channel, joined: true });
  }

  const filteredChannels = channels.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const joined = filteredChannels.filter((c) => c.joined);
  const discover = filteredChannels.filter((c) => !c.joined);

  return (
    <div className="flex h-[calc(100vh-56px)] -m-4 lg:-m-6 overflow-hidden">

      {/* ── Left panel ── */}
      <div className="w-72 shrink-0 bg-white border-r border-gray-100 flex flex-col">
        <div className="px-4 py-4 border-b border-gray-100">
          <h1 className="text-lg font-bold text-gray-900">Community Group</h1>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100">
          {(["channels", "chat", "hr"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2.5 text-xs font-medium transition-colors ${
                activeTab === tab
                  ? "text-[#FFB900] border-b-2 border-[#FFB900]"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {tab === "hr" ? "Message HR" : tab === "chat" ? "Chat" : "Channels"}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="px-3 py-2.5 border-b border-gray-100">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search channels..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#FFB900]"
            />
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto py-2">
          {activeTab === "chat" ? (
            <div key="people-list">
              {people.filter((p) => p.id !== currentUserId).map((person) => (
                <button
                  key={person.id}
                  onClick={() => setActivePerson(person)}
                  className={`w-full flex items-center gap-3 px-4 py-3 transition-colors ${
                    activePerson?.id === person.id ? "bg-[#FFF8E1]" : "hover:bg-gray-50"
                  }`}
                >
                  <Avatar name={person.name} src={person.image} size="9" />
                  <div className="text-left min-w-0">
                    <p className={`text-sm font-medium truncate ${activePerson?.id === person.id ? "text-[#FFB900]" : "text-gray-800"}`}>
                      {person.name}
                    </p>
                    {person.position && <p className="text-xs text-gray-400 truncate">{person.position}</p>}
                  </div>
                </button>
              ))}
              {people.length === 0 && <p className="text-xs text-gray-400 text-center py-6">No people found</p>}
            </div>
          ) : (
            <div key="channels-list">
              {joined.length > 0 && (
                <div className="mb-2">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-4 mb-1">Joined</p>
                  {joined.map((ch) => (
                    <button
                      key={ch.id}
                      onClick={() => setActiveChannel(ch)}
                      className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors ${
                        activeChannel?.id === ch.id
                          ? "bg-[#FFF8E1] text-[#FFB900] font-semibold"
                          : "text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      <Users className="w-4 h-4 shrink-0 text-gray-400" />
                      <span className="flex-1 text-left truncate capitalize">{ch.name}</span>
                      <span className="text-xs text-gray-400">{ch.memberCount}</span>
                    </button>
                  ))}
                </div>
              )}
              {discover.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-4 mb-1 mt-2">Discover</p>
                  {discover.map((ch) => (
                    <div key={ch.id} className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-gray-50">
                      <Users className="w-4 h-4 shrink-0 text-gray-400" />
                      <span className="flex-1 text-sm text-gray-700 capitalize truncate">{ch.name}</span>
                      <button onClick={() => joinChannel(ch)} className="text-xs text-[#D10056] font-semibold hover:underline">
                        Join
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {channels.length === 0 && <p className="text-xs text-gray-400 text-center py-6">No channels</p>}
            </div>
          )}
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="flex-1 flex flex-col bg-white">
        {activeTab === "chat" && activePerson ? (
          <>
            <div className="flex items-center justify-between px-6 py-3 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <Avatar name={activePerson.name} src={activePerson.image} size="9" />
                <div>
                  <h2 className="text-base font-semibold text-gray-900">{activePerson.name}</h2>
                  <p className="text-xs text-green-500">Online</p>
                </div>
              </div>
              <button className="text-xs text-gray-500 border border-gray-200 rounded-lg px-3 py-1.5 hover:bg-gray-50">
                Channel Leave
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-4">
              <div className="flex items-center justify-center my-3">
                <span className="text-xs text-gray-400 bg-gray-100 px-3 py-1 rounded-full">Today</span>
              </div>
              <p className="text-sm text-gray-400 text-center py-4">Start a conversation with {activePerson.name}</p>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); setDmInput(""); }} className="px-4 py-3 border-t border-gray-100 flex items-center gap-3">
              <button type="button" className="text-gray-400 hover:text-gray-600 p-1"><Plus className="w-5 h-5" /></button>
              <input type="text" value={dmInput} onChange={(e) => setDmInput(e.target.value)} placeholder="Type a message"
                className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-[#FFB900]" />
              <button type="button" className="text-gray-400 p-1"><Smile className="w-5 h-5" /></button>
              <button type="submit" disabled={!dmInput.trim()} className="text-[#FFB900] disabled:opacity-40 p-1"><Send className="w-5 h-5" /></button>
            </form>
          </>
        ) : activeTab === "channels" && activeChannel ? (
          <>
            <div className="flex items-center justify-between px-6 py-3 border-b border-gray-100">
              <div>
                <h2 className="text-base font-semibold text-gray-900 capitalize">{activeChannel.name}</h2>
                <p className="text-xs text-gray-400">{activeChannel.memberCount} peoples</p>
              </div>
              <button onClick={() => leaveChannel(activeChannel.id)} className="text-xs text-gray-500 border border-gray-200 rounded-lg px-3 py-1.5 hover:bg-gray-50">
                Channel Leave
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {messages.length === 0 && <p className="text-sm text-gray-400 text-center py-8">No messages yet.</p>}
              {messages.map((msg, i) => {
                const showDate = i === 0 || new Date(messages[i - 1].createdAt).toDateString() !== new Date(msg.createdAt).toDateString();
                return (
                  <div key={msg.id}>
                    {showDate && (
                      <div className="flex items-center justify-center my-3">
                        <span className="text-xs text-gray-400 bg-gray-100 px-3 py-1 rounded-full">
                          {new Date(msg.createdAt).toDateString() === new Date().toDateString() ? "Today" : new Date(msg.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    )}
                    {msg.isMine ? (
                      <div className="flex justify-end items-end gap-2">
                        <div className="max-w-xs">
                          <div className="bg-[#FFB900] text-white text-sm px-4 py-2.5 rounded-2xl rounded-br-sm">{msg.content}</div>
                          <p className="text-[10px] text-gray-400 text-right mt-1">{fmtTime(msg.createdAt)} ✓✓</p>
                        </div>
                        <Avatar name={msg.sender.name} src={msg.sender.image} size="8" />
                      </div>
                    ) : (
                      <div className="flex items-end gap-2">
                        <Avatar name={msg.sender.name} src={msg.sender.image} size="8" />
                        <div className="max-w-xs">
                          <div className="bg-gray-100 text-gray-800 text-sm px-4 py-2.5 rounded-2xl rounded-bl-sm">{msg.content}</div>
                          <p className="text-[10px] text-gray-400 mt-1">{fmtTime(msg.createdAt)}</p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>
            <form onSubmit={sendMessage} className="px-4 py-3 border-t border-gray-100 flex items-center gap-3">
              <button type="button" className="text-gray-400 hover:text-gray-600 p-1"><Plus className="w-5 h-5" /></button>
              <input type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type a message"
                className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-[#FFB900]" />
              <button type="button" className="text-gray-400 p-1"><Smile className="w-5 h-5" /></button>
              <button type="submit" disabled={!input.trim() || sending} className="text-[#FFB900] disabled:opacity-40 p-1"><Send className="w-5 h-5" /></button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
            <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
              <Plus className="w-6 h-6 text-gray-400" />
            </div>
            <h3 className="text-base font-semibold text-gray-800 mb-1">Pick a channel</h3>
            <p className="text-sm text-gray-400 max-w-xs">
              Join a department or custom <span className="text-[#FFB900]">channel</span> from the left, then start the conversation.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
