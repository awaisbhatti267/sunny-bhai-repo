import MarketingShell from "@/components/landing/MarketingShell";
import { MarketingPageHero } from "@/components/landing/MarketingPageHero";

export const metadata = {
  title: "Privacy Policy — EmpHCM",
  description: "How EmpHCM collects, uses, and protects your data.",
};

function LegalSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-10">
      <h2 className="text-xl font-semibold text-slate-900 mb-3">{title}</h2>
      <div className="space-y-3 text-slate-600 leading-relaxed text-[15px]">
        {children}
      </div>
    </section>
  );
}

export default function PrivacyPage() {
  const effectiveDate = "August 19, 2026";

  return (
    <MarketingShell>
      <MarketingPageHero
        eyebrow="Legal"
        title="Privacy Policy"
        description={`Effective date: ${effectiveDate}. This policy describes how EmpHCM handles personal and employee data.`}
      />

      <section className="py-14 sm:py-16 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <LegalSection title="1. Who we are">
            <p>
              EmpHCM provides cloud-based human capital management
              software to organizations. We act as a data processor for
              employee information submitted by our customers and as a data
              controller for account and billing information you provide directly
              to us.
            </p>
          </LegalSection>

          <LegalSection title="2. Information we collect">
            <p>We may collect the following categories of information:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                Account data: name, email, company name, role, and authentication
                credentials.
              </li>
              <li>
                Employee data: information your organization uploads for HR,
                payroll, attendance, performance, and recruitment workflows.
              </li>
              <li>
                Usage data: log files, device information, IP address, and
                product interaction events.
              </li>
              <li>
                Support communications: messages you send through contact forms
                or email.
              </li>
            </ul>
          </LegalSection>

          <LegalSection title="3. How we use information">
            <p>We use collected information to:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li>Provide, maintain, and improve the EmpHCM platform.</li>
              <li>
                Process payroll, attendance, documents, and other HR workflows
                on behalf of your organization.
              </li>
              <li>Authenticate users and enforce role-based access controls.</li>
              <li>Send service notices, security alerts, and support responses.</li>
              <li>Comply with legal obligations and resolve disputes.</li>
            </ul>
          </LegalSection>

          <LegalSection title="4. Multi-tenant isolation">
            <p>
              EmpHCM is built as a multi-tenant SaaS platform. Each
              organization&apos;s data is logically separated and access is
              restricted by tenant, role, and permission settings configured by
              your administrators.
            </p>
          </LegalSection>

          <LegalSection title="5. Data sharing">
            <p>
              We do not sell personal data. We may share information with
              subprocessors that help us operate the service (hosting, email
              delivery, analytics) under contractual data protection obligations,
              or when required by law.
            </p>
          </LegalSection>

          <LegalSection title="6. Security">
            <p>
              We implement administrative, technical, and organizational
              measures including encryption in transit, access controls, audit
              logging, and regular security reviews. No method of transmission
              over the internet is completely secure.
            </p>
          </LegalSection>

          <LegalSection title="7. Data retention">
            <p>
              We retain data for as long as your subscription is active or as
              needed to provide the service. Upon termination, customer data is
              deleted or returned according to your agreement and applicable
              law.
            </p>
          </LegalSection>

          <LegalSection title="8. Your rights">
            <p>
              Depending on your location, you may have rights to access, correct,
              delete, or restrict processing of your personal data. Employees
              should contact their employer first, as the organization typically
              controls employee records within EmpHCM.
            </p>
          </LegalSection>

          <LegalSection title="9. International transfers">
            <p>
              If data is processed outside your country, we use appropriate
              safeguards such as standard contractual clauses where required.
            </p>
          </LegalSection>

          <LegalSection title="10. Contact">
            <p>
              For privacy questions or requests, contact us at{" "}
              <a
                href="mailto:privacy@emphcm.com"
                className="text-blue-600 hover:text-blue-500 font-medium"
              >
                privacy@emphcm.com
              </a>{" "}
              or visit our{" "}
              <a href="/contact" className="text-blue-600 hover:text-blue-500 font-medium">
                contact page
              </a>
              .
            </p>
          </LegalSection>
        </div>
      </section>
    </MarketingShell>
  );
}
