import React from "react";

export default function PricingSection() {
  return (
    <section id="pricing" className="py-16">
      <div className="max-w-5xl mx-auto px-4">
        <h2 className="text-2xl font-bold">Pricing</h2>
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-4 border rounded">Starter<br/>Up to 25 employees</div>
          <div className="p-4 border rounded">Professional<br/>Up to 150 employees</div>
          <div className="p-4 border rounded">Enterprise<br/>Unlimited</div>
        </div>
      </div>
    </section>
  );
}
