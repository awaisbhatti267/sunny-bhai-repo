"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, FileText, Eye, Upload, Sparkles, Building2, Phone, Mail, Globe, MapPin, FolderOpen } from "lucide-react";
import Image from "next/image";
import { LETTER_TYPES, LETTER_CATEGORIES, type LetterCategory } from "@/lib/hr-letters";
import { generateTemplate, EXTRA_FIELDS, type LetterEmployee } from "@/lib/hr-letter-templates";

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

type Company = {
  name: string; logo: string | null; email: string | null;
  phone: string | null; address: string | null; city: string | null; website: string | null;
};

function money(n: number) {
  return `PKR ${n.toLocaleString("en-PK")}`;
}

function fmtDate(d: string | Date | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-PK", { year: "numeric", month: "long", day: "numeric" });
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

  const setEx = (k: string, v: string) => setExtra(prev => ({ ...prev, [k]: v }));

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
      setSelectedEmp(data.employee as LetterEmployee);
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
    const c = generateTemplate(selectedType, selectedEmp, extra, today, companyName);
    setContent(c);
    const typeObj = LETTER_TYPES.find(t => t.type === selectedType);
    setSubject(`${typeObj?.label} — ${selectedEmp.firstName} ${selectedEmp.lastName}`);
    setPreview(true);
  };

  const applyTemplate = (tmpl: SavedTemplate) => {
    if (!selectedEmp) { setError("Select an employee first"); return; }
    const c = tmpl.content
      .replace(/\{\{name\}\}/g, `${selectedEmp.firstName} ${selectedEmp.lastName}`)
      .replace(/\{\{first_name\}\}/g, selectedEmp.firstName)
      .replace(/\{\{designation\}\}/g, selectedEmp.position.title)
      .replace(/\{\{department\}\}/g, selectedEmp.department.name)
      .replace(/\{\{emp_code\}\}/g, selectedEmp.empCode)
      .replace(/\{\{salary\}\}/g, money(selectedEmp.basicSalary))
      .replace(/\{\{cnic\}\}/g, selectedEmp.nationalId ?? "")
      .replace(/\{\{joining_date\}\}/g, fmtDate(selectedEmp.joiningDate))
      .replace(/\{\{email\}\}/g, selectedEmp.email)
      .replace(/\{\{phone\}\}/g, selectedEmp.phone ?? "")
      .replace(/\{\{bank_name\}\}/g, selectedEmp.bankName ?? "")
      .replace(/\{\{bank_account\}\}/g, selectedEmp.bankAccount ?? "")
      .replace(/\{\{date\}\}/g, today)
      .replace(/\{\{company\}\}/g, companyName)
      .replace(/\{\{company_email\}\}/g, company?.email ?? "")
      .replace(/\{\{company_phone\}\}/g, company?.phone ?? "")
      .replace(/\{\{company_address\}\}/g, [company?.address, company?.city].filter(Boolean).join(", ") || "");
    setContent(c);
    setSubject(tmpl.subject?.replace(/\{\{name\}\}/g, `${selectedEmp.firstName} ${selectedEmp.lastName}`) || `${tmpl.name} — ${selectedEmp.firstName} ${selectedEmp.lastName}`);
    setSelectedType(tmpl.type || "CUSTOM");
    setPreview(true);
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
              {filteredTypes.map(lt => (
                <button key={lt.type} type="button" onClick={() => { setSelectedType(lt.type); setContent(""); setExtra({}); setPreview(false); }}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${selectedType === lt.type ? "border-blue-600 bg-blue-50 shadow-sm" : "border-slate-200 hover:border-blue-300 hover:bg-slate-50"}`}>
                  <div className="text-lg mb-1">{lt.icon}</div>
                  <p className="text-xs font-semibold text-slate-800 leading-tight">{lt.label}</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-tight">{lt.desc}</p>
                </button>
              ))}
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
              <div className="flex gap-3 mt-5">
                <button onClick={generateContent}
                  className="flex items-center gap-2 bg-slate-900 text-white rounded-xl px-5 py-2.5 text-sm font-semibold hover:bg-slate-700">
                  <Sparkles className="w-4 h-4" /> Generate Document
                </button>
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
          {savedTemplates && savedTemplates.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="font-semibold text-slate-800 mb-3">Your Saved Templates</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {savedTemplates.map(tmpl => (
                  <div key={tmpl.id} className="border border-slate-200 rounded-xl p-3 hover:border-blue-300 hover:bg-blue-50 transition-all">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-semibold text-slate-800 text-sm">{tmpl.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{tmpl.subject || "No subject"}</p>
                      </div>
                      {employeeId && (
                        <button onClick={() => applyTemplate(tmpl)}
                          className="text-xs bg-blue-600 text-white px-2 py-1 rounded-lg hover:bg-blue-700">Apply</button>
                      )}
                    </div>
                    {!employeeId && <p className="text-xs text-slate-400 mt-2">Select an employee below to apply</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-800 mb-3">Select Employee</h3>
            <select value={employeeId} onChange={e => selectEmployee(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">Select employee</option>
              {employees.map(emp => <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName} — {emp.position.title}</option>)}
            </select>
            {loadingEmp && <p className="mt-2 text-xs text-slate-500">Loading employee details…</p>}
          </div>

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
              <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl mx-auto shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-slate-900 to-blue-900 px-8 py-5 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    {company?.logo ? (
                      <div className="w-14 h-14 bg-white rounded-xl overflow-hidden flex-shrink-0">
                        <Image src={company.logo} alt={companyName} width={56} height={56} className="w-full h-full object-contain" unoptimized />
                      </div>
                    ) : (
                      <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                        <Building2 className="w-7 h-7 text-white" />
                      </div>
                    )}
                    <div>
                      <p className="font-bold text-white text-xl leading-tight">{companyName}</p>
                      {company?.city && <p className="text-blue-300 text-xs mt-0.5">{company.city}</p>}
                    </div>
                  </div>
                  <div className="text-right text-xs text-blue-200 space-y-1">
                    {company?.phone && <div className="flex items-center gap-1.5 justify-end"><Phone className="w-3 h-3" /><span>{company.phone}</span></div>}
                    {company?.email && <div className="flex items-center gap-1.5 justify-end"><Mail className="w-3 h-3" /><span>{company.email}</span></div>}
                    {company?.website && <div className="flex items-center gap-1.5 justify-end"><Globe className="w-3 h-3" /><span>{company.website}</span></div>}
                    {company?.address && <div className="flex items-center gap-1.5 justify-end"><MapPin className="w-3 h-3" /><span>{company.address}</span></div>}
                  </div>
                </div>
                <div className="h-1 bg-gradient-to-r from-blue-600 via-blue-400 to-blue-600" />
                <div className="px-10 py-8">
                  <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 leading-7">{content}</pre>
                </div>
                <div className="px-10 py-4 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
                  <p className="text-xs text-slate-400">{companyName} — Official HR Document</p>
                  <p className="text-xs text-slate-400">{today}</p>
                </div>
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
