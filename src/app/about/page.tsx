import FigmaAbout from "@/components/landing/FigmaAbout";
import { auth } from "@/lib/auth";

export const metadata = {
  title: "About — EmpHCM",
  description:
    "Learn how EmpHCM unifies attendance, project management, payroll, and people operations on one modern platform.",
};

export default async function AboutPage() {
  const session = await auth();
  return <FigmaAbout session={session ?? null} />;
}
