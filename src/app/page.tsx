import { Suspense } from "react";
import { cookies } from "next/headers";
import LandingNavbar from "@/components/landing/LandingNavbar";
import HeroSection from "@/components/landing/HeroSection";
import FeatureShowcase from "@/components/landing/FeatureShowcase";
import LeadCaptureSection from "@/components/landing/LeadCaptureSection";
import PricingSection from "@/components/landing/PricingSection";
import FaqSection from "@/components/landing/FaqSection";
import LandingFooter from "@/components/landing/LandingFooter";
import DemoModal from "@/components/landing/DemoModal";
import { auth } from "@/lib/auth";

export default async function Home() {
  const session = await auth();

  return (
    <>
      <LandingNavbar session={session ?? null} />
      <main>
        <HeroSection />
        <FeatureShowcase />
        <PricingSection />
        <LeadCaptureSection />
        <FaqSection />
      </main>
      <LandingFooter />
      <Suspense>
        <DemoModal />
      </Suspense>
    </>
  );
}
