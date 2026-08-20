import Link from "next/link";
import Image from "next/image";
import MarketingShell from "@/components/landing/MarketingShell";
import { MarketingPageHero } from "@/components/landing/MarketingPageHero";
import { Clock, ArrowRight } from "lucide-react";

export const metadata = {
  title: "Blog — EmpHCM",
  description:
    "Insights on attendance, project management, payroll, and building high-performing teams.",
};

const POSTS = [
  {
    slug: "unified-hcm-control-plane",
    category: "Product",
    title: "Why operations teams need a unified control plane",
    excerpt:
      "Disconnected payroll, attendance, project, and people tools create data gaps and compliance risk. Here is how a single platform changes the equation.",
    date: "Aug 12, 2026",
    readTime: "6 min read",
    image: "/images/screenshots/dashboard.png",
  },
  {
    slug: "payroll-compliance-checklist",
    category: "Payroll",
    title: "The modern payroll compliance checklist",
    excerpt:
      "Tax filings, statutory deductions, and audit trails — what growing companies should automate before their next payroll cycle.",
    date: "Aug 5, 2026",
    readTime: "8 min read",
    image: "/images/screenshots/payroll.png",
  },
  {
    slug: "attendance-policy-best-practices",
    category: "Attendance",
    title: "Designing attendance policies that employees accept",
    excerpt:
      "Shift rules, grace periods, and leave balances work best when they are transparent and enforced consistently across locations.",
    date: "Jul 28, 2026",
    readTime: "5 min read",
    image: "/images/screenshots/attendance.png",
  },
  {
    slug: "project-delivery-for-hr-teams",
    category: "Project Management",
    title: "Running projects inside your HCM platform",
    excerpt:
      "Task assignment, deadlines, and team workload are stronger when they live next to attendance and payroll data.",
    date: "Jul 22, 2026",
    readTime: "6 min read",
    image: "/images/screenshots/tasks.png",
  },
  {
    slug: "onboarding-first-90-days",
    category: "People Ops",
    title: "Onboarding in the first 90 days",
    excerpt:
      "Structured document collection, role assignments, and manager check-ins reduce time-to-productivity for new hires.",
    date: "Jul 20, 2026",
    readTime: "7 min read",
    image: "/images/screenshots/leave.png",
  },
  {
    slug: "recruitment-pipeline-metrics",
    category: "Recruitment",
    title: "Five recruitment pipeline metrics worth tracking",
    excerpt:
      "Time-to-hire, offer acceptance, and source quality help operations leaders optimize hiring without adding headcount.",
    date: "Jul 6, 2026",
    readTime: "4 min read",
    image: "/images/screenshots/dashboard.png",
  },
];

export default function BlogPage() {
  return (
    <MarketingShell>
      <MarketingPageHero
        eyebrow="Resources"
        title="EmpHCM Blog"
        description="Practical guides and perspectives on attendance operations, project delivery, payroll, and scalable people processes."
      />

      <section className="py-14 sm:py-16 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {POSTS.map((post) => (
              <article
                key={post.slug}
                className="group rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-slate-300 hover:shadow-sm transition-all"
              >
                <div className="relative h-40 border-b border-slate-100 bg-slate-100 overflow-hidden">
                  <Image
                    src={post.image}
                    alt={post.title}
                    fill
                    className="object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                </div>
                <div className="p-6">
                  <p className="text-xs font-semibold text-blue-600 uppercase tracking-wider mb-2">
                    {post.category}
                  </p>
                  <h2 className="text-lg font-semibold text-slate-900 mb-2 group-hover:text-blue-600 transition-colors">
                    {post.title}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed mb-4 line-clamp-3">
                    {post.excerpt}
                  </p>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{post.date}</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {post.readTime}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-12 rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 text-center">
            <h3 className="text-xl font-semibold text-slate-900 mb-2">
              Get operations insights in your inbox
            </h3>
            <p className="text-sm text-slate-600 mb-6 max-w-md mx-auto">
              Monthly updates on product releases, compliance tips, and workforce
              management best practices.
            </p>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-xl transition-all"
            >
              Subscribe via contact <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
