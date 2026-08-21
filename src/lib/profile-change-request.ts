import { db } from "@/lib/db";
import {
  normalizeProposed,
  parseProposedJson,
  type ProfileChangeFields,
} from "@/lib/profile-change-shared";

export {
  canReviewProfileRequest,
  canSubmitProfileChangeRequest,
  hasMeaningfulChange,
  normalizeProposed,
  parseProposedJson,
  PROFILE_FIELD_LABELS,
  profileChangeFieldsSchema,
  profileRequestNeedsSuperAdmin,
  type ProfileChangeFields,
} from "@/lib/profile-change-shared";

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
  if (em && (em.name || em.relation || em.phone || em.email)) {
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
