"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import { graphKindForRole, graphLabel } from "@/lib/dashboard-agent/roles";

type ConfirmPayload = {
  tool: string;
  args: Record<string, unknown>;
  preview: string;
};

type ChatMsg = {
  role: "user" | "bot";
  text: string;
  confirm?: ConfirmPayload | null;
};

const CHIPS: Record<string, { label: string; message: string }[]> = {
  employee: [
    { label: "Check in", message: "Check in now." },
    { label: "Check out", message: "Check out now." },
    { label: "Today", message: "What's my attendance today?" },
    { label: "My leave", message: "What's my leave balance?" },
    { label: "Apply leave", message: "I want leave from 14 Sep 2026 to 16 Sep 2026." },
    { label: "Fix punch", message: "I have an attendance issue, please submit a missed punch request." },
    { label: "Earnings", message: "Show my earnings and latest payslip." },
    { label: "My tasks", message: "What tasks are assigned to me?" },
    { label: "My requests", message: "What requests of mine are still pending?" },
    { label: "Payslip", message: "Request official payslips for a bank loan." },
    { label: "Enroll", message: "Enroll me in an open training course." },
    { label: "Messages", message: "Do I have new community messages or notifications?" },
    { label: "Send msg", message: "I want to message someone in Community." },
    { label: "Group msg", message: "Post in general: please submit timesheets today." },
  ],
  hr: [
    { label: "Absent today", message: "Who is absent today?" },
    { label: "Pending inbox", message: "What's pending?" },
    { label: "Payroll status", message: "Payroll status this month." },
    { label: "Open jobs", message: "Open jobs and applicants." },
    { label: "Device punches", message: "Any unmatched biometric punches today?" },
    { label: "Tasks I assigned", message: "Tasks I assigned." },
  ],
  admin: [
    { label: "Absent today", message: "Who is absent today?" },
    { label: "Pending inbox", message: "What's pending?" },
    { label: "Pending leaves", message: "Show pending leave requests." },
  ],
};

function historyFrom(messages: ChatMsg[]) {
  return messages
    .filter((m) => m.text.trim())
    .slice(-10)
    .map((m) => ({
      role: m.role === "user" ? ("user" as const) : ("assistant" as const),
      content: m.text.slice(0, 800),
    }));
}

function parseNdjson(buffer: string, onEvent: (obj: Record<string, unknown>) => void) {
  const parts = buffer.split("\n");
  const rest = parts.pop() ?? "";
  for (const line of parts) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      onEvent(JSON.parse(trimmed) as Record<string, unknown>);
    } catch {
      /* ignore partial */
    }
  }
  return rest;
}

export function DashboardChatWidget({ role }: { role: string }) {
  const kind = graphKindForRole(role);
  const chips = CHIPS[kind] ?? CHIPS.employee;
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "bot",
      text: `Hi — I'm the EmpHCM ${graphLabel(kind)} assistant. Ask about the work you can do in the dashboard.`,
    },
  ]);
  const scroller = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);

  const subtitle = useMemo(() => {
    if (kind === "admin") return "Admin · company";
    if (kind === "hr") return "HR · people ops";
    return "Employee · your data";
  }, [kind]);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  async function send(body: Record<string, unknown>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    let assembled = "";
    try {
      const res = await fetch("/api/chat/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(json.error || "Could not load an answer.");
      }
      if (!res.body) throw new Error("Could not load an answer.");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let leftover = "";
      let confirm: ConfirmPayload | null = null;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        leftover += decoder.decode(value, { stream: true });
        leftover = parseNdjson(leftover, (obj) => {
          if (obj.t === "d" && typeof obj.d === "string") {
            assembled += obj.d;
            const snapshot = assembled;
            setMessages((m) => {
              const next = [...m];
              const last = next[next.length - 1];
              if (last?.role === "bot") last.text = snapshot;
              return next;
            });
          }
          if (obj.t === "confirm" && typeof obj.tool === "string") {
            confirm = {
              tool: obj.tool,
              args: (obj.args as Record<string, unknown>) ?? {},
              preview: String(obj.preview ?? ""),
            };
          }
        });
      }
      if (confirm) {
        const c = confirm;
        setMessages((m) => {
          const next = [...m];
          const last = next[next.length - 1];
          if (last?.role === "bot") last.confirm = c;
          return next;
        });
      }
    } catch (e) {
      setMessages((m) => {
        const next = [...m];
        const last = next[next.length - 1];
        const err =
          e instanceof Error ? e.message : "Could not load an answer.";
        if (last?.role === "bot") last.text = last.text || err;
        else next.push({ role: "bot", text: err });
        return next;
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busyRef.current) return;
    setInput("");
    setMessages((m) => [
      ...m,
      { role: "user", text: q },
      { role: "bot", text: "" },
    ]);
    await send({ message: q, history: historyFrom(messages) });
  }

  async function confirmAction(payload: ConfirmPayload, index: number) {
    setMessages((m) => {
      const next = [...m];
      if (next[index]?.role === "bot") next[index] = { ...next[index], confirm: null };
      next.push({ role: "bot", text: "" });
      return next;
    });
    await send({ confirm: { tool: payload.tool, args: payload.args } });
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(input);
  }

  const last = messages[messages.length - 1];
  const waiting = busy && last?.role === "bot" && !last.text;

  return (
    <div className="normal-case pointer-events-none fixed right-4 bottom-4 z-40 sm:right-6 sm:bottom-6 print:hidden">
      {open && (
        <div className="pointer-events-auto mb-3 flex h-[min(520px,70vh)] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center justify-between bg-[#D10056] px-4 py-3 text-white">
            <div>
              <p className="text-[15px] font-semibold leading-5">EmpHCM Agent</p>
              <p className="text-[11px] text-white/80">{subtitle}</p>
            </div>
            <button
              type="button"
              aria-label="Close assistant"
              className="rounded-full p-1.5 hover:bg-white/15"
              onClick={() => setOpen(false)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            ref={scroller}
            className="flex flex-1 flex-col gap-3 overflow-y-auto bg-slate-50 p-3"
          >
            {messages.map((msg, i) => (
              <div
                key={`${msg.role}-${i}`}
                className={`max-w-[90%] rounded-2xl px-3 py-2 text-[13px] leading-5 whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "ml-auto bg-[#3471F7] text-white"
                    : "bg-white text-slate-800 shadow-sm"
                }`}
              >
                {msg.text ||
                  (waiting && i === messages.length - 1 ? (
                    <span className="text-slate-400">Typing…</span>
                  ) : (
                    ""
                  ))}
                {msg.confirm && (
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void confirmAction(msg.confirm!, i)}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setMessages((m) => {
                          const next = [...m];
                          if (next[i]?.role === "bot") next[i] = { ...next[i], confirm: null };
                          return next;
                        })
                      }
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="border-t border-slate-200 bg-white p-3">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {chips.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  className="rounded-full border border-rose-100 px-2.5 py-1 text-[11px] font-semibold text-[#D10056] hover:bg-rose-50"
                  onClick={() => {
                    if (s.message.endsWith(" ")) {
                      setInput(s.message);
                      return;
                    }
                    void ask(s.message);
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <form onSubmit={onSubmit} className="flex items-center gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask EmpHCM…"
                className="h-10 min-w-0 flex-1 rounded-full border border-slate-200 px-3 text-[13px] text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#D10056]"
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
        aria-label={open ? "Close EmpHCM agent" : "Open EmpHCM agent"}
        className="pointer-events-auto ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#D10056] text-white shadow-md hover:opacity-90"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>
    </div>
  );
}
