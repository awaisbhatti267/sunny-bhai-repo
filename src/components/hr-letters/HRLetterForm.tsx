"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, FileText, Eye, Upload, Sparkles, FolderOpen } from "lucide-react";
import { LETTER_TYPES, LETTER_CATEGORIES, type LetterCategory } from "@/lib/hr-letters";
import { generateTemplate, EXTRA_FIELDS, type LetterEmployee } from "@/lib/hr-letter-templates";
import { LetterDocument, type LetterCompanyBrand } from "@/components/hr-letters/LetterDocument";
import { employeeMergeVars, mergeLetterTemplate } from "@/lib/letter-merge";
import Link from "next/link";

/** Slim list row — full LetterEmployee is fetched on select. */
export type EmployeeOption = {
  id: string;
  firstName: string;
  lastName: string;
  empCode: string;
  department: { name: string };
  position: { title: string };
};

type SavedTemplate = { id: string; name: string; type: string; subject: string; content: string };

type Company = LetterCompanyBrand;

function money(n: number) {
  return `PKR ${n.toLocaleString("en-PK")}`;
}

function fmtDate(d: string | Date | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-PK", { year: "numeric", month: "long", day: "numeric" });
}

function templateForType(templates: SavedTemplate[] | undefined, type: string) {
  if (!templates?.length || !type) return undefined;
  return templates.find((t) => t.type === type);
}

