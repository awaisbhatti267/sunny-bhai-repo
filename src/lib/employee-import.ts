export { generateTempPassword } from "./temp-password";

export const IMPORT_BATCH_SIZE = 15;
export const IMPORT_MAX_ROWS = 10_000;

/** Canonical import field keys */
export const IMPORT_FIELDS = [
  "email",
  "firstName",
  "lastName",
  "department",
  "position",
  "joiningDate",
  "empCode",
  "phone",
  "dateOfBirth",
  "gender",
  "nationalId",
  "basicSalary",
  "bankName",
  "bankAccount",
  "address",
  "city",
  "country",
  "managerEmpCode",
  "employmentType",
  "workLocation",
  "status",
  "emergencyName",
  "emergencyRelation",
  "emergencyPhone",
  "avatarUrl",
  "cnicFrontUrl",
  "cnicBackUrl",
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number];

export const REQUIRED_FIELDS: ImportField[] = [
  "email",
  "firstName",
  "lastName",
  "department",
  "position",
];

const HEADER_ALIASES: Record<ImportField, string[]> = {
  email: ["email", "e-mail", "work email", "official email", "mail"],
  firstName: ["firstname", "first name", "first_name", "given name", "fname"],
  lastName: ["lastname", "last name", "last_name", "surname", "family name", "lname"],
  department: [
    "department",
    "dept",
    "department name",
    "department code",
    "dept name",
    "dept code",
  ],
  position: ["position", "job title", "title", "designation", "role title", "job"],
  joiningDate: [
    "joiningdate",
    "joining date",
    "join date",
    "date of joining",
    "doj",
    "start date",
  ],
  empCode: [
    "empcode",
    "emp code",
    "employee code",
    "employee id",
    "staff id",
    "emp id",
  ],
  phone: [
    "phone",
    "mobile",
    "cellphone",
    "cell",
    "phone number",
    "mobile number",
  ],
  dateOfBirth: ["dateofbirth", "date of birth", "dob", "birth date", "birthday"],
  gender: ["gender", "sex"],
  nationalId: [
    "nationalid",
    "national id",
    "cnic",
    "nic",
    "id number",
    "cnic number",
    "national id / cnic",
  ],
  basicSalary: ["basicsalary", "basic salary", "salary", "gross salary", "pay"],
  bankName: ["bankname", "bank name", "bank"],
  bankAccount: [
    "bankaccount",
    "bank account",
    "account number",
    "account no",
    "iban",
    "bank account / iban",
  ],
  address: [
    "address",
    "street",
    "home address",
    "street address",
    "residential address",
  ],
  city: ["city", "town"],
  country: ["country"],
  managerEmpCode: [
    "managerempcode",
    "manager emp code",
    "manager code",
    "manager id",
    "reporting manager",
    "manager",
  ],
  employmentType: ["employmenttype", "employment type", "emp type"],
  workLocation: ["worklocation", "work location", "work mode"],
  status: ["status", "employee status"],
  emergencyName: [
    "contact name",
    "emergency name",
    "emergency contact",
    "emergency contact name",
  ],
  emergencyRelation: [
    "relationship",
    "relation",
    "emergency relation",
    "emergency relationship",
  ],
  emergencyPhone: [
    "phone number 2",
    "phone number2",
    "emergency phone",
    "emergency mobile",
    "alt phone",
    "alternate phone",
    "secondary phone",
  ],
  avatarUrl: [
    "profile photo",
    "profile picture",
    "avatar",
    "photo url",
    "picture url",
  ],
  cnicFrontUrl: [
    "cnic front",
    "cnic front side",
    "front cnic",
    "id front",
    "cnic frontside",
  ],
  cnicBackUrl: [
    "cnic back",
    "cnic back side",
    "back cnic",
    "id back",
    "cnic backside",
  ],
};

