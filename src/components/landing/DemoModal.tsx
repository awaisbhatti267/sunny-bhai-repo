"use client";
import React from "react";

export default function DemoModal() {
  const launch = async (persona: string) => {
    try {
      await fetch(`/api/demo/signin`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ persona }) });
      // redirect to dashboard after server signs in
      window.location.href = "/dashboard";
    } catch (err) {
      console.error(err);
      alert("Demo launch failed");
    }
  };

  return (
    <div aria-hidden className="fixed bottom-6 right-6 space-y-2">
      <button onClick={() => launch("super_admin")} className="px-3 py-2 bg-indigo-600 text-white rounded">Super Admin</button>
      <button onClick={() => launch("hr_manager")} className="px-3 py-2 bg-green-600 text-white rounded">HR Manager</button>
      <button onClick={() => launch("employee")} className="px-3 py-2 bg-slate-700 text-white rounded">Employee</button>
    </div>
  );
}
