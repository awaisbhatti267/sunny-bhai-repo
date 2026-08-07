import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import Link from "next/link";
import { getTenant, employeeTenantWhere } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { DEFAULT_ONBOARDING_STEPS } from "@/lib/onboarding";
import { OnboardingChecklist } from "@/components/onboarding/OnboardingChecklist";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";

type Step = { id: string; label: string; done: boolean };

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = parsePageParam(params.page);
  const tenant = await getTenant();
  if (!tenant?.companyId) redirect("/login");

  const where = {
    joiningDate: { gte: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) },
    ...employeeTenantWhere(tenant.companyId),
  };

  const [newEmployees, total] = await Promise.all([
    db.employee.findMany({
      where,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        joiningDate: true,
        department: { select: { name: true } },
        position: { select: { title: true } },
        onboarding: { select: { stepsJson: true, progressPercent: true } },
      },
      orderBy: { joiningDate: "desc" },
      take: PAGE_SIZE,
      skip: pageSkip(page),
    }),
    db.employee.count({ where }),
  ]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Onboarding Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            New hire documentation, training, and integration
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-4">
          Standard Onboarding Checklist
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {DEFAULT_ONBOARDING_STEPS.map((step, idx) => (
            <div key={step.id} className="flex items-center gap-2 text-sm">
              <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                {idx + 1}
              </div>
              <span className="text-slate-700">{step.label}</span>
            </div>
          ))}
        </div>
      </div>

      <h2 className="text-sm font-semibold text-slate-700">
        Recent Hires — Last 90 Days ({total})
      </h2>
      {newEmployees.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
          <p className="font-medium">No new hires in the last 90 days</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {newEmployees.map((emp) => {
              let steps: Step[] = DEFAULT_ONBOARDING_STEPS;
              let pct = 0;
              if (emp.onboarding?.stepsJson) {
                try {
                  steps = JSON.parse(emp.onboarding.stepsJson) as Step[];
                  pct = emp.onboarding.progressPercent;
                } catch {
                  pct = 0;
                }
              }
              return (
                <div
                  key={emp.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 hover:shadow-sm transition-shadow"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-sm font-bold text-blue-700 flex-shrink-0">
                      {emp.firstName[0]}
                      {emp.lastName[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-800">
                        {emp.firstName} {emp.lastName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {emp.position.title} · {emp.department.name}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Joined: {formatDate(emp.joiningDate)}
                      </p>
                    </div>
                  </div>

                  <OnboardingChecklist
                    employeeId={emp.id}
                    initialSteps={steps}
                    initialProgress={pct}
                  />

                  <Link
                    href={`/dashboard/employees/${emp.id}`}
                    className="mt-3 block text-xs text-blue-600 hover:underline"
                  >
                    View employee profile
                  </Link>
                </div>
              );
            })}
          </div>
          <PaginationBar basePath="/dashboard/onboarding" page={page} total={total} />
        </>
      )}
    </div>
  );
}
