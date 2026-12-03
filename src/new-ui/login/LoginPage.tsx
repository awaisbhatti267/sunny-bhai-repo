"use client";

import { useState, Suspense, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { loginAction } from "@/app/actions/auth";
import { Eye, EyeOff, AlertCircle, CheckCircle } from "lucide-react";

/* ── Google icon ── */
function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

/* ── Apple icon ── */
function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
    </svg>
  );
}

/* ── Facebook icon ── */
function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="#1877F2" aria-hidden="true">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

/* ── Main form ── */
function LoginForm() {
  const searchParams = useSearchParams();
  const registered = searchParams.get("registered");
  const passwordUpdated = searchParams.get("passwordUpdated");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const result = await loginAction(email, password);
      if (result?.error) setError(result.error);
    });
  };

  return (
    <div className="h-screen overflow-hidden flex">
      {/* ── Left panel — image ── */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gray-100">
        <Image
          src="/images/loginimg.png"
          alt="EmpHCM workspace"
          fill
          className="object-cover"
          priority
        />
        {/* Logo overlay */}
        <div className="absolute top-6 left-6 flex items-center gap-2 z-10">
          <div className="w-9 h-9 rounded-lg bg-[#FFB900] flex items-center justify-center shadow">
            {/* hub/network icon */}
            <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <circle cx="4"  cy="6"  r="2" />
              <circle cx="20" cy="6"  r="2" />
              <circle cx="4"  cy="18" r="2" />
              <circle cx="20" cy="18" r="2" />
              <line x1="9" y1="10" x2="6" y2="7.5" />
              <line x1="15" y1="10" x2="18" y2="7.5" />
              <line x1="9" y1="14" x2="6" y2="16.5" />
              <line x1="15" y1="14" x2="18" y2="16.5" />
            </svg>
          </div>
          <span className="text-white font-bold text-xl tracking-tight drop-shadow">
            <span className="text-[#FFB900]">Emp</span>HCM
          </span>
        </div>
      </div>

      {/* ── Right panel — form ── */}
      <div className="w-full lg:w-1/2 flex items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-sm">

          {/* Mobile logo */}
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <div className="w-9 h-9 rounded-lg bg-[#FFB900] flex items-center justify-center shadow">
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3" />
                <circle cx="4"  cy="6"  r="2" />
                <circle cx="20" cy="6"  r="2" />
                <circle cx="4"  cy="18" r="2" />
                <circle cx="20" cy="18" r="2" />
                <line x1="9" y1="10" x2="6" y2="7.5" />
                <line x1="15" y1="10" x2="18" y2="7.5" />
                <line x1="9" y1="14" x2="6" y2="16.5" />
                <line x1="15" y1="14" x2="18" y2="16.5" />
              </svg>
            </div>
            <span className="font-bold text-xl">
              <span className="text-[#FFB900]">Emp</span>HCM
            </span>
          </div>

          {/* Heading */}
          <h1 className="text-3xl font-bold text-gray-900 mb-1">Welcome back!</h1>
          <p className="text-sm text-gray-500 mb-7">Sign in to your EmpHcm account</p>

          {/* Success banners */}
          {registered && (
            <div className="mb-5 flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 rounded-xl px-4 py-3 text-sm">
              <CheckCircle className="w-4 h-4 shrink-0" />
              Company registered! Sign in with your admin credentials.
            </div>
          )}
          {passwordUpdated && (
            <div className="mb-5 flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 rounded-xl px-4 py-3 text-sm">
              <CheckCircle className="w-4 h-4 shrink-0" />
              Password updated. Sign in with your new password.
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="mb-5 flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Email Addresss
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="abc123@gmail.com"
                className="w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] transition-all placeholder:text-gray-400"
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="w-full border border-gray-200 rounded-2xl px-4 py-3 pr-11 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] transition-all placeholder:text-gray-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  tabIndex={-1}
                  aria-label={showPw ? "Hide password" : "Show password"}
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {/* Forgot password */}
              <div className="flex justify-end mt-1.5">
                <span
                  className="text-xs text-[#FFB900] font-medium cursor-not-allowed select-none"
                  title="Password reset by email is coming soon. Contact your administrator for now."
                >
                  Forgot Password?
                </span>
              </div>
            </div>

            {/* Sign In button */}
            <button
              type="submit"
              disabled={isPending}
              className="w-full bg-[#FFB900] hover:bg-[#CC9400] active:bg-[#c8870e] text-white font-semibold rounded-full py-3.5 text-sm transition-all shadow-md shadow-amber-200 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {isPending ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Signing in…
                </>
              ) : (
                "Sign In"
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-3 my-6">
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-xs text-gray-400 whitespace-nowrap">Or Continue with</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

          {/* Social buttons */}
          <div className="flex items-center justify-center gap-5">
            <button
              type="button"
              className="w-12 h-12 rounded-full border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors"
              aria-label="Continue with Google"
            >
              <GoogleIcon />
            </button>
            <button
              type="button"
              className="w-12 h-12 rounded-full border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors text-gray-800"
              aria-label="Continue with Apple"
            >
              <AppleIcon />
            </button>
            <button
              type="button"
              className="w-12 h-12 rounded-full border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors"
              aria-label="Continue with Facebook"
            >
              <FacebookIcon />
            </button>
          </div>

          {/* Sign up */}
          <p className="mt-7 text-center text-sm text-gray-500">
            Don&apos;t have an account?{" "}
            <span className="text-[#FFB900] font-semibold cursor-not-allowed select-none">
              Sign Up
            </span>
          </p>

          {/* Help */}
          <p className="mt-2 text-center text-sm text-gray-500">
            <span className="text-[#FFB900] font-medium">Need help?</span>{" "}
            <Link href="/contact" className="text-gray-600 hover:underline">
              Contact your administrator
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

/* ── Export with Suspense boundary (required for useSearchParams) ── */
export default function NewLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="w-8 h-8 border-2 border-[#FFB900] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}


