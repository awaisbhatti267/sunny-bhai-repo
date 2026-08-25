import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { DEFAULT_ONBOARDING_STEPS } from "@/lib/onboarding";
import {
  generateTempPassword,
  slugCode,
  type ValidatedImportRow,
} from "@/lib/employee-import";
import { uploadImportImage } from "@/lib/import-drive-media";

async function resolveDepartment(
  companyId: string,
  nameOrCode: string,
  cache: Map<string, string>
) {
  const key = nameOrCode.trim().toLowerCase();
  if (cache.has(key)) return cache.get(key)!;

  const existing = await db.department.findFirst({
    where: {
      companyId,
      OR: [
        { name: { equals: nameOrCode, mode: "insensitive" } },
        { code: { equals: nameOrCode, mode: "insensitive" } },
      ],
    },
    select: { id: true },
  });
  if (existing) {
    cache.set(key, existing.id);
    return existing.id;
  }

  let code = slugCode(nameOrCode);
  const clash = await db.department.findFirst({
    where: { companyId, code },
    select: { id: true },
  });
  if (clash) code = `${code}-${Date.now().toString(36).slice(-4)}`;

  const created = await db.department.create({
    data: {
      companyId,
      name: nameOrCode.trim(),
      code,
      isActive: true,
    },
    select: { id: true },
  });
  cache.set(key, created.id);
  return created.id;
}

async function resolvePosition(
  companyId: string,
  departmentId: string,
  title: string,
  cache: Map<string, string>
) {
  const key = `${departmentId}::${title.trim().toLowerCase()}`;
  if (cache.has(key)) return cache.get(key)!;

  const existing = await db.position.findFirst({
    where: {
      companyId,
      departmentId,
      title: { equals: title, mode: "insensitive" },
    },
    select: { id: true },
  });
  if (existing) {
    cache.set(key, existing.id);
    return existing.id;
  }

  let code = slugCode(title);
  const clash = await db.position.findFirst({
    where: { companyId, code },
    select: { id: true },
  });
  if (clash) code = `${code}-${Date.now().toString(36).slice(-4)}`;

  const created = await db.position.create({
    data: {
      companyId,
      departmentId,
      title: title.trim(),
      code,
      isActive: true,
    },
    select: { id: true },
  });
  cache.set(key, created.id);
  return created.id;
}

export type ImportCommitResult = {
  created: number;
  skipped: number;
  errors: { row: number; email?: string; error: string }[];
  createdLogins: {
    email: string;
    empCode: string;
    temporaryPassword: string;
  }[];
  managerLinksPending: { empCode: string; managerEmpCode: string }[];
  mediaWarnings: { row: number; email?: string; detail: string }[];
};

