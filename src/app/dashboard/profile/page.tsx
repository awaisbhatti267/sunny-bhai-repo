import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getMyProfile } from "@/lib/me-profile";
import { MyProfilePanel } from "@/components/settings/MyProfilePanel";

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const profile = await getMyProfile(session.user.id);
  if (!profile) redirect("/login");

  const requests = profile.employee
    ? await db.profileChangeRequest.findMany({
        where: {
          employeeId: profile.employee.id,
          companyId: profile.company?.id,
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      })
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800">My Profile</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Your employee details and digital employee card
        </p>
      </div>
      <MyProfilePanel
        profile={profile}
        hasPendingRequest={requests.some((request) => request.status === "PENDING")}
        myRequests={requests.map((request) => ({
          id: request.id,
          status: request.status,
          note: request.note,
          reviewNote: request.reviewNote,
          proposedJson: request.proposedJson,
          currentJson: request.currentJson,
          createdAt: request.createdAt.toISOString(),
          employeeId: request.employeeId,
        }))}
      />
    </div>
  );
}