import dynamic from "next/dynamic";

const ResetPasswordClient = dynamic(
  () => import("@/components/auth/ResetPasswordClient"),
  {
    loading: () => (
      <div className="min-h-screen flex items-center justify-center bg-[#071428] text-slate-400 text-sm">
        Loading…
      </div>
    ),
  }
);

export default function ResetPasswordPage() {
  return <ResetPasswordClient />;
}
