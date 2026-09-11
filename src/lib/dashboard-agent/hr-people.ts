import { db } from "@/lib/db";
import { employeeTenantWhere, companyTenantWhere, viaEmployee, getCompanyForTenant } from "@/lib/tenant";
import { hasAnyRole, HR_ROLES } from "@/lib/rbac";
import { parseLocalDateKey, toLocalDateKey } from "@/lib/dates";
import { formatCurrency } from "@/lib/utils";
import {
  activateCompanyEmployee,
  createCompanyEmployee,
  deactivateCompanyEmployee,
  resetCompanyEmployeePassword,
  updateCompanyEmployee,
} from "@/lib/employee-actions";
import type { AgentContext, ToolOutcome } from "./types";
import {
  companyTodayKey,
  parseCreateEmployee,
  parseEditEmployee,
  parsePersonQuery,
  periodFromMessage,
} from "./parse";
import { label, nameWhere } from "./hr-approvals";

function canHr(ctx: AgentContext) {
  return hasAnyRole(ctx.role, HR_ROLES);
}

async function matchPeople(
  ctx: AgentContext,
  name: string,
  opts?: { includeInactive?: boolean }
) {
  return db.employee.findMany({
    where: {
      ...employeeTenantWhere(ctx.companyId),
      ...(opts?.includeInactive ? {} : { status: { notIn: ["TERMINATED"] } }),
      ...nameWhere(name),
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      empCode: true,
      status: true,
      email: true,
    },
    take: 5,
  });
}

function many(people: { firstName: string; lastName: string; empCode: string }[]) {
  return `More than one person. Use a full name or code: ${people.map((p) => label(p)).join("; ")}.`;
}

async function matchDept(companyId: string, hint: string) {
  const q = hint.trim();
  if (q.length < 2) return [];
  return db.department.findMany({
    where: {
      isActive: true,
      ...companyTenantWhere(companyId),
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { code: { contains: q, mode: "insensitive" } },
      ],
    },
    select: { id: true, name: true },
    take: 5,
  });
}

