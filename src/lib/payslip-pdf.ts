import { PDFDocument } from "pdf-lib";
import { PAYSLIP_TEMPLATE_VARIABLES } from "@/lib/payslip-templates";

export function isPayslipPdfFile(input: {
  url?: string | null;
  name?: string | null;
  type?: string | null;
}): boolean {
  const name = (input.name || input.url || "").toLowerCase();
  const type = (input.type || "").toLowerCase();
  if (type === "application/pdf" || type.includes("pdf")) return true;
  return /\.pdf($|\?)/i.test(name);
}

/** Map PDF form field names → system keys (employee_name, Basic Salary, {{net_salary}}, etc.). */
export function normalizePayslipPdfFieldName(raw: string): string {
  return String(raw || "")
    .replace(/^\{\{\s*/, "")
    .replace(/\s*\}\}$/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s\-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
}

export function listPayslipPdfFormFields(
  fieldNames: string[]
): {
  found: string[];
  known: string[];
  unknown: string[];
  missing: string[];
} {
  const knownSet = new Set<string>(PAYSLIP_TEMPLATE_VARIABLES);
  const mapped = fieldNames.map((n) => ({
    raw: n,
    key: normalizePayslipPdfFieldName(n),
  }));
  const foundKeys = [...new Set(mapped.map((m) => m.key).filter(Boolean))];
  const known = foundKeys.filter((k) => knownSet.has(k));
  const unknown = foundKeys.filter((k) => k && !knownSet.has(k));
  const missing = PAYSLIP_TEMPLATE_VARIABLES.filter((k) => !known.includes(k));
  return {
    found: mapped.map((m) => m.raw).sort(),
    known: known.sort(),
    unknown: unknown.sort(),
    missing: [...missing],
  };
}

export async function analyzePayslipPdfFormFields(
  buffer: Buffer | ArrayBuffer | Uint8Array
) {
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const form = pdfDoc.getForm();
  const names = form.getFields().map((f) => f.getName());
  return listPayslipPdfFormFields(names);
}

/**
 * Fill AcroForm text fields from payroll vars, then flatten so
 * logo/header/footer/colors stay and interactive field boxes are gone.
 */
export async function fillPayslipPdf(
  buffer: Buffer | ArrayBuffer | Uint8Array,
  vars: Record<string, string>
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const form = pdfDoc.getForm();
  const fields = form.getFields();

  if (fields.length === 0) {
    throw new Error(
      "This PDF has no fillable form fields. Create text fields in Acrobat (names like employee_name) with border/appearance off, then re-upload."
    );
  }

  let filled = 0;
  for (const field of fields) {
    const rawName = field.getName();
    const key = normalizePayslipPdfFieldName(rawName);
    const value = key ? vars[key] : undefined;
    if (value == null || value === "") continue;

    try {
      const textField = form.getTextField(rawName);
      const withBorder = textField as typeof textField & {
        setBorderWidth?: (width: number) => void;
      };
      try {
        withBorder.setBorderWidth?.(0);
      } catch {
        /* optional */
      }
      textField.setText(String(value));
      filled += 1;
    } catch {
      /* not a text field / read-only — skip */
    }
  }

  if (filled === 0) {
    throw new Error(
      "No matching form fields were filled. Name PDF fields like employee_name, basic_salary, net_salary (same keys as Word placeholders)."
    );
  }

  try {
    form.flatten();
  } catch {
    /* flatten optional — still return filled PDF */
  }

  const out = await pdfDoc.save({ updateFieldAppearances: true });
  return Buffer.from(out);
}

export async function fetchPayslipPdfBuffer(url: string): Promise<Buffer> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Could not download company PDF payslip template (${res.status})`);
  }
  return Buffer.from(await res.arrayBuffer());
}
