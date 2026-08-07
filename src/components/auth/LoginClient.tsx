"use client";

import { useState, Suspense, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { Shield, CheckCircle, ArrowRight, ChevronRight, TrendingUp, Zap, Lock } from "lucide-react";

/* ─────────────── SVG Dashboard Illustration ─────────────── */
function DashboardIllustration() {
  return (
    <svg viewBox="0 0 520 400" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Main card */}
      <rect x="20" y="10" width="480" height="380" rx="16" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" strokeWidth="1"/>

      {/* Sidebar */}
      <rect x="20" y="10" width="80" height="380" rx="16" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.06)" strokeWidth="1"/>
      {/* Sidebar logo */}
      <rect x="35" y="28" width="28" height="28" rx="8" fill="#3b82f6"/>
      <text x="49" y="47" textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">W</text>
      {/* Sidebar items */}
      {[60, 82, 104, 126, 148, 170, 192].map((y, i) => (
        <g key={y}>
          <rect x="30" y={y + 65} width="60" height="16" rx="5" fill={i === 0 ? "#3b82f6" : "rgba(255,255,255,0.06)"}/>
          <rect x="36" y={y + 69} width="8" height="8" rx="2" fill={i === 0 ? "white" : "rgba(255,255,255,0.3)"}/>
        </g>
      ))}

      {/* Top bar */}
      <rect x="100" y="10" width="400" height="38" rx="0" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5"/>
      <rect x="112" y="19" width="140" height="20" rx="6" fill="rgba(255,255,255,0.06)"/>
      <circle cx="460" cy="29" r="12" fill="rgba(255,255,255,0.08)"/>
      <circle cx="487" cy="29" r="10" fill="#3b82f6"/>
      <text x="487" y="33" textAnchor="middle" fill="white" fontSize="9" fontWeight="bold">SA</text>

      {/* Title */}
      <text x="112" y="70" fill="rgba(255,255,255,0.9)" fontSize="13" fontWeight="700">Dashboard Overview</text>
      <text x="112" y="83" fill="rgba(255,255,255,0.4)" fontSize="9">Sunday, June 21, 2026</text>

      {/* Stat cards row */}
      {[
        { x: 112, color: "#3b82f6", label: "Employees", val: "124" },
        { x: 200, color: "#22c55e", label: "Present", val: "98" },
        { x: 288, color: "#f59e0b", label: "On Leave", val: "12" },
        { x: 376, color: "#8b5cf6", label: "Tasks", val: "37" },
      ].map(c => (
        <g key={c.x}>
          <rect x={c.x} y="93" width="80" height="52" rx="8" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.08)" strokeWidth="0.8"/>
          <rect x={c.x + 8} y="100" width="14" height="14" rx="4" fill={c.color + "33"}/>
          <rect x={c.x + 11} y="103" width="8" height="8" rx="2" fill={c.color}/>
          <text x={c.x + 8} y="126" fill="white" fontSize="15" fontWeight="800">{c.val}</text>
          <text x={c.x + 8} y="136" fill="rgba(255,255,255,0.4)" fontSize="7.5">{c.label}</text>
        </g>
      ))}

      {/* Employee list panel */}
      <rect x="112" y="155" width="230" height="180" rx="8" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.07)" strokeWidth="0.8"/>
      <text x="124" y="172" fill="rgba(255,255,255,0.8)" fontSize="10" fontWeight="600">Recent Employees</text>
      {[
        { name: "Ahmed Raza",   dept: "Engineering",  col: "#3b82f6" },
        { name: "Sarah Khan",   dept: "HR Dept.",      col: "#8b5cf6" },
        { name: "Usman Ali",    dept: "Finance",       col: "#22c55e" },
        { name: "Fatima Noor",  dept: "Marketing",     col: "#f59e0b" },
        { name: "Bilal Sheikh", dept: "Operations",    col: "#ec4899" },
      ].map((emp, i) => (
        <g key={emp.name}>
          <circle cx="128" cy={189 + i * 26} r="10" fill={emp.col + "33"}/>
          <text x="128" y={193 + i * 26} textAnchor="middle" fill={emp.col} fontSize="8" fontWeight="bold">{emp.name[0]}</text>
          <text x="144" y={187 + i * 26} fill="rgba(255,255,255,0.8)" fontSize="9" fontWeight="600">{emp.name}</text>
          <text x="144" y={197 + i * 26} fill="rgba(255,255,255,0.35)" fontSize="7.5">{emp.dept}</text>
          <rect x="280" y={185 + i * 26} width="38" height="12" rx="4" fill={i < 3 ? "#22c55e22" : "#f59e0b22"}/>
          <text x="299" y={194 + i * 26} textAnchor="middle" fill={i < 3 ? "#22c55e" : "#f59e0b"} fontSize="7">{i < 3 ? "Active" : "Leave"}</text>
        </g>
      ))}

      {/* Attendance chart */}
      <rect x="352" y="155" width="148" height="88" rx="8" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.07)" strokeWidth="0.8"/>
      <text x="362" y="171" fill="rgba(255,255,255,0.8)" fontSize="10" fontWeight="600">Attendance</text>
      {/* Donut */}
      <circle cx="402" cy="215" r="28" stroke="rgba(255,255,255,0.08)" strokeWidth="10" fill="none"/>
      <circle cx="402" cy="215" r="28" stroke="#3b82f6" strokeWidth="10" fill="none" strokeDasharray="117 59" strokeLinecap="round" strokeDashoffset="-18" transform="rotate(-90 402 215)"/>
      <circle cx="402" cy="215" r="28" stroke="#22c55e" strokeWidth="10" fill="none" strokeDasharray="35 141" strokeLinecap="round" strokeDashoffset="-135" transform="rotate(-90 402 215)"/>
      <text x="402" y="212" textAnchor="middle" fill="white" fontSize="11" fontWeight="800">79%</text>
      <text x="402" y="222" textAnchor="middle" fill="rgba(255,255,255,0.4)" fontSize="7">Present</text>
      {/* Legend */}
      <rect x="435" y="200" width="7" height="7" rx="1.5" fill="#3b82f6"/>
      <text x="445" y="207" fill="rgba(255,255,255,0.5)" fontSize="7">Present</text>
      <rect x="435" y="215" width="7" height="7" rx="1.5" fill="#22c55e"/>
      <text x="445" y="222" fill="rgba(255,255,255,0.5)" fontSize="7">Leave</text>

      {/* Bar chart */}
      <rect x="352" y="253" width="148" height="82" rx="8" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.07)" strokeWidth="0.8"/>
      <text x="362" y="269" fill="rgba(255,255,255,0.8)" fontSize="10" fontWeight="600">Monthly Payroll</text>
      {[
        { h: 30, x: 366, m: "Jan" }, { h: 45, x: 386, m: "Feb" }, { h: 35, x: 406, m: "Mar" },
        { h: 52, x: 426, m: "Apr" }, { h: 40, x: 446, m: "May" }, { h: 58, x: 466, m: "Jun" },
      ].map(b => (
        <g key={b.m}>
          <rect x={b.x} y={298 - b.h} width="14" height={b.h} rx="3" fill={b.m === "Jun" ? "#3b82f6" : "rgba(99,102,241,0.4)"}/>
          <text x={b.x + 7} y="317" textAnchor="middle" fill="rgba(255,255,255,0.3)" fontSize="6.5">{b.m}</text>
        </g>
      ))}

      {/* Leave calendar snippet */}
      <rect x="112" y="345" width="388" height="40" rx="8" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.07)" strokeWidth="0.8"/>
      <text x="125" y="359" fill="rgba(255,255,255,0.5)" fontSize="8">Leave Calendar</text>
      {[...Array(14)].map((_, i) => (
        <rect
          key={i} x={165 + i * 22} y="350" width="17" height="24" rx="4"
          fill={[2, 5, 9].includes(i) ? "rgba(59,130,246,0.4)" : [3, 10].includes(i) ? "rgba(34,197,94,0.3)" : "rgba(255,255,255,0.04)"}
          stroke="rgba(255,255,255,0.06)" strokeWidth="0.5"
        />
      ))}
    </svg>
  );
}

