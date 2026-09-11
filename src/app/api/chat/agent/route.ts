import { requireTenant } from "@/lib/api-auth";
import { graphKindForRole } from "@/lib/dashboard-agent/roles";
import { runAgentTurn, runConfirmedTool } from "@/lib/dashboard-agent/run";
import type { AgentConfirm } from "@/lib/dashboard-agent/types";

export const runtime = "nodejs";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 40;
const hits = new Map<string, { count: number; resetAt: number }>();

function rateLimited(userId: string) {
  const now = Date.now();
  const row = hits.get(userId);
  if (!row || now > row.resetAt) {
    hits.set(userId, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  row.count += 1;
  return row.count > MAX_HITS;
}

function ndjsonStream(
  run: (push: (obj: Record<string, unknown>) => void) => Promise<void>
) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const push = (obj: Record<string, unknown>) =>
        controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      try {
        await run(push);
      } catch (err) {
        console.error("[chat/agent]", err);
        if (controller.desiredSize !== null) {
          push({ t: "d", d: "Something went wrong. Try again." });
        }
      } finally {
        push({ t: "done" });
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  if (rateLimited(tenant.userId)) {
    return Response.json(
      { error: "Please wait a moment and try again." },
      { status: 429 }
    );
  }

  let body: {
    message?: unknown;
    history?: unknown;
    confirm?: { tool?: unknown; args?: unknown };
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: "Please type a question." }, { status: 400 });
  }

  const ctx = {
    userId: tenant.userId,
    companyId: tenant.companyId,
    role: tenant.role,
    graphKind: graphKindForRole(tenant.role),
  };

  const confirmTool =
    typeof body.confirm?.tool === "string" ? body.confirm.tool : "";
  if (confirmTool) {
    const args =
      body.confirm?.args && typeof body.confirm.args === "object"
        ? (body.confirm.args as Record<string, unknown>)
        : {};
    return ndjsonStream(async (push) => {
      const result = await runConfirmedTool({ ctx, tool: confirmTool, args });
      push({ t: "d", d: result.text });
    });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (message.length < 1) {
    return Response.json({ error: "Please type a question." }, { status: 400 });
  }
  if (message.length > 500) {
    return Response.json(
      { error: "Please keep your question shorter." },
      { status: 400 }
    );
  }

  const history = Array.isArray(body.history)
    ? body.history
        .map((row) => {
          if (!row || typeof row !== "object") return null;
          const r = row as { role?: unknown; content?: unknown };
          const role = r.role === "user" || r.role === "assistant" ? r.role : null;
          const content = typeof r.content === "string" ? r.content.trim() : "";
          if (!role || !content) return null;
          return { role, content: content.slice(0, 800) };
        })
        .filter((row): row is { role: "user" | "assistant"; content: string } => !!row)
        .slice(-10)
    : [];

  return ndjsonStream(async (push) => {
    const result = await runAgentTurn({ ctx, message, history });
    push({ t: "d", d: result.text });
    if (result.confirm) {
      const c: AgentConfirm = result.confirm;
      push({ t: "confirm", tool: c.tool, args: c.args, preview: c.preview });
    }
  });
}
