"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { User, Briefcase, MapPin, CreditCard, Phone, ChevronRight, ChevronLeft, CheckCircle, Camera, Upload } from "lucide-react";
import Image from "next/image";

type Dept = { id: string; name: string };
type Pos = { id: string; title: string; departmentId: string; department: { name: string } };
type Mgr = { id: string; firstName: string; lastName: string; empCode: string };

interface Props {
  departments: Dept[];
  positions: Pos[];
  managers: Mgr[];
  defaultValues?: Record<string, string>;
  employeeId?: string;
}

const TABS = [
  { id: "personal", label: "Personal Info", icon: User },
  { id: "employment", label: "Employment", icon: Briefcase },
  { id: "address", label: "Address", icon: MapPin },
  { id: "bank", label: "Bank & Salary", icon: CreditCard },
  { id: "emergency", label: "Emergency Contact", icon: Phone },
  { id: "documents", label: "Photo & CNIC", icon: Camera },
];

const EMPTY = {
  firstName: "", lastName: "", email: "", phone: "", dateOfBirth: "",
  gender: "", nationalId: "", profileNote: "",
  departmentId: "", positionId: "", joiningDate: "", confirmationDate: "",
  employmentType: "FULL_TIME", workLocation: "ON_SITE", status: "ACTIVE",
  biometricPin: "",
  systemRole: "EMPLOYEE",
  basicSalary: "", managerId: "",
  address: "", city: "", country: "Pakistan",
  bankName: "", bankAccount: "",
  emergencyName: "", emergencyRelation: "", emergencyPhone: "",
  avatar: "", cnicFront: "", cnicBack: "",
};