function LoginForm() {
  const searchParams = useSearchParams();
  const registered = searchParams.get("registered");

  const [email, setEmail]         = useState("");
  const [password, setPassword]   = useState("");
  const [error, setError]         = useState("");
  const [isPending, startTransition] = useTransition();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const result = await loginAction(email, password);
      if (result?.error) setError(result.error);
    });
  };

  const fillDemo = (role: string) => {
    const c: Record<string, { email: string; password: string }> = {
      admin:     { email: "admin@hcm.com",      password: "Admin@123" },
      hr:        { email: "hr@hcm.com",         password: "Hr@123456" },
      employee:  { email: "ahmed@hcm.com",      password: "Emp@123456" },
      depthead:  { email: "depthead@hcm.com",   password: "Role@123456" },
      finance:   { email: "finance@hcm.com",    password: "Role@123456" },
      recruiter: { email: "recruiter@hcm.com",  password: "Role@123456" },
    };
    setEmail(c[role].email);
    setPassword(c[role].password);
  };

  return (
    <div className="min-h-screen flex">

      {/* ═══════ LEFT PANEL ═══════ */}
      <div className="hidden lg:flex lg:w-[58%] relative bg-gradient-to-br from-[#050d1f] via-[#0f1f4a] to-[#0d1a3e] flex-col p-0 overflow-hidden">

        {/* Animated glow orbs */}
        <div className="absolute top-[-80px] left-[-80px] w-[420px] h-[420px] rounded-full bg-blue-600/20 blur-[100px] animate-pulse" />
        <div className="absolute bottom-[-60px] right-[-60px] w-[360px] h-[360px] rounded-full bg-indigo-600/20 blur-[100px] animate-pulse" style={{ animationDelay: "1s" }} />
        <div className="absolute top-[40%] right-[10%] w-[200px] h-[200px] rounded-full bg-cyan-500/10 blur-[80px]" />

        {/* Dot grid overlay */}
        <div className="absolute inset-0 opacity-[0.12]"
          style={{ backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.4) 1px, transparent 1px)", backgroundSize: "32px 32px" }} />

        {/* Top branding */}
        <div className="relative z-10 px-12 pt-10 pb-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-blue-400 to-blue-600 rounded-2xl flex items-center justify-center shadow-xl shadow-blue-500/40">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-white text-xl font-extrabold tracking-tight">WorkNest</span>
              <span className="ml-2 text-xs font-semibold text-blue-300 bg-blue-500/20 px-2 py-0.5 rounded-full">HCM Platform</span>
            </div>
          </div>
        </div>

        {/* Headline */}
        <div className="relative z-10 px-12 pb-6">
          <h2 className="text-[2.2rem] font-extrabold text-white leading-[1.2] mb-3">
            The complete HR suite<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-400">
              your team deserves
            </span>
          </h2>
          <p className="text-slate-400 text-sm leading-relaxed max-w-sm">
            Hire, manage, pay, and grow your workforce from one intelligent platform — with real-time data at every step.
          </p>
        </div>

        {/* Dashboard Illustration */}
        <div className="relative z-10 flex-1 px-8 pb-0 flex items-end">
          <div className="w-full rounded-t-2xl overflow-hidden border border-white/10 bg-white/[0.02] shadow-2xl shadow-black/40">
            <div className="h-6 bg-white/[0.04] border-b border-white/[0.06] flex items-center gap-1.5 px-3">
              <div className="w-2.5 h-2.5 rounded-full bg-red-400/70" />
              <div className="w-2.5 h-2.5 rounded-full bg-yellow-400/70" />
              <div className="w-2.5 h-2.5 rounded-full bg-green-400/70" />
              <span className="ml-2 text-[9px] text-white/20 font-mono">worknest.app/dashboard</span>
            </div>
            <DashboardIllustration />
          </div>
        </div>
      </div>

      {/* ═══════ RIGHT PANEL ═══════ */}
      <div className="flex-1 flex items-center justify-center bg-white p-6 lg:p-12">
        <div className="w-full max-w-[400px]">

          {/* Mobile header */}
          <div className="flex lg:hidden items-center gap-2 mb-8 justify-center">
            <div className="w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center">
              <Zap className="w-4.5 h-4.5 text-white" />
            </div>
            <span className="text-xl font-extrabold text-slate-900">WorkNest</span>
          </div>

          {/* Header text */}
          <div className="mb-8">
            <p className="text-xs font-bold text-blue-600 uppercase tracking-widest mb-2">Welcome back</p>
            <h1 className="text-[1.75rem] font-extrabold text-slate-900 leading-tight">Sign in to your workspace</h1>
            <p className="text-slate-500 text-sm mt-1.5">Enter your credentials to access the HCM platform</p>
          </div>

          {/* Alerts */}
          {registered && (
            <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 rounded-xl px-4 py-3 text-sm mb-5">
              <CheckCircle className="w-4 h-4 flex-shrink-0" />
              Company registered! Sign in with your admin credentials.
            </div>
          )}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm mb-5 flex items-center gap-2">
              <Lock className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">Email Address</label>
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)}
                required autoComplete="email"
                className="w-full border-2 border-slate-200 text-slate-900 bg-slate-50 rounded-xl px-4 py-3.5 text-sm focus:outline-none focus:border-blue-500 focus:bg-white transition-all placeholder:text-slate-400"
                placeholder="you@company.com"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">Password</label>
              <input
                type="password" value={password} onChange={e => setPassword(e.target.value)}
                required autoComplete="current-password"
                className="w-full border-2 border-slate-200 text-slate-900 bg-slate-50 rounded-xl px-4 py-3.5 text-sm focus:outline-none focus:border-blue-500 focus:bg-white transition-all placeholder:text-slate-400"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit" disabled={isPending}
              className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 active:scale-[0.98] disabled:opacity-60 text-white font-bold py-3.5 rounded-xl transition-all text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-200 mt-1"
            >
              {isPending ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Signing in…
                </>
              ) : (
                <>Sign In <ArrowRight className="w-4 h-4" /></>
              )}
            </button>
          </form>

          {process.env.NODE_ENV === "development" && (
            <>
              <div className="flex items-center gap-3 my-6">
                <div className="flex-1 h-px bg-slate-200" />
                <span className="text-xs text-slate-400 font-medium">Quick Demo Access</span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: "Super Admin", role: "admin",     icon: "👑", color: "border-purple-200 bg-purple-50 text-purple-700 hover:border-purple-400 hover:bg-purple-100" },
                  { label: "HR Manager",  role: "hr",        icon: "👔", color: "border-blue-200 bg-blue-50 text-blue-700 hover:border-blue-400 hover:bg-blue-100" },
                  { label: "Employee",    role: "employee",  icon: "👤", color: "border-green-200 bg-green-50 text-green-700 hover:border-green-400 hover:bg-green-100" },
                  { label: "Dept Head",   role: "depthead",  icon: "📋", color: "border-cyan-200 bg-cyan-50 text-cyan-700 hover:border-cyan-400 hover:bg-cyan-100" },
                  { label: "Finance",     role: "finance",   icon: "💰", color: "border-yellow-200 bg-yellow-50 text-yellow-800 hover:border-yellow-400 hover:bg-yellow-100" },
                  { label: "Recruiter",   role: "recruiter", icon: "🎯", color: "border-orange-200 bg-orange-50 text-orange-700 hover:border-orange-400 hover:bg-orange-100" },
                ].map(d => (
                  <button key={d.role} type="button" onClick={() => fillDemo(d.role)}
                    className={`text-xs border-2 rounded-xl py-2.5 px-1 font-semibold transition-all flex flex-col items-center gap-0.5 ${d.color}`}>
                    <span className="text-base">{d.icon}</span>
                    {d.label}
                    <ChevronRight className="w-3 h-3 rotate-90 opacity-40" />
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-400 text-center mt-2">Click a role to auto-fill credentials</p>
            </>
          )}

          {/* Register link */}
          <div className="mt-8 text-center">
            <p className="text-sm text-slate-500">
              New company?{" "}
              <Link href="/register" className="text-blue-600 hover:text-blue-700 font-bold">
                Register your organization →
              </Link>
            </p>
          </div>

          {/* Trust row */}
          <div className="flex items-center justify-center gap-5 mt-6 pt-5 border-t border-slate-100">
            {[
              { icon: Shield,     label: "SSL Secured" },
              { icon: TrendingUp, label: "Real-time" },
              { icon: CheckCircle, label: "99.9% Uptime" },
            ].map(b => (
              <div key={b.label} className="flex items-center gap-1 text-xs text-slate-400">
                <b.icon className="w-3.5 h-3.5 text-slate-400" />
                {b.label}
              </div>
            ))}
          </div>
          <p className="text-center text-slate-400 text-xs mt-3">© {new Date().getFullYear()} WorkNest HCM. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
}

export default function LoginClient() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
          Loading…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
