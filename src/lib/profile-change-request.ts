import { z } from "zod";
import { db } from "@/lib/db";
import { hasAnyRole, HR_ROLES } from "@/lib/rbac";

/** Super Admin does not submit profile-change requests. */
export function canSubmitProfileChangeRequest(role: string | null | undefined) {
  return !!role && role !== "SUPER_ADMIN";
}

/** HR staff requests go to Super Admin; everyone else goes to HR. */
export function profileRequestNeedsSuperAdmin(requesterRole: string) {
  return requesterRole === "HR_MANAGER" || requesterRole === "HR";
}

export function canReviewProfileRequest(
  viewerRole: string,
  requesterRole: string
) {
  if (profileRequestNeedsSuperAdmin(requesterRole)) {
    return viewerRole === "SUPER_ADMIN";
  }
  return hasAnyRole(viewerRole, HR_ROLES);
}

const optionalDate = z
  .union([
    z.literal(""),
    z.null(),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  ])
  .optional();

const optionalEmail = z
  .union([z.literal(""), z.null(), z.string().trim().email()])
  .optional();

export const profileChangeFieldsSchema = z.object({
  phone: z.string().trim().max(40).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  country: z.string().trim().max(100).optional().nullable(),
  gender: z.string().trim().max(40).optional().nullable(),
  /** ISO date YYYY-MM-DD or null */
  dateOfBirth: optionalDate,
  emergency: z
    .object({
      name: z.string().trim().max(120).optional().nullable(),
      relation: z.string().trim().max(80).optional().nullable(),
      phone: z.string().trim().max(40).optional().nullable(),
      email: optionalEmail,
    })
    .optional(),
});

export type ProfileChangeFields = z.infer<typeof profileChangeFieldsSchema>;

export function parseProposedJson(raw: string): ProfileChangeFields {
  try {
    const parsed = profileChangeFieldsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

export function normalizeProposed(data: ProfileChangeFields): ProfileChangeFields {
  const dob =
    data.dateOfBirth === "" || data.dateOfBirth == null
      ? null
      : data.dateOfBirth;
  const em = data.emergency;
  return {
    phone: emptyToNull(data.phone),
    address: emptyToNull(data.address),
    city: emptyToNull(data.city),
    country: emptyToNull(data.country),
    gender: emptyToNull(data.gender),
    dateOfBirth: dob,
    emergency: em
      ? {
          name: emptyToNull(em.name),
          relation: emptyToNull(em.relation),
          phone: emptyToNull(em.phone),
          email: emptyToNull(em.email),
        }
      : undefined,
  };
}

function emptyToNull(v: string | null | undefined): string | null {
  if (v == null) return null;
  const t = v.trim();
  return t.length ? t : null;
}

/** At least one contact / address field must differ from current. */
export function hasMeaningfulChange(
  proposed: ProfileChangeFields,
  current: ProfileChangeFields
): boolean {
  const keys = ["phone", "address", "city", "country", "gender", "dateOfBirth"] as const;
  for (const k of keys) {
    if ((proposed[k] ?? null) !== (current[k] ?? null)) return true;
  }
  const pe = proposed.emergency || {};
  const ce = current.emergency || {};
  for (const k of ["name", "relation", "phone", "email"] as const) {
    if ((pe[k] ?? null) !== (ce[k] ?? null)) return true;
  }
  return false;
}

export async function snapshotEmployeeProfile(
  employeeId: string
): Promise<ProfileChangeFields> {
  const emp = await db.employee.findUnique({
    where: { id: employeeId },
    select: {
      phone: true,
      address: true,
      city: true,
      country: true,
      gender: true,
      dateOfBirth: true,
      emergencyContacts: {
        take: 1,
        orderBy: { id: "asc" },
        select: { name: true, relation: true, phone: true, email: true },
      },
    },
  });
  if (!emp) return {};
  const ec = emp.emergencyContacts[0];
  return {
    phone: emp.phone,
    address: emp.address,
    city: emp.city,
    country: emp.country,
    gender: emp.gender,
    dateOfBirth: emp.dateOfBirth
      ? emp.dateOfBirth.toISOString().slice(0, 10)
      : null,
    emergency: ec
      ? {
          name: ec.name,
          relation: ec.relation,
          phone: ec.phone,
          email: ec.email,
        }
      : { name: null, relation: null, phone: null, email: null },
  };
}

/** Apply approved proposed fields to Employee + primary emergency contact. */
export async function applyProfileChangeApproval(params: {
  employeeId: string;
  proposedJson: string;
}) {
  const proposed = normalizeProposed(parseProposedJson(params.proposedJson));

  await db.employee.update({
    where: { id: params.employeeId },
    data: {
      phone: proposed.phone,
      address: proposed.address,
      city: proposed.city,
      country: proposed.country,
      gender: proposed.gender,
      dateOfBirth: proposed.dateOfBirth
        ? new Date(proposed.dateOfBirth + "T00:00:00.000Z")
        : null,
    },
  });

  const em = proposed.emergency;
  if (
    em &&
    (em.name || em.relation || em.phone || em.email)
  ) {
    const existing = await db.emergencyContact.findFirst({
      where: { employeeId: params.employeeId },
      orderBy: { id: "asc" },
    });
    const name = em.name || "Emergency contact";
    const relation = em.relation || "Other";
    const phone = em.phone || "-";
    if (existing) {
      await db.emergencyContact.update({
        where: { id: existing.id },
        data: {
          name,
          relation,
          phone,
          email: em.email,
        },
      });
    } else {
      await db.emergencyContact.create({
        data: {
          employeeId: params.employeeId,
          name,
          relation,
          phone,
          email: em.email,
        },
      });
    }
  }
}

export const PROFILE_FIELD_LABELS: Record<string, string> = {
  phone: "Phone",
  address: "Address",
  city: "City",
  country: "Country",
  gender: "Gender",
  dateOfBirth: "Date of birth",
  "emergency.name": "Emergency name",
  "emergency.relation": "Emergency relation",
  "emergency.phone": "Emergency phone",
  "emergency.email": "Emergency email",
};
