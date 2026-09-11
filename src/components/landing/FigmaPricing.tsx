"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Check, Menu, X } from "lucide-react";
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

const TIERS = [
  {
    name: "Starter",
    price: "$4",
    period: "/Employee/Month",
    subtitle: "Up To 25 Employees",
    cta: "Book A Demo",
    ctaHref: "/#demo",
    highlight: false,
    features: [
      "Core HR & Employee Profiles",
      "Attendance Tracking",
      "Leave Management",
      "Basic Project Tasks",
      "Basic Payroll",
      "5 HR Letter Templates",
      "Email Support",
    ],
  },
  {
    name: "Professional",
    price: "$8",
    period: "/Employee/Month",
    subtitle: "Up To 150 Employees",
    cta: "Book A Demo",
    ctaHref: "/#demo",
    highlight: true,
    badge: "Most Popular",
    features: [
      "Everything In Starter",
      "Biometric ADMS Integration",
      "Project & Task Management",
      "Full Payroll & Payslips",
      "40+ HR Document Templates",
      "Performance Reviews & KPIs",
      "Recruitment & Onboarding",
      "Team Collaboration Hub",
      "Expense & Travel Management",
      "Priority Support",
    ],
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    subtitle: "Unlimited Employees",
    cta: "Contact Sales",
    ctaHref: "/contact",
    highlight: false,
    features: [
      "Everything In Professional",
      "Multi-Company Management",
      "Custom RBAC Policies",
      "API Access & Webhooks",
      "SSO / SAML Integration",
      "Dedicated Account Manager",
      "Custom SLA & Uptime",
      "On-Premise Option",
    ],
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
}: {
  href: string;
  children: ReactNode;
  variant: "magenta" | "gold";
}) {
  const colors =
    variant === "magenta" ? "bg-[#D10056] text-[#FFF1F7]" : "bg-[#FFB900] text-black";

  return (
    <Link
      href={href}
      className={`inline-flex h-[46px] w-[170px] shrink-0 items-center justify-center gap-2.5 rounded-full text-center text-base font-semibold leading-[22px] transition-opacity hover:opacity-90 ${colors}`}
      style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
    >
      {children}
    </Link>
  );
}

