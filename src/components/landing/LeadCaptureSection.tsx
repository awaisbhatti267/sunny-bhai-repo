"use client";
import React, { useState } from "react";

export default function LeadCaptureSection() {
  const [status, setStatus] = useState<null | string>(null);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = new FormData(e.target as HTMLFormElement);
    const body = Object.fromEntries(form.entries());
    try {
      const res = await fetch("/api/leads", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
      if (res.ok) setStatus("Thanks — we'll be in touch.");
      else setStatus("Submission failed");
    } catch (err) {
      setStatus("Submission failed");
    }
  };

  return (
    <section id="book-demo" className="py-16 bg-slate-50">
      <div className="max-w-3xl mx-auto px-4">
        <h3 className="text-xl font-semibold">Book a Personalized Demo</h3>
        <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 gap-3">
          <input name="name" placeholder="Full name" required className="p-2 border" />
          <input name="email" type="email" placeholder="Work email" required className="p-2 border" />
          <input name="company" placeholder="Company name" className="p-2 border" />
          <select name="teamSize" className="p-2 border">
            <option>1-10</option>
            <option>11-50</option>
            <option>51-200</option>
            <option>200+</option>
          </select>
          <textarea name="challenge" placeholder="Primary HR challenge" className="p-2 border" />
          <button className="bg-slate-900 text-white px-4 py-2 rounded">Request demo</button>
        </form>
        {status && <p className="mt-3">{status}</p>}
      </div>
    </section>
  );
}
