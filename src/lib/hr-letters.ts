export type LetterCategory = "letters" | "certificates" | "disciplinary" | "exit" | "operations";

export type LetterTypeDef = {
  type: string;
  label: string;
  desc: string;
  icon: string;
  category: LetterCategory;
  color: string;
};

/**
 * Full HR document catalog — covers software houses, factories,
 * retail, services, startups, and enterprise companies.
 */
export const LETTER_TYPES: LetterTypeDef[] = [
  // ── Employment lifecycle ──────────────────────────────────
  { type: "OFFER",            label: "Offer Letter",               desc: "Job offer for new candidate",        icon: "📄", category: "letters",      color: "bg-green-100 text-green-800" },
  { type: "APPOINTMENT",      label: "Appointment Letter",         desc: "Formal appointment on joining",      icon: "✅", category: "letters",      color: "bg-blue-100 text-blue-800" },
  { type: "CONFIRMATION",     label: "Confirmation Letter",        desc: "Probation period completion",        icon: "🏆", category: "letters",      color: "bg-emerald-100 text-emerald-800" },
  { type: "PROBATION_EXT",    label: "Probation Extension",        desc: "Extend probation period",            icon: "⏳", category: "letters",      color: "bg-yellow-100 text-yellow-800" },
  { type: "PROMOTION",        label: "Promotion Letter",           desc: "Promotion to higher grade",          icon: "⬆️", category: "letters",      color: "bg-purple-100 text-purple-800" },
  { type: "DEMOTION",         label: "Demotion Letter",            desc: "Demotion / grade reduction",         icon: "⬇️", category: "letters",      color: "bg-orange-100 text-orange-800" },
  { type: "INCREMENT",        label: "Increment Letter",           desc: "Salary revision / increment",        icon: "💰", category: "letters",      color: "bg-cyan-100 text-cyan-800" },
  { type: "TRANSFER",         label: "Transfer Letter",            desc: "Department / location transfer",     icon: "🔄", category: "letters",      color: "bg-indigo-100 text-indigo-800" },
  { type: "DEPUTATION",       label: "Deputation Letter",          desc: "Temporary deputation / posting",     icon: "📍", category: "letters",      color: "bg-sky-100 text-sky-800" },
  { type: "CONTRACT_EXT",     label: "Contract Extension",         desc: "Extend employment contract",         icon: "📑", category: "letters",      color: "bg-sky-100 text-sky-800" },
  { type: "DESIGNATION",      label: "Designation Change",         desc: "Change of designation / title",      icon: "🏷️", category: "letters",      color: "bg-violet-100 text-violet-800" },
  { type: "REJOINING",        label: "Rejoining Letter",           desc: "Employee rejoining after break",     icon: "🔁", category: "letters",      color: "bg-teal-100 text-teal-800" },
  { type: "BONUS",            label: "Bonus Letter",               desc: "Bonus / incentive award",            icon: "🎁", category: "letters",      color: "bg-amber-100 text-amber-800" },
  { type: "APPRECIATION",     label: "Appreciation Letter",        desc: "Recognition of good work",           icon: "🌟", category: "letters",      color: "bg-yellow-100 text-yellow-800" },
  { type: "APPRAISAL",        label: "Appraisal Letter",           desc: "Performance appraisal outcome",      icon: "📊", category: "letters",      color: "bg-violet-100 text-violet-800" },

  // ── Operations / day-to-day ───────────────────────────────
  { type: "SHIFT_CHANGE",     label: "Shift Change Letter",        desc: "Change of work shift / timing",      icon: "🕐", category: "operations",   color: "bg-blue-100 text-blue-800" },
  { type: "WFH",              label: "Work From Home Letter",      desc: "WFH approval / arrangement",         icon: "🏠", category: "operations",   color: "bg-green-100 text-green-800" },
  { type: "LEAVE_LETTER",     label: "Leave Approval Letter",      desc: "Formal leave approval / rejection",  icon: "🌴", category: "operations",   color: "bg-lime-100 text-lime-800" },
  { type: "MATERNITY",        label: "Maternity / Paternity",      desc: "Maternity or paternity leave",       icon: "👶", category: "operations",   color: "bg-pink-100 text-pink-800" },
  { type: "SALARY_HOLD",      label: "Salary Hold Letter",         desc: "Hold salary payment",                icon: "🔒", category: "operations",   color: "bg-red-100 text-red-800" },
  { type: "SALARY_RELEASE",   label: "Salary Release Letter",      desc: "Release held salary",                icon: "🔓", category: "operations",   color: "bg-green-100 text-green-800" },
  { type: "ASSET_ALLOC",      label: "Asset Allocation Letter",    desc: "Laptop / phone / vehicle issue",     icon: "💻", category: "operations",   color: "bg-slate-100 text-slate-700" },
  { type: "HANDOVER",         label: "Handover / Charge Letter",   desc: "Handing / taking over charge",       icon: "📦", category: "operations",   color: "bg-stone-100 text-stone-800" },
  { type: "POLICY_ACK",       label: "Policy Acknowledgement",     desc: "Policy / NDA acknowledgement",       icon: "📜", category: "operations",   color: "bg-gray-100 text-gray-800" },

  // ── Certificates ──────────────────────────────────────────
  { type: "SALARY_CERT",      label: "Salary Certificate",         desc: "Proof of current salary",            icon: "💵", category: "certificates", color: "bg-teal-100 text-teal-800" },
  { type: "BANK_SALARY",      label: "Bank Salary Certificate",    desc: "Salary proof for bank / loan",       icon: "🏦", category: "certificates", color: "bg-lime-100 text-lime-800" },
  { type: "INCOME_CERT",      label: "Income Certificate",         desc: "Annual income certificate",          icon: "📈", category: "certificates", color: "bg-emerald-100 text-emerald-800" },
  { type: "EMPLOYMENT_CERT",  label: "Employment Certificate",     desc: "Proof of current employment",        icon: "🪪", category: "certificates", color: "bg-blue-100 text-blue-800" },
  { type: "EXPERIENCE",       label: "Experience Certificate",     desc: "Service experience certificate",     icon: "🎓", category: "certificates", color: "bg-slate-100 text-slate-700" },
  { type: "BONAFIDE",         label: "Bonafide Certificate",       desc: "Bonafide employee certificate",      icon: "📋", category: "certificates", color: "bg-yellow-100 text-yellow-800" },
  { type: "NOC",              label: "No Objection (NOC)",         desc: "No Objection Certificate",           icon: "✏️", category: "certificates", color: "bg-orange-100 text-orange-800" },
  { type: "ACHIEVEMENT",      label: "Achievement Certificate",    desc: "Award for outstanding achievement",  icon: "🏅", category: "certificates", color: "bg-rose-100 text-rose-800" },
  { type: "TRAINING_CERT",    label: "Training Certificate",       desc: "Training completion certificate",    icon: "📚", category: "certificates", color: "bg-fuchsia-100 text-fuchsia-800" },
  { type: "INTERNSHIP",       label: "Internship Certificate",     desc: "Internship offer / completion",      icon: "🎯", category: "certificates", color: "bg-pink-100 text-pink-800" },
  { type: "CLEARANCE",        label: "Clearance Certificate",      desc: "Exit clearance certificate",         icon: "✔️", category: "certificates", color: "bg-green-100 text-green-800" },
  { type: "REFERENCE",        label: "Reference Letter",           desc: "Character / professional reference", icon: "✍️", category: "certificates", color: "bg-stone-100 text-stone-800" },
  { type: "GRATUITY",         label: "Gratuity Certificate",       desc: "Gratuity payment certificate",       icon: "💎", category: "certificates", color: "bg-amber-100 text-amber-800" },

  // ── Disciplinary (complete chain) ─────────────────────────
  { type: "WARNING",          label: "Warning Letter (1st)",       desc: "First formal warning",               icon: "⚠️", category: "disciplinary", color: "bg-orange-100 text-orange-800" },
  { type: "WARNING_2",        label: "Warning Letter (2nd)",       desc: "Second formal warning",              icon: "⚠️", category: "disciplinary", color: "bg-orange-200 text-orange-900" },
  { type: "FINAL_WARNING",    label: "Final Warning Letter",       desc: "Last warning before termination",    icon: "🚨", category: "disciplinary", color: "bg-red-100 text-red-800" },
  { type: "SHOW_CAUSE",       label: "Show Cause Notice",          desc: "Written explanation required",       icon: "❗", category: "disciplinary", color: "bg-red-100 text-red-800" },
  { type: "CHARGE_SHEET",     label: "Charge Sheet",               desc: "Formal charges / inquiry",           icon: "📋", category: "disciplinary", color: "bg-red-200 text-red-900" },
  { type: "SUSPENSION",       label: "Suspension Letter",          desc: "Suspend from duties",                icon: "⛔", category: "disciplinary", color: "bg-rose-100 text-rose-800" },
  { type: "ABSENTEEISM",      label: "Absenteeism Letter",         desc: "Unauthorized absence warning",       icon: "📅", category: "disciplinary", color: "bg-amber-100 text-amber-800" },
  { type: "PIP",              label: "PIP Letter",                 desc: "Performance Improvement Plan",       icon: "📉", category: "disciplinary", color: "bg-yellow-100 text-yellow-900" },
  { type: "MEMORANDUM",       label: "Memorandum / Circular",      desc: "Official memo / circular",           icon: "📌", category: "disciplinary", color: "bg-gray-100 text-gray-800" },

  // ── Exit & settlement ─────────────────────────────────────
  { type: "RESIGNATION_ACC",  label: "Resignation Acceptance",     desc: "Accept employee resignation",        icon: "👋", category: "exit",         color: "bg-slate-100 text-slate-700" },
  { type: "NOTICE_PERIOD",    label: "Notice Period Letter",       desc: "Notice period confirmation",         icon: "📆", category: "exit",         color: "bg-indigo-100 text-indigo-800" },
  { type: "RELIEVING",        label: "Relieving Letter",           desc: "Release from duties",                icon: "🚪", category: "exit",         color: "bg-neutral-100 text-neutral-800" },
  { type: "TERMINATION",      label: "Termination Letter",         desc: "Employment termination notice",      icon: "🚫", category: "exit",         color: "bg-red-100 text-red-800" },
  { type: "FNF",              label: "Full & Final Settlement",    desc: "F&F settlement letter",              icon: "💼", category: "exit",         color: "bg-emerald-100 text-emerald-800" },

  // ── Custom ────────────────────────────────────────────────
  { type: "CUSTOM",           label: "Custom Letter",              desc: "Free-form custom letter",            icon: "📝", category: "letters",      color: "bg-gray-100 text-gray-700" },
];

export const LETTER_CATEGORIES: { id: LetterCategory | "all"; label: string }[] = [
  { id: "all",          label: "All Types" },
  { id: "letters",      label: "HR Letters" },
  { id: "certificates", label: "Certificates" },
  { id: "disciplinary", label: "Disciplinary" },
  { id: "operations",   label: "Operations" },
  { id: "exit",         label: "Exit & Settlement" },
];

export const letterColorMap: Record<string, string> = Object.fromEntries(
  LETTER_TYPES.map(t => [t.type, t.color])
);

export function getLetterLabel(type: string): string {
  return LETTER_TYPES.find(t => t.type === type)?.label ?? type.replace(/_/g, " ");
}

export function getLetterColor(type: string): string {
  return letterColorMap[type] ?? "bg-gray-100 text-gray-700";
}
