"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CheckCircle, Mail } from "lucide-react";
import {
  forgotPasswordSchema,
  zodErrorMessage,
} from "@/lib/schemas/client-forms";

export default function ForgotPasswordClient() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setDevResetUrl(null);
    setEmailError(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError(zodErrorMessage(parsed.error));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send reset email");
        return;
      }
      setSent(true);
      if (typeof data.devResetUrl === "string") {
        setDevResetUrl(data.devResetUrl);
      }
      if (typeof data.emailError === "string") {
        setEmailError(data.emailError);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#071428] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-[28px] bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.55)] p-8 sm:p-10">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0b57d0] hover:text-[#0847ab] mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to sign in
        </Link>

        <h1 className="text-2xl font-bold text-[#0b3d91]">Forgot password?</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Enter your email and we&apos;ll send a reset link if an account exists.
        </p>

        {sent ? (
          <div className="mt-6 space-y-4">
            <div className="flex items-start gap-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-sm">
              <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>
                If an account exists for that email, we sent password reset
                instructions. Check your inbox (and spam folder).
              </p>
            </div>
            {devResetUrl && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 space-y-2">
                <p className="font-semibold">
                  {emailError
                    ? "Email failed — use this reset link instead"
                    : "Email sent — or use this link if inbox is empty"}
                </p>
                {emailError && (
                  <p className="text-red-700 break-words">Email error: {emailError}</p>
                )}
                {!emailError && (
                  <p className="text-amber-800">
                    With Resend test sender, mail only goes to your Resend signup
                    email. Check spam/promotions too.
                  </p>
                )}
                <a
                  href={devResetUrl}
                  className="block break-all text-[#0b57d0] hover:underline font-mono"
                >
                  {devResetUrl}
                </a>
              </div>
            )}
            <Link
              href="/login"
              className="block w-full text-center rounded-xl py-3 text-sm font-semibold text-white bg-[#0b57d0] hover:bg-[#0847ab]"
            >
              Return to sign in
            </Link>
          </div>
        ) : (
          <>
            {error && (
              <div
                className="mt-5 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm flex items-center gap-2.5"
                role="alert"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-7 space-y-5">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    className="w-full border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="you@company.com"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl py-3.5 text-sm font-semibold text-white bg-gradient-to-r from-[#0b57d0] via-[#1d74e7] to-[#84cc16] hover:from-[#0847ab] disabled:opacity-50"
              >
                {loading ? "Sending…" : "Send reset link"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
