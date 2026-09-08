import FigmaHome from "@/components/landing/FigmaHome";
import { auth } from "@/lib/auth";

export default async function Home() {
  const session = await auth();
  return <FigmaHome session={session ?? null} />;
}
