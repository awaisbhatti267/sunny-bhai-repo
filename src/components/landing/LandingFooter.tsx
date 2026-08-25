import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";

const LOGO_SRC = "/images/emphcm-logo.png";

const PRODUCT_LINKS = [
  { label: "Features", href: "/#features" },
  { label: "Pricing", href: "/pricing" },
  { label: "Book a Demo", href: "/#book-demo" },
  { label: "FAQs", href: "/#faqs" },
];

const PLATFORM_LINKS = [
  { label: "Attendance", href: "/#features" },
  { label: "Payroll", href: "/#features" },
  { label: "Documents", href: "/#features" },
  { label: "Project Management", href: "/#features" },
  { label: "Performance", href: "/#features" },
  { label: "Recruitment", href: "/#features" },
];

const COMPANY_LINKS = [
  { label: "About", href: "/about" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
];

export default function LandingFooter() {
  return (
    <footer className="bg-white border-t border-slate-200">
      {/* CTA banner */}
      <div className="border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 text-center">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 mb-4">
            Ready to modernize your operations?
          </h2>
          <p className="text-slate-600 text-base sm:text-lg mb-8 max-w-lg mx-auto">
            Join 500+ companies already using EmpHCM to manage their
            workforce.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/#book-demo"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-xl transition-all"
            >
              Book a Demo <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/contact"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-all"
            >
              Contact Sales
            </Link>
          </div>
        </div>
      </div>

      {/* Links */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 ml-[15px]">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="inline-flex mb-4">
              <Image
                src={LOGO_SRC}
                alt="EmpHCM"
                width={189}
                height={54}
                className="h-[48px] sm:h-[52px] w-auto object-contain object-left"
              />
            </Link>
            <p className="text-sm text-slate-600 leading-relaxed max-w-[200px]">
              The modern platform for workforce, attendance, and project operations.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">
              Product
            </h4>
            <ul className="space-y-2.5">
              {PRODUCT_LINKS.map((l) => (
                <li key={l.label}>
                  <a
                    href={l.href}
                    className="text-sm text-slate-500 hover:text-slate-700 transition-colors"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">
              Platform
            </h4>
            <ul className="space-y-2.5">
              {PLATFORM_LINKS.map((l) => (
                <li key={l.label}>
                  <a
                    href={l.href}
                    className="text-sm text-slate-500 hover:text-slate-700 transition-colors"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">
              Company
            </h4>
            <ul className="space-y-2.5">
              {COMPANY_LINKS.map((l) => (
                <li key={l.label}>
                  <Link
                    href={l.href}
                    className="text-sm text-slate-500 hover:text-slate-700 transition-colors"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom */}
      <div className="border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 ml-[15px]">
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} EmpHCM. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
