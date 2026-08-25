import Link from "next/link";
import MarketingShell from "@/components/landing/MarketingShell";
import { MarketingPageHero } from "@/components/landing/MarketingPageHero";
import { ContactForm } from "@/components/landing/ContactForm";
import { Mail, Phone, MessageSquare, Headphones, ArrowRight } from "lucide-react";

export const metadata = {
  title: "Contact — EmpHCM",
  description:
    "Get in touch with EmpHCM for sales, support, or partnership inquiries.",
};

const CONTACT_CARDS = [
  {
    icon: MessageSquare,
    title: "Sales",
    description: "Demos, pricing, and enterprise plans for your team size.",
    action: "sales@emphcm.com",
    href: "mailto:sales@emphcm.com",
  },
  {
    icon: Headphones,
    title: "Support",
    description: "Help with your account, integrations, or technical issues.",
    action: "support@emphcm.com",
    href: "mailto:support@emphcm.com",
  },
  {
    icon: Phone,
    title: "Phone",
    description: "Speak with our team Monday–Friday, 9am–6pm local time.",
    action: "+1 (555) 012-3456",
    href: "tel:+15550123456",
  },
  {
    icon: Mail,
    title: "General",
    description: "Partnerships, press, and other inquiries.",
    action: "hello@emphcm.com",
    href: "mailto:hello@emphcm.com",
  },
];

export default function ContactPage() {
  return (
    <MarketingShell>
      <MarketingPageHero
        eyebrow="Contact"
        title="Talk to our team"
        description="Whether you are evaluating EmpHCM or need help with an existing account, we are here to help."
      />

      <section className="py-14 sm:py-16 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-5 gap-10 lg:gap-12">
            <div className="lg:col-span-3">
              <h2 className="text-lg font-semibold text-slate-900 mb-1">
                Send us a message
              </h2>
              <p className="text-sm text-slate-600 mb-6">
                Fill out the form and we will respond within one business day.
              </p>
              <ContactForm />
            </div>

            <div className="lg:col-span-2 space-y-4">
              <h2 className="text-lg font-semibold text-slate-900 mb-2">
                Other ways to reach us
              </h2>
              {CONTACT_CARDS.map((card) => (
                <a
                  key={card.title}
                  href={card.href}
                  className="block rounded-2xl border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors"
                >
                  <div className="flex gap-4">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                      <card.icon className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900 text-sm mb-0.5">
                        {card.title}
                      </h3>
                      <p className="text-xs text-slate-600 mb-2">
                        {card.description}
                      </p>
                      <span className="text-sm font-medium text-blue-600">
                        {card.action}
                      </span>
                    </div>
                  </div>
                </a>
              ))}

              <div className="rounded-2xl border border-slate-200 bg-white p-5 mt-6">
                <h3 className="font-semibold text-slate-900 text-sm mb-1">
                  Prefer a live demo?
                </h3>
                <p className="text-xs text-slate-600 mb-3">
                  See payroll, attendance, and HR workflows in a guided session.
                </p>
                <Link
                  href="/#book-demo"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-500"
                >
                  Book a demo <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
