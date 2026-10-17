import { Suspense } from "react";
import { auth } from "@/lib/auth";
import { getMyEmployeeId, getTenant, isEmployeeRole } from "@/lib/tenant";
import {
  Users,
  DollarSign,
  BarChart3,
  UserPlus,
  Calendar,
  Clock,
  CheckSquare,
  HelpCircle,
} from "lucide-react";
import Link from "next/link";
import {
  DashboardFeed,
  DashboardFeedSkeleton,
  DashboardStats,
  DashboardStatsSkeleton,
} from "./DashboardPanels";
import { EmpFigmaHomeDashboard } from "@/components/figma-employee/EmpFigmaHomeDashboard";

const hrQuickLinks = [
  {
    label: "Add Employee",
    href: "/dashboard/employees/new",
    icon: Users,
    desc: "Register new hire",
  },
  {
    label: "Process Payroll",
    href: "/dashboard/payroll",
    icon: DollarSign,
    desc: "Run monthly payroll",
  },
  {
    label: "View Reports",
    href: "/dashboard/reports",
    icon: BarChart3,
    desc: "Analytics & insights",
  },
  {
    label: "Post Job",
    href: "/dashboard/recruitment/new",
    icon: UserPlus,
    desc: "Create job opening",
  },
];

const employeeQuickLinks = [
  {
    label: "My Leave",
    href: "/dashboard/leave",
    icon: Calendar,
    desc: "Request & track leave",
  },
  {
    label: "My Attendance",
    href: "/dashboard/attendance",
    icon: Clock,
    desc: "Clock in & history",
  },
  {
    label: "My Tasks",
    href: "/dashboard/tasks",
    icon: CheckSquare,
    desc: "Assigned work",
  },
  {
    label: "Help Desk",
    href: "/dashboard/helpdesk",
    icon: HelpCircle,
    desc: "Raise a ticket",
  },
];

/** Legacy employee/HR home — kept for non-EMPLOYEE roles (HR/Admin). */
function LegacyDashboardHome({
  sessionName,
  greeting,
  companyId,
  employeeView,
  myEmployeeId,
  quickLinks,
}: {
  sessionName?: string | null;
  greeting: string;
  companyId: string | null;
  employeeView: boolean;
  myEmployeeId: string | null;
  quickLinks: typeof hrQuickLinks | typeof employeeQuickLinks;
}) {
  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-blue-800 rounded-2xl p-6 text-white">
        <h1 className="text-2xl font-bold">
          {greeting}, {sessionName?.split(" ")[0]} 👋
        </h1>
        <p className="text-blue-200 mt-0.5 text-sm">
          {new Date().toLocaleDateString("en-PK", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {quickLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3 hover:shadow-md hover:border-blue-200 transition-all group"
          >
            <div className="w-9 h-9 bg-blue-50 group-hover:bg-blue-100 rounded-lg flex items-center justify-center transition-colors">
              <link.icon className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">{link.label}</p>
              <p className="text-xs text-slate-500">{link.desc}</p>
            </div>
          </Link>
        ))}
      </div>

      <Suspense fallback={<DashboardStatsSkeleton />}>
        <DashboardStats
          companyId={companyId}
          employeeView={employeeView}
          employeeId={myEmployeeId}
        />
      </Suspense>

      <Suspense fallback={<DashboardFeedSkeleton />}>
        <DashboardFeed companyId={companyId} employeeView={employeeView} />
      </Suspense>
    </div>
  );
}

export default async function DashboardPage() {
  const [session, tenant] = await Promise.all([auth(), getTenant()]);
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const companyId = tenant?.companyId ?? null;
  const employeeView = isEmployeeRole(tenant?.role);
  const myEmployeeId = employeeView ? await getMyEmployeeId() : null;
  const quickLinks = employeeView ? employeeQuickLinks : hrQuickLinks;

  /* Phase 1: EMPLOYEE role gets Figma home. Legacy home kept for other roles. */
  if (tenant?.role === "EMPLOYEE") {
    return <EmpFigmaHomeDashboard />;
  }

  return (
    <LegacyDashboardHome
      sessionName={session?.user?.name}
      greeting={greeting}
      companyId={companyId}
      employeeView={employeeView}
      myEmployeeId={myEmployeeId}
      quickLinks={quickLinks}
    />
  );
}
