"use client";

import { useState, Suspense, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  Eye,
  EyeOff,
  Lock,
} from "lucide-react";
import {
  resetPasswordSchema,
  zodErrorMessage,
} from "@/lib/schemas/client-forms";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = useMemo(() => {
    const raw = searchParams.get("token") || "";
    try {
      return decodeURIComponent(raw).trim();
    } catch {
      return raw.trim();
    }
  }, [searchParams]);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    const parsed = resetPasswordSchema.safeParse({ token, newPassword });
    if (!parsed.success) {
      setError(zodErrorMessage(parsed.error));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not reset password");
        return;
      }
      setDone(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="mt-6 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-3 text-sm">
        Invalid or missing reset link.{" "}
        <Link href="/forgot-password" className="font-semibold underline">
          Request a new one
        </Link>
        .
      </div>
    );
  }

  if (done) {
    return (
      <div className="mt-6 space-y-4">
        <div className="flex items-start gap-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-sm">
          <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
          Password updated successfully. Sign in with your new password.
        </div>
        <Link
          href="/login?passwordUpdated=1"
          className="block w-full text-center rounded-xl py-3 text-sm font-semibold text-white bg-[#0b57d0] hover:bg-[#0847ab]"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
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
            New password
          </label>
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type={showPw ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className="w-full border border-slate-200 rounded-xl pl-11 pr-11 py-3 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              placeholder="At least 8 characters"
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              tabIndex={-1}
            >
              {showPw ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            Include at least one letter and one number.
          </p>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-2">
            Confirm new password
          </label>
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type={showPw ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className="w-full border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl py-3.5 text-sm font-semibold text-white bg-gradient-to-r from-[#0b57d0] via-[#1d74e7] to-[#84cc16] hover:from-[#0847ab] disabled:opacity-50"
        >
          {loading ? "Updating…" : "Update password"}
        </button>
      </form>
    </>
  );
}

export default function ResetPasswordClient() {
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

        <h1 className="text-2xl font-bold text-[#0b3d91]">Set new password</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Choose a strong password for your EmpHCM account.
        </p>

        <Suspense
          fallback={
            <div className="mt-8 h-32 animate-pulse bg-slate-100 rounded-xl" />
          }
        >
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
