"use client";

import { UserPlus, Settings, Rocket } from "lucide-react";
import { useScrollReveal, revealClass } from "./useScrollReveal";

const STEPS = [
  {
    icon: UserPlus,
    step: "01",
    title: "Sign up & add your team",
    desc: "Create your company workspace, import employees, and assign roles in minutes.",
  },
  {
    icon: Settings,
    step: "02",
    title: "Configure attendance & project management",
    desc: "Set leave policies, connect biometric devices, and launch project workflows.",
  },
  {
    icon: Rocket,
    step: "03",
    title: "Run payroll & track delivery",
    desc: "Automate payslips, monitor tasks, and manage workforce operations from one place.",
  },
];

export default function HowItWorksSection() {
  const { ref, visible } = useScrollReveal<HTMLDivElement>();

  return (
    <section className="py-20 sm:py-24 bg-white border-t border-slate-200">
      <div ref={ref} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className={`text-center max-w-2xl mx-auto mb-14 ${revealClass(visible)}`}>
          <p className="text-blue-600 text-xs font-semibold uppercase tracking-[0.2em] mb-3">
            How it works
          </p>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 leading-tight">
            Go live in three simple steps
          </h2>
          <p className="mt-4 text-slate-600 text-base sm:text-lg">
            From signup to payroll and project tracking — no complex setup required.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
          {STEPS.map((s, i) => (
            <div
              key={s.step}
              style={{ transitionDelay: `${i * 100}ms` }}
              className={`relative rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-8 ${revealClass(visible)}`}
            >
              <div className="flex items-center justify-between mb-5">
                <div className="w-12 h-12 rounded-xl bg-blue-600/10 flex items-center justify-center">
                  <s.icon className="w-6 h-6 text-blue-600" />
                </div>
                <span className="text-3xl font-bold text-slate-200">{s.step}</span>
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">{s.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
