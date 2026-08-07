import { db } from "@/lib/db";
import { parseQuery } from "@/lib/validate";
import { careersJobsQuerySchema } from "@/lib/validators";

export async function GET(req: Request) {
  const q = parseQuery(new URL(req.url).searchParams, careersJobsQuerySchema);
  if (!q.ok) return q.error;
  const { company } = q.data;

  const jobs = await db.jobPosting.findMany({
    where: {
      status: "OPEN",
      OR: [
        { company: { slug: company } },
        { department: { company: { slug: company } } },
      ],
    },
    include: {
      department: {
        select: { name: true, company: { select: { name: true, slug: true } } },
      },
      company: { select: { name: true, slug: true } },
      _count: { select: { applications: true } },
    },
    orderBy: { postedAt: "desc" },
    take: 100,
  });

  return Response.json({
    success: true,
    jobs: jobs.map((j) => ({
      id: j.id,
      title: j.title,
      type: j.type,
      location: j.location,
      description: j.description,
      requirements: j.requirements,
      salaryMin: j.salaryMin,
      salaryMax: j.salaryMax,
      deadline: j.deadline,
      postedAt: j.postedAt,
      department: j.department.name,
      companyName: j.company?.name ?? j.department.company?.name ?? "Company",
      companySlug: j.company?.slug ?? j.department.company?.slug ?? null,
    })),
  });
}
