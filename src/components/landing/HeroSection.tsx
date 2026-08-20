"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { HeroProductPreview } from "./HeroProductPreview";

export default function HeroSection() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const fade = (delay: string) =>
    `transition-all duration-700 ${delay} ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"}`;

  return (
    <section className="relative flex flex-col bg-gradient-to-b from-slate-50 via-white to-slate-50 overflow-hidden">
      {/* ── Background layers ── */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Radial glow */}
        <div className="absolute top-[10%] left-1/2 -translate-x-1/2 w-[min(900px,140vw)] h-[min(600px,80vw)] rounded-full bg-blue-600/[0.07] blur-[150px]" />
        <div className="absolute bottom-[5%] left-[20%] w-[min(400px,70vw)] h-[min(400px,70vw)] rounded-full bg-indigo-500/[0.06] blur-[120px]" />
        <div className="absolute top-[30%] right-[10%] w-[min(300px,55vw)] h-[min(300px,55vw)] rounded-full bg-cyan-500/[0.04] blur-[100px]" />
        {/* Grid */}
        <div
          className="absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,1) 1px, transparent 1px)",
            backgroundSize: "72px 72px",
          }}
        />
        {/* Gradient fade at bottom */}
        <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-slate-50 to-transparent" />
      </div>

      {/* ── Content ── */}
      {/* Header offset — pt-[100px] from top */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-[100px] pb-10">
        <div className="lg:grid lg:grid-cols-2 lg:gap-10 lg:items-start">
          <div className={`${fade("delay-[0ms]")} order-2 lg:order-1`}>
            {/* Headline */}
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold text-slate-900 leading-[1.08] tracking-tight">
              The modern operations platform for workforce and project teams
            </h1>

            {/* Subtitle */}
            <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Attendance, payroll, project management, task tracking, HR letters,
              and team collaboration — all in one intelligent platform that scales
              with your business
            </p>

            {/* CTAs */}
            <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4">
              <Link
                href="#book-demo"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 rounded-xl transition-all shadow-sm shadow-blue-200 active:scale-[0.98]"
              >
                Book a Demo <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-all"
              >
                View Pricing
              </Link>
            </div>

            {/* Micro stats */}
            <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-4 max-w-xl">
              {[
                { label: "Real-time attendance", value: "ADMS ready" },
                { label: "Project management", value: "Built-in" },
                { label: "Payroll & payslips", value: "Automated" },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
                >
                  <p className="text-xs text-slate-500">{s.label}</p>
                  <p className="text-sm font-semibold text-slate-900 mt-0.5">
                    {s.value}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Video */}
          <div id="demo-video" className={fade("delay-[150ms]") + " order-1 lg:order-2 mt-0 mb-6 lg:mb-0"}>
            <div className="relative group overflow-hidden rounded-3xl">
              <div className="absolute -inset-2 sm:-inset-3 bg-gradient-to-r from-blue-600/10 via-indigo-500/10 to-cyan-500/10 rounded-3xl blur-2xl opacity-80 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

              <div className="relative rounded-3xl overflow-hidden border border-slate-200 bg-white shadow-[0_25px_70px_-35px_rgba(2,6,23,0.25)]">
                {/* Browser chrome */}
                <div className="h-10 bg-slate-50 border-b border-slate-200 flex items-center px-4 gap-2">
                  <div className="flex gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-[#ff5f57]" />
                    <div className="w-3 h-3 rounded-full bg-[#febc2e]" />
                    <div className="w-3 h-3 rounded-full bg-[#28c840]" />
                  </div>
                  <div className="ml-2 text-[10px] sm:text-xs text-slate-500 font-mono truncate">
                    emphcm.com/dashboard
                  </div>
                </div>

                {/* Product preview — auto-rotating real screenshots */}
                <HeroProductPreview />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
