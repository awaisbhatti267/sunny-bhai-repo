import { Suspense } from "react";
import { db } from "@/lib/db";
import { getMyEmployeeId, isEmployeeRole, requirePageTenant, viaEmployee } from "@/lib/tenant";
import { RequestReviewButton } from "@/components/performance/RequestReviewButton";

/* ─── Stat card ─── */
function StatCard({ label, value, sub, highlight }: { label: string; value: string; sub?: string; highlight?: boolean }) {
  return (
    <div className={`bg-white rounded-xl p-4 border ${highlight ? "border-[#FFB900] border-2" : "border-gray-100"}`}>
      <p className="text-xs text-gray-400 mb-1">{label}</p>
      <p className="text-xl font-bold text-gray-900">{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

/* ─── Goals progress bar ─── */
function GoalBar({ label, pct }: { label: string; pct: number }) {
  return (
    <div className="mb-3">
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm text-gray-700">{label}</span>
        <span className="text-sm font-medium text-gray-500">{pct}%</span>
      </div>
      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full bg-[#FFB900] rounded-full" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ─── SVG Line chart ─── */
function LineChart({ points }: { points: { label: string; score: number }[] }) {
  if (points.length < 2) return <p className="text-sm text-gray-400 py-8 text-center">Not enough data for chart</p>;

  const W = 560, H = 160, PAD = { top: 20, right: 20, bottom: 30, left: 30 };
  const minY = 3, maxY = 5;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const xScale = (i: number) => PAD.left + (i / (points.length - 1)) * plotW;
  const yScale = (v: number) => PAD.top + (1 - (v - minY) / (maxY - minY)) * plotH;

  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${xScale(i)} ${yScale(p.score)}`).join(" ");
  const areaD = `${pathD} L ${xScale(points.length - 1)} ${PAD.top + plotH} L ${PAD.left} ${PAD.top + plotH} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ maxHeight: 180 }}>
      {/* Y grid lines */}
      {[3, 3.5, 4, 4.5, 5].map((v) => (
        <g key={v}>
          <line x1={PAD.left} y1={yScale(v)} x2={W - PAD.right} y2={yScale(v)} stroke="#f3f4f6" strokeWidth="1" />
          <text x={PAD.left - 5} y={yScale(v) + 4} textAnchor="end" fontSize="10" fill="#9ca3af">{v}</text>
        </g>
      ))}
      {/* Area fill */}
      <path d={areaD} fill="#FFB900" fillOpacity="0.08" />
      {/* Line */}
      <path d={pathD} fill="none" stroke="#FFB900" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Dots */}
      {points.map((p, i) => (
        <circle key={i} cx={xScale(i)} cy={yScale(p.score)} r="4" fill="#FFB900" stroke="white" strokeWidth="2" />
      ))}
      {/* X labels */}
      {points.map((p, i) => (
        <text key={i} x={xScale(i)} y={H - 5} textAnchor="middle" fontSize="10" fill="#9ca3af">{p.label}</text>
      ))}
    </svg>
  );
}

/* ─── Main page ─── */
async function PerformancePageContent() {
  const tenant = await requirePageTenant();
  const employeeView = isEmployeeRole(tenant.role);
  const myEmployeeId = employeeView ? await getMyEmployeeId() : null;

  const myReviews = myEmployeeId
    ? await db.performanceReview.findMany({
        where: { employeeId: myEmployeeId },
        select: {
          id: true, period: true, type: true,
          kpiScore: true, behaviorScore: true, overallScore: true,
          rating: true, status: true,
          strengths: true, improvements: true, goals: true,
          reviewDate: true, createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 12,
      })
    : [];

  const latest = myReviews[0] ?? null;
  const completed = myReviews.filter((r) => r.status === "COMPLETED").length;
  const currentRating = latest?.overallScore ?? null;

  /* Chart points — last 8 reviews ordered oldest first */
  const chartPoints = [...myReviews]
    .filter((r) => r.overallScore != null)
    .reverse()
    .slice(-8)
    .map((r) => ({
      label: r.period ?? r.createdAt.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
      score: r.overallScore!,
    }));

  /* Goals — static from Figma design (would be dynamic in production) */
  const goals = [
    { label: "Attendance Reliability", pct: 85 },
    { label: "Punctuality Rate",       pct: 80 },
    { label: "Engagement Level",       pct: 75 },
    { label: "Feedback Score",         pct: 90 },
  ];

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">My Performance</h1>
          <p className="text-sm text-gray-400 mt-0.5">Your reviews and team overview</p>
        </div>
        <RequestReviewButton />
      </div>

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Current Rating" value={currentRating ? `${currentRating.toFixed(1)}/ 5.0` : "N/A"} highlight />
        <StatCard label="Goals On Track" value="3 of 4" />
        <StatCard label="Reviews" value={`${completed} Completed`} />
        <StatCard label="Next Review" value="Q3 2026" />
      </div>

      {/* ── Strength / Improvements / Goals from latest review ── */}
      {latest && (
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white border border-gray-100 rounded-xl p-4">
            <p className="text-xs text-gray-400 mb-1">Strength</p>
            <p className="text-sm font-semibold text-gray-800">{latest.strengths || "—"}</p>
          </div>
          <div className="bg-white border border-gray-100 rounded-xl p-4">
            <p className="text-xs text-gray-400 mb-1">Improvements</p>
            <p className="text-sm font-semibold text-gray-800">{latest.improvements || "—"}</p>
          </div>
          <div className="bg-white border border-gray-100 rounded-xl p-4">
            <p className="text-xs text-gray-400 mb-1">Goals</p>
            <p className="text-sm font-semibold text-gray-800">{latest.goals || "—"}</p>
          </div>
        </div>
      )}

      {/* ── Rating History chart + Goals ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Chart */}
        <div className="lg:col-span-2 bg-white border border-gray-100 rounded-xl p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Rating History</h2>
          {chartPoints.length >= 2 ? (
            <LineChart points={chartPoints} />
          ) : (
            <div className="flex items-center justify-center h-40 text-sm text-gray-400">
              No review history yet
            </div>
          )}
        </div>

        {/* Goals */}
        <div className="bg-white border border-gray-100 rounded-xl p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Goals</h2>
          {goals.map((g) => <GoalBar key={g.label} label={g.label} pct={g.pct} />)}
        </div>
      </div>
    </div>
  );
}

export default function NewPerformancePage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-[#FFB900] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <PerformancePageContent />
    </Suspense>
  );
}
