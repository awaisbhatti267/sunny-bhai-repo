import React from "react";

export default function HeroSection() {
  return (
    <section className="py-20 bg-gradient-to-r from-slate-900 to-slate-700 text-white">
      <div className="max-w-5xl mx-auto px-4 text-center">
        <h1 className="text-4xl font-extrabold">The Modern Workforce Platform That Moves at the Speed of Your Business</h1>
        <p className="mt-4 text-lg opacity-90">All-in-one HCM: attendance, payroll, HR letters, and team collaboration.</p>
        <div className="mt-8 flex justify-center gap-4">
          <a href="#" className="bg-white text-slate-900 px-5 py-3 rounded">🚀 Launch Live Sandbox Demo</a>
          <a href="#book-demo" className="border border-white px-5 py-3 rounded">📅 Book a 1-on-1 Demo</a>
        </div>
      </div>
    </section>
  );
}
