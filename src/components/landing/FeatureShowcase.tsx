import React from "react";

export default function FeatureShowcase() {
  return (
    <section id="features" className="py-16">
      <div className="max-w-5xl mx-auto px-4">
        <h2 className="text-2xl font-bold">Product Highlights</h2>
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-4 border rounded">Hybrid Attendance & Biometric ADMS</div>
          <div className="p-4 border rounded">Automated Payroll & Payslip Engine</div>
          <div className="p-4 border rounded">40+ HR Documents & QR Verification</div>
        </div>
      </div>
    </section>
  );
}