export function normalizeHeader(h: string): string {
  return h
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

export function autoMapHeaders(
  headers: string[]
): Record<string, ImportField | ""> {
  const map: Record<string, ImportField | ""> = {};
  const used = new Set<ImportField>();

  for (const header of headers) {
    const norm = normalizeHeader(header);
    let bestField: ImportField | "" = "";
    let bestScore = 0;

    for (const field of IMPORT_FIELDS) {
      if (used.has(field)) continue;
      let score = 0;
      for (const a of HEADER_ALIASES[field]) {
        if (a === norm) score = Math.max(score, 100);
        else if (norm.startsWith(`${a} `)) score = Math.max(score, 70);
        else if (norm.includes(a) && a.length >= 4)
          score = Math.max(score, 40 + Math.min(a.length, 20));
        else if (a.includes(norm) && norm.length >= 4)
          score = Math.max(score, 25);
      }
      // Don't map secondary phone columns to primary phone
      if (
        field === "phone" &&
        /\b(2|two|alt|emergency|secondary)\b/.test(norm)
      ) {
        score = 0;
      }
      if (score > bestScore) {
        bestScore = score;
        bestField = field;
      }
    }

    if (bestField && bestScore >= 25) {
      map[header] = bestField;
      used.add(bestField);
    } else {
      map[header] = "";
    }
  }
  return map;
}

export function templateHeaders(): string[] {
  return [...IMPORT_FIELDS];
}

export function buildTemplateCsv(): string {
  const headers = templateHeaders();
  const sample = [
    "ali.khan@example.com",
    "Ali",
    "Khan",
    "Engineering",
    "Software Engineer",
    "2024-01-15",
    "",
    "03001234567",
    "1995-05-20",
    "Male",
    "",
    "80000",
    "",
    "",
    "",
    "Karachi",
    "Pakistan",
    "",
    "FULL_TIME",
    "ON_SITE",
    "ACTIVE",
    "",
    "",
    "",
    "",
    "",
    "",
  ];
  return `${headers.join(",")}\n${sample.join(",")}\n`;
}

/** Turbopack / CJS interop: `default` is often undefined for `xlsx`. */
async function loadXlsx() {
  const mod = await import("xlsx");
  const XLSX =
    (mod as unknown as { default?: typeof mod }).default ?? mod;
  if (!XLSX || typeof (XLSX as { read?: unknown }).read !== "function") {
    throw new Error("Spreadsheet library failed to load");
  }
  return XLSX as typeof import("xlsx");
}

export async function buildTemplateXlsxBuffer(): Promise<Buffer> {
  const XLSX = await loadXlsx();
  const headers = templateHeaders();
  const sample = [
    "ali.khan@example.com",
    "Ali",
    "Khan",
    "Engineering",
    "Software Engineer",
    "2024-01-15",
    "",
    "03001234567",
    "1995-05-20",
    "Male",
    "",
    "80000",
    "",
    "",
    "",
    "Karachi",
    "Pakistan",
    "",
    "FULL_TIME",
    "ON_SITE",
    "ACTIVE",
    "",
    "",
    "",
    "",
    "",
    "",
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers, sample]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Employees");
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

export type RawSheet = { headers: string[]; rows: Record<string, string>[] };

export async function parseSpreadsheetBuffer(
  bytes: ArrayBuffer | Buffer,
  filename: string
): Promise<RawSheet> {
  const name = filename.toLowerCase();
  if (name.endsWith(".csv")) {
    const text = Buffer.from(bytes as ArrayBuffer).toString("utf8");
    return parseCsvText(text);
  }

  const XLSX = await loadXlsx();
  const wb = XLSX.read(bytes, { type: "buffer", cellDates: true });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return { headers: [], rows: [] };
  const sheet = wb.Sheets[sheetName];
  const aoa = XLSX.utils.sheet_to_json<(string | number | Date | null)[]>(
    sheet,
    {
      header: 1,
      defval: "",
      raw: false,
    }
  ) as unknown as (string | number | Date | null)[][];

  if (!aoa.length) return { headers: [], rows: [] };
  const headers = (aoa[0] || [])
    .map((c) => String(c ?? "").trim())
    .filter(Boolean);
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < aoa.length; i++) {
    const line = aoa[i] || [];
    if (line.every((c) => String(c ?? "").trim() === "")) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      const v = line[idx];
      obj[h] = v == null ? "" : String(v).trim();
    });
    rows.push(obj);
  }
  return { headers, rows };
}

