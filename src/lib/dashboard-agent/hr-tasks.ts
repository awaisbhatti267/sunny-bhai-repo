import { db } from "@/lib/db";
import { employeeTenantWhere, getCompanyForTenant } from "@/lib/tenant";
import { createAssignedTask } from "@/lib/task-create";
import { canAssignTo, resolveTaskAssignContext } from "@/lib/task-scope";
import { toLocalDateKey } from "@/lib/dates";
import type { AgentContext, ToolOutcome } from "./types";
import {
  companyTodayKey,
  parseAssignTask,
  parseDateRange,
  parseTaskPriority,
} from "./parse";
import { label, nameWhere } from "./hr-approvals";

async function tzFor(ctx: AgentContext) {
  const company = await getCompanyForTenant(ctx.companyId);
  return company?.timezone ?? "Asia/Karachi";
}

export async function givenTasks(
  ctx: AgentContext,
  args: Record<string, unknown> = {}
): Promise<ToolOutcome> {
  if (ctx.graphKind !== "hr" && ctx.graphKind !== "admin") {
    return { ok: false, text: "That list is for HR." };
  }
  const me = await db.employee.findFirst({
    where: { userId: ctx.userId, user: { companyId: ctx.companyId } },
    select: { id: true },
  });
  if (!me) {
    return { ok: false, text: "No employee profile is linked to your account, so you cannot assign tasks yet." };
  }
  const pendingOnly =
    args.pending === true ||
    /\bpending\b/.test(String(args.q ?? "").toLowerCase());
  const rows = await db.task.findMany({
    where: {
      assignedById: me.id,
      companyId: ctx.companyId,
      ...(pendingOnly
        ? { status: { in: ["TODO", "IN_PROGRESS", "REVIEW"] } }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 12,
    select: {
      title: true,
      status: true,
      dueDate: true,
      assignee: { select: { firstName: true, lastName: true, empCode: true } },
    },
  });
  if (rows.length === 0) {
    return {
      ok: true,
      text: pendingOnly
        ? "No pending tasks you assigned. (HR Manager sees tasks they assigned — not the full company board.) Example: Assign Ali a task: submit KYC."
        : "You have not assigned any tasks yet. Example: Assign Ali a task: submit KYC.",
    };
  }
  const lines = rows.map((r) => {
    const due = r.dueDate ? ` due ${toLocalDateKey(r.dueDate)}` : "";
    return `${label(r.assignee)} · ${r.status}${due}: ${r.title}`;
  });
  return {
    ok: true,
    text: `${rows.length} ${pendingOnly ? "pending " : ""}task${rows.length === 1 ? "" : "s"} you assigned.\n${lines.join("\n")}`,
  };
}

export async function previewAssignTask(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (ctx.graphKind !== "hr" && ctx.graphKind !== "admin") {
    return { ok: false, text: "Only HR can assign tasks here." };
  }
  const message = String(args.q ?? "");
  const parsed = parseAssignTask(message);
  const name = String(args.name ?? parsed.name).trim();
  const title = String(args.title ?? parsed.title).trim();
  if (name.length < 2) {
    return { ok: false, text: "Who should get the task? Example: Assign Ali a task: submit KYC." };
  }
  if (title.length < 3) {
    return {
      ok: false,
      text: `What is the task for ${name}? Example: Assign ${name} a task: submit KYC.`,
    };
  }

  const people = await db.employee.findMany({
    where: {
      ...employeeTenantWhere(ctx.companyId),
      status: "ACTIVE",
      ...nameWhere(name),
    },
    select: { id: true, firstName: true, lastName: true, empCode: true },
    take: 5,
  });
  if (people.length === 0) {
    return { ok: true, text: `No active employee matched “${name}”.` };
  }
  if (people.length > 1) {
    return {
      ok: true,
      text: `More than one person. Use a full name or code: ${people.map((p) => label(p)).join("; ")}.`,
    };
  }

  const emp = people[0];
  const scope = await resolveTaskAssignContext({
    userId: ctx.userId,
    companyId: ctx.companyId,
    role: ctx.role,
  });
  if (!scope.myEmployeeId) {
    return {
      ok: false,
      text: "Your login has no employee profile, so a task cannot be saved as Assigned By you. Add your profile first.",
    };
  }
  if (!canAssignTo(scope, emp.id)) {
    return {
      ok: false,
      text: "You cannot assign a task to that person (same rule as the Tasks page).",
    };
  }

  const tz = await tzFor(ctx);
  const today = companyTodayKey(tz);
  const dates = parseDateRange(message, today);
  const dueDate = String(args.dueDate ?? dates.from ?? "").slice(0, 10) || null;
  const priority = String(args.priority ?? parseTaskPriority(message)).toUpperCase();
  const dueBit = dueDate ? `, due ${dueDate}` : "";
  const preview = `Assign “${title}” to ${label(emp)}${dueBit}, priority ${priority}. Saves as TODO on Tasks.`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: {
      tool: "assign_task",
      args: {
        assigneeId: emp.id,
        title,
        dueDate,
        priority,
        category: "HR",
      },
      preview,
    },
  };
}

export async function executeAssignTask(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (ctx.graphKind !== "hr" && ctx.graphKind !== "admin") {
    return { ok: false, text: "Only HR can assign tasks here." };
  }
  const assigneeId = String(args.assigneeId ?? "");
  const title = String(args.title ?? "").trim();
  const created = await createAssignedTask({
    userId: ctx.userId,
    companyId: ctx.companyId,
    role: ctx.role,
    assigneeId,
    title,
    dueDate: args.dueDate ? String(args.dueDate) : null,
    priority: String(args.priority ?? "MEDIUM"),
    category: String(args.category ?? "HR"),
  });
  if (!created.ok) return { ok: false, text: created.message };

  const emp = await db.employee.findFirst({
    where: { id: created.task.assigneeId },
    select: { firstName: true, lastName: true, empCode: true },
  });
  const who = emp ? label(emp) : "the employee";
  return {
    ok: true,
    text: `Task saved for ${who}: “${created.task.title}” (${created.task.status}). Open Tasks to see it.`,
  };
}
