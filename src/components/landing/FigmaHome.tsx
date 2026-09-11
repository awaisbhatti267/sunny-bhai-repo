"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { LandingChatWidget } from "@/components/landing/LandingChatWidget";

const ASSET = "/landing/figma";

const NAV = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Solution", href: "/#platform" },
  { label: "Pricing", href: "/pricing" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
];

const TRUST_CHIPS = [
  { icon: `${ASSET}/icon-building.svg`, label: "Companies: 500+" },
  { icon: `${ASSET}/icon-shield.svg`, label: "Retetntion: 98%" },
  { icon: `${ASSET}/icon-setting.svg`, label: "Setup Time: 1 Day" },
];

const LOGOS = [
  { src: `${ASSET}/logo-google.svg`, alt: "Google" },
  { src: `${ASSET}/logo-facebook.svg`, alt: "Facebook" },
  { src: `${ASSET}/logo-youtube.svg`, alt: "YouTube" },
  { src: `${ASSET}/logo-pinterest.svg`, alt: "Pinterest" },
  { src: `${ASSET}/logo-webflow.svg`, alt: "Webflow" },
];

const BADGES = [
  { src: `${ASSET}/badge-1.svg`, label: "Pakistan & MENA" },
  { src: `${ASSET}/badge-2.svg`, label: "Biometric Ready" },
  { src: `${ASSET}/badge-3.svg`, label: "All-in-One" },
  { src: `${ASSET}/badge-4.svg`, label: "Smart Alerts" },
];

const FEATURE_CARDS = [
  { icon: `${ASSET}/feat-1.svg`, title: "ADMS ready", body: "Real-time attendance" },
  { icon: `${ASSET}/feat-2.svg`, title: "Built-in", body: "Project management" },
  { icon: `${ASSET}/feat-3.svg`, title: "Automated", body: "Payroll & payslips" },
];

const PREVIEW_TABS = ["Attendance", "PayRoll", "Dashboard", "Project Management"] as const;

const MODULES = [
  {
    icon: `${ASSET}/module-1.svg`,
    title: "Biometric Attendance",
    body: "ZKTeco ADMS integration with real-time sync. Track check-in/out, overtime, WFH — with presence-aware active hours.",
  },
  {
    icon: `${ASSET}/module-2.svg`,
    title: "Project Management",
    body: "ZKTeco ADMS integration with real-time sync. Track check-in/out, overtime, WFH — with presence-aware active hours.",
  },
  {
    icon: `${ASSET}/module-3.svg`,
    title: "Automated Payroll",
    body: "Generate payslips with tax calculations, deductions, and allowances. Bulk processing for hundreds of employees.",
  },
  {
    icon: `${ASSET}/module-4.svg`,
    title: "Leave Management",
    body: "Configurable leave types, approval workflows, balance tracking, and department-wise holiday calendars.",
  },
  {
    icon: `${ASSET}/module-5.svg`,
    title: "40+ HR Documents",
    body: "Experience letters, salary certificates, NOCs — with QR code verification and digital signatures.",
  },
  {
    icon: `${ASSET}/module-6.svg`,
    title: "Performance Reviews",
    body: "Quarterly and annual KPI scoring, 360° feedback, rating distributions, and goal tracking.",
  },
  {
    icon: `${ASSET}/module-7.svg`,
    title: "Recruitment & Onboarding",
    body: "Job postings, applicant tracking, interview scheduling, and structured onboarding checklists.",
  },
  {
    icon: `${ASSET}/module-8.svg`,
    title: "Team Collaboration",
    body: "Built-in channels, direct messaging, file sharing, and community spaces — no external tools needed.",
  },
  {
    icon: `${ASSET}/module-9.svg`,
    title: "Enterprise Security",
    body: "Eight user roles, multi-tenant data isolation, audit logs, and granular permission controls.",
  },
];

