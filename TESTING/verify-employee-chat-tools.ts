/**
 * Live check: employee chatbot tools (routing + confirm + DB).
 * npx tsx TESTING/verify-employee-chat-tools.ts
 */
import { PrismaClient } from "@prisma/client";
import { runAgentTurn, runConfirmedTool } from "../src/lib/dashboard-agent/run";
import { keywordEmployee } from "../src/lib/dashboard-agent/ess-route";
import { parseDateRange } from "../src/lib/dashboard-agent/parse";
import type { AgentContext } from "../src/lib/dashboard-agent/types";
import type { ChatTurn } from "../src/lib/dashboard-agent/intent";

type Row = { id: string; ok: boolean; detail: string };
const rows: Row[] = [];
function record(id: string, ok: boolean, detail: string) {
  rows.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${id}  ${detail.replace(/\s+/g, " ").slice(0, 240)}`);
}
function looksHelp(text: string) {
  return /i can do your own emphcm work/i.test(text);
}

async function main() {
  const db = new PrismaClient();
  try {
    const user = await db.user.findFirst({
      where: { role: "EMPLOYEE", isActive: true, employee: { isNot: null } },
      include: { employee: true },
      orderBy: { createdAt: "asc" },
    });
    if (!user?.employee || !user.companyId) {
      console.error("No active EMPLOYEE with a profile in the database.");
      process.exit(1);
    }
    const ctx: AgentContext = {
      userId: user.id,
      companyId: user.companyId,
      role: user.role,
      graphKind: "employee",
    };
    const employeeId = user.employee.id;
    console.log(`employee=${user.email} empCode=${user.employee.empCode}`);

    const peer = await db.user.findFirst({
      where: {
        companyId: user.companyId,
        isActive: true,
        id: { not: user.id },
        employee: { isNot: null },
      },
      include: { employee: true },
    });
    const peerName = peer?.employee
      ? `${peer.employee.firstName} ${peer.employee.lastName}`.trim()
      : "";

    const course = await db.trainingCourse.findFirst({
      where: {
        companyId: user.companyId,
        status: { in: ["UPCOMING", "ONGOING"] },
      },
      select: { title: true },
    });

    // --- keyword routing (no DB) ---
    const today = "2026-09-11";
    const kw: { id: string; msg: string; tool: string; history?: ChatTurn[] }[] = [
      { id: "kw_today", msg: "What's my attendance today?", tool: "my_today" },
      { id: "kw_today_task", msg: "what is my today task", tool: "my_tasks" },
      { id: "kw_task_detail", msg: "give me the details of my task", tool: "my_tasks" },
      { id: "kw_available_courses", msg: "which courses are available right now", tool: "enroll_training" },
      { id: "kw_balance", msg: "What's my leave balance?", tool: "leave_balance" },
      { id: "kw_leave", msg: "i want leave from 14 sep 2026 to 16 sep 2026", tool: "apply_leave" },
      { id: "kw_leave_typo", msg: "i want leave tomorow", tool: "apply_leave" },
      {
        id: "kw_leave_followup",
        msg: "14 to 16",
        tool: "apply_leave",
        history: [
          { role: "assistant", content: "Tell me the leave dates (for example: 15–16 Sep)." },
        ],
      },
      { id: "kw_attendance_issue", msg: "i have attendence issue can you plz sort out this issue", tool: "submit_regularization" },
      { id: "kw_pay", msg: "show me today my earning", tool: "my_pay" },
      { id: "kw_review", msg: "send a request for performnce review", tool: "request_review" },
      { id: "kw_clock_out", msg: "i need to check out", tool: "clock_out" },
      { id: "kw_expense", msg: "Submit expense PKR 1500 taxi", tool: "submit_expense" },
      { id: "kw_travel", msg: "travel request to Lahore from 2026-10-01 to 2026-10-03", tool: "submit_travel" },
      { id: "kw_ticket", msg: "raise a ticket laptop not working", tool: "submit_ticket" },
      { id: "kw_profile", msg: "change my phone to 03001234567", tool: "submit_profile" },
      { id: "kw_payslip", msg: "Request official payslips for a bank loan application", tool: "request_payslip" },
      { id: "kw_inbox", msg: "Do I have new community messages or notifications?", tool: "my_inbox" },
      { id: "kw_post", msg: "Post in general: please submit timesheets today", tool: "community_post" },
    ];
    for (const t of kw) {
      const hit = keywordEmployee(t.msg, t.history ?? []);
      record(t.id, hit?.name === t.tool, `got=${hit?.name ?? "none"}`);
    }
    const dates = parseDateRange("14 sep 2026 to 16 sep 2026", today);
    record(
      "parse_leave_range",
      dates.from === "2026-09-14" && dates.to === "2026-09-16",
      JSON.stringify(dates)
    );

    // --- live reads ---
    const reads: { id: string; msg: string; expect: RegExp }[] = [
      { id: "my_today", msg: "What's my attendance today?", expect: /today|attendance|check-?in|no attendance|LATE|PRESENT|ABSENT|WFH|HALF/i },
      { id: "leave_balance", msg: "What's my leave balance?", expect: /leave balance|remaining/i },
      { id: "my_pay", msg: "show me today my earning", expect: /pay|salary|earning|payslip|PKR|no pay|not on payroll/i },
      { id: "my_tasks", msg: "What tasks are assigned to me?", expect: /task/i },
      { id: "my_training", msg: "show my training courses", expect: /training|enroll|course/i },
      { id: "my_reviews", msg: "show my performance reviews", expect: /review/i },
      { id: "my_requests", msg: "What requests of mine are still pending?", expect: /pending|no pending/i },
      { id: "my_inbox", msg: "Do I have new community messages or notifications?", expect: /community|notification|unread|inbox/i },
    ];
    for (const t of reads) {
      const r = await runAgentTurn({ ctx, message: t.msg });
      const ok = !!r.text && !looksHelp(r.text) && t.expect.test(r.text);
      record(t.id, ok, r.text);
    }

    {
      const r = await runAgentTurn({ ctx, message: "who is absent today?" });
      record(
        "refuse_team",
        /own attendance|not the team|only help with your own|cannot mark/i.test(r.text) &&
          !looksHelp(r.text),
        r.text
      );
    }

    {
      const first = await runAgentTurn({ ctx, message: "apply for leave" });
      const second = await runAgentTurn({
        ctx,
        message: "21 to 22 Sep 2026",
        history: [
          { role: "user", content: "apply for leave" },
          { role: "assistant", content: first.text },
        ],
      });
      record(
        "apply_leave_followup",
        /leave dates|tell me the leave/i.test(first.text) &&
          second.confirm?.tool === "apply_leave",
        `${first.text} || ${second.text} tool=${second.confirm?.tool}`
      );
    }

    const stamp = Date.now().toString().slice(-6);
    type WriteCase = {
      id: string;
      msg: string;
      tool: string;
      verify: () => Promise<boolean>;
    };
    const writes: WriteCase[] = [
      {
        id: "apply_leave",
        msg: "i want leave from 18 Nov 2026 to 19 Nov 2026",
        tool: "apply_leave",
        verify: async () =>
          !!(await db.leaveRequest.findFirst({
            where: { employeeId, fromDate: { gte: new Date("2026-11-17") } },
            orderBy: { createdAt: "desc" },
          })),
      },
      {
        id: "submit_regularization",
        msg: "I have an attendance issue, missed punch yesterday 9am to 6pm",
        tool: "submit_regularization",
        verify: async () =>
          !!(await db.attendanceRegularizationRequest.findFirst({
            where: { employeeId, status: "PENDING" },
            orderBy: { createdAt: "desc" },
          })),
      },
      {
        id: "submit_expense",
        msg: `Submit expense PKR 1750 taxi chatbot-verify-${stamp} client visit`,
        tool: "submit_expense",
        verify: async () =>
          !!(await db.expenseClaim.findFirst({
            where: { employeeId, amount: 1750 },
            orderBy: { createdAt: "desc" },
          })),
      },
      {
        id: "submit_travel",
        msg: "I need travel to Lahore from 2026-10-12 to 2026-10-14 for a client meeting",
        tool: "submit_travel",
        verify: async () =>
          !!(await db.travelRequest.findFirst({
            where: { employeeId, destination: { contains: "Lahore" } },
            orderBy: { createdAt: "desc" },
          })),
      },
      {
        id: "submit_ticket",
        msg: `raise a ticket laptop not working chatbot-verify-${stamp}`,
        tool: "submit_ticket",
        verify: async () =>
          !!(await db.ticket.findFirst({
            where: { employeeId, title: { contains: `chatbot-verify-${stamp}` } },
          })),
      },
      {
        id: "submit_profile",
        msg: "change my phone to 03001112233",
        tool: "submit_profile",
        verify: async () =>
          !!(await db.profileChangeRequest.findFirst({
            where: { employeeId, status: "PENDING" },
            orderBy: { createdAt: "desc" },
          })),
      },
      {
        id: "request_payslip",
        msg: "Request official payslips for a bank loan application",
        tool: "request_payslip",
        verify: async () =>
          !!(await db.payslipRequest.findFirst({
            where: { employeeId, status: "PENDING" },
            orderBy: { createdAt: "desc" },
          })),
      },
      {
        id: "request_review",
        msg: "send a request for performance review",
        tool: "request_review",
        verify: async () =>
          !!(await db.alert.findFirst({
            where: { companyId: user.companyId, type: "PERFORMANCE_REQUEST" },
            orderBy: { createdAt: "desc" },
          })),
      },
      {
        id: "community_post",
        msg: `Post in general: chatbot-verify-${stamp} please ignore`,
        tool: "community_post",
        verify: async () =>
          !!(await db.communityMessage.findFirst({
            where: {
              companyId: user.companyId,
              body: { contains: `chatbot-verify-${stamp}` },
            },
          })),
      },
    ];
    if (peerName) {
      writes.push({
        id: "community_dm",
        msg: `Message ${peerName}: chatbot-verify-${stamp} hello from assistant test`,
        tool: "community_dm",
        verify: async () =>
          !!(await db.directMessage.findFirst({
            where: {
              companyId: user.companyId,
              body: { contains: `chatbot-verify-${stamp}` },
            },
          })),
      });
    }
    if (course?.title) {
      writes.push({
        id: "enroll_training",
        msg: `Enroll me in ${course.title}`,
        tool: "enroll_training",
        verify: async () =>
          !!(await db.employeeTraining.findFirst({
            where: { employeeId },
            orderBy: { createdAt: "desc" },
          })),
      });
    } else {
      const listed = await runAgentTurn({
        ctx,
        message: "Enroll me in an open training course.",
      });
      record(
        "enroll_training",
        /which course|no open training/i.test(listed.text) && !looksHelp(listed.text),
        listed.text
      );
    }

    for (const w of writes) {
      const preview = await runAgentTurn({ ctx, message: w.msg });
      if (
        /already have a (leave|pending payslip)|already enrolled/i.test(preview.text) &&
        !looksHelp(preview.text)
      ) {
        record(w.id, true, `already applied: ${preview.text}`);
        continue;
      }
      if (looksHelp(preview.text) || preview.confirm?.tool !== w.tool) {
        record(
          w.id,
          false,
          `no confirm for ${w.tool}: ${preview.text} confirm=${preview.confirm?.tool ?? "none"}`
        );
        continue;
      }
      const saved = await runConfirmedTool({
        ctx,
        tool: preview.confirm.tool,
        args: preview.confirm.args,
      });
      const dbOk = await w.verify();
      record(
        `${w.id}_write`,
        !looksHelp(saved.text) &&
          /submitted|sent|enrolled|posted|message sent|checked|open and with the helpdesk|already have a leave/i.test(saved.text) &&
          dbOk,
        `${saved.text} db=${dbOk}`
      );
    }

    for (const msg of ["Check in now.", "I need to check out"]) {
      const preview = await runAgentTurn({ ctx, message: msg });
      const tool = preview.confirm?.tool;
      if (tool === "clock_in" || tool === "clock_out") {
        const saved = await runConfirmedTool({
          ctx,
          tool,
          args: preview.confirm!.args,
        });
        record(
          `${tool}_write`,
          /checked in|checked out|already|not clocked|open/i.test(saved.text),
          saved.text
        );
      } else {
        record(
          msg.includes("out") ? "clock_out" : "clock_in",
          /already|open|check in|check out|clock|not clocked/i.test(preview.text) &&
            !looksHelp(preview.text),
          preview.text
        );
      }
    }

    const fail = rows.filter((r) => !r.ok);
    console.log("\n--- summary ---");
    console.log(`pass ${rows.length - fail.length}/${rows.length}`);
    if (fail.length) {
      console.log("failures:");
      for (const f of fail) console.log(` - ${f.id}: ${f.detail.slice(0, 400)}`);
    }
    process.exit(fail.length ? 2 : 0);
  } finally {
    await db.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