function parseCsvText(text: string): RawSheet {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim());
  if (!lines.length) return { headers: [], rows: [] };
  const headers = splitCsvLine(lines[0]);
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.every((c) => !c.trim())) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = (cols[idx] ?? "").trim();
    });
    rows.push(obj);
  }
  return { headers, rows };
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

export type MappedRow = Partial<Record<ImportField, string>> & { _row: number };

export function applyColumnMap(
  rawRows: Record<string, string>[],
  columnMap: Record<string, ImportField | "">
): MappedRow[] {
  return rawRows.map((raw, idx) => {
    const mapped: MappedRow = { _row: idx + 2 };
    for (const [header, field] of Object.entries(columnMap)) {
      if (!field) continue;
      const val = raw[header];
      if (val != null && String(val).trim() !== "") {
        mapped[field] = String(val).trim();
      }
    }
    return mapped;
  });
}

function parseDateLoose(v?: string): Date | null {
  if (!v?.trim()) return null;
  const s = v.trim();
  if (/^\d+(\.\d+)?$/.test(s) && Number(s) > 20000 && Number(s) < 80000) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const d = new Date(excelEpoch.getTime() + Number(s) * 86400000);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d;
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    let year = Number(m[3]);
    if (year < 100) year += 2000;
    const d2 = new Date(year, month - 1, day);
    return Number.isNaN(d2.getTime()) ? null : d2;
  }
  return null;
}

function normalizeNationalId(v?: string): string | undefined {
  if (!v?.trim()) return undefined;
  const s = v.trim().replace(/,/g, "");
  // Excel often exports long CNIC as scientific notation
  if (/^\d+(\.\d+)?e[+\-]?\d+$/i.test(s)) {
    const n = Number(s);
    if (Number.isFinite(n) && n > 0) {
      return String(Math.round(n));
    }
  }
  return s;
}

function looksLikeUrl(v?: string): boolean {
  if (!v?.trim()) return false;
  return /^https?:\/\//i.test(v.trim()) || /drive\.google\.com/i.test(v);
}

export type ValidatedImportRow = {
  row: number;
  ok: boolean;
  errors: string[];
  warnings: string[];
  data: {
    email: string;
    firstName: string;
    lastName: string;
    department: string;
    position: string;
    joiningDate: string;
    empCode?: string;
    phone?: string;
    dateOfBirth?: string;
    gender?: string;
    nationalId?: string;
    basicSalary?: number;
    bankName?: string;
    bankAccount?: string;
    address?: string;
    city?: string;
    country?: string;
    managerEmpCode?: string;
    employmentType?: string;
    workLocation?: string;
    status?: string;
    emergencyName?: string;
    emergencyRelation?: string;
    emergencyPhone?: string;
    avatarUrl?: string;
    cnicFrontUrl?: string;
    cnicBackUrl?: string;
  } | null;
};

