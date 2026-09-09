import FigmaBlog from "@/components/landing/FigmaBlog";
import { auth } from "@/lib/auth";

export const metadata = {
  title: "Blog — EmpHCM",
  description:
    "Practical guides and perspectives on attendance operations, project delivery, payroll, and scalable people processes.",
};

export default async function BlogPage() {
  const session = await auth();
  return <FigmaBlog session={session ?? null} />;
}
