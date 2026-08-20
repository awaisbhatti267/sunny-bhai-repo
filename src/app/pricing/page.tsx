import LandingNavbar from "@/components/landing/LandingNavbar";
import PricingSection from "@/components/landing/PricingSection";
import LandingFooter from "@/components/landing/LandingFooter";
import { auth } from "@/lib/auth";

export const metadata = {
  title: "Pricing — EmpHCM",
  description: "Simple, transparent pricing for teams of every size.",
};

export default async function PricingPage() {
  const session = await auth();

  return (
    <div className="bg-slate-50 min-h-screen overflow-x-clip">
      <LandingNavbar session={session ?? null} />
      <div className="pt-5 sm:pt-10">
        <PricingSection />
      </div>
      <LandingFooter />
    </div>
  );
}
