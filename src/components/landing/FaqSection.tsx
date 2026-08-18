import React from "react";

export default function FaqSection() {
  return (
    <section id="faqs" className="py-16 bg-white">
      <div className="max-w-5xl mx-auto px-4">
        <h2 className="text-2xl font-bold">Frequently Asked Questions</h2>
        <div className="mt-4 space-y-3">
          <details>
            <summary>Does this support biometric devices?</summary>
            <p className="mt-1">Yes — ZKTeco and other supported hardware via ADMS connectors.</p>
          </details>
          <details>
            <summary>How quickly can we onboard?</summary>
            <p className="mt-1">Typical onboarding is 2–4 weeks depending on integrations.</p>
          </details>
        </div>
      </div>
    </section>
  );
}
