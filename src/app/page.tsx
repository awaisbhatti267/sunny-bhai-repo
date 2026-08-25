import { Suspense } from "react";
import LandingNavbar from "@/components/landing/LandingNavbar";
import HeroSection from "@/components/landing/HeroSection";
import TrustStrip from "@/components/landing/TrustStrip";
import ModuleShowcase from "@/components/landing/ModuleShowcase";
import FeatureShowcase from "@/components/landing/FeatureShowcase";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import LeadCaptureSection from "@/components/landing/LeadCaptureSection";
import FaqSection from "@/components/landing/FaqSection";
import LandingFooter from "@/components/landing/LandingFooter";
import DemoModal from "@/components/landing/DemoModal";
import { auth } from "@/lib/auth";

export default async function Home() {
  const session = await auth();

  return (
    <div className="overflow-x-clip min-h-screen bg-slate-50">
      <LandingNavbar session={session ?? null} />
      <main>
        <HeroSection />
        <TrustStrip />
        <ModuleShowcase />
        <FeatureShowcase />
        <HowItWorksSection />
        <LeadCaptureSection />
        <FaqSection />
      </main>
      <LandingFooter />
      <Suspense>
        <DemoModal />
      </Suspense>
    </div>
  );
}
