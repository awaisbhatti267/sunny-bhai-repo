import { db } from "@/lib/db";
import Link from "next/link";
import { Briefcase, MapPin, Building2 } from "lucide-react";

export default async function CareersPage({
  searchParams,
}: {
  searchParams: Promise<{ company?: string }>;
}) {
  const params = await searchParams;
  const companySlug = params.company || "worknest-demo";

  const jobs = await db.jobPosting.findMany({
    where: {
      status: "OPEN",
      OR: [
        { company: { slug: companySlug } },
        { department: { company: { slug: companySlug } } },
      ],
    },
    include: {
      department: {
        select: {
          name: true,
          company: { select: { name: true, slug: true } },
        },
      },
      company: { select: { name: true, slug: true } },
    },
    orderBy: { postedAt: "desc" },
  });

  const companyName =
    companySlug && jobs[0]
      ? jobs[0].company?.name ?? jobs[0].department.company?.name
      : null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 py-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold text-sm">
              WN
            </div>
            <div>
              <p className="font-bold text-slate-800">WorkNest Careers</p>
              <p className="text-xs text-slate-500">Open positions</p>
            </div>
          </div>
          <Link href="/login" className="text-sm text-blue-600 hover:underline">
            Employee login
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-10 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {companyName ? `Careers at ${companyName}` : "Open Roles"}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {jobs.length} open position{jobs.length === 1 ? "" : "s"}
            {companySlug ? ` · filtered by ${companySlug}` : ""}
          </p>
        </div>

        {jobs.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
            No open positions right now. Check back soon.
          </div>
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => {
              const co =
                job.company?.name ?? job.department.company?.name ?? "Company";
              return (
                <Link
                  key={job.id}
                  href={`/careers/${job.id}`}
                  className="block bg-white border border-slate-200 rounded-2xl p-5 hover:border-blue-300 hover:shadow-sm transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-semibold text-slate-800 text-lg">
                        {job.title}
                      </h2>
                      <div className="flex flex-wrap gap-3 mt-2 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5" /> {co}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Briefcase className="w-3.5 h-3.5" />{" "}
                          {job.department.name} · {job.type.replace(/_/g, " ")}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" /> {job.location}
                        </span>
                      </div>
                    </div>
                    <span className="text-xs bg-green-100 text-green-700 px-2.5 py-1 rounded-full font-semibold flex-shrink-0">
                      OPEN
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
