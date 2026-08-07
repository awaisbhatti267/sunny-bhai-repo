import dynamic from "next/dynamic";

const RegisterClient = dynamic(() => import("@/components/auth/RegisterClient"), {
  loading: () => (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
      Loading…
    </div>
  ),
});

export default function RegisterPage() {
  return <RegisterClient />;
}
