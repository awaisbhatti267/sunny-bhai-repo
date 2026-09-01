import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { formatDate, formatCurrency, getStatusColor, getInitials } from "@/lib/utils";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Edit, Mail, Phone, MapPin, Calendar, Briefcase, DollarSign, Shield, AlertTriangle } from "lucide-react";
import { requirePageTenant, employeeTenantWhere } from "@/lib/tenant";
import { EmployeeDocumentsPanel } from "@/components/employees/EmployeeDocumentsPanel";
import {
  EmployeeActivateButton,
  EmployeeDeactivateButton,
  EmployeePermanentDeleteButton,
} from "@/components/employees/EmployeeDeleteButton";
import { EmployeeResetPasswordButton } from "@/components/employees/EmployeeResetPasswordButton";
import { HR_ROLES, hasAnyRole } from "@/lib/rbac";

export default async function EmployeeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fromDate?: string; toDate?: string }>;
}) {
  const { id } = await params;
  const { fromDate, toDate } = await searchParams;
  const tenant = await requirePageTenant();

  const emp = await db.employee.findFirst({
    where: { id, ...employeeTenantWhere(tenant.companyId) },
    include: {
      department: true,
      position: true,
      user: true,
      emergencyContacts: true,
      documents: true,
      attendance: { orderBy: { date: "desc" } },
      leaveRequests: { orderBy: { createdAt: "desc" }, include: { leaveType: true } },
      payrollRecords: { take: 3, orderBy: { year: "desc" } },
      performanceReviews: { take: 10, orderBy: { createdAt: "desc" } },
      expenseClaims: { take: 10, orderBy: { createdAt: "desc" } },
      tickets: { take: 5, orderBy: { createdAt: "desc" } },
      trainings: { take: 10, include: { course: true } },
    },
  });

  if (!emp) notFound();

  const allDates = [
    ...emp.attendance.map((item) => item.date),
    ...emp.leaveRequests.map((item) => item.fromDate),
    ...emp.leaveRequests.map((item) => item.toDate),
    ...emp.performanceReviews.map((item) => item.createdAt),
    ...emp.expenseClaims.map((item) => item.claimDate),
    ...emp.documents.map((item) => item.uploadedAt),
    ...emp.trainings.map((item) => (item as any).createdAt ?? (item as any).startDate ?? (item as any).completionDate),
  ].filter(Boolean) as Array<string | Date>;

  const earliestKnownDate = allDates.length
    ? allDates.reduce<Date>((min, value) => {
        const current = new Date(value);
        return current.getTime() < min.getTime() ? current : min;
      }, new Date(allDates[0]))
    : new Date(2000, 0, 1);

  const latestKnownDate = allDates.length
    ? allDates.reduce<Date>((max, value) => {
        const current = new Date(value);
        return current.getTime() > max.getTime() ? current : max;
      }, new Date(allDates[0]))
    : new Date();

  const toIsoDate = (value: Date) => value.toISOString().slice(0, 10);
  const fallbackFrom = toIsoDate(earliestKnownDate);
  const fallbackTo = toIsoDate(latestKnownDate);

  const selectedFrom = fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate) ? fromDate : fallbackFrom;
  const selectedTo = toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate) ? toDate : fallbackTo;

  const selectedRangeStart = new Date(`${selectedFrom}T00:00:00`);
  const selectedRangeEnd = new Date(`${selectedTo}T23:59:59.999`);
  const normalizedRangeStart = selectedRangeStart <= selectedRangeEnd ? selectedRangeStart : selectedRangeEnd;
  const normalizedRangeEnd = selectedRangeStart <= selectedRangeEnd ? selectedRangeEnd : selectedRangeStart;

  const inSelectedRange = (value: string | Date | null | undefined) => {
    if (!value) return false;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return false;
    return d >= normalizedRangeStart && d <= normalizedRangeEnd;
  };

  const attendanceInRange = emp.attendance.filter((a) => inSelectedRange(a.date));
  const leaveInRange = emp.leaveRequests.filter((l) => {
    const start = new Date(l.fromDate);
    const end = new Date(l.toDate);
    return start <= normalizedRangeEnd && end >= normalizedRangeStart;
  });
  const performanceInRange = emp.performanceReviews.filter((r) => inSelectedRange(r.createdAt));
  const expenseInRange = emp.expenseClaims.filter((e) => inSelectedRange(e.claimDate));
  const trainingsInRange = emp.trainings.filter((t) => {
    const candidate = (t as any).createdAt ?? (t as any).startDate ?? (t as any).completionDate;
    return candidate ? inSelectedRange(candidate) : false;
  });

  const presentDays = attendanceInRange.filter(a => a.status === "PRESENT" || a.status === "WORK_FROM_HOME").length;
  const lateDays = attendanceInRange.filter(a => a.status === "LATE").length;
  const absentDays = attendanceInRange.filter(a => a.status === "ABSENT").length;
  const totalHours = attendanceInRange.reduce((s, a) => s + (a.workHours ?? 0), 0);
  const totalLeaveDays = leaveInRange.reduce((sum, item) => sum + (item.totalDays ?? 0), 0);
  const totalTrainingCount = trainingsInRange.length;
  const totalPerformanceCount = performanceInRange.length;
  const totalExpenseAmount = expenseInRange.reduce((sum, item) => sum + (item.amount ?? 0), 0);
  const summaryBars = [
    { label: "Present", value: presentDays },
    { label: "Late", value: lateDays },
    { label: "Absent", value: absentDays },
    { label: "Leaves", value: totalLeaveDays },
    { label: "Reviews", value: totalPerformanceCount },
    { label: "Training", value: totalTrainingCount },
    { label: "Expenses", value: expenseInRange.length },
  ];
  const maxSummaryValue = Math.max(1, ...summaryBars.map((item) => item.value));
  const isHr = hasAnyRole(tenant.role, HR_ROLES);
  const isSuperAdmin = tenant.role === "SUPER_ADMIN";
  const isInactive =
    emp.status === "INACTIVE" || emp.status === "TERMINATED";
  const label = `${emp.firstName} ${emp.lastName}`;

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Header */}
      <div className="flex items-center gap-3 flex-wrap">
        <Link href="/dashboard/employees" className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
          <ArrowLeft className="w-4 h-4 text-slate-500" />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-slate-800">{emp.firstName} {emp.lastName}</h1>
          <p className="text-sm text-slate-500">{emp.empCode} · {emp.position.title} · {emp.department.name}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <Link href={`/dashboard/employees/${id}/edit`}
            className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-lg px-3 py-2 hover:bg-blue-700">
            <Edit className="w-4 h-4" /> Edit
          </Link>
          {isHr && (
            <>
              {isInactive ? (
                <EmployeeActivateButton
                  employeeId={id}
                  employeeLabel={label}
                />
              ) : (
                <>
                  <EmployeeResetPasswordButton
                    employeeId={id}
                    employeeLabel={label}
                  />
                  <EmployeeDeactivateButton employeeId={id} />
                </>
              )}
            </>
          )}
          {isSuperAdmin && (
            <EmployeePermanentDeleteButton
              employeeId={id}
              employeeLabel={label}
            />
          )}
        </div>
      </div>

      {/* Profile Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="flex items-start gap-6">
          <div className="flex-shrink-0">
            {emp.avatar
              ? <Image src={emp.avatar} alt="avatar" width={80} height={80} className="w-20 h-20 rounded-2xl object-cover border-2 border-slate-200" />
              : <div className="w-20 h-20 bg-blue-600 rounded-2xl flex items-center justify-center text-2xl font-bold text-white">
                  {getInitials(`${emp.firstName} ${emp.lastName}`)}
                </div>
            }
          </div>
          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-slate-500 mb-0.5">Email</p>
              <div className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-sm text-slate-700">{emp.email}</span>
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-0.5">Phone</p>
              <div className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-sm text-slate-700">{emp.phone ?? "—"}</span>
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-0.5">Location</p>
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-sm text-slate-700">{[emp.city, emp.country].filter(Boolean).join(", ") || "—"}</span>
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-0.5">Status</p>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(emp.status)}`}>{emp.status}</span>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-0.5">Joining Date</p>
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-sm text-slate-700">{formatDate(emp.joiningDate)}</span>
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-0.5">Employment Type</p>
              <div className="flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-sm text-slate-700">{emp.employmentType.replace("_", " ")}</span>
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-0.5">Work Location</p>
              <span className="text-sm text-slate-700">{emp.workLocation.replace("_", " ")}</span>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-0.5">Basic Salary</p>
              <div className="flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-sm font-semibold text-slate-800">{formatCurrency(emp.basicSalary)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-500" /> Personal Details
          </h3>
          <div className="space-y-3">
            {[
              { label: "Full Name", value: `${emp.firstName} ${emp.lastName}` },
              { label: "Date of Birth", value: emp.dateOfBirth ? formatDate(emp.dateOfBirth) : "—" },
              { label: "Gender", value: emp.gender ?? "—" },
              { label: "National ID", value: emp.nationalId ?? "—" },
              { label: "Address", value: emp.address ?? "—" },
              { label: "Bank", value: emp.bankName ?? "—" },
              { label: "Account", value: emp.bankAccount ?? "—" },
            ].map(row => (
              <div key={row.label} className="flex justify-between text-sm py-1.5 border-b border-slate-50">
                <span className="text-slate-500">{row.label}</span>
                <span className="text-slate-800 font-medium text-right max-w-48 truncate">{row.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-orange-500" /> Emergency Contacts
          </h3>
          {emp.emergencyContacts.length === 0
            ? <p className="text-sm text-slate-400 text-center py-4">No emergency contacts added</p>
            : emp.emergencyContacts.map(ec => (
              <div key={ec.id} className="bg-orange-50 border border-orange-100 rounded-xl p-4">
                <p className="font-semibold text-slate-800">{ec.name}</p>
                <p className="text-sm text-slate-500 mt-0.5">{ec.relation}</p>
                <p className="text-sm text-slate-700 mt-1">{ec.phone}</p>
              </div>
            ))}
        </div>
      </div>

      <div className="space-y-5">
        <EmployeeDocumentsPanel
          employeeId={emp.id}
          initialDocs={emp.documents.map((d) => ({
            id: d.id,
            type: d.type,
            name: d.name,
            fileUrl: d.fileUrl,
            expiryDate: d.expiryDate,
          }))}
        />

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
            <div>
              <h3 className="font-semibold text-slate-800">CNIC & Identity Documents</h3>
              <p className="text-xs text-slate-500">Employee identity record</p>
            </div>
            <Link
              href={`/dashboard/employees/${id}/edit`}
              className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-700"
            >
              Manage CNIC
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Front Side</p>
                <span className="text-[10px] text-slate-400">CNIC Front</span>
              </div>

              {emp.cnicFront ? (
                <Image
                  src={emp.cnicFront}
                  alt="Employee CNIC front"
                  width={600}
                  height={320}
                  className="h-40 w-full rounded-xl border border-slate-200 object-cover bg-white"
                />
              ) : (
                <div className="flex h-40 w-full items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-xs text-slate-400">
                  No CNIC front image uploaded
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Back Side</p>
                <span className="text-[10px] text-slate-400">CNIC Back</span>
              </div>

              {emp.cnicBack ? (
                <Image
                  src={emp.cnicBack}
                  alt="Employee CNIC back"
                  width={600}
                  height={320}
                  className="h-40 w-full rounded-xl border border-slate-200 object-cover bg-white"
                />
              ) : (
                <div className="flex h-40 w-full items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-xs text-slate-400">
                  No CNIC back image uploaded
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">National ID / CNIC Number</p>
            <p className="mt-2 text-sm font-medium text-slate-800">{emp.nationalId ?? "Not provided"}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between mb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-slate-400">Employee Overview</p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <form method="get" className="flex items-end gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
              <div className="min-w-[150px]">
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">From</label>
                <input
                  type="date"
                  name="fromDate"
                  defaultValue={selectedFrom}
                  min="2000-01-01"
                  max="2100-12-31"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="min-w-[150px]">
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">To</label>
                <input
                  type="date"
                  name="toDate"
                  defaultValue={selectedTo}
                  min="2000-01-01"
                  max="2100-12-31"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700 transition-colors">
                Apply
              </button>
            </form>

            <div className="text-right text-xs text-slate-500">
              <div>Overall: {presentDays} present</div>
              <div>{totalHours.toFixed(0)}h total</div>
            </div>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-xs uppercase tracking-[0.14em] text-slate-500">Range Summary</p>
            <p className="text-[11px] text-slate-500">{selectedFrom} → {selectedTo}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-7">
            {summaryBars.map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-2.5">
                <div className="mb-2 flex items-center justify-between text-[10px] text-slate-500">
                  <span>{item.label}</span>
                  <span className="font-semibold text-slate-700">{item.value}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                    style={{ width: `${(item.value / maxSummaryValue) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Attendance Summary */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-800 mb-4">Recent Attendance</h3>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-green-50 rounded-xl p-3 text-center">
              <p className="text-xl font-bold text-green-700">{presentDays}</p>
              <p className="text-xs text-green-600">Days Present</p>
            </div>
            <div className="bg-blue-50 rounded-xl p-3 text-center">
              <p className="text-xl font-bold text-blue-700">{totalHours.toFixed(0)}h</p>
              <p className="text-xs text-blue-600">Total Hours</p>
            </div>
          </div>
          <div className="space-y-1.5">
            {attendanceInRange.length > 0 ? attendanceInRange.slice(0, 5).map(a => (
              <div key={a.id} className="flex items-center justify-between text-xs">
                <span className="text-slate-500">{formatDate(a.date)}</span>
                <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${getStatusColor(a.status)}`}>{a.status.replace("_", " ")}</span>
              </div>
            )) : <p className="text-xs text-slate-400 text-center py-2">No attendance records in selected range</p>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Leave History */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-800 text-sm">Leave History</h3>
            <Link href="/dashboard/leave" className="text-xs text-blue-600 hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {leaveInRange.length > 0 ? leaveInRange.map(l => (
              <div key={l.id} className="flex items-center px-5 py-3 gap-3">
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-700">{l.leaveType.name}</p>
                  <p className="text-xs text-slate-500">{formatDate(l.fromDate)} – {formatDate(l.toDate)} ({l.totalDays}d)</p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full ${getStatusColor(l.status)}`}>{l.status}</span>
              </div>
            )) : <p className="text-sm text-center py-6 text-slate-400">No leave records in selected range</p>}
          </div>
        </div>

        {/* Training History */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-800 text-sm">Training & Development</h3>
            <Link href="/dashboard/training" className="text-xs text-blue-600 hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {trainingsInRange.length > 0 ? trainingsInRange.map(t => (
              <div key={t.id} className="flex items-center px-5 py-3 gap-3">
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-700">{t.course.title}</p>
                  <p className="text-xs text-slate-500">{t.course.category} · {t.course.duration}h</p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full ${getStatusColor(t.status)}`}>{t.status}</span>
              </div>
            )) : <p className="text-sm text-center py-6 text-slate-400">No training records in selected range</p>}
          </div>
        </div>

        {/* Performance */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-800 text-sm">Performance Reviews</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {performanceInRange.length > 0 ? performanceInRange.map(r => (
              <div key={r.id} className="flex items-center px-5 py-3 gap-3">
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-700">{r.period} — {r.type}</p>
                  <p className="text-xs text-slate-500">Score: {r.overallScore ?? "Pending"}</p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full ${getStatusColor(r.status)}`}>{r.rating ?? r.status}</span>
              </div>
            )) : <p className="text-sm text-center py-6 text-slate-400">No reviews in selected range</p>}
          </div>
        </div>

      {/* Expense Claims */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-800 text-sm">Expense Claims</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {expenseInRange.length > 0 ? expenseInRange.map(e => (
              <div key={e.id} className="flex items-center px-5 py-3 gap-3">
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-700">{e.title}</p>
                  <p className="text-xs text-slate-500">{e.category} · {formatDate(e.claimDate)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">{formatCurrency(e.amount)}</p>
                  <span className={`text-xs px-1.5 py-0.5 rounded ${getStatusColor(e.status)}`}>{e.status}</span>
                </div>
              </div>
            )) : <p className="text-sm text-center py-6 text-slate-400">No expense claims in selected range</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
