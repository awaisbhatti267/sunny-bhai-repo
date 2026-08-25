import Link from "next/link";
import MarketingShell from "@/components/landing/MarketingShell";
import { MarketingPageHero } from "@/components/landing/MarketingPageHero";
import {
  Users,
  Shield,
  Zap,
  Globe,
  Heart,
  Target,
  ArrowRight,
} from "lucide-react";

export const metadata = {
  title: "About — EmpHCM",
  description:
    "Learn how EmpHCM unifies attendance, project management, payroll, and people operations on one modern platform.",
};

const PILLARS = [
  {
    icon: Users,
    title: "People-first operations",
    description:
      "Every workflow is designed around employees and managers — not spreadsheets and siloed tools.",
  },
  {
    icon: Zap,
    title: "One control plane",
    description:
      "Payroll, attendance, documents, performance, and recruitment in a single connected system.",
  },
  {
    icon: Shield,
    title: "Enterprise-ready security",
    description:
      "Role-based access, audit trails, and tenant isolation built for growing organizations.",
  },
  {
    icon: Globe,
    title: "Built to scale",
    description:
      "From 50-person teams to multi-location companies — EmpHCM grows with your workforce.",
  },
];

const VALUES = [
  {
    icon: Heart,
    title: "Clarity over complexity",
    description:
      "Operations software should feel simple. We remove friction so teams can focus on execution.",
  },
  {
    icon: Target,
    title: "Outcomes that matter",
    description:
      "We measure success by faster payroll runs, cleaner compliance, and happier teams.",
  },
];

const STATS = [
  { value: "500+", label: "Companies on EmpHCM" },
  { value: "50K+", label: "Employees managed" },
  { value: "99.9%", label: "Platform uptime" },
  { value: "4.8/5", label: "Customer satisfaction" },
];

export default function AboutPage() {
  return (
    <MarketingShell>
      <MarketingPageHero
        eyebrow="About EmpHCM"
        title="Modern HCM for teams that move fast"
        description="EmpHCM is the unified platform for attendance, project management, payroll, and workforce operations — designed with the same clarity and control you expect from best-in-class SaaS."
      />

      {/* Mission */}
      <section className="py-14 sm:py-16 border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-4">
                Our mission
              </h2>
              <p className="text-slate-600 leading-relaxed mb-4">
                Teams spend too much time switching between payroll tools,
                attendance systems, project trackers, and document folders. EmpHCM brings
                everything together so you can hire, pay, and support your
                people from one place.
              </p>
              <p className="text-slate-600 leading-relaxed">
                We built EmpHCM for growing companies that need enterprise
                capability without enterprise complexity — clean interfaces,
                fast onboarding, and workflows that match how modern teams
                actually work.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {STATS.map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-6"
                >
                  <p className="text-2xl sm:text-3xl font-bold text-slate-900">
                    {s.value}
                  </p>
                  <p className="text-sm text-slate-600 mt-1">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Pillars */}
      <section className="py-14 sm:py-16 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-3">
              What we stand for
            </h2>
            <p className="text-slate-600">
              A platform built on four principles that guide every product
              decision.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PILLARS.map((p) => (
              <div
                key={p.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 hover:border-slate-300 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center mb-4">
                  <p.icon className="w-5 h-5 text-blue-600" />
                </div>
                <h3 className="font-semibold text-slate-900 mb-2">{p.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {p.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Platform coverage */}
      <section className="py-14 sm:py-16 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-10 items-start">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-4">
                Everything operations needs, connected
              </h2>
              <p className="text-slate-600 leading-relaxed mb-6">
                EmpHCM covers the full employee lifecycle and daily operations —
                from recruitment and onboarding to project planning, payroll,
                attendance, performance reviews, and offboarding. Data flows
                between modules so you never re-enter the same information twice.
              </p>
              <ul className="space-y-3">
                {[
                  "Multi-tenant org structure with departments and roles",
                  "Payroll runs, payslips, and tax-ready exports",
                  "Attendance, leave policies, and shift management",
                  "Project planning, assignment, and delivery tracking",
                  "Document vault with e-signatures and expiry tracking",
                  "Performance cycles, goals, and 360° feedback",
                  "Applicant tracking and offer letter workflows",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-sm text-slate-700"
                  >
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-4">
              {VALUES.map((v) => (
                <div
                  key={v.title}
                  className="rounded-2xl border border-slate-200 p-6 flex gap-4"
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                    <v.icon className="w-5 h-5 text-slate-700" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 mb-1">
                      {v.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {v.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-14 sm:py-16 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-2xl font-bold text-slate-900 mb-3">
            See EmpHCM in action
          </h2>
          <p className="text-slate-600 mb-6 max-w-md mx-auto">
            Schedule a demo with our team to see EmpHCM in action.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/#book-demo"
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-xl transition-all"
            >
              Book a demo <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-all"
            >
              Contact sales
            </Link>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
