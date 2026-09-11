"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { LandingChatWidget } from "@/components/landing/LandingChatWidget";

const ASSET = "/landing/figma";
const BLOG = "/landing/figma/blog";

const NAV = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Solution", href: "/#platform" },
  { label: "Pricing", href: "/pricing" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
];

const POSTS = [
  {
    category: "Product",
    title: "Why Operations Teams Need A Unified Control Plane",
    excerpt:
      "Disconnected Payroll, Attendance, Project, And People Tools Create Data Gaps And Compliance Risk. Here Is How A Single Platform Changes The",
    date: "Aug 12, 2026",
  },
  {
    category: "Payroll",
    title: "The Modern Payroll Compliance Checklist",
    excerpt:
      "Tax Filings, Statutory Deductions, And Audit Trails — What Growing Companies Should Automate Before Their Next Payroll Cycle....",
    date: "Aug 1, 2026",
  },
  {
    category: "Attendance",
    title: "Designing Attendance Policies That Employees Accept",
    excerpt:
      "Shift Rules, Grace Periods, And Leave Balances Work Best When They Are Transparent And Enforced Consistently Across Locations.",
    date: "June 12, 2026",
  },
  {
    category: "Project Management",
    title: "Running Projects Inside Your HCM Platform",
    excerpt:
      "Task Assignment, Deadlines, And Team Workload Are Stronger When They Live Next To Attendance And Payroll Data.",
    date: "Aug 4, 2026",
  },
  {
    category: "People Ops",
    title: "Onboarding In The First 90 Days",
    excerpt:
      "Structured Document Collection, Role Assignments, And Manager Check-Ins Reduce Time-To-Productivity For New Hires.",
    date: "Aug 18, 2026",
  },
  {
    category: "Recruitment",
    title: "Five Recruitment Pipeline Metrics Worth Tracking",
    excerpt:
      "Time-To-Hire, Offer Acceptance, And Source Quality Help Operations Leaders Optimize Hiring Without Adding Headcount.",
    date: "Aug 31, 2026",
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
  variant: "magenta" | "gold";
  className?: string;
}) {
  const colors =
    variant === "magenta" ? "bg-[#D10056] text-[#FFF1F7]" : "bg-[#FFB900] text-black";

  return (
    <Link
      href={href}
      className={`inline-flex h-[46px] w-[170px] shrink-0 items-center justify-center gap-2.5 rounded-full text-center text-base font-semibold leading-[22px] transition-opacity hover:opacity-90 ${colors} ${className}`}
      style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
    >
      {children}
    </Link>
  );
}

export default function FigmaBlog({ session }: { session: unknown }) {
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
                l.href === "/blog" ? "text-[#D10056]" : "text-[#161616]"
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
                l.href === "/blog" ? "text-[#D10056]" : "text-[#161616]"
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
        <section className="px-6 pb-10 pt-[52px] lg:px-[50px]">
          <div className="mx-auto flex max-w-[616px] flex-col items-center gap-2 text-center">
            <p
              className="text-base font-medium leading-[19px] text-[#D10056]"
              style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
            >
              Resources
            </p>
            <h1
              className="text-[32px] font-semibold leading-tight text-[#161616] sm:text-[40px] sm:leading-[55px]"
              style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
            >
              EmpHCM Blog
            </h1>
            <p
              className="max-w-[508px] text-base leading-[19px] text-[#696969]"
              style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
            >
              Practical Guides And Perspectives On Attendance Operations, Project Delivery, Payroll,
              And Scalable People Processes.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-[1440px] px-6 pb-16 lg:px-[50px]">
          <div className="grid gap-x-4 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
            {POSTS.map((post) => (
              <article
                key={post.title}
                className="flex h-full flex-col rounded-2xl bg-white p-5 shadow-[0_0_8px_rgba(0,0,0,0.12)]"
              >
                <div className="flex h-full flex-col gap-6">
                  <div className="relative h-[247px] w-full overflow-hidden rounded-[10px] border border-[#E9E9E9]">
                    <Image
                      src={`${BLOG}/card-image.png`}
                      alt=""
                      fill
                      className="object-cover object-top"
                      sizes="(max-width: 1280px) 50vw, 396px"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-6">
                    <div className="flex flex-col items-start gap-2">
                      <span
                        className="inline-flex h-[42px] items-center rounded-full bg-[#F8F8F8] px-8 text-base leading-[22px] text-[#D10056]"
                        style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
                      >
                        {post.category}
                      </span>
                      <h2
                        className="text-[20px] font-bold leading-[27px] text-black"
                        style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
                      >
                        {post.title}
                      </h2>
                      <p
                        className="text-base leading-[22px] text-[#969696]"
                        style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
                      >
                        {post.excerpt}
                      </p>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="inline-flex items-center gap-1.5">
                        <Image
                          src={`${BLOG}/calendar.svg`}
                          alt=""
                          width={20}
                          height={20}
                          className="h-5 w-5"
                        />
                        <span
                          className="text-sm leading-[19px] text-black"
                          style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
                        >
                          {post.date}
                        </span>
                      </div>
                      <span
                        className="text-[18px] font-semibold leading-[25px] text-[#D10056]"
                        style={{ fontFamily: "var(--font-nunito), 'Nunito Sans', sans-serif" }}
                      >
                        Read More
                      </span>
                    </div>
                  </div>
                </div>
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
                <Link href="/#demo">Book a Demo</Link>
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
                Thanks for subscribing.
              </p>
            ) : (
              <form
                onSubmit={onSubscribe}
                className="mt-5 flex h-[45px] w-full max-w-[258px] items-center gap-2 rounded border border-[#FFF1F7] bg-white px-[13px]"
              >
                <input
                  type="email"
                  required
                  placeholder="Enter your email"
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
