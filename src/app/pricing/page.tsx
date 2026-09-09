import FigmaPricing from "@/components/landing/FigmaPricing";
import { auth } from "@/lib/auth";

export const metadata = {
  title: "Pricing — EmpHCM",
  description: "Simple, transparent pricing for teams of every size.",
};

export default async function PricingPage() {
  const session = await auth();
  return <FigmaPricing session={session ?? null} />;
}
