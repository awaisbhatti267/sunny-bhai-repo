import { db } from "@/lib/db";
import { requireTenant } from "@/lib/api-auth";
import { PEOPLE_SELECT, peopleDisplayName, peoplePosition } from "@/lib/community-dm";
import { serverError } from "@/lib/validate";

const HR_ROLES_FILTER = ["HR_MANAGER", "HR", "SUPER_ADMIN"] as const;

export async function GET(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const hrOnly = searchParams.get("hrOnly") === "1";

    const users = await db.user.findMany({
      where: {
        companyId: tenant.companyId,
        isActive: true,
        id: { not: tenant.userId },
        ...(hrOnly ? { role: { in: [...HR_ROLES_FILTER] } } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { employee: { firstName: { contains: q, mode: "insensitive" } } },
                { employee: { lastName: { contains: q, mode: "insensitive" } } },
                {
                  employee: {
                    position: { title: { contains: q, mode: "insensitive" } },
                  },
                },
              ],
            }
          : {}),
      },
      select: PEOPLE_SELECT,
      orderBy: { name: "asc" },
      take: 50,
    });

    return Response.json({
      success: true,
      people: users.map((u) => ({
        userId: u.id,
        name: peopleDisplayName(u),
        avatar: u.avatar,
        role: u.role,
        position: peoplePosition(u),
        department: u.employee?.department?.name ?? null,
      })),
    });
  } catch (err) {
    return serverError("community-people", err, "Failed to load people");
  }
}
