import { unstable_cache, revalidateTag } from "next/cache";
import { db } from "@/lib/db";

export function companyBrandingTag(companyId: string) {
  return `company:${companyId}`;
}

export type CompanyBranding = {
  id: string;
  name: string;
  logo: string | null;
  primaryColor: string;
  secondaryColor: string;
};

/** Short-TTL cache so layout does not hit Japan DB on every navigation. */
export async function getCachedCompanyBranding(
  companyId: string | null
): Promise<CompanyBranding | null> {
  if (!companyId) return null;

  return unstable_cache(
    async () => {
      const company = await db.company.findUnique({
        where: { id: companyId },
        select: {
          id: true,
          name: true,
          logo: true,
          primaryColor: true,
          secondaryColor: true,
        },
      });
      return company;
    },
    [`company-branding-v2`, companyId],
    { revalidate: 300, tags: [companyBrandingTag(companyId)] }
  )();
}

export function revalidateCompanyBranding(companyId: string) {
  revalidateTag(companyBrandingTag(companyId), "max");
}
