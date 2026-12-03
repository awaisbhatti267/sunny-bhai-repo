import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getMyProfile } from "@/lib/me-profile";
import NewSettingsPage from "./page";

export default async function SettingsServerPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const profile = await getMyProfile(session.user.id);
  if (!profile) redirect("/login");

  const emp = profile.employee;
  const name = emp ? `${emp.firstName} ${emp.lastName}` : (profile.userName ?? "User");

  return (
    <NewSettingsPage
      userName={name}
      userAvatar={profile.avatar ?? null}
      userPosition={emp?.position ?? undefined}
    />
  );
}
