"use client";

import Image from "next/image";
import {
  Fingerprint,
  CreditCard,
  FileText,
  BarChart3,
  Users,
  CalendarDays,
  MessageSquare,
  Shield,
  FolderKanban,
} from "lucide-react";
import { useScrollReveal, revealClass } from "./useScrollReveal";

const FEATURES = [
  {
    icon: Fingerprint,
    title: "Biometric Attendance",
    desc: "ZKTeco ADMS integration with real-time sync. Track check-in/out, overtime, WFH — with presence-aware active hours.",
    color: "bg-blue-500/10",
    iconColor: "text-blue-400",
    borderColor: "hover:border-blue-500/20",
    image: "/images/screenshots/attendance.png",
  },
  {
    icon: FolderKanban,
    title: "Project Management",
    desc: "Plan projects, assign tasks, track deadlines, and monitor team workload alongside HR operations.",
    color: "bg-indigo-500/10",
    iconColor: "text-indigo-400",
    borderColor: "hover:border-indigo-500/20",
    image: "/images/screenshots/tasks.png",
  },
  {
    icon: CreditCard,
    title: "Automated Payroll",
    desc: "Generate payslips with tax calculations, deductions, and allowances. Bulk processing for hundreds of employees.",
    color: "bg-emerald-500/10",
    iconColor: "text-emerald-400",
    borderColor: "hover:border-emerald-500/20",
    image: "/images/screenshots/payroll.png",
  },
  {
    icon: CalendarDays,
    title: "Leave Management",
    desc: "Configurable leave types, approval workflows, balance tracking, and department-wise holiday calendars.",
    color: "bg-amber-500/10",
    iconColor: "text-amber-400",
    borderColor: "hover:border-amber-500/20",
    image: "/images/screenshots/leave.png",
  },
  {
    icon: FileText,
    title: "40+ HR Documents",
    desc: "Experience letters, salary certificates, NOCs — with QR code verification and digital signatures.",
    color: "bg-violet-500/10",
    iconColor: "text-violet-400",
    borderColor: "hover:border-violet-500/20",
  },
  {
    icon: BarChart3,
    title: "Performance Reviews",
    desc: "Quarterly and annual KPI scoring, 360° feedback, rating distributions, and goal tracking.",
    color: "bg-cyan-500/10",
    iconColor: "text-cyan-400",
    borderColor: "hover:border-cyan-500/20",
  },
  {
    icon: Users,
    title: "Recruitment & Onboarding",
    desc: "Job postings, applicant tracking, interview scheduling, and structured onboarding checklists.",
    color: "bg-pink-500/10",
    iconColor: "text-pink-400",
    borderColor: "hover:border-pink-500/20",
  },
  {
    icon: MessageSquare,
    title: "Team Collaboration",
    desc: "Built-in channels, direct messaging, file sharing, and community spaces — no external tools needed.",
    color: "bg-sky-500/10",
    iconColor: "text-sky-400",
    borderColor: "hover:border-sky-500/20",
  },
  {
    icon: Shield,
    title: "Enterprise Security",
    desc: "Eight user roles, multi-tenant data isolation, audit logs, and granular permission controls.",
    color: "bg-teal-500/10",
    iconColor: "text-teal-400",
    borderColor: "hover:border-teal-500/20",
    image: "/images/screenshots/dashboard.png",
  },
];

export default function FeatureShowcase() {
  const { ref, visible } = useScrollReveal<HTMLDivElement>();

  return (
    <section
      id="features"
      className="py-20 sm:py-24 lg:py-32 bg-slate-50 relative overflow-hidden"
    >
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[min(600px,120vw)] h-[min(300px,50vw)] bg-blue-600/[0.04] blur-[120px] pointer-events-none" />

      <div ref={ref} className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className={`text-center max-w-2xl mx-auto mb-14 sm:mb-18 ${revealClass(visible)}`}>
          <p className="text-blue-600 text-xs font-semibold uppercase tracking-[0.2em] mb-3">
            Platform
          </p>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 leading-tight">
            HR, attendance, payroll & project management
            <br className="hidden sm:block" />
            in one platform
          </h2>
          <p className="mt-4 text-slate-600 text-base sm:text-lg leading-relaxed">
            Ten powerful modules with real product screens — not just icons.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              style={{ transitionDelay: `${Math.min(i * 60, 300)}ms` }}
              className={`group relative rounded-2xl border border-slate-200/80 bg-white overflow-hidden ${f.borderColor} hover:shadow-md transition-all duration-300 ${revealClass(visible)}`}
            >
              {f.image && (
                <div className="relative h-36 border-b border-slate-100 bg-slate-100 overflow-hidden">
                  <Image
                    src={f.image}
                    alt={f.title}
                    fill
                    className="object-cover object-top group-hover:scale-[1.02] transition-transform duration-500"
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                </div>
              )}
              <div className="p-6">
                <div
                  className={`w-11 h-11 rounded-xl ${f.color} flex items-center justify-center mb-4`}
                >
                  <f.icon className={`w-5 h-5 ${f.iconColor}`} />
                </div>
                <h3 className="text-[15px] font-semibold text-slate-900 mb-2">
                  {f.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
