import dynamic from "next/dynamic";

const LoginClient = dynamic(() => import("@/components/auth/LoginClient"), {
  loading: () => (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
      Loading…
    </div>
  ),
});

export default function LoginPage() {
  return <LoginClient />;
}
