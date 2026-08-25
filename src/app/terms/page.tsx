import MarketingShell from "@/components/landing/MarketingShell";
import { MarketingPageHero } from "@/components/landing/MarketingPageHero";

export const metadata = {
  title: "Terms of Service — EmpHCM",
  description: "Terms governing use of the EmpHCM platform.",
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

export default function TermsPage() {
  const effectiveDate = "August 19, 2026";

  return (
    <MarketingShell>
      <MarketingPageHero
        eyebrow="Legal"
        title="Terms of Service"
        description={`Effective date: ${effectiveDate}. Please read these terms before using EmpHCM.`}
      />

      <section className="py-14 sm:py-16 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <LegalSection title="1. Agreement">
            <p>
              By accessing or using EmpHCM, you agree to these Terms of
              Service. If you are using the service on behalf of an organization,
              you represent that you have authority to bind that organization.
            </p>
          </LegalSection>

          <LegalSection title="2. The service">
            <p>
              EmpHCM provides cloud software for HR, payroll, attendance,
              documents, performance management, recruitment, and related
              workforce operations. Features may vary by subscription plan. We
              may update the service from time to time.
            </p>
          </LegalSection>

          <LegalSection title="3. Accounts and access">
            <p>
              You are responsible for maintaining the confidentiality of account
              credentials and for all activity under your account. Administrators
              must assign roles appropriately and revoke access when employees
              leave the organization.
            </p>
          </LegalSection>

          <LegalSection title="4. Customer data">
            <p>
              You retain ownership of data you submit to EmpHCM. You grant us
              a limited license to host, process, and display that data solely
              to provide the service. You are responsible for obtaining necessary
              consents from employees and complying with employment and data
              protection laws.
            </p>
          </LegalSection>

          <LegalSection title="5. Acceptable use">
            <p>You agree not to:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li>Use the service for unlawful purposes or to violate third-party rights.</li>
              <li>Attempt to bypass security, access other tenants&apos; data, or probe systems without authorization.</li>
              <li>Upload malware, spam, or content that infringes intellectual property.</li>
              <li>Reverse engineer the service except where permitted by law.</li>
            </ul>
          </LegalSection>

          <LegalSection title="6. Subscription and billing">
            <p>
              Paid plans are billed according to the pricing selected at signup
              or in your order form. Fees are non-refundable except where
              required by law or explicitly stated in writing. We may suspend
              access for overdue payments after reasonable notice.
            </p>
          </LegalSection>

          <LegalSection title="7. Availability and support">
            <p>
              We strive for high availability but do not guarantee uninterrupted
              service. Scheduled maintenance and force majeure events may cause
              temporary downtime. Support levels depend on your plan.
            </p>
          </LegalSection>

          <LegalSection title="8. Confidentiality">
            <p>
              Each party agrees to protect the other&apos;s confidential
              information and use it only for purposes related to the service.
            </p>
          </LegalSection>

          <LegalSection title="9. Disclaimer">
            <p>
              The service is provided as is to the maximum extent permitted by
              law. We disclaim warranties of merchantability, fitness for a
              particular purpose, and non-infringement. EmpHCM is not a law
              firm or tax advisor — payroll and compliance outputs should be
              reviewed by qualified professionals.
            </p>
          </LegalSection>

          <LegalSection title="10. Limitation of liability">
            <p>
              To the extent permitted by law, EmpHCM shall not be liable for
              indirect, incidental, special, or consequential damages. Our
              aggregate liability arising from these terms shall not exceed the
              fees paid by you in the twelve months preceding the claim.
            </p>
          </LegalSection>

          <LegalSection title="11. Termination">
            <p>
              Either party may terminate according to the subscription agreement.
              Upon termination, your access ends and data handling follows our
              Privacy Policy and any data processing addendum.
            </p>
          </LegalSection>

          <LegalSection title="12. Governing law">
            <p>
              These terms are governed by the laws specified in your master
              agreement or, if none, the jurisdiction of EmpHCM&apos;s principal
              place of business, without regard to conflict of law principles.
            </p>
          </LegalSection>

          <LegalSection title="13. Contact">
            <p>
              Questions about these terms:{" "}
              <a
                href="mailto:legal@emphcm.com"
                className="text-blue-600 hover:text-blue-500 font-medium"
              >
                legal@emphcm.com
              </a>{" "}
              or{" "}
              <a href="/contact" className="text-blue-600 hover:text-blue-500 font-medium">
                contact us
              </a>
              .
            </p>
          </LegalSection>
        </div>
      </section>
    </MarketingShell>
  );
}
