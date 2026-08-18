import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Fragment } from "react";
import { ArrowLeft, Users, MapPin, Briefcase, Calendar } from "lucide-react";
import { AddCandidateForm } from "@/components/recruitment/AddCandidateForm";
import { ApplicationStatusSelect } from "@/components/recruitment/ApplicationStatusSelect";
import { JobStatusSelect } from "@/components/recruitment/JobStatusSelect";
import { InterviewPanel } from "@/components/recruitment/InterviewPanel";
import { requirePageTenant } from "@/lib/tenant";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";

export default async function JobPostingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requirePageTenant();
  const job = await db.jobPosting.findFirst({
    where: {
      id,
      OR: [
        { companyId: tenant.companyId },
        { department: { companyId: tenant.companyId } },
      ],
    },
    include: {
      department: true,
      applications: {
        orderBy: { appliedAt: "desc" },
        include: {
          interviews: { orderBy: { scheduledAt: "desc" } },
        },
      },
    },
  });
  if (!job) notFound();

  const statusCounts = {
    NEW: job.applications.filter(a => a.status === "NEW").length,
    SCREENING: job.applications.filter(a => a.status === "SCREENING").length,
    INTERVIEW: job.applications.filter(a => a.status === "INTERVIEW").length,
    OFFER: job.applications.filter(a => a.status === "OFFER").length,
    HIRED: job.applications.filter(a => a.status === "HIRED").length,
    REJECTED: job.applications.filter(a => a.status === "REJECTED").length,
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/recruitment" className="p-2 hover:bg-slate-100 rounded-lg">
          <ArrowLeft className="w-4 h-4 text-slate-500" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-800">{job.title}</h1>
          <p className="text-sm text-slate-500">{job.department.name}</p>
        </div>
        <div className="ml-auto">
          <JobStatusSelect jobId={job.id} status={job.status} />
        </div>
      </div>

      {/* Job Details */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm mb-5">
          {[
            { icon: Briefcase, label: "Type", value: job.type.replace("_", " ") },
            { icon: MapPin, label: "Location", value: job.location },
            { icon: Users, label: "Positions", value: String(job.positions) },
            { icon: Calendar, label: "Deadline", value: formatDate(job.deadline) },
          ].map(i => (
            <div key={i.label} className="flex items-center gap-2">
              <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center flex-shrink-0">
                <i.icon className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-slate-500">{i.label}</p>
                <p className="font-medium text-slate-800">{i.value}</p>
              </div>
            </div>
          ))}
        </div>
        {job.description && (
          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Description</p>
            <p className="text-sm text-slate-700 whitespace-pre-wrap">{job.description}</p>
          </div>
        )}
        {job.requirements && (
          <div className="pt-4 border-t border-slate-100 mt-4">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Requirements</p>
            <p className="text-sm text-slate-700 whitespace-pre-wrap">{job.requirements}</p>
          </div>
        )}
      </div>

      {/* Pipeline stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
        {Object.entries(statusCounts).map(([status, count]) => (
          <div key={status} className="bg-white border border-slate-200 rounded-xl p-3 text-center">
            <p className="text-xl font-bold text-slate-800">{count}</p>
            <p className="text-xs text-slate-500 mt-0.5">{status}</p>
          </div>
        ))}
      </div>

      {/* Add Candidate */}
      <AddCandidateForm jobPostingId={job.id} />

      {/* Applications */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col gap-1 sm:flex-row sm:justify-between sm:items-center">
          <h2 className="font-semibold text-slate-800">Applications ({job.applications.length})</h2>
          <p className="text-xs text-slate-500">Click status to change pipeline stage</p>
        </div>
        <ResponsiveTable className="border-0 rounded-none">
          <table className="w-full text-sm min-w-[720px]">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                {["Candidate", "Email / Phone", "Applied", "Pipeline Stage", "Notes"].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {job.applications.map(app => (
                <Fragment key={app.id}>
                  <tr className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">{app.candidateName}</td>
                    <td className="px-4 py-3">
                      <p className="text-slate-700">{app.candidateEmail}</p>
                      <p className="text-xs text-slate-500">{app.phone || "—"}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-xs">{formatDate(app.appliedAt)}</td>
                    <td className="px-4 py-3">
                      <ApplicationStatusSelect appId={app.id} status={app.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-xs max-w-48 truncate">{app.notes || app.coverLetter || "—"}</td>
                  </tr>
                  <tr>
                    <td colSpan={5} className="px-4 pb-3">
                      <InterviewPanel
                        applicationId={app.id}
                        candidateName={app.candidateName}
                        initialInterviews={app.interviews.map((iv) => ({
                          id: iv.id,
                          applicationId: iv.applicationId,
                          type: iv.type,
                          scheduledAt: iv.scheduledAt.toISOString(),
                          duration: iv.duration,
                          location: iv.location,
                          result: iv.result,
                          feedback: iv.feedback,
                        }))}
                      />
                    </td>
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
          {job.applications.length === 0 && (
            <p className="text-center py-12 text-slate-500 text-sm">No applications yet for this position</p>
          )}
        </ResponsiveTable>
      </div>
    </div>
  );
}
