import type { AgentConfirm, AgentContext } from "./types";
import { WRITE_TOOLS } from "./types";
import { getAgentGraph } from "./graph";
import { runAgentTool } from "./tools";
import { logAgentAction } from "./audit";
import { recallChatMemory, rememberChatTurn, type ChatTurn } from "./intent";

export type AgentTurnResult = {
  text: string;
  confirm: AgentConfirm | null;
};

export async function runAgentTurn(opts: {
  ctx: AgentContext;
  message: string;
  history?: ChatTurn[];
}): Promise<AgentTurnResult> {
  const graph = getAgentGraph(opts.ctx.graphKind);
  const history = [
    ...recallChatMemory(opts.ctx.userId),
    ...(opts.history ?? []),
  ].slice(-20);
  const state = await graph.invoke({
    message: opts.message,
    userId: opts.ctx.userId,
    companyId: opts.ctx.companyId,
    role: opts.ctx.role,
    graphKind: opts.ctx.graphKind,
    executeWrite: false,
    historyJson: JSON.stringify(history),
    toolName: "",
    toolArgsJson: "{}",
    reply: "",
    confirmJson: "",
  });

  let confirm: AgentConfirm | null = null;
  if (state.confirmJson) {
    try {
      confirm = JSON.parse(state.confirmJson) as AgentConfirm;
    } catch {
      confirm = null;
    }
  }

  const text = state.reply || "I could not complete that.";
  rememberChatTurn(opts.ctx.userId, opts.message, text);

  await logAgentAction({
    ctx: opts.ctx,
    tool: state.toolName || "chat",
    args: { message: opts.message },
    result: text,
    confirmed: false,
  });

  return { text, confirm };
}

export async function runConfirmedTool(opts: {
  ctx: AgentContext;
  tool: string;
  args: Record<string, unknown>;
}): Promise<AgentTurnResult> {
  if (!WRITE_TOOLS.has(opts.tool)) {
    return { text: "That action does not need confirmation.", confirm: null };
  }
  const outcome = await runAgentTool(opts.ctx, opts.tool, opts.args, true);
  rememberChatTurn(
    opts.ctx.userId,
    `Confirm ${opts.tool}`,
    outcome.text
  );
  await logAgentAction({
    ctx: opts.ctx,
    tool: opts.tool,
    args: opts.args,
    result: outcome.text,
    confirmed: true,
  });
  return { text: outcome.text, confirm: null };
}
