import { retrieveLandingChunks } from "@/lib/landing-chat/retriever";
import { getOpenAI, openaiModel } from "@/lib/landing-chat/openai";

export const runtime = "nodejs";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 30;
const hits = new Map<string, { count: number; resetAt: number }>();

const HR_ACTION =
  /\b(mark\s+(absent|present|attendance)|absent\s+kar|approve\s+leave|run\s+payroll|change\s+salary|performance\s+review\s+(start|kar)|delete\s+employee)\b/i;

const SMALL_TALK =
  /^(hi+|h+e+l+o+|hey+|yo|salam|salaam|assalamu?\s*alaikum|good\s+(morning|afternoon|evening)|how\s+are\s+you(?:\s+doing)?|how'?s\s+it\s+going|what'?s\s+up|sup|thanks?(?:\s+you)?|thx|ty|ok(?:ay)?|bye|goodbye|see\s+you|nice\s+to\s+meet\s+you)[\s!.?,]*$/i;

const CHAT_PROMPT = `You are EmpHCM's website chat, talking like a normal person.

For greetings and small talk:
- Reply in ONE short line only. Casual and warm.
- Do not repeat words or sentences.
- Do not paste FAQs or page copy.
- Do NOT mention Pricing, Demo, Contact, chips, or what you can help with. The UI already has those buttons.

Examples:
User: hi
Assistant: Hey There! Great To Meet You.

User: hello
Assistant: Hey There! Great To Meet You.

User: how are you
Assistant: I'm Doing Well, Thanks For Asking.`

const RAG_PROMPT = `You are EmpHCM's public website assistant.

- Answer only the user's last question in 2–3 short sentences.
- Use CONTEXT for facts (prices, emails, features). Never invent them.
- No FAQ headings, no "Open Page:", no document dump.
- No dashboard actions. If they ask to mark attendance or run payroll, tell them to sign in.`;

function clientIp(req: Request) {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

function rateLimited(ip: string) {
  const now = Date.now();
  const row = hits.get(ip);
  if (!row || now > row.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  row.count += 1;
  return row.count > MAX_HITS;
}

function streamResponse(run: (push: (chunk: string) => void) => Promise<void>) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const push = (chunk: string) =>
        controller.enqueue(encoder.encode(chunk));
      try {
        await run(push);
      } catch (err) {
        console.error("[chat/landing]", err);
        if (controller.desiredSize !== null) {
          push("Could Not Load An Answer. Please Try Contact Instead.");
        }
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

async function streamOnce(
  openai: NonNullable<ReturnType<typeof getOpenAI>>,
  system: string,
  contextMsg: string | null,
  history: { role: "user" | "assistant"; content: string }[],
  userMessage: string,
  push: (chunk: string) => void
) {
  const messages = [
    { role: "system" as const, content: system },
    ...(contextMsg
      ? [{ role: "system" as const, content: contextMsg }]
      : []),
    ...history,
    { role: "user" as const, content: userMessage },
  ];

  let pushed = 0;
  try {
    const completion = await openai.chat.completions.create({
      model: openaiModel(),
      stream: true,
      messages,
    });
    for await (const part of completion) {
      const token = part.choices[0]?.delta?.content;
      if (token) {
        pushed += 1;
        push(token);
      }
    }
    if (pushed > 0) return;
  } catch (err) {
    console.warn("[chat/landing] chat.completions failed", err);
    if (pushed > 0) return;
  }

  const streamed = await openai.responses.create({
    model: openaiModel(),
    stream: true,
    instructions: contextMsg ? `${system}\n\n${contextMsg}` : system,
    input: [...history, { role: "user" as const, content: userMessage }],
  });
  for await (const event of streamed) {
    const e = event as { type?: string; delta?: string };
    if (e.type === "response.output_text.delta" && e.delta) {
      push(e.delta);
    }
  }
}

export async function POST(req: Request) {
  if (rateLimited(clientIp(req))) {
    return Response.json(
      { error: "Please Wait A Moment And Try Again." },
      { status: 429 }
    );
  }

  let body: {
    message?: unknown;
    history?: { role?: unknown; text?: unknown }[];
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: "Please Type A Question." }, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (message.length < 1) {
    return Response.json({ error: "Please Type A Question." }, { status: 400 });
  }
  if (message.length > 500) {
    return Response.json(
      { error: "Please Keep Your Question Shorter." },
      { status: 400 }
    );
  }

  const openai = getOpenAI();
  if (!openai) {
    return Response.json(
      { error: "Assistant Is Unavailable. Please Use Contact." },
      { status: 503 }
    );
  }

  if (HR_ACTION.test(message)) {
    return streamResponse(async (push) => {
      push(
        "This Chat Helps With Product, Pricing, And Demo Only. Sign In To The Dashboard For Attendance, Leave, Or Payroll."
      );
    });
  }

  const history = (body.history ?? [])
    .filter(
      (h) =>
        (h.role === "user" || h.role === "bot") &&
        typeof h.text === "string" &&
        h.text.trim()
    )
    .slice(-6)
    .map((h) => ({
      role: (h.role === "bot" ? "assistant" : "user") as "assistant" | "user",
      content: String(h.text).slice(0, 400),
    }));

  const smallTalk = SMALL_TALK.test(message);

  return streamResponse(async (push) => {
    if (smallTalk) {
      await streamOnce(openai, CHAT_PROMPT, null, history, message, push);
      return;
    }

    const chunks = await retrieveLandingChunks(message);
    const context = chunks
      .map((c) => `### ${c.title}\n${c.body}`)
      .join("\n\n")
      .slice(0, 3500);
    const contextMsg = context
      ? `CONTEXT (use only if relevant):\n${context}`
      : "CONTEXT: (none). If this is not about EmpHCM, reply in 2 short sentences and offer Pricing, Demo, or Contact.";

    await streamOnce(openai, RAG_PROMPT, contextMsg, history, message, push);
  });
}