const STEPS: {
  n: string;
  icon: string;
  title: ReactNode;
  body: string;
}[] = [
  {
    n: "1",
    icon: `${ASSET}/step-1.svg`,
    title: <span className="whitespace-nowrap">Sign up & add your team</span>,
    body: "Create your company workspace, import employees, and assign roles in minutes.",
  },
  {
    n: "2",
    icon: `${ASSET}/step-2.svg`,
    title: (
      <>
        Configure attendance &
        <br />
        project management
      </>
    ),
    body: "Set leave policies, connect biometric devices, and launch project workflows.",
  },
  {
    n: "3",
    icon: `${ASSET}/step-3.svg`,
    title: <span className="whitespace-nowrap">Run payroll & track delivery</span>,
    body: "Automate payslips, monitor tasks, and manage workforce operations from one place.",
  },
];

const FAQS = [
  {
    q: "Does EmpHCM support biometric devices?",
    a: "Yes we integrate with ZKTeco and other ADMS-compatible biometric hardware for real-time attendance sync",
  },
  {
    q: "How quickly can we onboard our team?",
    a: "Most companies are fully onboarded within 2–4 weeks. This includes data migration, user setup, policy configuration, and training.",
  },
  {
    q: "Can we generate payslips and HR letters automatically?",
    a: "Absolutely. EmpHCM includes an automated payroll engine that generates payslips with tax calculations, plus 40+ HR letter templates with QR code verification.",
  },
  {
    q: "Is our data secure?",
    a: "We use encryption, role-based access control, multi-tenant data isolation, and enterprise-grade hosting for all company data.",
  },
  {
    q: "What roles and permissions does EmpHCM support?",
    a: "Eight user roles: Super Admin, HR Manager, HR, Department Head, Company PM, Employee, Finance, and Recruiter — each with granular permissions.",
  },
  {
    q: "Can we customize leave policies and holidays?",
    a: "Yes — configure leave types with custom accrual rules, carry-forward policies, and department-specific holidays.",
  },
  {
    q: "Is there a mobile app?",
    a: "EmpHCM is fully responsive on mobile browsers. Employees can check in, apply for leave, view payslips, and chat from any device.",
  },
  {
    q: "How do I get started with EmpHCM?",
    a: "Book a demo with our team — we'll walk you through attendance, payroll, and project management.",
  },
];

function BrandMark({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="EmpHCM"
      className={`text-[36px] font-normal tracking-normal ${className}`}
      style={{
        fontFamily: "var(--font-nico-moji), 'Nico Moji', sans-serif",
        fontStyle: "normal",
        lineHeight: "normal",
      }}
    >
      <span className="text-[#FFB900]">Emp</span>
      <span className="text-[#D10056]">HCM</span>
    </Link>
  );
}

/** Slightly scaled-down CTAs (still hug content) */
function Pill({
  href,
  children,
  variant,
  className = "",
  size = "default",
}: {
  href: string;
  children: ReactNode;
  variant: "magenta" | "gold" | "outline";
  className?: string;
  size?: "default" | "compact";
}) {
  const height =
    size === "compact" ? "h-[42px]" : variant === "outline" ? "h-[50px]" : "h-[48px]";
  const pad = size === "compact" ? "px-7" : variant === "outline" ? "px-7" : "px-7";
  const text =
    size === "compact"
      ? "text-[15px] font-semibold leading-5"
      : "text-[18px] font-semibold leading-6";
  const colors =
    variant === "magenta"
      ? "bg-[#D10056] text-white"
      : variant === "gold"
        ? "bg-[#FFB900] text-[#161616]"
        : "border-[1.5px] border-[#D10056] bg-white text-[#D10056]";

  return (
    <Link
      href={href}
      className={`inline-flex ${height} w-fit shrink-0 items-center justify-center gap-1.5 rounded-full ${pad} text-center ${text} transition-opacity hover:opacity-90 ${colors} ${className}`}
      style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
    >
      {children}
    </Link>
  );
}

function SectionTitle({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <h2
      className={`mt-3 text-center text-[26px] font-semibold leading-[1.25] text-black sm:text-[34px] sm:leading-[46px] ${className}`}
      style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
    >
      {children}
    </h2>
  );
}

function SectionEyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-center font-[family-name:var(--font-inter)] text-base font-medium text-[#D10056]">
      {children}
    </p>
  );
}

