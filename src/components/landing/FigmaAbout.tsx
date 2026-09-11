"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { LandingChatWidget } from "@/components/landing/LandingChatWidget";

const ASSET = "/landing/figma";
const ABOUT = "/landing/figma/about";

const NAV = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Solution", href: "/#platform" },
  { label: "Pricing", href: "/pricing" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
];

const TRUST = [
  { icon: `${ABOUT}/about-building.svg`, label: "Companies: 500+" },
  { icon: `${ABOUT}/about-shield.svg`, label: "Retetntion: 98%" },
  { icon: `${ABOUT}/about-setting.svg`, label: "Setup Time: 1 Day" },
];

const PILLARS = [
  {
    icon: `${ABOUT}/pillar-1.svg`,
    title: "People-First Operations",
    body: "Every Workflow Is Designed Around Employees And Managers — Not Spreadsheets And Siloed Tools.",
  },
  {
    icon: `${ABOUT}/pillar-2.svg`,
    title: "One Control Plane",
    body: "Payroll, Attendance, Documents, Performance, And Recruitment In A Single Connected System.",
  },
  {
    icon: `${ABOUT}/pillar-3.svg`,
    title: "Enterprise-Ready Security",
    body: "Role-Based Access, Audit Trails, And Tenant Isolation Built For Growing Organizations.",
  },
  {
    icon: `${ABOUT}/pillar-4.svg`,
    title: "Built To Scale",
    body: "From 50-Person Teams To Multi-Location Companies — EmpHCM Grows With Your Workforce.",
  },
];

const OPS = [
  { icon: `${ABOUT}/ops-users.svg`, label: "People & HR Management" },
  { icon: `${ABOUT}/ops-calendar.svg`, label: "Attendance & Leave Management" },
  { icon: `${ABOUT}/ops-taxes.svg`, label: "Payroll & Tax Compliance" },
  { icon: `${ABOUT}/ops-conversations.svg`, label: "Performance & Project Tracking" },
];

const VALUES = [
  {
    icon: `${ABOUT}/value-1.svg`,
    title: "Clarity Over Complexity",
    body: "Operations Software Should Feel Simple. We Remove Friction So Teams Can Focus On Execution.",
  },
  {
    icon: `${ABOUT}/value-2.svg`,
    title: "Outcomes That Matter",
    body: "We Measure Success By Faster Payroll Runs, Cleaner Compliance, And Happier Teams.",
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
        lineHeight: "normal",
      }}
    >
      <span className="text-[#FFB900]">Emp</span>
      <span className="text-[#D10056]">HCM</span>
    </Link>
  );
}

function Pill({
  href,
  children,
  variant,
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant: "magenta" | "gold" | "outline";
  className?: string;
}) {
  const colors =
    variant === "magenta"
      ? "bg-[#D10056] text-white"
      : variant === "gold"
        ? "bg-[#FFB900] text-[#161616]"
        : "border-[1.5px] border-[#D10056] bg-white text-[#D10056]";

  return (
    <Link
      href={href}
      className={`inline-flex h-[48px] w-fit shrink-0 items-center justify-center gap-1.5 rounded-full px-7 text-[18px] font-semibold capitalize leading-6 transition-opacity hover:opacity-90 ${colors} ${className}`}
      style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
    >
      {children}
    </Link>
  );
}

