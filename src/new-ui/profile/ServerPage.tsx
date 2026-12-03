import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getMyProfile } from "@/lib/me-profile";
import NewProfilePage from "./page";

export default async function ProfileServerPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const profile = await getMyProfile(session.user.id);
  if (!profile) redirect("/login");

  const emp = profile.employee;

  /* Fetch employee documents */
  const documents = emp
    ? await db.employeeDocument.findMany({
        where: { employeeId: emp.id },
        select: { id: true, name: true, fileUrl: true, type: true, uploadedAt: true },
        orderBy: { uploadedAt: "desc" },
      })
    : [];

  const profileData = {
    name:            emp ? `${emp.firstName} ${emp.lastName}` : (profile.userName ?? "User"),
    position:        emp?.position ?? "Employee",
    email:           emp?.email ?? profile.email,
    city:            emp?.city ?? "",
    country:         emp?.country ?? "",
    empCode:         emp?.empCode ?? "",
    department:      emp?.department ?? "",
    joiningDate:     emp?.joiningDate
      ? new Date(emp.joiningDate).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })
      : "",
    phone:           emp?.phone ?? "",
    managerName:     emp?.managerName ?? "",
    employmentType:  emp?.employmentType ?? "",
    avatar:          profile.avatar ?? null,
    // personal info extras
    gender:          emp?.gender ?? "",
    dateOfBirth:     emp?.dateOfBirth
      ? new Date(emp.dateOfBirth).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })
      : "",
    address:         emp?.address ?? "",
    emergencyPhone:  emp?.emergency?.phone ?? "",
    companyName:     profile.company?.name ?? "EmpHCM",
    workLocation:    emp?.workLocation ?? [emp?.city, emp?.country].filter(Boolean).join(", "),
    status:          emp?.status ?? "Active",
  };

  return <NewProfilePage profile={profileData} documents={documents} />;
}
