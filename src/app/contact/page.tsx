import FigmaContact from "@/components/landing/FigmaContact";
import { auth } from "@/lib/auth";

export const metadata = {
  title: "Contact — EmpHCM",
  description:
    "Get in touch with EmpHCM for sales, support, or partnership inquiries.",
};

export default async function ContactPage() {
  const session = await auth();
  return <FigmaContact session={session ?? null} />;
}