export function HRLetterForm({ employees, savedTemplates, company }: {
  employees: EmployeeOption[];
  savedTemplates?: SavedTemplate[];
  company?: Company;
}) {
  const router = useRouter();
  const today = new Date().toLocaleDateString("en-PK", { year: "numeric", month: "long", day: "numeric" });
  const companyName = company?.name ?? "WorkNest";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const brand: LetterCompanyBrand = {
    name: companyName,
    logo: company?.logo ?? null,
    email: company?.email ?? null,
    phone: company?.phone ?? null,
    address: company?.address ?? null,
    city: company?.city ?? null,
    website: company?.website ?? null,
    useCustomLetterhead: company?.useCustomLetterhead,
    letterheadHeaderUrl: company?.letterheadHeaderUrl,
    letterheadFooterUrl: company?.letterheadFooterUrl,
  };

  const [tab, setTab] = useState<"builtin" | "custom">("builtin");
  const [category, setCategory] = useState<LetterCategory | "all">("all");
  const [selectedType, setSelectedType] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [selectedEmp, setSelectedEmp] = useState<LetterEmployee | null>(null);
  const [loadingEmp, setLoadingEmp] = useState(false);
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [content, setContent] = useState("");
  const [subject, setSubject] = useState("");
  const [preview, setPreview] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const [customName, setCustomName] = useState("");
  const [customContent, setCustomContent] = useState("");
  const [customSubject, setCustomSubject] = useState("");
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateSaved, setTemplateSaved] = useState(false);
  /** Selected saved company template (Custom tab) — same role as picking a built-in type. */
  const [selectedCustomTpl, setSelectedCustomTpl] = useState<SavedTemplate | null>(null);

  const setEx = (k: string, v: string) => setExtra(prev => ({ ...prev, [k]: v }));

  const mergeVarsFor = (emp: LetterEmployee) =>
    employeeMergeVars({
      ...emp,
      companyName,
      companyEmail: company?.email,
      companyPhone: company?.phone,
      companyAddress: [company?.address, company?.city].filter(Boolean).join(", ") || "",
      today,
    });

  const applyTemplateTo = (tmpl: SavedTemplate, emp: LetterEmployee) => {
    const vars = mergeVarsFor(emp);
    setContent(mergeLetterTemplate(tmpl.content, vars));
    setSubject(
      mergeLetterTemplate(tmpl.subject || `${tmpl.name} — {{name}}`, vars)
    );
    setSelectedType(tmpl.type || "CUSTOM");
    setPreview(true);
    setError("");
  };

  const selectEmployee = async (id: string) => {
    setEmployeeId(id);
    setSelectedEmp(null);
    setContent("");
    setPreview(false);
    if (!id) return;
    setLoadingEmp(true);
    setError("");
    try {
      const res = await fetch(`/api/employees/${id}`, { credentials: "same-origin" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load employee");
      const emp = data.employee as LetterEmployee;
      setSelectedEmp(emp);
      // Custom tab: template already chosen → generate like built-in flow
      if (tab === "custom" && selectedCustomTpl) {
        applyTemplateTo(selectedCustomTpl, emp);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load employee");
    } finally {
      setLoadingEmp(false);
    }
  };

  const filteredTypes = category === "all"
    ? LETTER_TYPES
    : LETTER_TYPES.filter(t => t.category === category);

  const generateContent = () => {
    if (!selectedEmp || !selectedType) return;
    const companyTpl = templateForType(savedTemplates, selectedType);
    if (companyTpl) {
      applyTemplateTo(companyTpl, selectedEmp);
      return;
    }
    const c = generateTemplate(selectedType, selectedEmp, extra, today, companyName);
    setContent(c);
    const typeObj = LETTER_TYPES.find(t => t.type === selectedType);
    setSubject(`${typeObj?.label} — ${selectedEmp.firstName} ${selectedEmp.lastName}`);
    setPreview(true);
  };

  const selectCustomTemplate = (tmpl: SavedTemplate) => {
    setSelectedCustomTpl(tmpl);
    setSelectedType(tmpl.type || "CUSTOM");
    setError("");
    // If employee already loaded, generate immediately
    if (selectedEmp) {
      applyTemplateTo(tmpl, selectedEmp);
    } else {
      setContent("");
      setPreview(false);
    }
  };

  const applyTemplate = (tmpl: SavedTemplate) => {
    if (!selectedEmp) {
      setSelectedCustomTpl(tmpl);
      setError("Template selected — now pick an employee below to generate.");
      return;
    }
    setSelectedCustomTpl(tmpl);
    applyTemplateTo(tmpl, selectedEmp);
  };

  const submit = async () => {
    if (!employeeId || !content) { setError("Select employee and generate/write content first"); return; }
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/hr-letters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId, type: selectedType || "CUSTOM", subject, content }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSuccess(true);
      setTimeout(() => router.push(`/dashboard/hr-letters/${data.letter.id}`), 1200);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Failed"); }
    finally { setLoading(false); }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      let text = ev.target?.result as string;
      if (file.name.endsWith(".html") || file.name.endsWith(".htm")) {
        text = text
          .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
          .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;/g, " ")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/\s{2,}/g, "\n")
          .trim();
      }
      setCustomContent(text);
      if (!customName) setCustomName(file.name.replace(/\.(txt|html|htm)$/i, ""));
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const saveCustomTemplate = async () => {
    if (!customName || !customContent) { setError("Provide template name and content"); return; }
    setSavingTemplate(true);
    try {
      const res = await fetch("/api/hr-letters/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: customName, subject: customSubject, content: customContent, type: "CUSTOM" }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      setTemplateSaved(true);
      setTimeout(() => setTemplateSaved(false), 2000);
      router.refresh();
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Failed"); }
    finally { setSavingTemplate(false); }
  };

  if (success) return (
    <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
      <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
      <h2 className="text-lg font-bold text-slate-800">Letter / Certificate Issued Successfully!</h2>
      <p className="text-sm text-slate-500 mt-1">Opening document…</p>
    </div>
  );

  return (
    <div className="space-y-5">
      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">{error}</div>}

      <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-3 text-sm text-blue-800 flex flex-wrap items-center justify-between gap-2">
        <span>
          Company letterhead &amp; templates are managed in Settings.
          {brand.useCustomLetterhead && brand.letterheadHeaderUrl
            ? " Custom letterhead is active."
            : " Using WorkNest default letterhead."}
        </span>
        <Link href="/dashboard/settings/letters" className="text-xs font-semibold text-blue-700 hover:underline">
          Open Letters settings →
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-1 flex gap-1">
        <button onClick={() => setTab("builtin")} className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-colors ${tab === "builtin" ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
          <Sparkles className="w-4 h-4 inline mr-1.5" />Built-in Templates ({LETTER_TYPES.length})
        </button>
        <button onClick={() => setTab("custom")} className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-colors ${tab === "custom" ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
          <Upload className="w-4 h-4 inline mr-1.5" />Custom Templates ({savedTemplates?.length ?? 0})
        </button>
      </div>

      {tab === "builtin" && (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-800 mb-3">1. Select Letter / Certificate Type</h3>
            <div className="flex flex-wrap gap-2 mb-4">
              {LETTER_CATEGORIES.map(c => (
                <button key={c.id} type="button" onClick={() => setCategory(c.id)}
                  className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                    category === c.id ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}>
                  {c.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              {filteredTypes.map(lt => {
                const hasCompanyTpl = !!templateForType(savedTemplates, lt.type);
                return (
                <button key={lt.type} type="button" onClick={() => { setSelectedType(lt.type); setContent(""); setExtra({}); setPreview(false); }}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${selectedType === lt.type ? "border-blue-600 bg-blue-50 shadow-sm" : "border-slate-200 hover:border-blue-300 hover:bg-slate-50"}`}>
                  <div className="text-lg mb-1">{lt.icon}</div>
                  <p className="text-xs font-semibold text-slate-800 leading-tight">{lt.label}</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-tight">{lt.desc}</p>
                  {hasCompanyTpl && (
                    <p className="text-[10px] font-semibold text-emerald-700 mt-1">Company template</p>
                  )}
                </button>
                );
              })}
            </div>
          </div>

          {selectedType && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="font-semibold text-slate-800 mb-4">2. Select Employee</h3>
              <select value={employeeId} onChange={e => selectEmployee(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">Select employee</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName} — {emp.position.title} ({emp.department.name}) · {emp.empCode}</option>
                ))}
              </select>
              {loadingEmp && <p className="mt-2 text-xs text-slate-500">Loading employee details…</p>}
              {selectedEmp && (
                <div className="mt-3 bg-slate-50 rounded-xl p-3 grid grid-cols-2 md:grid-cols-4 gap-2 text-xs text-slate-600">
                  <span><strong>Code:</strong> {selectedEmp.empCode}</span>
                  <span><strong>Dept:</strong> {selectedEmp.department.name}</span>
                  <span><strong>Salary:</strong> {money(selectedEmp.basicSalary)}</span>
                  <span><strong>CNIC:</strong> {selectedEmp.nationalId || "—"}</span>
                  <span><strong>Joined:</strong> {fmtDate(selectedEmp.joiningDate)}</span>
                  <span><strong>Bank:</strong> {selectedEmp.bankName || "—"}</span>
                </div>
              )}
            </div>
          )}

          {selectedType && employeeId && selectedEmp && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="font-semibold text-slate-800 mb-4">3. Additional Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(EXTRA_FIELDS[selectedType] ?? []).map(f => {
                  const long = ["description", "remarks", "achievement", "details", "charges", "areas", "expectations", "items", "support", "character"].includes(f.key);
                  return (
                  <div key={f.key} className={long ? "md:col-span-2" : ""}>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">{f.label}</label>
                    {long ? (
                      <textarea value={extra[f.key] ?? ""} onChange={e => setEx(f.key, e.target.value)} rows={3} placeholder={f.placeholder}
                        className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    ) : (
                      <input type={f.type ?? "text"} value={extra[f.key] ?? ""} onChange={e => setEx(f.key, e.target.value)} placeholder={f.placeholder}
                        className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    )}
                  </div>
                  );
                })}
                {(EXTRA_FIELDS[selectedType] ?? []).length === 0 && (
                  <p className="text-sm text-slate-500 col-span-2">No extra fields needed — employee data will be used automatically.</p>
                )}
              </div>
              <div className="flex gap-3 mt-5 flex-wrap items-center">
                <button onClick={generateContent}
                  className="flex items-center gap-2 bg-slate-900 text-white rounded-xl px-5 py-2.5 text-sm font-semibold hover:bg-slate-700">
                  <Sparkles className="w-4 h-4" />{" "}
                  {templateForType(savedTemplates, selectedType)
                    ? "Generate (company template)"
                    : "Generate Document"}
                </button>
                {templateForType(savedTemplates, selectedType) && (
                  <span className="text-xs text-emerald-700">
                    Uses your company template for this type. Built-in is the fallback when none is set.
                  </span>
                )}
                {content && (
                  <button onClick={() => setPreview(p => !p)}
                    className="flex items-center gap-2 border border-slate-200 text-slate-700 rounded-xl px-5 py-2.5 text-sm font-medium hover:bg-slate-50">
                    <Eye className="w-4 h-4" /> {preview ? "Edit Mode" : "Preview"}
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {tab === "custom" && (
        <div className="space-y-4">
          {savedTemplates && savedTemplates.length > 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="font-semibold text-slate-800 mb-1">1. Select Your Saved Template</h3>
              <p className="text-xs text-slate-500 mb-3">
                Same as built-in: pick a template first, then an employee — certificate generates automatically.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {savedTemplates.map((tmpl) => {
                  const active = selectedCustomTpl?.id === tmpl.id;
                  return (
                    <button
                      key={tmpl.id}
                      type="button"
                      onClick={() => selectCustomTemplate(tmpl)}
                      className={`border-2 rounded-xl p-3 text-left transition-all ${
                        active
                          ? "border-blue-600 bg-blue-50 shadow-sm"
                          : "border-slate-200 hover:border-blue-300 hover:bg-slate-50"
                      }`}
                    >
                      <p className="font-semibold text-slate-800 text-sm">{tmpl.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {tmpl.subject || "No subject"} · {tmpl.type}
                      </p>
                      {active && (
                        <p className="text-[10px] font-semibold text-blue-700 mt-1">Selected</p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
              No saved templates yet. Create one below, or in Settings → Letters & certificates.
            </div>
          )}

          {selectedCustomTpl && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="font-semibold text-slate-800 mb-3">
                2. Select Employee
              </h3>
              <p className="text-xs text-slate-500 mb-3">
                Using: <strong>{selectedCustomTpl.name}</strong>
                {" — "}employee data fills into your template tags automatically.
              </p>
              <select
                value={employeeId}
                onChange={(e) => selectEmployee(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Select employee</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.firstName} {emp.lastName} — {emp.position.title}
                  </option>
                ))}
              </select>
              {loadingEmp && (
                <p className="mt-2 text-xs text-slate-500">Loading employee details…</p>
              )}
              {selectedEmp && content && (
                <div className="flex gap-3 mt-4 flex-wrap">
                  <button
                    type="button"
                    onClick={() => applyTemplateTo(selectedCustomTpl, selectedEmp)}
                    className="flex items-center gap-2 bg-slate-900 text-white rounded-xl px-5 py-2.5 text-sm font-semibold hover:bg-slate-700"
                  >
                    <Sparkles className="w-4 h-4" /> Regenerate from template
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreview((p) => !p)}
                    className="flex items-center gap-2 border border-slate-200 text-slate-700 rounded-xl px-5 py-2.5 text-sm font-medium hover:bg-slate-50"
                  >
                    <Eye className="w-4 h-4" /> {preview ? "Edit Mode" : "Preview"}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-semibold text-slate-800">Create / Import Template</h3>
              <div>
                <input ref={fileInputRef} type="file" accept=".txt,.html,.htm" className="hidden" onChange={handleFileImport} />
                <button onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 text-xs bg-slate-800 text-white px-3 py-1.5 rounded-lg hover:bg-slate-700">
                  <FolderOpen className="w-3.5 h-3.5" /> Import File (.txt / .html)
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-500 mb-4 leading-5">
              Variables:{" "}
              {["{{name}}", "{{first_name}}", "{{designation}}", "{{department}}", "{{salary}}", "{{emp_code}}", "{{cnic}}", "{{joining_date}}", "{{date}}", "{{company}}", "{{bank_name}}", "{{bank_account}}"].map(v => (
                <code key={v} className="bg-slate-100 text-blue-700 px-1.5 py-0.5 rounded text-xs mr-1 font-mono">{v}</code>
              ))}
            </p>
            {templateSaved && <div className="text-sm text-green-600 bg-green-50 rounded-xl px-4 py-2 mb-3 flex items-center gap-2"><CheckCircle className="w-4 h-4" />Template saved!</div>}
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Template Name *</label>
                  <input value={customName} onChange={e => setCustomName(e.target.value)} placeholder="e.g. Company Salary Certificate"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Default Subject</label>
                  <input value={customSubject} onChange={e => setCustomSubject(e.target.value)} placeholder="e.g. Salary Certificate — {{name}}"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Template Content *</label>
                <textarea value={customContent} onChange={e => setCustomContent(e.target.value)} rows={10}
                  placeholder={`Date: {{date}}\n\nTo Whom It May Concern,\n\nThis certifies that {{name}} ({{emp_code}})...\n\nRegards,\nHR\n{{company}}`}
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-800 bg-white font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
              </div>
              <div className="flex gap-3">
                <button onClick={saveCustomTemplate} disabled={savingTemplate}
                  className="flex items-center gap-2 bg-blue-600 text-white rounded-xl px-5 py-2.5 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60">
                  <Upload className="w-4 h-4" /> {savingTemplate ? "Saving..." : "Save Template"}
                </button>
                {customContent && employeeId && (
                  <button onClick={() => applyTemplate({ id: "", name: customName, type: "CUSTOM", subject: customSubject, content: customContent })}
                    className="flex items-center gap-2 border border-slate-200 text-slate-700 rounded-xl px-5 py-2.5 text-sm font-medium hover:bg-slate-50">
                    <Eye className="w-4 h-4" /> Preview with Employee Data
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {content && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-slate-800 text-sm">{preview ? "Document Preview" : "Edit Document"}</h3>
            <button onClick={() => setPreview(p => !p)}
              className="flex items-center gap-1.5 text-xs border border-slate-200 text-slate-600 rounded-lg px-3 py-1.5 hover:bg-slate-50">
              <Eye className="w-3.5 h-3.5" /> {preview ? "Edit" : "Preview"}
            </button>
          </div>

          {preview ? (
            <div className="p-6 bg-slate-50">
              <div className="max-w-3xl mx-auto">
                <LetterDocument
                  company={brand}
                  content={content}
                  meta={{
                    issuedLabel: today,
                    employeeLabel: selectedEmp
                      ? `${selectedEmp.firstName} ${selectedEmp.lastName} · ${selectedEmp.empCode}`
                      : undefined,
                    companyName,
                    footerNote: `${companyName} — Official HR Document`,
                    showSignatures: true,
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="p-5 space-y-3">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Subject</label>
                <input value={subject} onChange={e => setSubject(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Document Content</label>
                <textarea value={content} onChange={e => setContent(e.target.value)} rows={18}
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-800 bg-white font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
              </div>
            </div>
          )}

          <div className="px-5 py-4 bg-slate-50 border-t border-slate-100 flex gap-3">
            <button onClick={submit} disabled={loading}
              className="flex items-center gap-2 bg-blue-600 text-white rounded-xl px-6 py-2.5 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60">
              <FileText className="w-4 h-4" /> {loading ? "Saving..." : "Save & Issue Document"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
