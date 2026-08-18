import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import Link from "next/link";
import { Plus, FileText } from "lucide-react";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";
import { LETTER_TYPES, LETTER_CATEGORIES, getLetterColor, getLetterLabel, type LetterCategory } from "@/lib/hr-letters";
import { requirePageTenant, viaEmployee } from "@/lib/tenant";

export default async function HRLettersPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; type?: string; category?: string; page?: string }>;
}) {
  const params = await searchParams;
  const { from, to, type } = params;
  const page = parsePageParam(params.page);
  const category = (params.category as LetterCategory | "all" | undefined) ?? "all";
  const tenant = await requirePageTenant();

  const typesInCategory = category === "all"
    ? LETTER_TYPES.map(t => t.type)
    : LETTER_TYPES.filter(t => t.category === category).map(t => t.type);

  const dr = from || to ? {
    gte: from ? new Date(from) : new Date("2000-01-01"),
    lte: to ? (() => { const d = new Date(to); d.setHours(23, 59, 59, 999); return d; })() : new Date(),
  } : undefined;

  const where = {
    ...viaEmployee(tenant.companyId),
    ...(type ? { type } : category !== "all" ? { type: { in: typesInCategory } } : {}),
    ...(dr ? { issuedAt: dr } : {}),
  };

  const typeCountWhere = {
    ...viaEmployee(tenant.companyId),
    ...(dr ? { issuedAt: dr } : {}),
  };

  const [letters, total, typeGroups] = await Promise.all([
    db.hRLetter.findMany({
      where,
      select: {
        id: true,
        type: true,
        subject: true,
        issuedAt: true,
        expiryDate: true,
        employee: {
          select: {
            firstName: true,
            lastName: true,
            empCode: true,
            department: { select: { name: true } },
          },
        },
      },
      orderBy: { issuedAt: "desc" },
      take: PAGE_SIZE,
      skip: pageSkip(page),
    }),
    db.hRLetter.count({ where }),
    db.hRLetter.groupBy({
      by: ["type"],
      where: typeCountWhere,
      _count: { _all: true },
    }),
  ]);

  const countByType = Object.fromEntries(
    LETTER_TYPES.map(t => [t.type, typeGroups.find(g => g.type === t.type)?._count._all ?? 0])
  );

  const allLettersTotal = typeGroups.reduce((s, g) => s + g._count._all, 0);

  const certCount = LETTER_TYPES.filter(t => t.category === "certificates")
    .reduce((s, t) => s + (countByType[t.type] ?? 0), 0);
  const letterCount = LETTER_TYPES.filter(t => t.category === "letters")
    .reduce((s, t) => s + (countByType[t.type] ?? 0), 0);

  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `?${s}` : "";
  };

  const displayTypes = category === "all"
    ? LETTER_TYPES.filter(t => t.type !== "CUSTOM")
    : LETTER_TYPES.filter(t => t.category === category);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">HR Letters & Certificates</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {total} documents · {LETTER_TYPES.length - 1} built-in types
            {from || to ? " · filtered by date" : ""}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <ExportCSVButton module="hr-letters" from={from} to={to} />
          <Link href="/dashboard/hr-letters/new"
            className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-xl px-3 py-2 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> Create Document
          </Link>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-blue-700">{allLettersTotal}</p>
          <p className="text-sm text-blue-600">Total Issued</p>
        </div>
        <div className="bg-teal-50 border border-teal-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-teal-700">{certCount}</p>
          <p className="text-sm text-teal-600">Certificates</p>
        </div>
        <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-purple-700">{letterCount}</p>
          <p className="text-sm text-purple-600">HR Letters</p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-amber-700">{countByType["SALARY_CERT"] ?? 0}</p>
          <p className="text-sm text-amber-600">Salary Certificates</p>
        </div>
      </div>

      {/* Date Range */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-500">Issued Date Range:</span>
        <DateRangeFilter from={from} to={to} extraParams={{
          ...(type ? { type } : {}),
          ...(category !== "all" ? { category } : {}),
        }} />
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-2">
        {LETTER_CATEGORIES.map(c => (
          <Link key={c.id}
            href={`/dashboard/hr-letters${qs({ category: c.id === "all" ? "" : c.id })}`}
            className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition-colors ${
              category === c.id ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}>
            {c.label}
          </Link>
        ))}
      </div>

      {/* Type cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 lg:grid-cols-7 gap-2">
        {displayTypes.map(t => {
          const count = countByType[t.type] ?? 0;
          const isActive = type === t.type;
          return (
            <Link
              key={t.type}
              href={`/dashboard/hr-letters${qs({
                type: isActive ? "" : t.type,
                category: category === "all" ? "" : category,
              })}`}
              className={`rounded-xl p-3 text-center hover:opacity-90 transition-all ring-2 ${
                isActive ? "ring-blue-500 scale-[1.02]" : "ring-transparent"
              } ${t.color}`}
            >
              <p className="text-base mb-0.5">{t.icon}</p>
              <p className="text-lg font-bold">{count}</p>
              <p className="text-[10px] font-medium leading-tight mt-0.5">{t.label}</p>
            </Link>
          );
        })}
      </div>

      {/* Table */}
      <ResponsiveTable>
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {["Type", "Employee", "Department", "Subject", "Issued Date", "Expiry", "Actions"].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {letters.map(letter => (
              <tr key={letter.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getLetterColor(letter.type)}`}>
                    {getLetterLabel(letter.type)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">{letter.employee.firstName} {letter.employee.lastName}</p>
                  <p className="text-xs text-slate-500">{letter.employee.empCode}</p>
                </td>
                <td className="px-4 py-3 text-slate-600">{letter.employee.department.name}</td>
                <td className="px-4 py-3 text-slate-700 max-w-56 truncate">{letter.subject}</td>
                <td className="px-4 py-3 text-slate-500">{formatDate(letter.issuedAt)}</td>
                <td className="px-4 py-3 text-slate-500">{letter.expiryDate ? formatDate(letter.expiryDate) : "—"}</td>
                <td className="px-4 py-3">
                  <Link href={`/dashboard/hr-letters/${letter.id}`} className="text-xs text-blue-600 hover:underline font-medium">
                    View & Print
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {letters.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="font-medium">No documents for this filter</p>
            <Link href="/dashboard/hr-letters/new" className="text-sm text-blue-600 hover:underline mt-2 inline-block">
              Create salary certificate, achievement, or any letter →
            </Link>
          </div>
        )}
      </ResponsiveTable>

      <PaginationBar
        basePath="/dashboard/hr-letters"
        page={page}
        total={total}
        params={{ from, to, type, category: category === "all" ? undefined : category }}
      />
    </div>
  );
}
