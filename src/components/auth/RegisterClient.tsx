"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginAction } from "@/app/actions/auth";
import {
  ArrowRight, ArrowLeft, CheckCircle, Building2, Users, Globe,
  Lock, Zap, ChevronRight, Briefcase, Shield, BarChart3,
} from "lucide-react";

/* ─── Feature cards shown on the left panel ─── */
const FEATURES = [
  { icon: Users,     title: "Complete Employee Management",   desc: "Full lifecycle from hire to retire" },
  { icon: BarChart3, title: "Real-time Analytics",            desc: "Live dashboards and smart reports" },
  { icon: Shield,    title: "Secure & Compliant",             desc: "Role-based access control" },
  { icon: Briefcase, title: "15+ Integrated Modules",         desc: "Payroll, leave, training and more" },
];

/* ─── SVG Illustration for register left panel ─── */
function SetupIllustration() {
  return (
    <svg viewBox="0 0 480 340" className="w-full" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Outer card */}
      <rect x="20" y="20" width="440" height="300" rx="16" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" strokeWidth="1"/>

      {/* Step progress bar */}
      <text x="40" y="52" fill="rgba(255,255,255,0.6)" fontSize="11" fontWeight="700">Company Setup</text>
      <rect x="40" y="60" width="380" height="5" rx="3" fill="rgba(255,255,255,0.08)"/>
      <rect x="40" y="60" width="190" height="5" rx="3" fill="url(#prog)"/>
      <defs>
        <linearGradient id="prog" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3b82f6"/>
          <stop offset="100%" stopColor="#60a5fa"/>
        </linearGradient>
      </defs>
      {[0, 1, 2, 3].map(i => (
        <g key={i}>
          <circle cx={40 + i * 126} cy={62} r="8" fill={i <= 1 ? "#3b82f6" : "rgba(255,255,255,0.12)"} stroke={i <= 1 ? "#60a5fa" : "transparent"} strokeWidth="2"/>
          {i <= 1 && <text x={40 + i * 126} y={66} textAnchor="middle" fill="white" fontSize="8" fontWeight="bold">✓</text>}
          {i > 1 && <text x={40 + i * 126} y={66} textAnchor="middle" fill="rgba(255,255,255,0.3)" fontSize="8">{i + 1}</text>}
        </g>
      ))}

      {/* Form card */}
      <rect x="40" y="85" width="390" height="220" rx="12" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.08)" strokeWidth="0.8"/>

      {/* Company icon + title */}
      <rect x="58" y="102" width="36" height="36" rx="10" fill="rgba(59,130,246,0.25)"/>
      <rect x="66" y="110" width="20" height="20" rx="4" fill="#3b82f6"/>
      <text x="76" y="124" textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">C</text>
      <text x="102" y="116" fill="rgba(255,255,255,0.9)" fontSize="13" fontWeight="700">TechCorp Solutions</text>
      <text x="102" y="129" fill="rgba(255,255,255,0.35)" fontSize="9">Software Technology · 50–200 employees</text>

      {/* Fields */}
      {[
        { y: 148, label: "Company Email", val: "admin@techcorp.com", full: true },
        { y: 180, label: "Phone",         val: "+92 21 1234 5678",   full: false, x2offset: 200 },
        { y: 212, label: "City",          val: "Karachi, Pakistan",  full: false, x2offset: 200 },
      ].map((f, i) => (
        <g key={i}>
          <text x="58" y={f.y} fill="rgba(255,255,255,0.4)" fontSize="7.5" fontWeight="600">{f.label.toUpperCase()}</text>
          <rect x="58" y={f.y + 4} width={f.full ? 356 : 156} height="22" rx="6" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" strokeWidth="0.8"/>
          <text x="66" y={f.y + 19} fill="rgba(255,255,255,0.7)" fontSize="9">{f.val}</text>
          {!f.full && (
            <>
              <text x="224" y={f.y} fill="rgba(255,255,255,0.4)" fontSize="7.5" fontWeight="600">{f.label === "Phone" ? "WEBSITE" : "TIMEZONE"}</text>
              <rect x="224" y={f.y + 4} width="190" height="22" rx="6" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" strokeWidth="0.8"/>
              <text x="232" y={f.y + 19} fill="rgba(255,255,255,0.4)" fontSize="9">{f.label === "Phone" ? "techcorp.com" : "Asia/Karachi"}</text>
            </>
          )}
        </g>
      ))}

      {/* Password field */}
      <text x="58" y="244" fill="rgba(255,255,255,0.4)" fontSize="7.5" fontWeight="600">ADMIN PASSWORD</text>
      <rect x="58" y="248" width="356" height="22" rx="6" fill="rgba(255,255,255,0.06)" stroke="rgba(59,130,246,0.6)" strokeWidth="1.5"/>
      <text x="66" y="263" fill="rgba(255,255,255,0.4)" fontSize="9">••••••••••••</text>
      <rect x="368" y="254" width="30" height="10" rx="3" fill="#3b82f6"/>
      <text x="383" y="262" textAnchor="middle" fill="white" fontSize="7" fontWeight="bold">NEXT →</text>
    </svg>
  );
}