export default function FigmaHome({ session }: { session: unknown }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState<(typeof PREVIEW_TABS)[number]>("Attendance");
  const [openFaq, setOpenFaq] = useState(0);
  const [demoStatus, setDemoStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [subscribed, setSubscribed] = useState(false);

  const onDemo = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setDemoStatus("sending");
    const form = new FormData(e.currentTarget);
    const body = Object.fromEntries(form.entries());
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, source: "demo" }),
      });
      setDemoStatus(res.ok ? "success" : "error");
    } catch {
      setDemoStatus("error");
    }
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-[#161616]">
      {/* Hero zone (nav + hero + logos) shares Figma wash */}
      <div
        className="relative"
        style={{
          background:
            "linear-gradient(180deg, rgba(255,185,0,0.06) 0%, rgba(209,0,86,0.06) 100%)",
        }}
      >
      {/* NAV */}
      <header className="relative z-40 mx-auto flex w-full max-w-[1440px] items-center justify-between px-6 pt-8 lg:px-[50px]">
        <BrandMark />
        <nav className="hidden items-center gap-10 lg:flex">
          {NAV.map((l) => (
            <Link
              key={l.href + l.label}
              href={l.href}
              className="font-[family-name:var(--font-nunito)] text-base leading-6 text-[#161616]"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-6 lg:flex">
          {session ? (
            <Link
              href="/dashboard"
              className="font-[family-name:var(--font-nunito)] text-base font-semibold text-[#D10056]"
            >
              Dashboard
            </Link>
          ) : (
            <Link
              href="/login"
              className="font-[family-name:var(--font-nunito)] text-base font-semibold text-[#D10056]"
            >
              Login
            </Link>
          )}
          <Pill href={session ? "/dashboard" : "/register"} variant="magenta">
            Get Started
            <Image
              src={`${ASSET}/icon-arrow-tr.svg`}
              alt=""
              width={16}
              height={16}
              className="h-4 w-4 shrink-0"
            />
          </Pill>
        </div>
        <button
          type="button"
          className="rounded-lg p-2 lg:hidden"
          aria-label="Menu"
          onClick={() => setMenuOpen((v) => !v)}
        >
          {menuOpen ? <X /> : <Menu />}
        </button>
      </header>

      {menuOpen && (
        <div className="relative z-40 mx-6 mt-3 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 lg:hidden">
          {NAV.map((l) => (
            <Link key={l.label} href={l.href} className="block py-2 text-[#161616]" onClick={() => setMenuOpen(false)}>
              {l.label}
            </Link>
          ))}
          <Link href="/login" className="block py-2 font-semibold text-[#D10056]">
            Login
          </Link>
          <Pill href="/register" variant="magenta" className="w-full !max-w-none justify-center">
            Get Started
            <Image src={`${ASSET}/icon-arrow-tr.svg`} alt="" width={16} height={16} className="h-4 w-4" />
          </Pill>
        </div>
      )}

        {/* HERO */}
        <section className="relative z-10 mx-auto max-w-[1440px] px-6 pb-10 pt-16 text-center lg:px-[50px] lg:pt-[88px]">
          <h1
            className="mx-auto max-w-[955px] text-[32px] font-semibold text-black sm:text-[42px] lg:text-[48px] lg:leading-[64px]"
            style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
          >
            The modern operations platform For workforce and project teams
          </h1>
          <p
            className="mx-auto mt-5 max-w-[875px] text-[15px] text-[#6D6D6D] sm:text-lg sm:leading-6"
            style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
          >
            Attendance, payroll, project management, task tracking, HR letters, and team collaboration — all in one
            intelligent platform that scales with your business
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-6">
            <Pill href="/#demo" variant="gold">
              Book a Demo
              <Image
                src={`${ASSET}/icon-arrow-demo.svg`}
                alt=""
                width={16}
                height={16}
                className="h-4 w-4 shrink-0"
              />
            </Pill>
            <Pill href="/pricing" variant="outline">
              View Pricing
              <Image
                src={`${ASSET}/icon-arrow-tr-magenta.svg`}
                alt=""
                width={16}
                height={16}
                className="h-4 w-4 shrink-0"
              />
            </Pill>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-8">
            {TRUST_CHIPS.map((c) => (
              <div key={c.label} className="flex items-end gap-2">
                <Image src={c.icon} alt="" width={20} height={20} className="h-5 w-5 shrink-0" />
                <span
                  className="text-[15px] font-medium leading-[19px] text-[#161616]"
                  style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
                >
                  {c.label}
                </span>
              </div>
            ))}
          </div>
          <div className="mx-auto mt-10 max-w-[1114px] overflow-hidden rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.08)]">
            <Image
              src={`${ASSET}/hero-product-node.png`}
              alt="EmpHCM product preview"
              width={1114}
              height={584}
              priority
              className="h-auto w-full"
            />
          </div>

          {/* Logo strip stays inside hero (Figma wash covers this block) */}
          <div className="mx-auto mt-12 flex w-full max-w-[1160px] flex-col items-center gap-6 pb-4">
            <p
              className="w-full text-center text-lg font-bold leading-6 text-[#0F172A]"
              style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
            >
              Powering operations at fast-growing companies
            </p>
            <div className="relative h-[96px] w-full overflow-hidden">
              <div
                className="flex h-full items-center overflow-hidden"
                style={{
                  WebkitMaskImage:
                    "linear-gradient(90deg, transparent 0%, #000 10%, #000 90%, transparent 100%)",
                  maskImage:
                    "linear-gradient(90deg, transparent 0%, #000 10%, #000 90%, transparent 100%)",
                }}
              >
                <div className="animate-logo-marquee flex h-[30px] w-max items-center gap-12 grayscale sm:gap-14">
                  {[...LOGOS, ...LOGOS].map((l, i) => (
                    <Image
                      key={`${l.alt}-${i}`}
                      src={l.src}
                      alt={l.alt}
                      width={140}
                      height={37}
                    className="!h-[30px] w-auto max-w-[130px] shrink-0 object-contain opacity-80"
                    />
                  ))}
                </div>
              </div>
              <div
                className="pointer-events-none absolute -left-6 top-1/2 z-10 h-[96px] w-[140px] -translate-y-1/2 rounded-[46px] sm:w-[198px]"
                style={{ background: "#FCF0F5", filter: "blur(60px)" }}
                aria-hidden
              />
              <div
                className="pointer-events-none absolute -right-6 top-1/2 z-10 h-[96px] w-[140px] -translate-y-1/2 rounded-[46px] sm:w-[198px]"
                style={{ background: "#FCF0F5", filter: "blur(60px)" }}
                aria-hidden
              />
            </div>
          </div>
        </section>
      </div>

      <main className="relative z-10">
        {/* Trust badges */}
        <section className="mx-auto max-w-[1170px] px-6 py-16 lg:px-[50px]">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[200px] bg-[#FFB900] px-6 py-5 sm:px-10">
            {BADGES.map((b) => (
              <div key={b.label} className="flex min-w-[140px] flex-1 items-center justify-center gap-3">
                <Image src={b.src} alt="" width={40} height={40} className="h-9 w-9 sm:h-10 sm:w-10" />
                <span className="font-[family-name:var(--font-nunito)] text-sm font-bold text-[#161616] sm:text-lg">
                  {b.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Product preview cards */}
        <section className="mx-auto max-w-[1440px] px-6 py-10 lg:px-[50px]">
          <SectionEyebrow>Product preview</SectionEyebrow>
          <SectionTitle>See EmpHCM modules in action</SectionTitle>
          <p className="mx-auto mt-3 max-w-[640px] text-center font-[family-name:var(--font-inter)] text-base capitalize text-[#696969]">
            Real Screens From The Platform — Attendance, Payroll, Project Management, And Dashboard.
          </p>
          <div className="mx-auto mt-10 grid max-w-[1160px] gap-5 sm:grid-cols-3">
            {FEATURE_CARDS.map((c) => (
              <div key={c.title} className="flex flex-col items-center rounded-2xl bg-[#FFF1F7] p-8 text-center">
                <Image src={c.icon} alt="" width={36} height={36} className="mx-auto h-9 w-9" />
                <h3
                  className="mt-4 text-[22px] font-semibold leading-7 text-[#161616]"
                  style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
                >
                  {c.title}
                </h3>
                <p
                  className="mt-1.5 text-[15px] leading-[19px] text-[#848484]"
                  style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
                >
                  {c.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Tabs + preview */}
        <section className="mx-auto max-w-[1440px] px-6 py-12 lg:px-[50px]">
          <div className="mx-auto flex max-w-[779px] flex-wrap justify-center gap-3">
            {PREVIEW_TABS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-full px-4 py-2 font-[family-name:var(--font-nunito)] text-base ${
                  tab === t
                    ? "bg-[#FFB900] text-[#161616]"
                    : "border border-[#989898] bg-white text-[#161616]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="mx-auto mt-10 grid max-w-[1340px] items-center gap-10 lg:grid-cols-2">
            <div>
              <h3 className="font-[family-name:var(--font-nunito)] text-[26px] font-semibold leading-tight text-black sm:text-[34px] sm:leading-[46px]">
                Real-time attendance & leave
              </h3>
              <p className="mt-4 font-[family-name:var(--font-inter)] text-[15px] leading-6 text-[#696969]">
                Track check-ins, shifts, biometric sync, and leave balances with manager approvals. Attendance, payroll,
                project management, task tracking, HR letters, and team collaboration — all in one intelligent platform
                that scales with your business.
              </p>
              <div className="mt-8">
                <Pill href="/#demo" variant="magenta">
                  Book a Demo
                </Pill>
              </div>
            </div>
            <div className="overflow-hidden rounded-2xl shadow-[0_16px_40px_rgba(0,0,0,0.08)]">
              <Image
                src={`${ASSET}/feature-preview.png`}
                alt="Module preview"
                width={660}
                height={346}
                className="h-auto w-full"
              />
            </div>
          </div>
        </section>

        {/* Platform modules */}
        <section id="platform" className="bg-[#FDFDFD] py-20">
          <div className="mx-auto max-w-[1440px] px-6 lg:px-[50px]">
            <SectionEyebrow>Platform</SectionEyebrow>
            <SectionTitle>One platform. Everything covered.</SectionTitle>
            <p className="mx-auto mt-3 max-w-[632px] text-center font-[family-name:var(--font-inter)] text-base text-[#696969]">
              From clocking in to closing payroll — EmpHCM brings HR, attendance, project management, and team
              collaboration into a single workspace.
            </p>
            <div className="mx-auto mt-12 grid max-w-[1340px] justify-items-center gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {MODULES.map((m) => (
                <article
                  key={m.title}
                  className="flex h-[260px] w-full max-w-[400px] flex-col items-center justify-center gap-2 rounded-2xl bg-white px-5 py-6 shadow-[0_0_8px_0_rgba(155,155,155,0.12)]"
                >
                  <Image
                    src={m.icon}
                    alt=""
                    width={64}
                    height={64}
                    className="aspect-square h-16 w-16 shrink-0"
                  />
                  <h3
                    className="w-full max-w-[360px] self-stretch text-center text-[26px] font-semibold capitalize leading-8 text-[#161616]"
                    style={{
                      fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif",
                      fontStyle: "normal",
                    }}
                  >
                    {m.title}
                  </h3>
                  <p
                    className="w-full max-w-[360px] self-stretch text-center text-[14px] font-normal capitalize leading-[18px] text-[#696969]"
                    style={{
                      fontFamily: "var(--font-inter), Inter, sans-serif",
                      fontStyle: "normal",
                    }}
                  >
                    {m.body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-[1440px] px-6 py-20 lg:px-[50px]">
          <SectionEyebrow>How it works</SectionEyebrow>
          <SectionTitle>Go live in three simple steps</SectionTitle>
          <p className="mx-auto mt-3 max-w-[548px] text-center font-[family-name:var(--font-inter)] text-base text-[#696969]">
            From signup to payroll and project tracking — no complex setup required.
          </p>
          <div className="mx-auto mt-12 grid max-w-[1340px] justify-items-center gap-5 lg:grid-cols-3">
            {STEPS.map((s) => (
              <article
                key={s.n}
                className="relative flex h-[260px] w-full max-w-[400px] flex-col items-center rounded-2xl bg-[#FFF1F7] px-4 shadow-[0_0_8px_0_rgba(0,0,0,0.12)]"
              >
                {/* Number badge */}
                <div
                  className="absolute right-4 top-4 flex h-[48px] w-[48px] items-center justify-center rounded-full border border-[#FFE9E9] shadow-[0_0_8px_0_rgba(0,0,0,0.08)]"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(255,185,0,0.06) 0%, rgba(209,0,86,0.06) 100%)",
                  }}
                >
                  <span
                    className="text-[24px] font-medium leading-7 text-[#161616]"
                    style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
                  >
                    {s.n}
                  </span>
                </div>

                <div className="flex w-full max-w-[380px] flex-1 flex-col items-center justify-center gap-5 py-6">
                  <Image
                    src={s.icon}
                    alt=""
                    width={64}
                    height={64}
                    className="h-16 w-16 shrink-0"
                  />
                  <div className="flex w-full flex-col gap-2.5 text-center">
                    <h3
                      className="w-full text-[26px] font-semibold leading-8 text-[#161616]"
                      style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
                    >
                      {s.title}
                    </h3>
                    <p
                      className="w-full text-[14px] leading-[18px] text-[#696969]"
                      style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
                    >
                      {s.body}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faqs" className="mx-auto max-w-[694px] px-6 py-16 lg:px-[50px]">
          <SectionEyebrow>Support</SectionEyebrow>
          <SectionTitle>Frequently asked questions</SectionTitle>
          <p className="mt-3 text-center font-[family-name:var(--font-inter)] text-base text-[#696969]">
            Can&apos;t find what you&apos;re looking for?{" "}
            <Link href="/contact" className="text-[#D10056] underline-offset-2 hover:underline">
              Contact our team
            </Link>
          </p>
          <div className="mt-10 divide-y divide-[#E9E9E9] border-y border-[#E9E9E9]">
            {FAQS.map((f, i) => {
              const open = openFaq === i;
              return (
                <div key={f.q} className="py-5">
                  <button
                    type="button"
                    className="flex w-full items-start justify-between gap-4 text-left"
                    onClick={() => setOpenFaq(open ? -1 : i)}
                  >
                    <span className="font-[family-name:var(--font-nunito)] text-lg font-bold text-[#161616]">
                      {f.q}
                    </span>
                    <Image
                      src={open ? `${ASSET}/icon-minus.svg` : `${ASSET}/icon-plus.svg`}
                      alt=""
                      width={18}
                      height={18}
                      className="mt-1 h-[18px] w-[18px] shrink-0"
                    />
                  </button>
                  {open && f.a ? (
                    <p className="mt-3 pr-8 font-[family-name:var(--font-inter)] text-base text-[#696969]">{f.a}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {/* Demo */}
        <section
          id="demo"
          className="relative py-20"
          style={{
            background:
              "linear-gradient(180deg, rgba(255,185,0,0.06) 0%, rgba(209,0,86,0.06) 100%)",
          }}
        >
          <div className="mx-auto max-w-[1440px] px-6 lg:px-[50px]">
            <SectionEyebrow>Get Started</SectionEyebrow>
            <SectionTitle>See EmpHCM in action</SectionTitle>
            <p className="mx-auto mt-3 max-w-[560px] text-center font-[family-name:var(--font-inter)] text-base text-[#696969]">
              Get a personalized walkthrough. We&apos;ll show you how EmpHCM streamlines attendance, project operations,
              payroll, and team execution while saving hours every week.
            </p>

            <div className="mx-auto mt-10 max-w-[726px] rounded-xl border border-[#E9E9E9] bg-white p-6 shadow-[0_12px_40px_rgba(0,0,0,0.06)] sm:p-10">
              <h3 className="font-[family-name:var(--font-inter)] text-[26px] font-medium leading-8 text-[#D10056]">
                Request a Demo
              </h3>
              {demoStatus === "success" ? (
                <p className="mt-8 text-center font-[family-name:var(--font-nunito)] text-lg text-[#161616]">
                  Thank you — we&apos;ll be in touch soon.
                </p>
              ) : (
                <form onSubmit={onDemo} className="mt-8 space-y-5">
                  {[
                    { name: "name", label: "Full name", placeholder: "your Name", type: "text" },
                    { name: "email", label: "Work email", placeholder: "ahmad@gmail.com", type: "email" },
                  ].map((f) => (
                    <label key={f.name} className="block">
                      <span className="font-[family-name:var(--font-inter)] text-lg leading-6 text-[#161616]">
                        {f.label}
                      </span>
                      <input
                        name={f.name}
                        type={f.type}
                        required
                        placeholder={f.placeholder}
                        className="mt-3 h-[48px] w-full rounded-xl border border-[#E9E9E9] bg-[#F9F9F9] px-4 font-[family-name:var(--font-nunito)] text-base leading-6 text-[#161616] outline-none placeholder:text-[#AAA8A8] focus:border-[#D10056]"
                      />
                    </label>
                  ))}
                  <div className="grid gap-5 sm:grid-cols-2 sm:gap-10">
                    <label className="block">
                      <span className="font-[family-name:var(--font-inter)] text-lg leading-6 text-[#161616]">
                        company
                      </span>
                      <input
                        name="company"
                        type="text"
                        required
                        placeholder="Microsoft"
                        className="mt-3 h-[48px] w-full rounded-xl border border-[#E9E9E9] bg-[#F9F9F9] px-4 font-[family-name:var(--font-nunito)] text-base leading-6 text-[#161616] outline-none placeholder:text-[#AAA8A8] focus:border-[#D10056]"
                      />
                    </label>
                    <label className="block">
                      <span className="font-[family-name:var(--font-inter)] text-lg leading-6 text-[#161616]">
                        Team size
                      </span>
                      <div className="relative mt-3">
                        <select
                          name="teamSize"
                          defaultValue="1-10"
                          className="h-[48px] w-full appearance-none rounded-xl border border-[#E9E9E9] bg-[#F9F9F9] px-4 font-[family-name:var(--font-nunito)] text-base leading-6 text-[#505050] outline-none focus:border-[#D10056]"
                        >
                          <option>1-10</option>
                          <option>11-50</option>
                          <option>51-200</option>
                          <option>200+</option>
                        </select>
                        <Image
                          src={`${ASSET}/icon-chevron.svg`}
                          alt=""
                          width={20}
                          height={20}
                          className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2"
                        />
                      </div>
                    </label>
                  </div>
                  <label className="block">
                    <span className="font-[family-name:var(--font-inter)] text-lg leading-6 text-[#161616]">
                      Biggest operations challenge
                    </span>
                    <textarea
                      name="challenge"
                      rows={3}
                      placeholder="Eg manual attendence,payroll errors...."
                      className="mt-3 min-h-[88px] w-full resize-none rounded-xl border border-[#E9E9E9] bg-[#F9F9F9] px-4 py-3 font-[family-name:var(--font-nunito)] text-base leading-6 text-[#161616] outline-none placeholder:text-[#AAA8A8] focus:border-[#D10056]"
                    />
                  </label>
                  {demoStatus === "error" && (
                    <p className="text-sm text-red-600">Something went wrong. Please try again.</p>
                  )}
                  <button
                    type="submit"
                    disabled={demoStatus === "sending"}
                    className="inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#D10056] px-8 font-[family-name:var(--font-nunito)] text-[18px] font-semibold leading-6 text-[#FAF9F6] disabled:opacity-60"
                  >
                    {demoStatus === "sending" ? "Sending…" : "Request Demo"}
                    <Image src={`${ASSET}/icon-send.svg`} alt="" width={20} height={20} className="h-5 w-5" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-[1440px] px-6 py-20 text-center lg:px-[50px]">
          <h2
            className="text-[26px] font-medium leading-tight text-black sm:text-[36px] sm:leading-[48px]"
            style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
          >
            Ready to modernize your operations?
          </h2>
          <p
            className="mx-auto mt-4 max-w-[543px] text-[15px] font-medium leading-[22px] text-[#737373]"
            style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
          >
            Join 500+ companies already using EmpHCM to manage their workforce.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Pill href="/#demo" variant="magenta" size="compact" className="text-[#FFF1F7]">
              Book demo
              <Image
                src={`${ASSET}/icon-arrow-right.svg`}
                alt=""
                width={16}
                height={16}
                className="h-4 w-4 shrink-0"
              />
            </Pill>
            <Pill href="/contact" variant="gold" size="compact">
              Contact Sales
            </Pill>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        className="border-t border-[#FFE9EB] pt-16"
        style={{
          background:
            "linear-gradient(180deg, rgba(255,185,0,0.06) 0%, rgba(209,0,86,0.06) 100%)",
        }}
      >
        <div className="mx-auto grid max-w-[1440px] gap-10 px-6 pb-12 sm:grid-cols-2 lg:grid-cols-[1.15fr_0.9fr_1.15fr_0.9fr_1.15fr] lg:px-[50px]">
          <div>
            <BrandMark />
            <p
              className="mt-3 max-w-[245px] text-[18px] leading-[22px] text-[#808080]"
              style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
            >
              The Modern Platform For Workforce, Attendance, And Project Operations.
            </p>
          </div>
          <div>
            <p
              className="text-[18px] leading-[22px] text-black"
              style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
            >
              Product
            </p>
            <ul
              className="mt-4 space-y-2 text-base leading-[19px] text-[#7C7C7C]"
              style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
            >
              <li>
                <Link href="/#platform">Features</Link>
              </li>
              <li>
                <Link href="/pricing">Pricing</Link>
              </li>
              <li>
                <Link href="/#demo">Book A Demo</Link>
              </li>
              <li>
                <Link href="/#faqs">FAQs</Link>
              </li>
            </ul>
          </div>
          <div>
            <p
              className="text-[18px] leading-[22px] text-black"
              style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
            >
              Platform
            </p>
            <ul
              className="mt-4 space-y-2 text-base leading-[19px] text-[#7C7C7C]"
              style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
            >
              <li>Attendence</li>
              <li>Payroll</li>
              <li>Documents</li>
              <li>Performance</li>
              <li>Recruitment</li>
              <li>Project Management</li>
            </ul>
          </div>
          <div>
            <p
              className="text-[18px] leading-[22px] text-black"
              style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
            >
              Company
            </p>
            <ul
              className="mt-4 space-y-2 text-base leading-[19px] text-[#7C7C7C]"
              style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
            >
              <li>
                <Link href="/about">About</Link>
              </li>
              <li>
                <Link href="/blog">Blog</Link>
              </li>
              <li>
                <Link href="/terms">Terms</Link>
              </li>
              <li>
                <Link href="/contact">Contact</Link>
              </li>
              <li>
                <Link href="/privacy">Privacy Policy</Link>
              </li>
            </ul>
          </div>
          <div>
            <p
              className="text-[18px] leading-[22px] text-black"
              style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
            >
              Newsletter
            </p>
            {subscribed ? (
              <p
                className="mt-5 text-sm text-[#7C7C7C]"
                style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
              >
                Thanks For Subscribing.
              </p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSubscribed(true);
                }}
                className="mt-5 flex h-[45px] w-full max-w-[258px] items-center gap-2 rounded border border-[#FFF1F7] bg-white px-[13px]"
              >
                <input
                  type="email"
                  required
                  placeholder="Enter Your Email"
                  className="min-w-0 flex-1 bg-transparent text-sm leading-[19px] text-[#161616] outline-none placeholder:text-[#B8B8B8]"
                  style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
                />
                <button
                  type="submit"
                  className="h-[30px] shrink-0 rounded bg-[#FFB900] px-3.5 text-[12px] leading-4 text-black"
                  style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
                >
                  Subscribe
                </button>
              </form>
            )}
          </div>
        </div>
        <div
          className="border-t border-[#FFE9EB] py-6 text-center text-base leading-[19px] text-[#7C7C7C]"
          style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
        >
          © 2026 EmpHCM. All Rights Reserved.
        </div>
      </footer>
      <LandingChatWidget />
    </div>
  );
}
