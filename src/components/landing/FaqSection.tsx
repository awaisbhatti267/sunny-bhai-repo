"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    q: "Does EmpHCM support biometric devices?",
    a: "Yes — we integrate with ZKTeco and other ADMS-compatible biometric hardware for real-time attendance sync. Fingerprint, face recognition, and card-based systems are all supported.",
  },
  {
    q: "How quickly can we onboard our team?",
    a: "Most companies are fully onboarded within 2–4 weeks. This includes data migration, user setup, policy configuration, and training. We provide dedicated onboarding support throughout.",
  },
  {
    q: "Can we generate payslips and HR letters automatically?",
    a: "Absolutely. EmpHCM includes an automated payroll engine that generates payslips with tax calculations, plus 40+ HR letter templates with QR code verification.",
  },
  {
    q: "Is our data secure?",
    a: "We use 256-bit SSL encryption, role-based access control with 6 permission levels, multi-tenant data isolation, and regular security audits. All data is hosted on enterprise-grade infrastructure.",
  },
  {
    q: "What roles and permissions does EmpHCM support?",
    a: "Eight user roles: Super Admin, HR Manager, HR, Department Head, Company PM, Employee, Finance, and Recruiter. Each has granular permissions controlling access to modules, data, and actions.",
  },
  {
    q: "Can we customize leave policies and holidays?",
    a: "Yes — configure unlimited leave types with custom accrual rules, carry-forward policies, and department-specific holidays. Approval workflows are fully customizable.",
  },
  {
    q: "Is there a mobile app?",
    a: "EmpHCM is fully responsive and works beautifully on mobile browsers. Employees can check in, apply for leave, view payslips, and chat from any device.",
  },
  {
    q: "How do I get started with EmpHCM?",
    a: "Book a demo with our team — we'll walk you through attendance, payroll, and project management. Contact sales for pricing and onboarding tailored to your company size.",
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border border-slate-200/80 rounded-xl overflow-hidden hover:border-slate-300 transition-colors bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 text-left"
        aria-expanded={open}
      >
        <span className="text-sm sm:text-[15px] font-medium text-slate-900">
          {q}
        </span>
        <ChevronDown
          className={`w-4.5 h-4.5 text-slate-400 shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div
        className={`grid transition-all duration-200 ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="overflow-hidden">
          <p className="px-5 sm:px-6 pb-5 text-sm text-slate-600 leading-relaxed">
            {a}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function FaqSection() {
  return (
    <section id="faqs" className="py-20 sm:py-24 lg:py-32 bg-slate-50">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12 sm:mb-14">
          <p className="text-blue-600 text-xs font-semibold uppercase tracking-[0.2em] mb-3">
            Support
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Frequently asked questions
          </h2>
          <p className="mt-3 text-slate-600 text-base">
            Can&apos;t find what you&apos;re looking for?{" "}
            <a
              href="#book-demo"
              className="text-blue-600 hover:text-blue-700 font-medium"
            >
              Contact our team
            </a>
          </p>
        </div>

        <div className="space-y-3">
          {FAQS.map((f) => (
            <FaqItem key={f.q} q={f.q} a={f.a} />
          ))}
        </div>
      </div>
    </section>
  );
}