const STEPS = ["Company Info", "Contact Details", "Admin Setup"];

export default function RegisterClient() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    companyName: "", industry: "Technology", size: "11-50",
    country: "Pakistan", city: "", phone: "", email: "", website: "",
    adminName: "", adminEmail: "", adminPassword: "", confirmPassword: "",
  });

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const isValidEmail = (value: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const nextStep = () => {
    if (step === 0 && !form.companyName.trim())
      return setError("Company name is required");
    if (step === 1) {
      if (!form.email.trim()) return setError("Company email is required");
      if (!isValidEmail(form.email))
        return setError("Enter a valid company email (e.g. hr@yourcompany.com)");
    }
    setError("");
    setStep((s) => s + 1);
  };

  const submit = async () => {
    if (!form.adminName || !form.adminEmail || !form.adminPassword)
      return setError("All admin fields are required");
    if (!isValidEmail(form.adminEmail))
      return setError("Enter a valid admin email");
    if (!isValidEmail(form.email)) {
      setStep(1);
      return setError("Enter a valid company email on Contact Details");
    }
    if (form.adminPassword !== form.confirmPassword)
      return setError("Passwords do not match");
    if (form.adminPassword.length < 8)
      return setError("Password must be at least 8 characters");
    if (!/[A-Za-z]/.test(form.adminPassword) || !/[0-9]/.test(form.adminPassword))
      return setError("Password must include a letter and a number");

    setLoading(true);
    setError("");
    try {
      const { confirmPassword: _confirm, ...payload } = form;
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        const fieldMsg =
          data?.details?.fields?.email ||
          data?.details?.fields?.adminEmail ||
          data?.details?.fields?.adminPassword;
        throw new Error(fieldMsg || data.error || "Registration failed");
      }
      const loginResult = await loginAction(form.adminEmail, form.adminPassword);
      if (loginResult?.error) {
        router.push("/login?registered=1");
        return;
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Registration failed");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">

      {/* ═══════ LEFT PANEL ═══════ */}
      <div className="hidden lg:flex lg:w-[52%] relative bg-gradient-to-br from-[#050d1f] via-[#0c1b40] to-[#0a1530] flex-col p-0 overflow-hidden">

        {/* Glow orbs */}
        <div className="absolute top-[-60px] right-[-60px] w-[400px] h-[400px] rounded-full bg-blue-600/20 blur-[100px]" />
        <div className="absolute bottom-[-40px] left-[-40px] w-[300px] h-[300px] rounded-full bg-indigo-600/15 blur-[80px]" />

        {/* Dot grid */}
        <div className="absolute inset-0 opacity-[0.10]"
          style={{ backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.4) 1px, transparent 1px)", backgroundSize: "30px 30px" }} />

        {/* Brand top */}
        <div className="relative z-10 px-12 pt-10">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-11 h-11 bg-gradient-to-br from-blue-400 to-blue-600 rounded-2xl flex items-center justify-center shadow-xl shadow-blue-500/40">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-white text-xl font-extrabold tracking-tight">EmpHCM</span>
              <span className="ml-2 text-xs font-semibold text-blue-300 bg-blue-500/20 px-2 py-0.5 rounded-full">HCM</span>
            </div>
          </div>

          <h2 className="text-[2rem] font-extrabold text-white leading-[1.25] mb-3">
            Set up your company<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">
              in under 2 minutes
            </span>
          </h2>
          <p className="text-slate-400 text-sm leading-relaxed mb-8 max-w-xs">
            Create your workspace and get instant access to 15+ operations modules including attendance, payroll, and project workflows.
          </p>
        </div>

        {/* Illustration */}
        <div className="relative z-10 px-8">
          <div className="rounded-2xl overflow-hidden border border-white/10 bg-white/[0.02]">
            <div className="h-6 bg-white/[0.04] border-b border-white/[0.06] flex items-center gap-1.5 px-3">
              <div className="w-2.5 h-2.5 rounded-full bg-red-400/70" />
              <div className="w-2.5 h-2.5 rounded-full bg-yellow-400/70" />
              <div className="w-2.5 h-2.5 rounded-full bg-green-400/70" />
              <span className="ml-2 text-[9px] text-white/20 font-mono">Setup Wizard</span>
            </div>
            <SetupIllustration />
          </div>
        </div>

        {/* Feature list */}
        <div className="relative z-10 px-12 pt-6 pb-10">
          <div className="grid grid-cols-2 gap-2.5">
            {FEATURES.map(f => (
              <div key={f.title} className="flex items-start gap-2.5 bg-white/[0.04] border border-white/[0.07] rounded-xl p-2.5">
                <div className="w-7 h-7 bg-blue-500/20 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                  <f.icon className="w-3.5 h-3.5 text-blue-400" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-white/80 leading-tight">{f.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5 leading-tight">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ═══════ RIGHT PANEL ═══════ */}
      <div className="flex-1 flex items-center justify-center bg-white p-6 lg:p-12 overflow-y-auto">
        <div className="w-full max-w-[420px]">

          {/* Mobile header */}
          <div className="flex lg:hidden items-center gap-2 mb-8 justify-center">
            <div className="w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="text-xl font-extrabold text-slate-900">EmpHCM</span>
          </div>

          {/* Step indicator */}
          <div className="mb-8">
            <div className="flex items-center gap-1 mb-4">
              {STEPS.map((s, i) => (
                <div key={s} className="flex items-center gap-1">
                  <div className={`flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold transition-all ${i < step ? "bg-blue-600 text-white" : i === step ? "bg-blue-600 text-white ring-4 ring-blue-100" : "bg-slate-100 text-slate-400"}`}>
                    {i < step ? <CheckCircle className="w-4 h-4" /> : i + 1}
                  </div>
                  <span className={`text-xs font-semibold ${i === step ? "text-blue-600" : "text-slate-400"}`}>{s}</span>
                  {i < STEPS.length - 1 && <div className={`flex-1 h-px w-6 ${i < step ? "bg-blue-600" : "bg-slate-200"}`} />}
                </div>
              ))}
            </div>

            <p className="text-xs font-bold text-blue-600 uppercase tracking-widest mb-1">Step {step + 1} of {STEPS.length}</p>
            <h1 className="text-2xl font-extrabold text-slate-900">{STEPS[step]}</h1>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm mb-5 flex items-center gap-2">
              <Shield className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {/* ─ Step 0 ─ Company Info */}
          {step === 0 && (
            <div className="space-y-4">
              <Field label="Company Name *" placeholder="Acme Corporation">
                <input value={form.companyName} onChange={e => set("companyName", e.target.value)}
                  placeholder="Acme Corporation" required
                  className="form-input" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Industry">
                  <select value={form.industry} onChange={e => set("industry", e.target.value)} className="form-input">
                    {["Technology","Finance","Healthcare","Education","Retail","Manufacturing","Consulting","Media","Real Estate","Other"].map(i => <option key={i}>{i}</option>)}
                  </select>
                </Field>
                <Field label="Company Size">
                  <select value={form.size} onChange={e => set("size", e.target.value)} className="form-input">
                    {["1-10","11-50","51-200","201-500","500+"].map(s => <option key={s}>{s}</option>)}
                  </select>
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Country">
                  <select value={form.country} onChange={e => set("country", e.target.value)} className="form-input">
                    {["Pakistan","UAE","Saudi Arabia","UK","USA","Canada","India","Other"].map(c => <option key={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="City">
                  <input value={form.city} onChange={e => set("city", e.target.value)}
                    placeholder="Karachi" className="form-input" />
                </Field>
              </div>
            </div>
          )}

          {/* ─ Step 1 ─ Contact Details */}
          {step === 1 && (
            <div className="space-y-4">
              <Field label="Company Email *">
                <input type="email" value={form.email} onChange={e => set("email", e.target.value)}
                  placeholder="hr@yourcompany.com" required className="form-input" />
              </Field>
              <Field label="Phone Number">
                <input value={form.phone} onChange={e => set("phone", e.target.value)}
                  placeholder="+92 21 1234 5678" className="form-input" />
              </Field>
              <Field label="Website">
                <input value={form.website} onChange={e => set("website", e.target.value)}
                  placeholder="https://yourcompany.com" className="form-input" />
              </Field>
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                <div className="flex items-start gap-2">
                  <Globe className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-blue-700">Setting up: {form.companyName}</p>
                    <p className="text-xs text-blue-600 mt-0.5">{form.industry} · {form.size} employees · {form.city || form.country}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ─ Step 2 ─ Admin Account */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-1">
                <div className="flex items-start gap-2">
                  <Lock className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-amber-700">This will be the <strong>Super Admin</strong> account with full access to all modules.</p>
                </div>
              </div>
              <Field label="Admin Full Name *">
                <input value={form.adminName} onChange={e => set("adminName", e.target.value)}
                  placeholder="John Smith" required className="form-input" />
              </Field>
              <Field label="Admin Email *">
                <input type="email" value={form.adminEmail} onChange={e => set("adminEmail", e.target.value)}
                  placeholder="admin@yourcompany.com" required className="form-input" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Password *">
                  <input type="password" value={form.adminPassword} onChange={e => set("adminPassword", e.target.value)}
                    placeholder="Min. 8 characters" required className="form-input" />
                </Field>
                <Field label="Confirm Password *">
                  <input type="password" value={form.confirmPassword} onChange={e => set("confirmPassword", e.target.value)}
                    placeholder="Repeat password" required className="form-input" />
                </Field>
              </div>
              {/* Password strength indicator */}
              {form.adminPassword && (
                <div>
                  <div className="flex gap-1">
                    {[1,2,3,4].map(i => (
                      <div key={i} className={`flex-1 h-1.5 rounded-full ${
                        form.adminPassword.length >= i * 3
                          ? form.adminPassword.length >= 12 ? "bg-green-500" : form.adminPassword.length >= 8 ? "bg-yellow-500" : "bg-red-400"
                          : "bg-slate-200"
                      }`} />
                    ))}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {form.adminPassword.length < 8 ? "Too short" : form.adminPassword.length < 12 ? "Good" : "Strong password"}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Nav buttons */}
          <div className="flex gap-3 mt-8">
            {step > 0 && (
              <button onClick={() => { setStep(s => s - 1); setError(""); }}
                className="flex items-center gap-2 border-2 border-slate-200 text-slate-700 font-bold py-3 px-5 rounded-xl hover:border-slate-300 transition-all text-sm">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button onClick={nextStep}
                className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-bold py-3 px-6 rounded-xl hover:from-blue-700 hover:to-blue-800 active:scale-[0.98] transition-all text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-200">
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button onClick={submit} disabled={loading}
                className="flex-1 bg-gradient-to-r from-green-600 to-green-700 text-white font-bold py-3 px-6 rounded-xl hover:from-green-700 hover:to-green-800 active:scale-[0.98] disabled:opacity-60 transition-all text-sm flex items-center justify-center gap-2 shadow-lg shadow-green-200">
                {loading ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                    </svg>
                    Creating…
                  </>
                ) : (
                  <><CheckCircle className="w-4 h-4" /> Create Organization</>
                )}
              </button>
            )}
          </div>

          {/* Progress pills */}
          <div className="flex justify-center gap-2 mt-5">
            {STEPS.map((_, i) => (
              <div key={i} className={`rounded-full transition-all ${i === step ? "w-6 h-2 bg-blue-600" : i < step ? "w-2 h-2 bg-blue-300" : "w-2 h-2 bg-slate-200"}`} />
            ))}
          </div>

          <p className="text-center text-sm text-slate-500 mt-6">
            Already have an account?{" "}
            <Link href="/login" className="text-blue-600 hover:text-blue-700 font-bold">
              Sign in <ChevronRight className="w-3 h-3 inline" />
            </Link>
          </p>
          <p className="text-center text-xs text-slate-400 mt-3">
            <Building2 className="w-3 h-3 inline mr-1" />
            Your data is encrypted and secure
          </p>
        </div>
      </div>
    </div>
  );
}

/* Helper: labeled input wrapper */
function Field({ label, children }: { label: string; placeholder?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1.5">{label}</label>
      {children}
    </div>
  );
}
