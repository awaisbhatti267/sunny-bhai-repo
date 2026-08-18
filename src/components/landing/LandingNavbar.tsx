"use client";
import Link from "next/link";
import React from "react";

export default function LandingNavbar({ session }: { session: any }) {
  return (
    <header className="sticky top-0 z-50 bg-white/60 backdrop-blur-sm border-b">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        <Link href="/" className="font-bold text-lg">
          WorkNest
        </Link>
        <nav className="space-x-4 hidden md:flex">
          <a href="#features">Features</a>
          <a href="#pricing">Pricing</a>
          <a href="/careers">Careers</a>
          <a href="#faqs">FAQs</a>
        </nav>
        <div className="flex items-center space-x-3">
          <button className="px-3 py-1 bg-yellow-400 rounded">Launch Demo</button>
          {session ? (
            <Link href="/dashboard" className="px-3 py-1 border rounded">
              Go to Dashboard
            </Link>
          ) : (
            <Link href="/login" className="px-3 py-1 border rounded">
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
