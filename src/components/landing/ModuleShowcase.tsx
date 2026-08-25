"use client";

import { useState } from "react";
import Image from "next/image";
import { useScrollReveal, revealClass } from "./useScrollReveal";

const MODULES = [
  {
    id: "attendance",
    label: "Attendance",
    title: "Real-time attendance & leave",
    desc: "Track check-ins, shifts, biometric sync, and leave balances with manager approvals.",
    image: "/images/screenshots/attendance.png",
  },
  {
    id: "payroll",
    label: "Payroll",
    title: "Payroll runs & payslips",
    desc: "Generate payslips, manage deductions, and export finance-ready payroll reports.",
    image: "/images/screenshots/payroll.png",
  },
  {
    id: "project-management",
    label: "Project Management",
    title: "Project & task management",
    desc: "Assign work, track deadlines, and monitor team delivery alongside HR operations.",
    image: "/images/screenshots/tasks.png",
  },
  {
    id: "dashboard",
    label: "Dashboard",
    title: "Unified operations control",
    desc: "See workforce metrics, open tasks, and module shortcuts from one executive view.",
    image: "/images/screenshots/dashboard.png",
  },
];

export default function ModuleShowcase() {
  const [active, setActive] = useState(MODULES[0].id);
  const current = MODULES.find((m) => m.id === active) ?? MODULES[0];
  const { ref, visible } = useScrollReveal<HTMLDivElement>();

  return (
    <section id="solutions" className="py-20 sm:py-24 lg:py-28 bg-white">
      <div ref={ref} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className={`text-center max-w-2xl mx-auto mb-12 ${revealClass(visible)}`}>
          <p className="text-blue-600 text-xs font-semibold uppercase tracking-[0.2em] mb-3">
            Product preview
          </p>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 leading-tight">
            See EmpHCM modules in action
          </h2>
          <p className="mt-4 text-slate-600 text-base sm:text-lg">
            Real screens from the platform — attendance, payroll, project management, and dashboard.
          </p>
        </div>

        <div
          className={`grid lg:grid-cols-5 gap-8 lg:gap-10 items-start ${revealClass(visible, "delay-150")}`}
        >
          <div className="lg:col-span-2 grid grid-cols-2 lg:flex lg:flex-col gap-2">
            {MODULES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setActive(m.id)}
                className={`text-left px-3 sm:px-4 py-3 rounded-xl border text-xs sm:text-sm font-semibold transition-all min-w-0 ${
                  active === m.id
                    ? "border-blue-600 bg-blue-50 text-blue-700 shadow-sm"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="lg:col-span-3">
            <div className="mb-4">
              <h3 className="text-xl font-bold text-slate-900">{current.title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{current.desc}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-lg shadow-slate-200/60">
              <div className="h-9 bg-slate-50 border-b border-slate-200 flex items-center px-3 gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
                <span className="ml-2 text-[10px] text-slate-400 font-mono">
                  emphcm.com/dashboard
                </span>
              </div>
              <div className="relative aspect-[16/10] bg-slate-100">
                <Image
                  key={current.image}
                  src={current.image}
                  alt={current.title}
                  fill
                  className="object-cover object-top transition-opacity duration-500"
                  sizes="(max-width: 1024px) 100vw, 60vw"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