export function validateMappedRows(
  rows: MappedRow[],
  existingEmails: Set<string>
): ValidatedImportRow[] {
  const seenInFile = new Set<string>();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return rows.map((r) => {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Missing employment fields → same defaults as Add Employee form
    if (!r.department?.trim()) {
      r.department = "General";
      warnings.push("department → General");
    }
    if (!r.position?.trim()) {
      r.position = "Employee";
      warnings.push("position → Employee");
    }
    if (!r.employmentType?.trim()) {
      r.employmentType = "FULL_TIME";
      warnings.push("employmentType → FULL_TIME");
    }
    if (!r.workLocation?.trim()) {
      r.workLocation = "ON_SITE";
      warnings.push("workLocation → ON_SITE");
    }
    if (!r.status?.trim()) {
      r.status = "ACTIVE";
      warnings.push("status → ACTIVE");
    }

    for (const f of REQUIRED_FIELDS) {
      if (!r[f]?.trim()) errors.push(`Missing ${f}`);
    }

    const email = (r.email || "").trim().toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push("Invalid email");
    }
    if (email && existingEmails.has(email)) {
      errors.push("Email already exists (will skip)");
    }
    if (email && seenInFile.has(email)) {
      errors.push("Duplicate email in file");
    }
    if (email) seenInFile.add(email);

    let joining = parseDateLoose(r.joiningDate);
    if (r.joiningDate && !joining) {
      errors.push("Invalid joiningDate");
    }
    if (!joining) {
      joining = today;
      if (!r.joiningDate) warnings.push("joiningDate → today");
    }

    const dob = parseDateLoose(r.dateOfBirth);
    if (r.dateOfBirth && !dob) warnings.push("Invalid dateOfBirth ignored");

    // Basic salary: omit / 0 when not in sheet (do not invent pay)
    let salary: number | undefined;
    if (r.basicSalary != null && String(r.basicSalary).trim() !== "") {
      const n = Number(String(r.basicSalary).replace(/,/g, ""));
      if (Number.isFinite(n) && n >= 0) salary = n;
      else warnings.push("Invalid basicSalary ignored");
    } else {
      salary = 0;
    }

    const nationalId = normalizeNationalId(r.nationalId);

    const avatarUrl = looksLikeUrl(r.avatarUrl)
      ? r.avatarUrl!.trim()
      : undefined;
    const cnicFrontUrl = looksLikeUrl(r.cnicFrontUrl)
      ? r.cnicFrontUrl!.trim()
      : undefined;
    const cnicBackUrl = looksLikeUrl(r.cnicBackUrl)
      ? r.cnicBackUrl!.trim()
      : undefined;
    if (r.avatarUrl?.trim() && !avatarUrl)
      warnings.push("Profile photo link invalid");
    if (r.cnicFrontUrl?.trim() && !cnicFrontUrl)
      warnings.push("CNIC front link invalid");
    if (r.cnicBackUrl?.trim() && !cnicBackUrl)
      warnings.push("CNIC back link invalid");
    const mediaCount = [avatarUrl, cnicFrontUrl, cnicBackUrl].filter(
      Boolean
    ).length;
    if (mediaCount)
      warnings.push(`${mediaCount} photo(s) will download from Drive`);

    const emergencyName = r.emergencyName?.trim() || undefined;
    const emergencyRelation = r.emergencyRelation?.trim() || undefined;
    const emergencyPhone = r.emergencyPhone?.trim() || undefined;
    if ((emergencyName || emergencyPhone) && !(emergencyName && emergencyPhone)) {
      warnings.push("Emergency contact incomplete (need name + phone)");
    }

    if (errors.length) {
      return { row: r._row, ok: false, errors, warnings, data: null };
    }

    return {
      row: r._row,
      ok: true,
      errors,
      warnings,
      data: {
        email,
        firstName: r.firstName!.trim(),
        lastName: r.lastName!.trim(),
        department: r.department!.trim(),
        position: r.position!.trim(),
        joiningDate: joining.toISOString(),
        empCode: r.empCode?.trim() || undefined,
        phone: r.phone?.trim() || undefined,
        dateOfBirth: dob ? dob.toISOString() : undefined,
        gender: r.gender?.trim() || undefined,
        nationalId,
        basicSalary: salary,
        bankName: r.bankName?.trim() || undefined,
        bankAccount: r.bankAccount?.trim() || undefined,
        address: r.address?.trim() || undefined,
        city: r.city?.trim() || undefined,
        country: r.country?.trim() || undefined,
        managerEmpCode: r.managerEmpCode?.trim() || undefined,
        employmentType:
          r.employmentType?.trim().toUpperCase().replace(/\s+/g, "_") ||
          "FULL_TIME",
        workLocation:
          r.workLocation?.trim().toUpperCase().replace(/\s+/g, "_") ||
          "ON_SITE",
        status:
          r.status?.trim().toUpperCase().replace(/\s+/g, "_") || "ACTIVE",
        emergencyName,
        emergencyRelation,
        emergencyPhone,
        avatarUrl,
        cnicFrontUrl,
        cnicBackUrl,
      },
    };
  });
}

export function slugCode(name: string): string {
  return (
    name
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 24) || "DEPT"
  );
}
