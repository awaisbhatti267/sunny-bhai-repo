import { db } from "@/lib/db";

export type MyProfileDTO = {
  userId: string;
  role: string;
  email: string;
  userName: string | null;
  avatar: string | null;
  company: {
    id: string;
    name: string;
    slug: string;
    logo: string | null;
  } | null;
  employee: {
    id: string;
    empCode: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
    gender: string | null;
    dateOfBirth: string | null;
    joiningDate: string;
    employmentType: string;
    workLocation: string;
    status: string;
    address: string | null;
    city: string | null;
    country: string | null;
    department: string | null;
    position: string | null;
    managerName: string | null;
    emergency: {
      name: string;
      relation: string;
      phone: string;
      email: string | null;
    } | null;
  } | null;
};

export async function getMyProfile(userId: string): Promise<MyProfileDTO | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      avatar: true,
      company: {
        select: { id: true, name: true, slug: true, logo: true },
      },
      employee: {
        select: {
          id: true,
          empCode: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          gender: true,
          dateOfBirth: true,
          joiningDate: true,
          employmentType: true,
          workLocation: true,
          status: true,
          address: true,
          city: true,
          country: true,
          avatar: true,
          department: { select: { name: true } },
          position: { select: { title: true } },
          managerId: true,
          emergencyContacts: {
            take: 1,
            orderBy: { id: "asc" },
            select: {
              name: true,
              relation: true,
              phone: true,
              email: true,
            },
          },
        },
      },
    },
  });

  if (!user) return null;

  let managerName: string | null = null;
  if (user.employee?.managerId) {
    const mgr = await db.employee.findUnique({
      where: { id: user.employee.managerId },
      select: { firstName: true, lastName: true },
    });
    if (mgr) managerName = `${mgr.firstName} ${mgr.lastName}`.trim();
  }

  const emp = user.employee;
  const avatar = emp?.avatar || user.avatar;

  return {
    userId: user.id,
    role: user.role,
    email: user.email,
    userName: user.name,
    avatar,
    company: user.company,
    employee: emp
      ? {
          id: emp.id,
          empCode: emp.empCode,
          firstName: emp.firstName,
          lastName: emp.lastName,
          email: emp.email,
          phone: emp.phone,
          gender: emp.gender,
          dateOfBirth: emp.dateOfBirth
            ? emp.dateOfBirth.toISOString().slice(0, 10)
            : null,
          joiningDate: emp.joiningDate.toISOString(),
          employmentType: emp.employmentType,
          workLocation: emp.workLocation,
          status: emp.status,
          address: emp.address,
          city: emp.city,
          country: emp.country,
          department: emp.department?.name ?? null,
          position: emp.position?.title ?? null,
          managerName,
          emergency: emp.emergencyContacts[0]
            ? {
                name: emp.emergencyContacts[0].name,
                relation: emp.emergencyContacts[0].relation,
                phone: emp.emergencyContacts[0].phone,
                email: emp.emergencyContacts[0].email,
              }
            : null,
        }
      : null,
  };
}
