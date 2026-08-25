"use client";

import { useState, Suspense, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import {
  CheckCircle,
  Eye,
  EyeOff,
  AlertCircle,
  LogIn,
  User,
  Lock,
} from "lucide-react";

const LOGIN_BANNER = "/images/emphcm-login-banner.png";

/** EmpHCM banner — width fills panel; height stretches to fill. */
function LoginBanner({ className = "" }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-[#071a4a] ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={LOGIN_BANNER}
        alt="EmpHCM — Employee Human Capital Management"
        className="absolute inset-0 h-full w-full object-fill"
      />
    </div>
  );
}

function LoginForm() {
  const searchParams = useSearchParams();
  const registered = searchParams.get("registered");
  const passwordUpdated = searchParams.get("passwordUpdated");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const result = await loginAction(email, password);
      if (result?.error) setError(result.error);
    });
  };

  return (
    <div className="min-h-screen bg-[#071428] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl rounded-[28px] overflow-hidden shadow-[0_30px_80px_-20px_rgba(0,0,0,0.55)] grid lg:grid-cols-2 bg-white">
        <LoginBanner className="hidden lg:block min-h-[680px]" />
        <LoginBanner className="lg:hidden h-52 w-full" />

        <div className="relative flex flex-col justify-center px-6 sm:px-10 py-10 sm:py-12 bg-white">
          <div className="absolute top-5 right-5 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700">
            <CheckCircle className="w-3.5 h-3.5" />
            Secure Login
          </div>

          <div className="max-w-md mx-auto w-full">
            <h1 className="text-2xl sm:text-[1.75rem] font-bold text-[#0b3d91] leading-tight">
              Welcome Back!
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Sign in to your EmpHcm account
            </p>

            {registered && (
              <div className="mt-5 flex items-center gap-2.5 bg-green-50 border border-green-200 text-green-700 rounded-xl px-4 py-3 text-sm">
                <CheckCircle className="w-4 h-4 shrink-0" />
                Company registered! Sign in with your admin credentials.
              </div>
            )}

            {passwordUpdated && (
              <div className="mt-5 flex items-center gap-2.5 bg-green-50 border border-green-200 text-green-700 rounded-xl px-4 py-3 text-sm">
                <CheckCircle className="w-4 h-4 shrink-0" />
                Password updated. Sign in with your new password.
              </div>
            )}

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
                  Username / Email
                </label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    className="w-full border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder:text-slate-400"
                    placeholder="Enter your username or email"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type={showPw ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="w-full border border-slate-200 rounded-xl pl-11 pr-11 py-3 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder:text-slate-400"
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label={showPw ? "Hide password" : "Show password"}
                    tabIndex={-1}
                  >
                    {showPw ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500/30"
                  />
                  Remember me
                </label>
                <span
                  className="text-sm font-semibold text-slate-400 cursor-not-allowed select-none"
                  title="Password reset by email is coming soon. Contact your administrator for now."
                >
                  Forgot password?
                </span>
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold text-white bg-gradient-to-r from-[#0b57d0] via-[#1d74e7] to-[#84cc16] hover:from-[#0847ab] hover:via-[#1668d7] hover:to-[#65a30d] shadow-lg shadow-blue-600/20 transition-all active:scale-[0.99] disabled:opacity-50"
              >
                {isPending ? (
                  <>
                    <svg
                      className="w-4 h-4 animate-spin"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    Signing in…
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    Sign In
                  </>
                )}
              </button>
            </form>

            <p className="mt-8 text-center text-sm text-slate-500">
              Need help?{" "}
              <Link
                href="/contact"
                className="font-semibold text-[#0b57d0] hover:underline"
              >
                Contact your administrator
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginClient() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#071428]">
          <div className="w-8 h-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
