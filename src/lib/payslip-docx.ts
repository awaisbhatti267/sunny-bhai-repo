import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";
import { PAYSLIP_TEMPLATE_VARIABLES } from "@/lib/payslip-templates";

// CommonJS packages — ensure constructor types work under Next/TS
type DocxCtor = new (
  zip: PizZip,
  opts?: {
    paragraphLoop?: boolean;
    linebreaks?: boolean;
    delimiters?: { start: string; end: string };
    nullGetter?: () => string;
  }
) => {
  render: (data: Record<string, string>) => void;
  getZip: () => PizZip;
};

const Docx = Docxtemplater as unknown as DocxCtor;

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function isPayslipDocxFile(input: {
  url?: string | null;
  name?: string | null;
  type?: string | null;
}): boolean {
  const name = (input.name || input.url || "").toLowerCase();
  const type = (input.type || "").toLowerCase();
  if (type.includes("wordprocessingml") || type === DOCX_MIME) return true;
  return /\.docx($|\?)/i.test(name);
}

/** Word often splits `{{tag}}` across XML runs — join them so merge works. */
function joinSplitPlaceholders(xml: string): string {
  return xml.replace(
    /\{\{([\s\S]*?)\}\}/g,
    (_full, inner: string) => {
      const cleaned = String(inner)
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, "");
      return `{{${cleaned}}}`;
    }
  );
}

function prepareDocxZip(buffer: Buffer | ArrayBuffer | Uint8Array): PizZip {
  const zip = new PizZip(buffer);
  const docXmlPath = "word/document.xml";
  const file = zip.file(docXmlPath);
  if (file) {
    const xml = file.asText();
    zip.file(docXmlPath, joinSplitPlaceholders(xml));
  }
  // Headers / footers may also contain placeholders
  Object.keys(zip.files).forEach((path) => {
    if (/^word\/(header|footer)\d*\.xml$/i.test(path)) {
      const f = zip.file(path);
      if (f) zip.file(path, joinSplitPlaceholders(f.asText()));
    }
  });
  return zip;
}

export function extractPayslipPlaceholders(buffer: Buffer | ArrayBuffer | Uint8Array): string[] {
  const zip = new PizZip(buffer);
  const found = new Set<string>();
  const re = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
  Object.keys(zip.files).forEach((path) => {
    if (!path.startsWith("word/") || !path.endsWith(".xml")) return;
    if (path.includes("_rels") || path.includes("theme")) return;
    const f = zip.file(path);
    if (!f) return;
    const text = f.asText().replace(/<[^>]+>/g, "");
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) found.add(m[1]);
  });
  return [...found].sort();
}

export function analyzePayslipDocxPlaceholders(buffer: Buffer | ArrayBuffer | Uint8Array) {
  const found = extractPayslipPlaceholders(buffer);
  const known = new Set<string>(PAYSLIP_TEMPLATE_VARIABLES);
  return {
    found,
    known: found.filter((k) => known.has(k)),
    unknown: found.filter((k) => !known.has(k)),
    missing: PAYSLIP_TEMPLATE_VARIABLES.filter((k) => !found.includes(k)),
  };
}

export function fillPayslipDocx(
  buffer: Buffer | ArrayBuffer | Uint8Array,
  vars: Record<string, string>
): Buffer {
  const zip = prepareDocxZip(buffer);
  const doc = new Docx(zip, {
    paragraphLoop: true,
    linebreaks: true,
    delimiters: { start: "{{", end: "}}" },
    nullGetter: () => "",
  });
  doc.render(vars);
  const out = doc.getZip().generate({
    type: "nodebuffer",
    compression: "DEFLATE",
  }) as Buffer;
  return Buffer.from(out);
}

export async function fetchPayslipDocxBuffer(url: string): Promise<Buffer> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Could not download company payslip template (${res.status})`);
  }
  const ab = await res.arrayBuffer();
  return Buffer.from(ab);
}
