"use client";

import { Fingerprint, Mail, Building2, MapPin } from "lucide-react";
import { useScrollReveal, revealClass } from "./useScrollReveal";

const TRUST_ITEMS = [
  { icon: MapPin, label: "Built for growing teams in Pakistan & MENA" },
  { icon: Fingerprint, label: "ZKTeco biometric & ADMS ready" },
  { icon: Building2, label: "HR · Attendance · Project Management · Payroll" },
  { icon: Mail, label: "Enterprise email alerts & notifications" },
];

export default function TrustStrip() {
  const { ref, visible } = useScrollReveal<HTMLDivElement>();

  return (
    <section className="border-y border-slate-200 bg-white py-4">
      <div
        ref={ref}
        className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${revealClass(visible)}`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center justify-center gap-x-8 gap-y-3">
          {TRUST_ITEMS.map((item) => (
            <div
              key={item.label}
              className="inline-flex items-center justify-center sm:justify-start gap-2 text-xs sm:text-sm text-slate-600 text-center sm:text-left max-w-xs mx-auto sm:mx-0"
            >
              <item.icon className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="leading-snug">{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
