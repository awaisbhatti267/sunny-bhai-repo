import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, MapPin, Briefcase, Building2 } from "lucide-react";
import { CareerApplyForm } from "@/components/careers/CareerApplyForm";
import { formatCurrency } from "@/lib/utils";

export default async function CareerJobPage({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const { jobId } = await params;
  const job = await db.jobPosting.findFirst({
    where: { id: jobId, status: "OPEN" },
    include: {
      department: {
        select: {
          name: true,
          company: { select: { name: true, slug: true } },
        },
      },
      company: { select: { name: true, slug: true } },
    },
  });
  if (!job) notFound();

  const companyName =
    job.company?.name ?? job.department.company?.name ?? "Company";

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="max-w-3xl mx-auto px-4 py-5 flex items-center gap-3">
          <Link href="/careers" className="p-2 hover:bg-slate-100 rounded-lg">
            <ArrowLeft className="w-4 h-4 text-slate-500" />
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold text-xs">
              WN
            </div>
            <span className="font-bold text-slate-800">WorkNest Careers</span>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <h1 className="text-2xl font-bold text-slate-800">{job.title}</h1>
          <div className="flex flex-wrap gap-3 mt-3 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="w-4 h-4" /> {companyName}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Briefcase className="w-4 h-4" /> {job.department.name} ·{" "}
              {job.type.replace(/_/g, " ")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4" /> {job.location}
            </span>
          </div>
          {(job.salaryMin != null || job.salaryMax != null) && (
            <p className="text-sm text-blue-700 font-medium mt-3">
              {job.salaryMin != null ? formatCurrency(job.salaryMin) : "—"} –{" "}
              {job.salaryMax != null ? formatCurrency(job.salaryMax) : "—"}
            </p>
          )}
          <div className="mt-5 pt-5 border-t border-slate-100 space-y-4">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">
                Description
              </p>
              <p className="text-sm text-slate-700 whitespace-pre-wrap">
                {job.description}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">
                Requirements
              </p>
              <p className="text-sm text-slate-700 whitespace-pre-wrap">
                {job.requirements}
              </p>
            </div>
          </div>
        </div>

        <CareerApplyForm jobId={job.id} jobTitle={job.title} />
      </main>
    </div>
  );
}
