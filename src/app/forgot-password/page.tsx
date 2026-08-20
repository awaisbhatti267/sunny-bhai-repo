import dynamic from "next/dynamic";

const ForgotPasswordClient = dynamic(
  () => import("@/components/auth/ForgotPasswordClient"),
  {
    loading: () => (
      <div className="min-h-screen flex items-center justify-center bg-[#071428] text-slate-400 text-sm">
        Loading…
      </div>
    ),
  }
);

export default function ForgotPasswordPage() {
  return <ForgotPasswordClient />;
}
