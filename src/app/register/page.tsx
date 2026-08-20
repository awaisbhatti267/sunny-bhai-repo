import { redirect } from "next/navigation";

/** Public self-registration is disabled — only SUPER_ADMIN invites users. */
export default function RegisterPage() {
  redirect("/login");
}