async function matchPosition(
  companyId: string,
  departmentId: string,
  hint: string
) {
  const q = hint.trim();
  return db.position.findMany({
    where: {
      isActive: true,
      departmentId,
      ...companyTenantWhere(companyId),
      ...(q.length >= 2
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { code: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    select: { id: true, title: true },
    orderBy: { title: "asc" },
    take: 8,
  });
}

export async function previewCreateEmployee(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can add employees." };
  const message = String(args.q ?? "");
  const parsed = parseCreateEmployee(message);
  const firstName = String(args.firstName ?? parsed.firstName).trim();
  const lastName = String(args.lastName ?? parsed.lastName).trim();
  const email = String(args.email ?? parsed.email).trim().toLowerCase();
  const employmentType = String(
    args.employmentType ?? parsed.employmentType
  ).toUpperCase();
  const salary =
    args.basicSalary != null
      ? Number(args.basicSalary)
      : parsed.salary;
  if (firstName.length < 2) {
    return {
      ok: false,
      text: "Who should I add? Example: Add intern Sara Khan in Sales, email sara@company.com",
    };
  }
  if (lastName.length < 1) {
    return {
      ok: false,
      text: `Last name for ${firstName}? Example: Add intern ${firstName} Khan in Sales, email ${firstName.toLowerCase()}@company.com`,
    };
  }
  if (!email.includes("@")) {
    return {
      ok: false,
      text: `What email for ${firstName} ${lastName}? Example: Add intern ${firstName} ${lastName} in Sales, email ${firstName.toLowerCase()}@company.com`,
    };
  }
  const deptHint = String(args.departmentHint ?? parsed.departmentHint).trim();
  if (deptHint.length < 2) {
    return {
      ok: false,
      text: `Which department for ${firstName} ${lastName}? Example: Add intern ${firstName} ${lastName} in Sales, email ${email}`,
    };
  }
  const depts = await matchDept(ctx.companyId, deptHint);
  if (depts.length === 0) {
    const all = await db.department.findMany({
      where: { isActive: true, ...companyTenantWhere(ctx.companyId) },
      select: { name: true },
      take: 8,
    });
    return {
      ok: true,
      text: `No department matched “${deptHint}”. Active: ${all.map((d) => d.name).join(", ") || "none"}.`,
    };
  }
  if (depts.length > 1) {
    return {
      ok: true,
      text: `More than one department: ${depts.map((d) => d.name).join("; ")}. Use the exact name.`,
    };
  }
  const dept = depts[0];
  let posHint = String(
    args.positionHint ?? parsed.positionHint ?? (employmentType === "INTERN" ? "intern" : "")
  ).trim();
  let positions = await matchPosition(ctx.companyId, dept.id, posHint);
  if (positions.length === 0 && posHint) {
    positions = await matchPosition(ctx.companyId, dept.id, "");
    posHint = "";
  }
  if (positions.length === 0) {
    return {
      ok: false,
      text: `No active position in ${dept.name}. Add one in Settings → Positions first.`,
    };
  }
  if (positions.length > 1 && !posHint) {
    return {
      ok: true,
      text: `Which role in ${dept.name}? Say “as ${positions[0].title}”. Options: ${positions.map((p) => p.title).join("; ")}.`,
    };
  }
  if (positions.length > 1 && posHint) {
    return {
      ok: true,
      text: `More than one position matched “${posHint}”: ${positions.map((p) => p.title).join("; ")}.`,
    };
  }
  const pos = positions[0];
  const tz = (await getCompanyForTenant(ctx.companyId))?.timezone ?? "Asia/Karachi";
  const joiningDate = String(args.joiningDate ?? companyTodayKey(tz));
  const payBit =
    salary != null && Number.isFinite(salary)
      ? `, salary ${formatCurrency(salary)}`
      : ", salary 0 until you set it";
  const preview = `Create ${firstName} ${lastName} in ${dept.name} as ${pos.title} (${employmentType}), email ${email}, joining ${joiningDate}${payBit}. Issues a login + one-time password (shown after Confirm).`;
  return {
    ok: true,
    text: preview + " Confirm to save on Employees.",
    confirm: {
      tool: "create_employee",
      args: {
        firstName,
        lastName,
        email,
        departmentId: dept.id,
        positionId: pos.id,
        employmentType,
        joiningDate,
        basicSalary: salary ?? 0,
      },
      preview,
    },
  };
}

export async function executeCreateEmployee(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can add employees." };
  const firstName = String(args.firstName ?? "").trim();
  const lastName = String(args.lastName ?? "").trim();
  const email = String(args.email ?? "").trim().toLowerCase();
  const departmentId = String(args.departmentId ?? "");
  const positionId = String(args.positionId ?? "");
  const joiningDate = String(args.joiningDate ?? "");
  if (!firstName || !lastName || !email || !departmentId || !positionId || !joiningDate) {
    return { ok: false, text: "Employee details are incomplete. Ask again, then confirm." };
  }
  const saved = await createCompanyEmployee({
    companyId: ctx.companyId,
    firstName,
    lastName,
    email,
    departmentId,
    positionId,
    joiningDate,
    employmentType: String(args.employmentType ?? "FULL_TIME"),
    basicSalary: Number(args.basicSalary ?? 0),
  });
  if (!saved.ok) return { ok: false, text: saved.message };
  return {
    ok: true,
    text: `Created ${saved.employee.firstName} ${saved.employee.lastName} (${saved.employee.empCode}). Login ${saved.employee.email}. Temporary password: ${saved.temporaryPassword}. ${saved.loginHint}`,
  };
}

export async function previewEditEmployee(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can edit employees." };
  const message = String(args.q ?? "");
  const parsed = parseEditEmployee(message);
  const name = String(args.name ?? parsed.name).trim();
  if (name.length < 2) {
    return {
      ok: false,
      text: "Who should I update? Example: Change Ali department to HR. Or: Set Ali salary to 80000.",
    };
  }
  const people = await matchPeople(ctx, name);
  if (people.length === 0) return { ok: true, text: `No employee matched “${name}”.` };
  if (people.length > 1) return { ok: true, text: many(people) };
  const emp = people[0];

  const deptHint = String(args.departmentHint ?? parsed.departmentHint).trim();
  const posHint = String(args.positionHint ?? parsed.positionHint).trim();
  const salary =
    args.basicSalary != null ? Number(args.basicSalary) : parsed.salary;

  const patch: Record<string, unknown> = { employeeId: emp.id };
  const bits: string[] = [];

  if (deptHint.length >= 2) {
    const depts = await matchDept(ctx.companyId, deptHint);
    if (depts.length === 0) {
      return { ok: true, text: `No department matched “${deptHint}”.` };
    }
    if (depts.length > 1) {
      return {
        ok: true,
        text: `More than one department: ${depts.map((d) => d.name).join("; ")}.`,
      };
    }
    patch.departmentId = depts[0].id;
    bits.push(`department → ${depts[0].name}`);
    if (!posHint) {
      const inDept = await matchPosition(ctx.companyId, depts[0].id, "");
      if (inDept.length === 1) {
        patch.positionId = inDept[0].id;
        bits.push(`position → ${inDept[0].title} (only role in that department)`);
      } else if (inDept.length > 1) {
        return {
          ok: true,
          text: `${label(emp)} to ${depts[0].name} — which position? ${inDept.map((p) => p.title).join("; ")}.`,
        };
      }
    }
  }

  if (posHint.length >= 2) {
    const deptId = String(patch.departmentId ?? "");
    const whereDept = deptId
      ? { departmentId: deptId }
      : {};
    const positions = await db.position.findMany({
      where: {
        isActive: true,
        ...companyTenantWhere(ctx.companyId),
        ...whereDept,
        OR: [
          { title: { contains: posHint, mode: "insensitive" } },
          { code: { contains: posHint, mode: "insensitive" } },
        ],
      },
      select: { id: true, title: true, department: { select: { name: true } } },
      take: 5,
    });
    if (positions.length === 0) {
      return { ok: true, text: `No position matched “${posHint}”.` };
    }
    if (positions.length > 1) {
      return {
        ok: true,
        text: `More than one position: ${positions.map((p) => `${p.title} (${p.department.name})`).join("; ")}.`,
      };
    }
    patch.positionId = positions[0].id;
    bits.push(`position → ${positions[0].title}`);
  }

  if (salary != null && Number.isFinite(salary)) {
    patch.basicSalary = salary;
    bits.push(`basic salary → ${formatCurrency(salary)}`);
  }

  if (bits.length === 0) {
    return {
      ok: false,
      text: "What should change — department, position, or salary? Example: Change Ali department to HR.",
    };
  }
  const preview = `Update ${label(emp)}: ${bits.join("; ")}. Same as employee edit.`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: {
      tool: "edit_employee",
      args: patch,
      preview,
    },
  };
}

export async function executeEditEmployee(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can edit employees." };
  const employeeId = String(args.employeeId ?? "");
  if (!employeeId) return { ok: false, text: "Employee is missing." };
  const patch: {
    departmentId?: string;
    positionId?: string;
    basicSalary?: number;
  } = {};
  if (args.departmentId) patch.departmentId = String(args.departmentId);
  if (args.positionId) patch.positionId = String(args.positionId);
  if (args.basicSalary != null && args.basicSalary !== "") {
    patch.basicSalary = Number(args.basicSalary);
  }
  const saved = await updateCompanyEmployee({
    companyId: ctx.companyId,
    actorRole: ctx.role,
    employeeId,
    patch,
  });
  if (!saved.ok) return { ok: false, text: saved.message };
  return {
    ok: true,
    text: `Updated ${saved.employee.firstName} ${saved.employee.lastName} (${saved.employee.empCode}).`,
  };
}

export async function previewSetEmployeeStatus(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can change employee status." };
  const message = String(args.q ?? "");
  const raw = String(args.status ?? "").toUpperCase();
  const status: "ACTIVE" | "INACTIVE" =
    raw === "ACTIVE" || raw === "INACTIVE"
      ? raw
      : /\bdeactivat|make inactive|disable login\b/i.test(message)
        ? "INACTIVE"
        : "ACTIVE";
  const name = String(args.name ?? parsePersonQuery(message)).trim();
  if (name.length < 2) {
    return {
      ok: false,
      text: `Who should I ${status === "INACTIVE" ? "deactivate" : "activate"}? Example: Deactivate EMP012.`,
    };
  }
  const people = await matchPeople(ctx, name, { includeInactive: true });
  if (people.length === 0) return { ok: true, text: `No employee matched “${name}”.` };
  if (people.length > 1) return { ok: true, text: many(people) };
  const emp = people[0];
  if (emp.status === status) {
    return {
      ok: false,
      text: `${label(emp)} is already ${status === "ACTIVE" ? "active" : "inactive"}.`,
    };
  }
  const preview =
    status === "INACTIVE"
      ? `Deactivate ${label(emp)} — login turns off (same as Employees delete/deactivate, not permanent delete).`
      : `Activate ${label(emp)} — login turns back on.`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: {
      tool: "set_employee_status",
      args: { employeeId: emp.id, status },
      preview,
    },
  };
}

export async function executeSetEmployeeStatus(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can change employee status." };
  const employeeId = String(args.employeeId ?? "");
  const status = String(args.status ?? "").toUpperCase();
  if (!employeeId || (status !== "ACTIVE" && status !== "INACTIVE")) {
    return { ok: false, text: "Status details are incomplete." };
  }
  const saved =
    status === "ACTIVE"
      ? await activateCompanyEmployee({ companyId: ctx.companyId, employeeId })
      : await deactivateCompanyEmployee({ companyId: ctx.companyId, employeeId });
  if (!saved.ok) return { ok: false, text: saved.message };
  return {
    ok: true,
    text:
      saved.status === "ACTIVE"
        ? "Employee is active again and can sign in."
        : "Employee is inactive. Login is off. This is not a permanent delete.",
  };
}

export async function previewResetPassword(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can reset passwords." };
  const message = String(args.q ?? "");
  const name = String(args.name ?? parsePersonQuery(message)).trim();
  if (name.length < 2) {
    return {
      ok: false,
      text: "Whose password? Example: Reset password for Ali.",
    };
  }
  const people = await matchPeople(ctx, name, { includeInactive: true });
  if (people.length === 0) return { ok: true, text: `No employee matched “${name}”.` };
  if (people.length > 1) return { ok: true, text: many(people) };
  const emp = people[0];
  const preview = `Reset login password for ${label(emp)} (${emp.email}). They get a new temporary password and must change it on next login.`;
  return {
    ok: true,
    text: preview + " Confirm to issue it.",
    confirm: {
      tool: "reset_password",
      args: { employeeId: emp.id },
      preview,
    },
  };
}

export async function executeResetPassword(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can reset passwords." };
  const employeeId = String(args.employeeId ?? "");
  if (!employeeId) return { ok: false, text: "Employee is missing." };
  const saved = await resetCompanyEmployeePassword({
    companyId: ctx.companyId,
    actorUserId: ctx.userId,
    actorRole: ctx.role,
    employeeId,
  });
  if (!saved.ok) return { ok: false, text: saved.message };
  return {
    ok: true,
    text: `Password reset for ${saved.name} (${saved.empCode}). Login ${saved.email}. Temporary password: ${saved.temporaryPassword}. ${saved.note}`,
  };
}

export async function attendanceHistory(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (ctx.graphKind !== "hr" && ctx.graphKind !== "admin") {
    return { ok: false, text: "That history is for HR." };
  }
  const message = String(args.q ?? "");
  const name = String(args.name ?? parsePersonQuery(message)).trim();
  if (name.length < 2) {
    return {
      ok: false,
      text: "Whose attendance? Example: Ali's attendance this week.",
    };
  }
  const people = await matchPeople(ctx, name);
  if (people.length === 0) return { ok: true, text: `No employee matched “${name}”.` };
  if (people.length > 1) return { ok: true, text: many(people) };
  const emp = people[0];
  const tz = (await getCompanyForTenant(ctx.companyId))?.timezone ?? "Asia/Karachi";
  const today = companyTodayKey(tz);
  const period =
    periodFromMessage(message, today) ??
    ({ from: addDaysFallback(today, -6), to: today, label: "this week" } as const);
  const from = parseLocalDateKey(period.from);
  const to = parseLocalDateKey(period.to);
  const toEnd = new Date(to);
  toEnd.setHours(23, 59, 59, 999);
  const [rows, leaves] = await Promise.all([
    db.attendance.findMany({
      where: {
        employeeId: emp.id,
        date: { gte: from, lte: toEnd },
        ...viaEmployee(ctx.companyId),
      },
      orderBy: { date: "asc" },
      take: 14,
      select: { date: true, status: true, checkIn: true, checkOut: true },
    }),
    db.leaveRequest.findMany({
      where: {
        employeeId: emp.id,
        status: "APPROVED",
        fromDate: { lte: toEnd },
        toDate: { gte: from },
        ...viaEmployee(ctx.companyId),
      },
      select: {
        fromDate: true,
        toDate: true,
        leaveType: { select: { name: true } },
      },
      take: 8,
    }),
  ]);
  const attLines = rows.map((r) => {
    const inAt = r.checkIn
      ? r.checkIn.toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: tz,
        })
      : "";
    const punch = inAt ? ` in ${inAt}` : "";
    return `${toLocalDateKey(r.date)} ${r.status}${punch}`;
  });
  const leaveLines = leaves.map(
    (l) =>
      `${l.leaveType.name} ${toLocalDateKey(l.fromDate)} → ${toLocalDateKey(l.toDate)}`
  );
  const extra = rows.length === 14 ? " (showing 14 days)" : "";
  const parts = [
    `${label(emp)} ${period.label}${extra}: ${rows.length ? attLines.join("; ") : "no attendance rows"}.`,
  ];
  if (leaveLines.length) parts.push(`Approved leave: ${leaveLines.join("; ")}.`);
  return { ok: true, text: parts.join(" ") };
}

function addDaysFallback(key: string, days: number) {
  const d = parseLocalDateKey(key);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