export function EmployeeForm({ departments, positions, managers, defaultValues, employeeId }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState(0);
  const [form, setForm] = useState({ ...EMPTY, ...defaultValues });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [createdLogin, setCreatedLogin] = useState<{
    email: string;
    temporaryPassword: string;
  } | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const uploadFile = async (file: File, type: string) => {
    setUploading(type);
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("type", type);
    try {
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setError(data.error || "Upload failed");
        return;
      }
      set(
        type === "avatar" ? "avatar" : type === "cnic_front" ? "cnicFront" : "cnicBack",
        data.url
      );
    } catch {
      setError("Upload failed");
    } finally {
      setUploading(null);
    }
  };

  const filteredPositions = form.departmentId
    ? positions.filter(p => p.departmentId === form.departmentId)
    : positions;

  const validate = () => {
    if (tab === 0) {
      if (!form.firstName.trim()) return "First name required";
      if (!form.lastName.trim()) return "Last name required";
      if (!form.email.includes("@")) return "Valid email required";
    }
    if (tab === 1) {
      if (!form.departmentId) return "Select a department";
      if (!form.positionId) return "Select a position";
      if (!form.joiningDate) return "Joining date required";
    }
    return null;
  };

  const handleSubmit = async () => {
    const err = validate();
    if (err) { setError(err); return; }
    if (uploading) { setError("Please wait for upload to finish"); return; }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(employeeId ? `/api/employees/${employeeId}` : "/api/employees", {
        method: employeeId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      if (!employeeId && data.temporaryPassword) {
        setCreatedLogin({
          email: form.email.trim().toLowerCase(),
          temporaryPassword: data.temporaryPassword,
        });
      }
      setSuccess(true);
      if (employeeId || !data.temporaryPassword) {
        setTimeout(() => router.push("/dashboard/employees"), 1500);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center max-w-lg mx-auto">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle className="w-9 h-9 text-green-600" />
        </div>
        <h2 className="text-lg font-bold text-slate-800">
          Employee {employeeId ? "Updated" : "Added"} Successfully!
        </h2>
        {createdLogin ? (
          <div className="mt-5 text-left bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 space-y-2">
            <p className="text-sm font-semibold text-amber-900">Login credentials (share with employee)</p>
            <p className="text-sm text-amber-900">
              Email: <span className="font-mono font-bold">{createdLogin.email}</span>
            </p>
            <p className="text-sm text-amber-900">
              Password:{" "}
              <span className="font-mono font-bold">{createdLogin.temporaryPassword}</span>
            </p>
            <p className="text-xs text-amber-700">
              Default temp password for new employees. They should change it after first login.
            </p>
            <button
              type="button"
              onClick={() => router.push("/dashboard/employees")}
              className="mt-2 w-full text-sm font-medium bg-blue-600 text-white rounded-xl px-4 py-2.5 hover:bg-blue-700"
            >
              Back to employees
            </button>
          </div>
        ) : (
          <p className="text-sm text-slate-500 mt-1">Redirecting to employee list...</p>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      {/* Tab Header */}
      <div className="flex border-b border-slate-200 overflow-x-auto">
        {TABS.map((t, idx) => (
          <button key={t.id} onClick={() => { setError(""); setTab(idx); }}
            className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
              tab === idx ? "border-blue-600 text-blue-600 bg-blue-50/50" : "border-transparent text-slate-500 hover:text-slate-700"
            }`}>
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-6">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm mb-5">{error}</div>
        )}

        {/* Personal Info */}
        {tab === 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="First Name *" value={form.firstName} onChange={v => set("firstName", v)} placeholder="Ahmed" />
            <Field label="Last Name *" value={form.lastName} onChange={v => set("lastName", v)} placeholder="Ali" />
            <Field label="Work Email *" value={form.email} onChange={v => set("email", v)} placeholder="ahmed@company.com" type="email" disabled={!!employeeId} />
            <Field label="Phone" value={form.phone} onChange={v => set("phone", v)} placeholder="+92-300-XXXXXXX" />
            <Field label="Date of Birth" value={form.dateOfBirth} onChange={v => set("dateOfBirth", v)} type="date" />
            <SelectField label="Gender" value={form.gender} onChange={v => set("gender", v)}
              options={[{ value: "", label: "Select" }, { value: "MALE", label: "Male" }, { value: "FEMALE", label: "Female" }, { value: "OTHER", label: "Other" }]} />
            <Field label="National ID / CNIC" value={form.nationalId} onChange={v => set("nationalId", v)} placeholder="XXXXX-XXXXXXX-X" />
          </div>
        )}

        {/* Employment */}
        {tab === 1 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <SelectField label="Department *" value={form.departmentId} onChange={v => { set("departmentId", v); set("positionId", ""); }}
              options={[{ value: "", label: "Select department" }, ...departments.map(d => ({ value: d.id, label: d.name }))]} />
            <SelectField label="Position *" value={form.positionId} onChange={v => set("positionId", v)}
              options={[{ value: "", label: "Select position" }, ...filteredPositions.map(p => ({ value: p.id, label: p.title }))]} />
            <Field label="Joining Date *" value={form.joiningDate} onChange={v => set("joiningDate", v)} type="date" />
            <Field label="Confirmation Date" value={form.confirmationDate} onChange={v => set("confirmationDate", v)} type="date" />
            <SelectField label="Employment Type" value={form.employmentType} onChange={v => set("employmentType", v)}
              options={[
                { value: "FULL_TIME", label: "Full Time" }, { value: "PART_TIME", label: "Part Time" },
                { value: "CONTRACT", label: "Contract" }, { value: "INTERN", label: "Intern" },
              ]} />
            <SelectField label="Work Location" value={form.workLocation} onChange={v => set("workLocation", v)}
              options={[
                { value: "ON_SITE", label: "On-Site" }, { value: "REMOTE", label: "Remote" }, { value: "HYBRID", label: "Hybrid" },
              ]} />
            <SelectField label="Status" value={form.status} onChange={v => set("status", v)}
              options={[
                { value: "ACTIVE", label: "Active" }, { value: "INACTIVE", label: "Inactive" }, { value: "ON_LEAVE", label: "On Leave" },
              ]} />
            
            <div className="md:col-span-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 text-sm text-blue-700">
              <p><strong>How Task Assignment Works:</strong></p>
              <ul className="mt-1.5 space-y-1 text-xs text-blue-600">
                <li>✓ Position title determines who CAN assign tasks (e.g., "Project Manager", "Team Lead")</li>
                <li>✓ "Reporting Manager" sets who reports to them</li>
                <li>✓ They can assign tasks only to direct reports + themselves</li>
              </ul>
            </div>

            <SelectField label="Reporting Manager" value={form.managerId} onChange={v => set("managerId", v)}
              options={[{ value: "", label: "None / Self" }, ...managers.map(m => ({ value: m.id, label: `${m.firstName} ${m.lastName} (${m.empCode})` }))]} />
            <Field
              label="Biometric PIN (device User ID)"
              value={form.biometricPin}
              onChange={(v) => set("biometricPin", v)}
              placeholder="Leave blank = use empCode"
            />
            {employeeId ? (
              <SelectField
                label="System login role"
                value={form.systemRole}
                onChange={(v) => set("systemRole", v)}
                options={[
                  { value: "EMPLOYEE", label: "Employee" },
                  { value: "HR", label: "HR (no company-wide projects)" },
                  { value: "HR_MANAGER", label: "HR Manager" },
                  { value: "DEPT_HEAD", label: "Dept. Head" },
                  { value: "RECRUITER", label: "Recruiter" },
                  { value: "FINANCE", label: "Finance" },
                  { value: "SUPER_ADMIN", label: "Super Admin" },
                ]}
              />
            ) : null}
          </div>
        )}

        {/* Address */}
        {tab === 2 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <Field label="Street Address" value={form.address} onChange={v => set("address", v)} placeholder="House/Flat, Street, Area" />
            </div>
            <Field label="City" value={form.city} onChange={v => set("city", v)} placeholder="Karachi" />
            <Field label="Country" value={form.country} onChange={v => set("country", v)} placeholder="Pakistan" />
          </div>
        )}

        {/* Bank & Salary */}
        {tab === 3 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="Basic Salary (PKR)" value={form.basicSalary} onChange={v => set("basicSalary", v)} type="number" placeholder="0" />
            <Field label="Bank Name" value={form.bankName} onChange={v => set("bankName", v)} placeholder="HBL, Meezan, UBL..." />
            <div className="md:col-span-2">
              <Field label="Bank Account / IBAN" value={form.bankAccount} onChange={v => set("bankAccount", v)} placeholder="PK00XXXX0000000000000000" />
            </div>
          </div>
        )}

        {/* Emergency Contact */}
        {tab === 4 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="Contact Name" value={form.emergencyName} onChange={v => set("emergencyName", v)} placeholder="Full name" />
            <Field label="Relationship" value={form.emergencyRelation} onChange={v => set("emergencyRelation", v)} placeholder="Father / Spouse / Sibling..." />
            <div className="md:col-span-2">
              <Field label="Phone Number" value={form.emergencyPhone} onChange={v => set("emergencyPhone", v)} placeholder="+92-300-XXXXXXX" />
            </div>
          </div>
        )}

        {/* Photo & CNIC */}
        {tab === 5 && (
          <div className="space-y-6">
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-sm text-blue-700">
              Upload a clear profile photo and both sides of CNIC. Max 5MB per file. JPG/PNG/WEBP only.
            </div>

            {/* Profile Photo */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-3">Profile Photo</label>
              <div className="flex items-center gap-5">
                <div className="w-24 h-24 bg-slate-100 rounded-2xl overflow-hidden border-2 border-dashed border-slate-300 flex items-center justify-center flex-shrink-0">
                  {form.avatar
                    ? <Image src={form.avatar} alt="avatar" width={96} height={96} className="w-full h-full object-cover object-[center_calc(20%+4px)]" />
                    : <Camera className="w-8 h-8 text-slate-400" />}
                </div>
                <div>
                  <label className={`flex items-center gap-2 cursor-pointer text-sm font-medium px-4 py-2 rounded-xl border transition-colors ${uploading === "avatar" ? "opacity-60 cursor-wait" : "border-slate-200 hover:border-blue-400 hover:bg-blue-50"}`}>
                    <Upload className="w-4 h-4" />
                    {uploading === "avatar" ? "Uploading..." : "Choose Photo"}
                    <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && uploadFile(e.target.files[0], "avatar")} />
                  </label>
                  <p className="text-xs text-slate-500 mt-1.5">Recommended: square, min 200×200px</p>
                  {form.avatar && <p className="text-xs text-green-600 mt-1">✓ Photo uploaded</p>}
                </div>
              </div>
            </div>

            {/* CNIC Front */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-3">CNIC Front Side</label>
                <label className={`block w-full h-36 border-2 border-dashed rounded-2xl cursor-pointer transition-colors overflow-hidden ${form.cnicFront ? "border-green-300" : "border-slate-200 hover:border-blue-400"}`}>
                  {form.cnicFront
                    ? <Image src={form.cnicFront} alt="cnic front" width={300} height={144} className="w-full h-full object-cover" />
                    : <div className="flex flex-col items-center justify-center h-full gap-2">
                        <Upload className="w-7 h-7 text-slate-400" />
                        <span className="text-sm text-slate-500">{uploading === "cnic_front" ? "Uploading..." : "Upload CNIC Front"}</span>
                      </div>}
                  <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && uploadFile(e.target.files[0], "cnic_front")} />
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-3">CNIC Back Side</label>
                <label className={`block w-full h-36 border-2 border-dashed rounded-2xl cursor-pointer transition-colors overflow-hidden ${form.cnicBack ? "border-green-300" : "border-slate-200 hover:border-blue-400"}`}>
                  {form.cnicBack
                    ? <Image src={form.cnicBack} alt="cnic back" width={300} height={144} className="w-full h-full object-cover" />
                    : <div className="flex flex-col items-center justify-center h-full gap-2">
                        <Upload className="w-7 h-7 text-slate-400" />
                        <span className="text-sm text-slate-500">{uploading === "cnic_back" ? "Uploading..." : "Upload CNIC Back"}</span>
                      </div>}
                  <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && uploadFile(e.target.files[0], "cnic_back")} />
                </label>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
        <button onClick={() => { setError(""); setTab(t => Math.max(0, t - 1)); }}
          disabled={tab === 0}
          className="flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-800 disabled:opacity-30 disabled:cursor-not-allowed">
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>
        <div className="flex items-center gap-1.5">
          {TABS.map((_, idx) => (
            <div key={idx} onClick={() => setTab(idx)}
              className={`w-2 h-2 rounded-full cursor-pointer transition-all ${idx === tab ? "bg-blue-600 w-4" : "bg-slate-300"}`} />
          ))}
        </div>
        {tab < TABS.length - 1 ? (
          <button onClick={() => { const err = validate(); if (err) { setError(err); return; } setError(""); setTab(t => t + 1); }}
            className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-lg px-4 py-2 hover:bg-blue-700">
            Next <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button onClick={handleSubmit} disabled={loading}
            className="flex items-center gap-1.5 text-sm bg-green-600 text-white rounded-lg px-5 py-2 hover:bg-green-700 disabled:opacity-60 font-semibold">
            {loading ? "Saving..." : employeeId ? "Update Employee" : "Add Employee"}
          </button>
        )}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", placeholder = "", disabled = false }: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; placeholder?: string; disabled?: boolean;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} disabled={disabled}
        className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50 disabled:text-slate-500" />
    </div>
  );
}

function SelectField({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}
