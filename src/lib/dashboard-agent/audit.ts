import { db } from "@/lib/db";
import type { AgentContext } from "./types";

export async function logAgentAction(opts: {
  ctx: AgentContext;
  tool: string;
  args: Record<string, unknown>;
  result: string;
  confirmed: boolean;
}) {
  try {
    await db.agentActionLog.create({
      data: {
        userId: opts.ctx.userId,
        companyId: opts.ctx.companyId,
        role: opts.ctx.role,
        graph: opts.ctx.graphKind,
        tool: opts.tool,
        argsJson: JSON.stringify(opts.args).slice(0, 2000),
        resultJson: opts.result.slice(0, 2000),
        confirmed: opts.confirmed,
      },
    });
  } catch (err) {
    console.error("[dashboard-agent] audit failed", err);
  }
}
