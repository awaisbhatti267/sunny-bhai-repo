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

const KNOWN_KEYS = new Set<string>(
  PAYSLIP_TEMPLATE_VARIABLES.map((k) => k.toLowerCase())
);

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

/** Decode entities Word may use for braces / ampersands. */
function decodeXmlEntities(s: string): string {
  return s
    .replace(/&#x0*7b;/gi, "{")
    .replace(/&#x0*7d;/gi, "}")
    .replace(/&#0*123;/g, "{")
    .replace(/&#0*125;/g, "}")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/**
 * Word often splits `{{tag}}` across XML runs — including the braces themselves.
 * Glue them so merge + inspect both see real placeholders.
 */
function joinSplitPlaceholders(xml: string): string {
  let out = decodeXmlEntities(xml);
  // Glue split opening / closing braces: {</w:t>…<w:t>{
  out = out.replace(/\{(?:\s|<[^>]+>)*\{/g, "{{");
  out = out.replace(/\}(?:\s|<[^>]+>)*\}/g, "}}");
  // Glue content between {{ … }}
  out = out.replace(/\{\{([\s\S]*?)\}\}/g, (_full, inner: string) => {
    const cleaned = String(inner)
      .replace(/<[^>]+>/g, "")
      .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
      .replace(/\s+/g, "");
    return `{{${cleaned}}}`;
  });
  return out;
}

function xmlToPlainText(xml: string): string {
  const joined = joinSplitPlaceholders(xml);
  return joined
    .replace(/<[^>]+>/g, "")
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
    .replace(/｛/g, "{")
    .replace(/｝/g, "}");
}

function prepareDocxZip(buffer: Buffer | ArrayBuffer | Uint8Array): PizZip {
  const zip = new PizZip(buffer);
  Object.keys(zip.files).forEach((path) => {
    if (!/^word\/(document|header\d*|footer\d*)\.xml$/i.test(path)) return;
    const f = zip.file(path);
    if (!f) return;
    zip.file(path, joinSplitPlaceholders(f.asText()));
  });
  return zip;
}

function normalizePlaceholderKey(raw: string): string {
  return raw
    .trim()
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
    .replace(/[^a-zA-Z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

/** Map loose keys onto canonical PAYSLIP_TEMPLATE_VARIABLES names. */
function canonicalizeKey(key: string): string {
  const norm = normalizePlaceholderKey(key);
  if (KNOWN_KEYS.has(norm)) {
    return (
      PAYSLIP_TEMPLATE_VARIABLES.find((k) => k.toLowerCase() === norm) || norm
    );
  }
  return norm;
}

function collectKeysFromXml(xml: string, found: Set<string>) {
  // 1) Normal {{snake_case}} after gluing Word split-runs
  const plain = xmlToPlainText(xml);
  const doubleRe = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = doubleRe.exec(plain))) {
    const key = canonicalizeKey(m[1]);
    if (key) found.add(key);
  }

  // 2) Single-brace {employee_name} — only if it matches a known field
  const singleRe = /\{([a-zA-Z0-9_]+)\}/g;
  while ((m = singleRe.exec(plain))) {
    const key = canonicalizeKey(m[1]);
    if (KNOWN_KEYS.has(key)) found.add(key);
  }

  // 3) Word Content Control tag / alias (Designer often uses these instead of {{ }})
  const raw = decodeXmlEntities(xml);
  const sdtRe =
    /<w:(?:tag|alias)\s[^>]*w:val="([^"]+)"[^>]*\/>|<w:(?:tag|alias)\s[^>]*w:val='([^']+)'[^>]*\/>/gi;
  while ((m = sdtRe.exec(raw))) {
    const rawVal = (m[1] || m[2] || "").replace(/^\{\{\s*|\s*\}\}$/g, "").trim();
    const key = canonicalizeKey(rawVal);
    if (key && KNOWN_KEYS.has(key)) found.add(key);
  }

  // 4) Bare known keys as whole words (design files sometimes omit braces)
  for (const known of PAYSLIP_TEMPLATE_VARIABLES) {
    const bare = new RegExp(`(?:^|[^a-zA-Z0-9_])${known}(?:[^a-zA-Z0-9_]|$)`, "i");
    if (bare.test(plain)) found.add(known);
  }
}

export function extractPayslipPlaceholders(
  buffer: Buffer | ArrayBuffer | Uint8Array
): string[] {
  const zip = new PizZip(buffer);
  const found = new Set<string>();

  Object.keys(zip.files).forEach((path) => {
    if (!path.startsWith("word/") || !path.endsWith(".xml")) return;
    if (path.includes("_rels") || path.includes("theme")) return;
    const f = zip.file(path);
    if (!f) return;
    collectKeysFromXml(f.asText(), found);
  });

  return [...found].sort();
}

export function analyzePayslipDocxPlaceholders(
  buffer: Buffer | ArrayBuffer | Uint8Array
) {
  const found = extractPayslipPlaceholders(buffer);
  const knownSet = new Set<string>(PAYSLIP_TEMPLATE_VARIABLES);
  return {
    found,
    known: found.filter((k) => knownSet.has(k)),
    unknown: found.filter((k) => !knownSet.has(k)),
    missing: PAYSLIP_TEMPLATE_VARIABLES.filter((k) => !found.includes(k)),
  };
}

export function fillPayslipDocx(
  buffer: Buffer | ArrayBuffer | Uint8Array,
  vars: Record<string, string>
): Buffer {
  const zip = prepareDocxZip(buffer);
  // Docxtemplater keys are case-sensitive — also accept lowercase file tags
  const renderVars: Record<string, string> = { ...vars };
  for (const [k, v] of Object.entries(vars)) {
    renderVars[k.toLowerCase()] = v;
  }
  const doc = new Docx(zip, {
    paragraphLoop: true,
    linebreaks: true,
    delimiters: { start: "{{", end: "}}" },
    nullGetter: () => "",
  });
  doc.render(renderVars);
  const out = doc.getZip().generate({
    type: "nodebuffer",
    compression: "DEFLATE",
  }) as Buffer;
  return Buffer.from(out);
}

export async function fetchPayslipDocxBuffer(url: string): Promise<Buffer> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(
      `Could not download company payslip template (${res.status})`
    );
  }
  const ab = await res.arrayBuffer();
  const buf = Buffer.from(ab);
  // Guard against HTML error pages from storage
  if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4b) {
    throw new Error(
      "Downloaded file is not a valid .docx (expected a Word ZIP package)"
    );
  }
  return buf;
}

/** Minimal .docx with every system placeholder — for designers to copy from. */
export function buildSamplePayslipDocx(): Buffer {
  const lines = PAYSLIP_TEMPLATE_VARIABLES.map(
    (k) =>
      `<w:p><w:r><w:t xml:space="preserve">${k}: {{${k}}}</w:t></w:r></w:p>`
  ).join("");

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>{{company_name}} — Salary Slip</w:t></w:r></w:p>
    ${lines}
    <w:sectPr/>
  </w:body>
</w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const zip = new PizZip();
  zip.file("[Content_Types].xml", contentTypes);
  zip.file("_rels/.rels", rels);
  zip.file("word/document.xml", documentXml);
  return zip.generate({ type: "nodebuffer", compression: "DEFLATE" }) as Buffer;
}
