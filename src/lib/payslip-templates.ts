import { formatCurrency } from "@/lib/utils";

export const PAYSLIP_TEMPLATE_SAMPLE = `{{company_name}}\nSALARY SLIP\n\nEmployee: {{employee_name}}\nEmployee ID: {{employee_code}}\nDepartment: {{department}}\nDesignation: {{designation}}\nPay Period: {{pay_period}}\n\nEARNINGS\nBasic Salary: {{basic_salary}}\nAllowances: {{allowances}}\nOvertime: {{overtime}}\nGross Salary: {{gross_salary}}\n\nDEDUCTIONS\nDeductions: {{deductions}}\nTax: {{tax}}\nTotal Deductions: {{total_deductions}}\n\nNET SALARY: {{net_salary}}\n\nGenerated on {{generated_date}}`;

export const PAYSLIP_TEMPLATE_VARIABLES = [
  "company_name", "employee_name", "employee_code", "department", "designation",
  "pay_period", "basic_salary", "allowances", "overtime", "gross_salary",
  "deductions", "tax", "total_deductions", "net_salary", "generated_date",
] as const;

export type PayslipPdfFieldMapping = {
  field: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize?: number;
};

export function payslipMergeVars(input: {
  companyName: string;
  employee: { firstName: string; lastName: string; empCode: string; department: { name: string }; position: { title: string } };
  record: { month: number; year: number; basicSalary: number; allowances: number; overtime: number; deductions: number; tax: number; netPay: number };
  currency?: string;
  generatedDate?: string;
}) {
  const currency = input.currency || "PKR";
  const money = (value: number) => formatCurrency(value, currency);
  const gross = input.record.basicSalary + input.record.allowances + input.record.overtime;
  const totalDeductions = input.record.deductions + input.record.tax;
  const month = new Date(input.record.year, input.record.month - 1).toLocaleDateString("en-PK", { month: "long", year: "numeric" });
  return {
    company_name: input.companyName,
    employee_name: `${input.employee.firstName} ${input.employee.lastName}`,
    employee_code: input.employee.empCode,
    department: input.employee.department.name,
    designation: input.employee.position.title,
    pay_period: month,
    basic_salary: money(input.record.basicSalary),
    allowances: money(input.record.allowances),
    overtime: money(input.record.overtime),
    gross_salary: money(gross),
    deductions: money(input.record.deductions),
    tax: money(input.record.tax),
    total_deductions: money(totalDeductions),
    net_salary: money(input.record.netPay),
    generated_date: input.generatedDate || new Date().toLocaleDateString("en-PK", { year: "numeric", month: "long", day: "numeric" }),
  };
}

export function mergePayslipTemplate(content: string, vars: Record<string, string>) {
  return content.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => vars[key] ?? "");
}

/** Marker stored in PayslipTemplate.content when the real layout is a Word .docx file. */
export const DOCX_TEMPLATE_CONTENT_MARKER = "DOCX_TEMPLATE";

/** Optional fillable PDF stored in PayslipTemplate.variables (JSON) — does not replace Word. */
export type PayslipPdfTemplateMeta = {
  url: string;
  name: string;
  type: string;
};

export type PayslipTemplateVariablesJson = {
  pdf?: PayslipPdfTemplateMeta;
};

export function parsePayslipTemplateVariables(
  raw: string | null | undefined
): PayslipTemplateVariablesJson {
  if (!raw?.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as PayslipTemplateVariablesJson;
    if (!parsed || typeof parsed !== "object") return {};
    if (parsed.pdf?.url && typeof parsed.pdf.url === "string") {
      return {
        pdf: {
          url: parsed.pdf.url,
          name: parsed.pdf.name || "payslip.pdf",
          type: parsed.pdf.type || "application/pdf",
        },
      };
    }
    return {};
  } catch {
    return {};
  }
}

export function serializePayslipTemplateVariables(
  meta: PayslipTemplateVariablesJson
): string | null {
  if (!meta.pdf?.url) return null;
  return JSON.stringify({
    pdf: {
      url: meta.pdf.url,
      name: meta.pdf.name || "payslip.pdf",
      type: meta.pdf.type || "application/pdf",
    },
  });
}

export function getPayslipPdfMeta(template: {
  variables?: string | null;
} | null | undefined): PayslipPdfTemplateMeta | null {
  return parsePayslipTemplateVariables(template?.variables).pdf ?? null;
}

export function hasFillablePdfPayslipTemplate(template: {
  variables?: string | null;
} | null | undefined): boolean {
  return !!getPayslipPdfMeta(template)?.url;
}

export function hasDocxPayslipTemplate(template: {
  content?: string | null;
  referenceUrl?: string | null;
  referenceName?: string | null;
  referenceType?: string | null;
} | null | undefined): boolean {
  if (!template?.referenceUrl) return false;
  const name = (template.referenceName || template.referenceUrl || "").toLowerCase();
  const type = (template.referenceType || "").toLowerCase();
  if (type.includes("wordprocessingml") || /\.docx($|\?)/i.test(name)) return true;
  return template.content === DOCX_TEMPLATE_CONTENT_MARKER;
}