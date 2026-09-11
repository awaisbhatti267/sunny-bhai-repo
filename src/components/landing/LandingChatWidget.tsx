"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";

type ChatMsg = { role: "user" | "bot"; text: string };

const STARTERS = [
  { label: "Pricing", message: "What Are The Pricing Plans?" },
  { label: "Book Demo", message: "How Do I Book A Demo?" },
  { label: "Contact", message: "How Can I Contact EmpHCM?" },
];

/** Plain text stream; also unwrap leftover SSE `data: {"d":...}` frames. */
function unwrapStreamChunk(chunk: string) {
  if (!chunk.includes("data:")) return chunk;
  let out = "";
  for (const block of chunk.split("\n\n")) {
    const line = block.replace(/^data:\s*/, "").trim();
    if (!line || line === "[DONE]") continue;
    try {
      const payload = JSON.parse(line) as { d?: string; error?: string };
      if (payload.error) throw new Error(payload.error);
      if (payload.d) out += payload.d;
    } catch (e) {
      if (e instanceof SyntaxError) continue;
      throw e;
    }
  }
  return out;
}

export function LandingChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "bot",
      text: "Hi — I Can Help With EmpHCM Product, Pricing, Demo, And Contact.",
    },
  ]);
  const scroller = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busyRef.current) return;
    busyRef.current = true;
    setInput("");
    const history = messages.slice(-6).map((m) => ({
      role: m.role,
      text: m.text,
    }));
    setMessages((m) => [...m, { role: "user", text: q }, { role: "bot", text: "" }]);
    setBusy(true);
    let assembled = "";
    try {
      const res = await fetch("/api/chat/landing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q, history }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(json.error || "Could Not Load An Answer.");
      }
      if (!res.body) throw new Error("Could Not Load An Answer.");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        if (!chunk) continue;
        const token = unwrapStreamChunk(chunk);
        if (!token) continue;
        assembled += token;
        const snapshot = assembled;
        setMessages((m) => {
          const next = [...m];
          const last = next[next.length - 1];
          if (last?.role === "bot") last.text = snapshot;
          return next;
        });
      }
    } catch (e) {
      setMessages((m) => {
        const next = [...m];
        const last = next[next.length - 1];
        const err =
          e instanceof Error
            ? e.message
            : "Could Not Load An Answer. Please Use Contact.";
        if (last?.role === "bot") last.text = last.text || err;
        else next.push({ role: "bot", text: err });
        return next;
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(input);
  }

  const last = messages[messages.length - 1];
  const waiting = busy && last?.role === "bot" && !last.text;

  return (
    <div className="normal-case pointer-events-none fixed right-4 bottom-4 z-[60] sm:right-6 sm:bottom-6">
      {open && (
        <div className="pointer-events-auto mb-3 flex h-[min(520px,70vh)] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-[#FFE9EB] bg-white shadow-[0_12px_40px_rgba(22,22,22,0.16)]">
          <div className="flex items-center justify-between bg-[#D10056] px-4 py-3 text-white">
            <div>
              <p
                className="text-[15px] font-semibold leading-5"
                style={{
                  fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif",
                }}
              >
                EmpHCM Assistant
              </p>
              <p className="text-[11px] text-white/80">Product · Pricing · Demo</p>
            </div>
            <button
              type="button"
              aria-label="Close chat"
              className="rounded-full p-1.5 hover:bg-white/15"
              onClick={() => setOpen(false)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            ref={scroller}
            className="flex flex-1 flex-col gap-3 overflow-y-auto bg-[#FFF8FA] p-3"
          >
            {messages.map((msg, i) => (
              <div
                key={`${msg.role}-${i}`}
                className={`max-w-[90%] rounded-2xl px-3 py-2 text-[13px] leading-5 whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "ml-auto bg-[#3471F7] text-white"
                    : "bg-white text-[#161616] shadow-sm"
                }`}
                style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
              >
                {msg.text ||
                  (waiting && i === messages.length - 1 ? (
                    <span className="text-[#808080]">Typing…</span>
                  ) : (
                    ""
                  ))}
              </div>
            ))}
          </div>

          <div className="border-t border-[#FFE9EB] bg-white p-3">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {STARTERS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  className="rounded-full border border-[#FFE9EB] px-2.5 py-1 text-[11px] font-semibold text-[#D10056] hover:bg-[#FFF1F7]"
                  onClick={() => void ask(s.message)}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <form onSubmit={onSubmit} className="flex items-center gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask About EmpHCM…"
                className="h-10 min-w-0 flex-1 rounded-full border border-[#FFE9EB] px-3 text-[13px] text-[#161616] outline-none placeholder:text-[#B8B8B8] focus:border-[#D10056]"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#D10056] text-white disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      <button
        type="button"
        aria-label={open ? "Close EmpHCM assistant" : "Open EmpHCM assistant"}
        className="pointer-events-auto ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#D10056] text-white shadow-lg shadow-[#D10056]/30 hover:opacity-90"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>
    </div>
  );
}
