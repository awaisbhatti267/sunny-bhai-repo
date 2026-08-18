import React from "react";

export default function LandingFooter() {
  return (
    <footer className="py-8 bg-slate-900 text-white">
      <div className="max-w-6xl mx-auto px-4 text-center">
        <div>© {new Date().getFullYear()} WorkNest HCM • All rights reserved.</div>
      </div>
    </footer>
  );
}