export default function FigmaPricing({ session }: { session: unknown }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  const onSubscribe = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubscribed(true);
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-white capitalize text-[#161616]">
      <header className="relative z-40 mx-auto flex w-full max-w-[1440px] items-center justify-between px-6 pt-8 lg:px-[50px]">
        <BrandMark />
        <nav className="hidden items-center gap-10 lg:flex">
          {NAV.map((l) => (
            <Link
              key={l.href + l.label}
              href={l.href}
              className={`text-[18px] font-bold leading-[25px] ${
                l.href === "/pricing" ? "text-[#D10056]" : "text-[#161616]"
              }`}
              style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-6 lg:flex">
          {session ? (
            <Link
              href="/dashboard"
              className="text-[18px] font-semibold leading-[25px] text-[#D10056]"
              style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
            >
              Dashboard
            </Link>
          ) : (
            <Link
              href="/login"
              className="text-[18px] font-semibold leading-[25px] text-[#D10056]"
              style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
            >
              Login
            </Link>
          )}
          <Link
            href={session ? "/dashboard" : "/register"}
            className="inline-flex h-[55px] items-center justify-center gap-2 rounded-full bg-[#D10056] px-8 text-[20px] font-semibold leading-[27px] text-white transition-opacity hover:opacity-90"
            style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
          >
            Get Started
            <Image
              src={`${ASSET}/icon-arrow-tr.svg`}
              alt=""
              width={20}
              height={20}
              className="h-5 w-5 shrink-0"
            />
          </Link>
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
              className={`block py-2 font-bold ${
                l.href === "/pricing" ? "text-[#D10056]" : "text-[#161616]"
              }`}
              onClick={() => setMenuOpen(false)}
            >
              {l.label}
            </Link>
          ))}
          <Link href="/login" className="block py-2 font-semibold text-[#D10056]">
            Login
          </Link>
          <Link
            href="/register"
            className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#D10056] font-semibold text-white"
          >
            Get Started
          </Link>
        </div>
      )}

      <main>
        <section className="px-6 pb-8 pt-[52px] lg:px-[50px]">
          <div className="mx-auto flex max-w-[616px] flex-col items-center gap-2 text-center">
            <p
              className="text-base font-medium leading-[19px] text-[#D10056]"
              style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
            >
              Pricing
            </p>
            <h1
              className="text-[32px] font-semibold leading-tight text-[#161616] sm:text-[40px] sm:leading-[55px]"
              style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
            >
              Simple, Transparent Pricing
            </h1>
            <p
              className="max-w-[508px] text-base leading-[19px] text-[#696969]"
              style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
            >
              No Hidden Fees. Transparent Plans That Scale With Your Team.
            </p>
          </div>
        </section>

        <section className="px-6 pb-16 lg:px-[50px]">
          <div className="mx-auto grid max-w-[1160px] items-stretch gap-5 md:grid-cols-3">
            {TIERS.map((t) => (
              <article
                key={t.name}
                className={`relative flex flex-col rounded-2xl p-6 sm:p-8 ${
                  t.highlight
                    ? "bg-[#D10056] text-white shadow-[0_0_24px_rgba(209,0,86,0.28)] md:-mt-2 md:mb-2"
                    : "bg-white text-[#161616] shadow-[0_0_8px_rgba(0,0,0,0.12)]"
                }`}
              >
                {t.badge && (
                  <span
                    className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex rounded-full bg-[#FFB900] px-3 py-1 text-xs font-semibold text-[#161616]"
                    style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
                  >
                    {t.badge}
                  </span>
                )}
                <div className="mb-6">
                  <h2
                    className={`text-base font-semibold ${t.highlight ? "text-[#FFF1F7]" : "text-[#696969]"}`}
                    style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
                  >
                    {t.name}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-baseline gap-x-1">
                    <span
                      className="text-3xl font-bold sm:text-4xl"
                      style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
                    >
                      {t.price}
                    </span>
                    {t.period && (
                      <span
                        className={`text-sm ${t.highlight ? "text-[#FFF1F7]/80" : "text-[#848484]"}`}
                        style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
                      >
                        {t.period}
                      </span>
                    )}
                  </div>
                  <p
                    className={`mt-1 text-sm ${t.highlight ? "text-[#FFF1F7]/80" : "text-[#848484]"}`}
                    style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
                  >
                    {t.subtitle}
                  </p>
                </div>
                <ul className="flex-1 space-y-3">
                  {t.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <Check
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          t.highlight ? "text-[#FFB900]" : "text-[#D10056]"
                        }`}
                      />
                      <span
                        className={t.highlight ? "text-[#FFF1F7]" : "text-[#696969]"}
                        style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
                      >
                        {f}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={t.ctaHref}
                  className={`mt-8 inline-flex h-[48px] w-full items-center justify-center rounded-full text-[18px] font-semibold transition-opacity hover:opacity-90 ${
                    t.highlight
                      ? "bg-white text-[#D10056]"
                      : t.name === "Enterprise"
                        ? "bg-[#FFB900] text-[#161616]"
                        : "bg-[#D10056] text-white"
                  }`}
                  style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
                >
                  {t.cta}
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[1440px] px-6 pb-16 lg:px-[50px]">
          <div
            className="flex flex-col items-center gap-8 px-6 py-[82px] text-center lg:px-[300px]"
            style={{
              background:
                "linear-gradient(180deg, rgba(255,185,0,0.06) 0%, rgba(209,0,86,0.06) 100%)",
            }}
          >
            <h2
              className="max-w-[739px] text-[28px] font-bold leading-tight text-black sm:text-[42px] sm:leading-[57px]"
              style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
            >
              Ready To Modernize Your Operations?
            </h2>
            <p
              className="max-w-[557px] text-base font-bold leading-[22px] text-[#737373]"
              style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
            >
              Join 500+ Companies Already Using EmpHCM To Manage Their Workforce.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-8">
              <Pill href="/#demo" variant="magenta">
                Book Demo
                <Image
                  src={`${ASSET}/icon-arrow-right.svg`}
                  alt=""
                  width={24}
                  height={24}
                  className="h-6 w-6 shrink-0"
                />
              </Pill>
              <Pill href="/contact" variant="gold">
                Contact Sales
              </Pill>
            </div>
          </div>
        </section>
      </main>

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
                onSubmit={onSubscribe}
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
