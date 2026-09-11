import { db } from "@/lib/db";
import { assertEmployeeInTenant, companyTenantWhere } from "@/lib/tenant";
import { revalidateModule } from "@/lib/revalidate";
import { generateTemplate, type LetterEmployee } from "@/lib/hr-letter-templates";
import { getLetterLabel, LETTER_TYPES } from "@/lib/hr-letters";
import { employeeMergeVars, mergeLetterTemplate } from "@/lib/letter-merge";

export async function persistHrLetter(params: {
  companyId: string;
  userId: string;
  employeeId: string;
  type: string;
  subject: string;
  content: string;
  expiryDate?: string | null;
}) {
  if (!(await assertEmployeeInTenant(params.employeeId, params.companyId))) {
    return { ok: false as const, message: "Employee not found in your company." };
  }
  const letter = await db.hRLetter.create({
    data: {
      employeeId: params.employeeId,
      companyId: params.companyId,
      type: params.type,
      subject: params.subject,
      content: params.content,
      expiryDate: params.expiryDate ? new Date(params.expiryDate) : null,
      issuedById: params.userId,
    },
  });
  revalidateModule("hr-letters");
  return { ok: true as const, letter };
}

function defaultExtras(type: string): Record<string, string> {
  if (
    type === "SALARY_CERT" ||
    type === "EMPLOYMENT_CERT" ||
    type === "BONAFIDE" ||
    type === "NOC"
  ) {
    return { purpose: "official use" };
  }
  return {};
}

export function parseLetterType(message: string): string | null {
  const m = message.toLowerCase();
  const aliases: [RegExp, string][] = [
    [/\bexperience\b/, "EXPERIENCE"],
    [/\bsalary cert|\bsalary certificate\b/, "SALARY_CERT"],
    [/\bbank salary\b/, "BANK_SALARY"],
    [/\bnoc\b|no objection/, "NOC"],
    [/\boffer letter\b/, "OFFER"],
    [/\bappointment\b/, "APPOINTMENT"],
    [/\bfinal warning\b/, "FINAL_WARNING"],
    [/\bwarning\b/, "WARNING"],
    [/\brelieving\b/, "RELIEVING"],
    [/\bemployment cert/, "EMPLOYMENT_CERT"],
    [/\bbonafide\b/, "BONAFIDE"],
    [/\bincrement\b/, "INCREMENT"],
    [/\bpromotion\b/, "PROMOTION"],
    [/\btermination\b/, "TERMINATION"],
    [/\bappreciation\b/, "APPRECIATION"],
  ];
  for (const [re, type] of aliases) {
    if (re.test(m)) return type;
  }
  for (const t of LETTER_TYPES) {
    if (m.includes(t.label.toLowerCase())) return t.type;
  }
  return null;
}

/** Build subject + body the same way the HR Letters form does (company template, else built-in). */
export async function buildHrLetterDraft(params: {
  companyId: string;
  employeeId: string;
  type: string;
}): Promise<
  | { ok: false; message: string }
  | {
      ok: true;
      subject: string;
      content: string;
      snippet: string;
      employeeLabel: string;
      typeLabel: string;
      usedCompanyTemplate: boolean;
    }
> {
  if (!(await assertEmployeeInTenant(params.employeeId, params.companyId))) {
    return { ok: false, message: "Employee not found in your company." };
  }
  const [emp, company, templates] = await Promise.all([
    db.employee.findFirst({
      where: { id: params.employeeId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        empCode: true,
        email: true,
        phone: true,
        basicSalary: true,
        joiningDate: true,
        nationalId: true,
        bankName: true,
        bankAccount: true,
        address: true,
        city: true,
        employmentType: true,
        confirmationDate: true,
        department: { select: { name: true } },
        position: { select: { title: true } },
      },
    }),
    db.company.findUnique({
      where: { id: params.companyId },
      select: { name: true, email: true, phone: true, address: true },
    }),
    db.letterTemplate.findMany({
      where: companyTenantWhere(params.companyId),
      select: { type: true, name: true, subject: true, content: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  if (!emp) return { ok: false, message: "Employee not found in your company." };

  const companyName = company?.name ?? "EmpHCM";
  const today = new Date().toLocaleDateString("en-PK", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const typeLabel = getLetterLabel(params.type);
  const employeeLabel = `${emp.firstName} ${emp.lastName} (${emp.empCode})`;
  const companyTpl = templates.find((t) => t.type === params.type);
  let content: string;
  let subject: string;
  let usedCompanyTemplate = false;

  if (companyTpl?.content) {
    const vars = employeeMergeVars({
      ...emp,
      companyName,
      companyEmail: company?.email,
      companyPhone: company?.phone,
      companyAddress: company?.address,
      today,
    });
    content = mergeLetterTemplate(companyTpl.content, vars);
    subject = mergeLetterTemplate(
      companyTpl.subject || `${companyTpl.name} — {{name}}`,
      vars
    );
    usedCompanyTemplate = true;
  } else {
    content = generateTemplate(
      params.type,
      emp as LetterEmployee,
      defaultExtras(params.type),
      today,
      companyName
    );
    subject = `${typeLabel} — ${emp.firstName} ${emp.lastName}`;
  }

  const snippet = content.replace(/\s+/g, " ").trim().slice(0, 200);
  return {
    ok: true,
    subject,
    content,
    snippet: snippet + (content.length > 200 ? "…" : ""),
    employeeLabel,
    typeLabel,
    usedCompanyTemplate,
  };
}
