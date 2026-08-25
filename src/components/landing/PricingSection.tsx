import { Check, ArrowRight } from "lucide-react";
import Link from "next/link";

const TIERS = [
  {
    name: "Starter",
    price: "$4",
    period: "/employee/month",
    subtitle: "Up to 25 employees",
    cta: "Book a Demo",
    ctaHref: "/#book-demo",
    highlight: false,
    features: [
      "Core HR & employee profiles",
      "Attendance tracking",
      "Leave management",
      "Basic project tasks",
      "Basic payroll",
      "5 HR letter templates",
      "Email support",
    ],
  },
  {
    name: "Professional",
    price: "$8",
    period: "/employee/month",
    subtitle: "Up to 150 employees",
    cta: "Book a Demo",
    ctaHref: "/#book-demo",
    highlight: true,
    badge: "Most Popular",
    features: [
      "Everything in Starter",
      "Biometric ADMS integration",
      "Project & task management",
      "Full payroll & payslips",
      "40+ HR document templates",
      "Performance reviews & KPIs",
      "Recruitment & onboarding",
      "Team collaboration hub",
      "Expense & travel management",
      "Priority support",
    ],
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    subtitle: "Unlimited employees",
    cta: "Contact Sales",
    ctaHref: "/#book-demo",
    highlight: false,
    features: [
      "Everything in Professional",
      "Multi-company management",
      "Custom RBAC policies",
      "API access & webhooks",
      "SSO / SAML integration",
      "Dedicated account manager",
      "Custom SLA & uptime",
      "On-premise option",
    ],
  },
];

export default function PricingSection() {
  return (
    <section id="pricing" className="py-20 sm:py-24 lg:py-32 bg-slate-50 relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[min(600px,120vw)] h-[min(400px,70vw)] bg-blue-600/[0.04] blur-[150px] pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-14 sm:mb-18">
          <p className="text-blue-600 text-xs font-semibold uppercase tracking-[0.2em] mb-3">
            Pricing
          </p>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 leading-tight">
            Simple, transparent pricing
          </h2>
          <p className="mt-4 text-slate-600 text-base sm:text-lg">
            No hidden fees. Transparent plans that scale with your team.
          </p>
        </div>

        {/* Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6 max-w-5xl mx-auto items-stretch">
          {TIERS.map((t) => (
            <div
              key={t.name}
              className={`relative rounded-2xl p-6 sm:p-8 flex flex-col min-w-0 ${
                t.highlight
                  ? "bg-blue-600 text-white ring-2 ring-blue-400 shadow-xl shadow-blue-600/15 md:-mt-2 md:mb-2 lg:scale-[1.03] lg:origin-center"
                  : "bg-white border border-slate-200 text-slate-900"
              }`}
            >
              {t.badge && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex px-3 py-1 text-xs font-semibold bg-amber-400 text-amber-950 rounded-full">
                  {t.badge}
                </span>
              )}
              <div className="mb-6">
                <h3
                  className={`text-base font-semibold ${t.highlight ? "text-blue-100" : "text-slate-700"}`}
                >
                  {t.name}
                </h3>
                <div className="flex flex-wrap items-baseline gap-x-1 gap-y-0.5 mt-2">
                  <span className="text-3xl sm:text-4xl font-bold">{t.price}</span>
                  {t.period && (
                    <span
                      className={`text-xs sm:text-sm ${t.highlight ? "text-blue-200" : "text-slate-500"}`}
                    >
                      {t.period}
                    </span>
                  )}
                </div>
                <p
                  className={`text-sm mt-1 ${t.highlight ? "text-blue-200" : "text-slate-500"}`}
                >
                  {t.subtitle}
                </p>
              </div>

              <ul className="space-y-3 flex-1">
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm">
                    <Check
                      className={`w-4 h-4 mt-0.5 shrink-0 ${t.highlight ? "text-blue-200" : "text-blue-400"}`}
                    />
                    <span
                      className={t.highlight ? "text-blue-50" : "text-slate-600"}
                    >
                      {f}
                    </span>
                  </li>
                ))}
              </ul>

              <Link
                href={t.ctaHref}
                className={`mt-8 w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold rounded-xl transition-all active:scale-[0.98] ${
                  t.highlight
                    ? "bg-white text-blue-700 hover:bg-blue-50"
                    : "bg-white text-slate-700 hover:bg-slate-50 border border-slate-200"
                }`}
              >
                {t.cta} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