export async function commitEmployeeImportBatch(opts: {
  companyId: string;
  rows: ValidatedImportRow[];
  /** Starting offset for auto emp codes within this company session */
  empCodeStart: number;
}): Promise<ImportCommitResult & { nextEmpCodeStart: number }> {
  const { companyId, rows } = opts;
  let empSeq = opts.empCodeStart;
  const deptCache = new Map<string, string>();
  const posCache = new Map<string, string>();

  const result: ImportCommitResult = {
    created: 0,
    skipped: 0,
    errors: [],
    createdLogins: [],
    managerLinksPending: [],
    mediaWarnings: [],
  };

  for (const item of rows) {
    if (!item.ok || !item.data) {
      result.skipped += 1;
      result.errors.push({
        row: item.row,
        error: item.errors.join("; ") || "Invalid row",
      });
      continue;
    }

    const d = item.data;
    try {
      const existingUser = await db.user.findUnique({
        where: { email: d.email },
        select: { id: true },
      });
      const existingEmp = await db.employee.findUnique({
        where: { email: d.email },
        select: { id: true },
      });
      if (existingUser || existingEmp) {
        result.skipped += 1;
        result.errors.push({
          row: item.row,
          email: d.email,
          error: "Email already exists (skipped)",
        });
        continue;
      }

      let empCode = d.empCode;
      if (empCode) {
        const taken = await db.employee.findUnique({
          where: { empCode },
          select: { id: true },
        });
        if (taken) {
          result.skipped += 1;
          result.errors.push({
            row: item.row,
            email: d.email,
            error: `empCode ${empCode} already exists`,
          });
          continue;
        }
      } else {
        empSeq += 1;
        empCode = `EMP-${String(empSeq).padStart(3, "0")}`;
        while (
          await db.employee.findUnique({
            where: { empCode },
            select: { id: true },
          })
        ) {
          empSeq += 1;
          empCode = `EMP-${String(empSeq).padStart(3, "0")}`;
        }
      }

      const departmentId = await resolveDepartment(
        companyId,
        d.department,
        deptCache
      );
      const positionId = await resolvePosition(
        companyId,
        departmentId,
        d.position,
        posCache
      );

      const status = ["ACTIVE", "INACTIVE", "ON_LEAVE", "TERMINATED"].includes(
        d.status || ""
      )
        ? d.status!
        : "ACTIVE";
      const employmentType = [
        "FULL_TIME",
        "PART_TIME",
        "CONTRACT",
        "INTERN",
      ].includes(d.employmentType || "")
        ? d.employmentType!
        : "FULL_TIME";
      const workLocation = ["ON_SITE", "REMOTE", "HYBRID"].includes(
        d.workLocation || ""
      )
        ? d.workLocation!
        : "ON_SITE";

      const plainTemp = generateTempPassword();
      const passwordHash = await bcrypt.hash(plainTemp, 12);

      const user = await db.user.create({
        data: {
          name: `${d.firstName} ${d.lastName}`,
          email: d.email,
          password: passwordHash,
          role: "EMPLOYEE",
          isActive: status === "ACTIVE",
          mustChangePassword: true,
          companyId,
        },
      });

      const employee = await db.employee.create({
        data: {
          empCode,
          userId: user.id,
          companyId,
          departmentId,
          positionId,
          firstName: d.firstName,
          lastName: d.lastName,
          email: d.email,
          phone: d.phone || null,
          dateOfBirth: d.dateOfBirth ? new Date(d.dateOfBirth) : null,
          gender: d.gender || null,
          nationalId: d.nationalId || null,
          joiningDate: new Date(d.joiningDate),
          employmentType,
          workLocation,
          status,
          basicSalary: d.basicSalary ?? 0,
          bankName: d.bankName || null,
          bankAccount: d.bankAccount || null,
          address: d.address || null,
          city: d.city || null,
          country: d.country || null,
        },
      });

      let avatar: string | null = null;
      let cnicFront: string | null = null;
      let cnicBack: string | null = null;

      if (d.avatarUrl) {
        const up = await uploadImportImage({
          companyId,
          userId: user.id,
          kind: "avatar",
          sourceUrl: d.avatarUrl,
        });
        if ("url" in up) avatar = up.url;
        else
          result.mediaWarnings.push({
            row: item.row,
            email: d.email,
            detail: `Profile photo: ${up.error}`,
          });
      }
      if (d.cnicFrontUrl) {
        const up = await uploadImportImage({
          companyId,
          userId: user.id,
          kind: "cnic_front",
          sourceUrl: d.cnicFrontUrl,
        });
        if ("url" in up) cnicFront = up.url;
        else
          result.mediaWarnings.push({
            row: item.row,
            email: d.email,
            detail: `CNIC front: ${up.error}`,
          });
      }
      if (d.cnicBackUrl) {
        const up = await uploadImportImage({
          companyId,
          userId: user.id,
          kind: "cnic_back",
          sourceUrl: d.cnicBackUrl,
        });
        if ("url" in up) cnicBack = up.url;
        else
          result.mediaWarnings.push({
            row: item.row,
            email: d.email,
            detail: `CNIC back: ${up.error}`,
          });
      }

      if (avatar || cnicFront || cnicBack) {
        await db.employee.update({
          where: { id: employee.id },
          data: {
            ...(avatar ? { avatar } : {}),
            ...(cnicFront ? { cnicFront } : {}),
            ...(cnicBack ? { cnicBack } : {}),
          },
        });
        if (avatar) {
          await db.user.update({
            where: { id: user.id },
            data: { avatar },
          });
        }
      }

      if (d.emergencyName && d.emergencyPhone) {
        await db.emergencyContact.create({
          data: {
            employeeId: employee.id,
            name: d.emergencyName,
            relation: d.emergencyRelation || "Other",
            phone: d.emergencyPhone,
          },
        });
      }

      await db.onboardingChecklist.create({
        data: {
          employeeId: employee.id,
          stepsJson: JSON.stringify(DEFAULT_ONBOARDING_STEPS),
          progressPercent: 0,
        },
      });

      result.created += 1;
      result.createdLogins.push({
        email: d.email,
        empCode,
        temporaryPassword: plainTemp,
      });
      if (d.managerEmpCode) {
        result.managerLinksPending.push({
          empCode,
          managerEmpCode: d.managerEmpCode,
        });
      }
    } catch (err) {
      result.skipped += 1;
      result.errors.push({
        row: item.row,
        email: d.email,
        error: err instanceof Error ? err.message : "Create failed",
      });
    }
  }

  return { ...result, nextEmpCodeStart: empSeq };
}

/** Link managers by empCode after employees exist. */
export async function linkManagersByEmpCode(
  companyId: string,
  links: { empCode: string; managerEmpCode: string }[]
) {
  let linked = 0;
  for (const link of links) {
    const [emp, mgr] = await Promise.all([
      db.employee.findFirst({
        where: { empCode: link.empCode, user: { companyId } },
        select: { id: true },
      }),
      db.employee.findFirst({
        where: { empCode: link.managerEmpCode, user: { companyId } },
        select: { id: true },
      }),
    ]);
    if (!emp || !mgr || emp.id === mgr.id) continue;
    await db.employee.update({
      where: { id: emp.id },
      data: { managerId: mgr.id },
    });
    linked += 1;
  }
  return linked;
}
