import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Star } from "lucide-react";
import { PerformanceCompleteForm } from "@/components/performance/PerformanceCompleteForm";
import {
  getMyEmployeeId,
  isEmployeeRole,
  requirePageTenant,
  viaEmployee,
} from "@/lib/tenant";

export default async function PerformanceReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requirePageTenant();
  const review = await db.performanceReview.findFirst({
    where: { id, ...viaEmployee(tenant.companyId) },
    include: { employee: { include: { department: true, position: true } } },
  });
  if (!review) notFound();

  const employeeView = isEmployeeRole(tenant.role);
  if (employeeView) {
    const myId = await getMyEmployeeId();
    if (!myId || review.employeeId !== myId) {
      redirect("/dashboard/performance");
    }
  }

  const ratingColors: Record<string, string> = {
    OUTSTANDING: "bg-green-100 text-green-800",
    EXCEEDS_EXPECTATIONS: "bg-blue-100 text-blue-800",
    MEETS_EXPECTATIONS: "bg-yellow-100 text-yellow-800",
    NEEDS_IMPROVEMENT: "bg-orange-100 text-orange-800",
    UNSATISFACTORY: "bg-red-100 text-red-800",
    AVERAGE: "bg-slate-100 text-slate-700",
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/performance" className="p-2 hover:bg-slate-100 rounded-lg">
          <ArrowLeft className="w-4 h-4 text-slate-500" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-800">Performance Review</h1>
          <p className="text-sm text-slate-500">{review.period} · {review.type}</p>
        </div>
      </div>

      {/* Employee Info */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center gap-4">
        <div className="w-14 h-14 bg-blue-100 rounded-2xl flex items-center justify-center text-xl font-bold text-blue-700">
          {review.employee.firstName[0]}{review.employee.lastName[0]}
        </div>
        <div>
          <h2 className="font-bold text-slate-800">{review.employee.firstName} {review.employee.lastName}</h2>
          <p className="text-sm text-slate-500">{review.employee.position.title} · {review.employee.department.name}</p>
          <p className="text-xs text-slate-400 mt-0.5">{review.employee.empCode}</p>
        </div>
        {review.rating && (
          <span className={`ml-auto text-sm px-3 py-1 rounded-full font-semibold ${ratingColors[review.rating] ?? "bg-slate-100 text-slate-700"}`}>
            {review.rating.replace(/_/g, " ")}
          </span>
        )}
      </div>

      {/* Scores */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "KPI Score", value: review.kpiScore, color: "text-blue-700", bg: "bg-blue-50 border-blue-200" },
          { label: "Behavior Score", value: review.behaviorScore, color: "text-purple-700", bg: "bg-purple-50 border-purple-200" },
          { label: "Overall Score", value: review.overallScore, color: "text-green-700", bg: "bg-green-50 border-green-200" },
        ].map(s => (
          <div key={s.label} className={`border rounded-2xl p-4 text-center ${s.bg}`}>
            <Star className={`w-5 h-5 mx-auto mb-1 ${s.color}`} />
            <p className={`text-2xl font-bold ${s.color}`}>{s.value ? s.value.toFixed(1) : "—"}</p>
            <p className={`text-sm mt-0.5 ${s.color}`}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Details */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Review Period</p>
            <p className="font-medium text-slate-800">{review.period}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Review Date</p>
            <p className="font-medium text-slate-800">{review.reviewDate ? formatDate(review.reviewDate) : "Not set"}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Type</p>
            <p className="font-medium text-slate-800">{review.type}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Status</p>
            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">{review.status}</span>
          </div>
        </div>

        {review.strengths && (
          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Strengths</p>
            <p className="text-sm text-slate-700">{review.strengths}</p>
          </div>
        )}
        {review.improvements && (
          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Areas for Improvement</p>
            <p className="text-sm text-slate-700">{review.improvements}</p>
          </div>
        )}
        {review.goals && (
          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Goals</p>
            <p className="text-sm text-slate-700">{review.goals}</p>
          </div>
        )}
      </div>

      {!employeeView && review.status !== "COMPLETED" && (
        <PerformanceCompleteForm
          review={{
            id: review.id,
            kpiScore: review.kpiScore,
            behaviorScore: review.behaviorScore,
            strengths: review.strengths,
            improvements: review.improvements,
            goals: review.goals,
            status: review.status,
          }}
        />
      )}
    </div>
  );
}