export default function FigmaAbout({ session }: { session: unknown }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  return (
    <div className="min-h-screen overflow-x-clip bg-white capitalize text-[#161616]">
      {/* NAV */}
      <header className="relative z-40 mx-auto flex w-full max-w-[1440px] items-center justify-between px-6 pt-8 lg:px-[50px]">
        <BrandMark />
        <nav className="hidden items-center gap-10 lg:flex">
          {NAV.map((l) => (
            <Link
              key={l.href + l.label}
              href={l.href}
              className={`font-[family-name:var(--font-nunito)] text-base leading-6 ${
                l.href === "/about" ? "font-semibold text-[#D10056]" : "text-[#161616]"
              }`}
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
            <Link
              key={l.href + l.label}
              href={l.href}
              className={`block py-2 ${
                l.href === "/about" ? "font-semibold text-[#D10056]" : "text-[#161616]"
              }`}
              onClick={() => setMenuOpen(false)}
            >
              {l.label}
            </Link>
          ))}
          <Link href="/login" className="block py-2 font-semibold text-[#D10056]">
            Login
          </Link>
          <Pill href="/register" variant="magenta" className="w-full">
            Get Started
          </Pill>
        </div>
      )}

      <main>
        {/* Hero */}
        <section className="bg-[#FCFCFC] px-6 pb-16 pt-20 lg:px-[50px]">
          <div className="mx-auto flex max-w-[872px] flex-col items-center gap-2 text-center">
            <h1
              className="w-full max-w-[872px] text-[32px] font-medium capitalize leading-tight text-[#161616] sm:text-[48px] sm:leading-[65px]"
              style={{
                fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif",
                fontStyle: "normal",
              }}
            >
              Modern HCM For Teams That Move Fast
            </h1>
            <p
              className="max-w-[793px] text-base capitalize leading-[22px] text-[#9E9A9A] sm:text-[18px]"
              style={{
                fontFamily: "var(--font-inter), Inter, sans-serif",
                fontStyle: "normal",
                fontWeight: 400,
              }}
            >
              EmpHCM Is The Unified Platform For Attendance, Project Management, Payroll, And
              Workforce Operations — Designed With The Same Clarity And Control You Expect From
              Best-In-Class SaaS.
            </p>
          </div>
        </section>

        {/* Mission */}
        <section className="mx-auto max-w-[1440px] px-6 py-16 text-center lg:px-[50px]">
          <h2
            className="text-[32px] font-medium capitalize text-black sm:text-[48px] sm:leading-[65px]"
            style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif", fontStyle: "normal" }}
          >
            Our Mission
          </h2>
          <p
            className="mx-auto mt-4 max-w-[885px] text-base font-medium capitalize leading-[22px] text-[#7D7D7D]"
            style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
          >
            Teams Spend Too Much Time Switching Between Payroll Tools, Attendance Systems, Project
            Trackers, And Document Folders. EmpHCM Brings Everything Together So You Can Hire, Pay,
            And Support Your People From One Place.
            <br />
            We Built EmpHCM For Growing Companies That Need Enterprise Capability Without Enterprise
            Complexity — Clean Interfaces, Fast Onboarding, And Workflows That Match How Modern Teams
            Actually Work.
          </p>
          <div className="mx-auto mt-8 flex max-w-[600px] flex-wrap items-end justify-center gap-8 sm:gap-10">
            {TRUST.map((t) => (
              <div key={t.label} className="inline-flex items-end gap-2">
                <Image src={t.icon} alt="" width={24} height={24} className="h-6 w-6" />
                <span className="font-[family-name:var(--font-inter)] text-base font-medium text-[#161616]">
                  {t.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Pillars */}
        <section
          className="px-6 py-16 lg:px-[50px]"
          style={{
            background:
              "linear-gradient(180deg, rgba(255,185,0,0.06) 0%, rgba(209,0,86,0.06) 100%)",
          }}
        >
          <div className="mx-auto max-w-[1440px]">
            <h2
              className="text-center text-[28px] font-medium capitalize text-[#161616] sm:text-[40px] sm:leading-[55px]"
              style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif", fontStyle: "normal" }}
            >
              What We Stand For
            </h2>
            <p
              className="mx-auto mt-3 max-w-[508px] text-center text-base font-medium capitalize leading-[22px] text-[#696969]"
              style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif", fontStyle: "normal" }}
            >
              A Platform Built On Four Principles That Guide Every Product Decision.
            </p>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {PILLARS.map((p) => (
                <article
                  key={p.title}
                  className="flex flex-col items-center rounded-2xl bg-[#FFF1F7] px-4 py-9 text-center shadow-[0_0_8px_rgba(0,0,0,0.12)]"
                >
                  <Image src={p.icon} alt="" width={80} height={80} className="h-20 w-20" />
                  <h3
                    className="mt-8 whitespace-nowrap text-[20px] font-semibold capitalize leading-tight text-[#161616] sm:text-[22px] sm:leading-[30px]"
                    style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif", fontStyle: "normal" }}
                  >
                    {p.title}
                  </h3>
                  <p className="mt-3 font-[family-name:var(--font-inter)] text-sm capitalize leading-[17px] text-[#696969]">
                    {p.body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Operations + values */}
        <section className="mx-auto grid max-w-[1440px] gap-12 px-6 py-16 lg:grid-cols-2 lg:gap-16 lg:px-[50px]">
          <div>
            <h2
              className="max-w-[555px] text-[28px] font-semibold capitalize leading-tight text-[#161616] sm:text-[40px] sm:leading-[55px]"
              style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif", fontStyle: "normal" }}
            >
              Everything Operations Needs, Connected
            </h2>
            <p className="mt-3 max-w-[555px] font-[family-name:var(--font-inter)] text-base capitalize leading-[19px] text-[#696969]">
              Real Screens From The Platform — Attendance, Payroll, Project Management, And
              Dashboard.
            </p>
            <div className="mt-10 grid gap-x-10 gap-y-5 sm:grid-cols-2">
              {OPS.map((o) => (
                <div key={o.label} className="inline-flex items-end gap-2">
                  <Image src={o.icon} alt="" width={24} height={24} className="h-6 w-6 shrink-0" />
                  <span className="font-[family-name:var(--font-inter)] text-base text-[#161616]">
                    {o.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-5">
            {VALUES.map((v) => (
              <article
                key={v.title}
                className="flex gap-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_0_8px_rgba(0,0,0,0.06)]"
              >
                <Image src={v.icon} alt="" width={56} height={56} className="h-14 w-14 shrink-0" />
                <div>
                  <h3
                    className="text-lg font-semibold capitalize text-black"
                    style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif", fontStyle: "normal" }}
                  >
                    {v.title}
                  </h3>
                  <p className="mt-2 font-[family-name:var(--font-inter)] text-sm capitalize leading-relaxed text-[#696969]">
                    {v.body}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-[1440px] px-6 py-20 text-center lg:px-[50px]">
          <h2
            className="text-[26px] font-medium capitalize leading-tight text-black sm:text-[36px] sm:leading-[48px]"
            style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif", fontStyle: "normal" }}
          >
            Ready To Modernize Your Operations?
          </h2>
          <p
            className="mx-auto mt-4 max-w-[543px] text-[15px] font-medium capitalize leading-[22px] text-[#737373]"
            style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif", fontStyle: "normal" }}
          >
            Join 500+ Companies Already Using EmpHCM To Manage Their Workforce.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Pill href="/#demo" variant="magenta" className="h-[42px] text-[15px] text-[#FFF1F7]">
              Book Demo
              <Image
                src={`${ASSET}/icon-arrow-right.svg`}
                alt=""
                width={16}
                height={16}
                className="h-4 w-4 shrink-0"
              />
            </Pill>
            <Pill href="/contact" variant="gold" className="h-[42px] text-[15px]">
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
                onSubmit={(e: FormEvent<HTMLFormElement>) => {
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
