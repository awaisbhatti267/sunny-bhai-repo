"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, MapPin, Briefcase, Phone, Building2, TrendingUp, Calendar, UserRound, Download } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

type Tab = "overview" | "personal" | "employment" | "documents";

type ProfileData = {
  name: string;
  position: string;
  email: string;
  city: string;
  country: string;
  empCode: string;
  department: string;
  joiningDate: string;
  phone: string;
  managerName: string;
  employmentType: string;
  avatar?: string | null;
  gender?: string;
  dateOfBirth?: string;
  address?: string;
  emergencyPhone?: string;
  companyName?: string;
  workLocation?: string;
  status?: string;
};

function ProgressBar({ label, pct }: { label: string; pct: number }) {
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-sm text-gray-700">{label}</span>
        <span className="text-sm font-medium text-gray-500">{pct}%</span>
      </div>
      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full bg-[#FFB900] rounded-full" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function InfoItem({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-gray-400 mb-0.5">{label}</p>
      <p className="text-sm font-medium text-gray-800">{value || "—"}</p>
    </div>
  );
}

function InfoItemWithIcon({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center shrink-0 mt-0.5">
        <Icon className="w-4 h-4 text-gray-400" />
      </div>
      <div>
        <p className="text-xs text-gray-400">{label}</p>
        <p className="text-sm font-medium text-gray-800">{value || "—"}</p>
      </div>
    </div>
  );
}

export default function NewProfilePage({ profile, documents = [] }: {
  profile: ProfileData;
  documents?: { id: string; name: string; fileUrl: string; type: string }[];
}) {
  const [activeTab, setActiveTab] = useState<Tab>("overview");

  const initials = profile.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  const location = [profile.city, profile.country].filter(Boolean).join(", ");

  const tabs: { key: Tab; label: string }[] = [
    { key: "overview",    label: "Overview" },
    { key: "personal",   label: "Personal Information" },
    { key: "employment", label: "Employment" },
    { key: "documents",  label: "Documents" },
  ];

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* ── Profile header ── */}
      <div className="bg-white border border-gray-100 rounded-xl px-6 py-5 flex items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          {profile.avatar ? (
            <img src={profile.avatar} alt={profile.name} className="w-14 h-14 rounded-full object-cover shrink-0" />
          ) : (
            <div className="w-14 h-14 rounded-full bg-[#FFB900] flex items-center justify-center text-white text-xl font-bold shrink-0">
              {initials}
            </div>
          )}
          <div>
            <h1 className="text-xl font-bold text-gray-900">{profile.name}</h1>
            <p className="text-sm text-[#FFB900] font-medium mt-0.5">{profile.position}</p>
            <div className="flex items-center gap-4 mt-1.5 flex-wrap">
              <span className="flex items-center gap-1.5 text-xs text-gray-500"><Mail className="w-3.5 h-3.5" />{profile.email}</span>
              {location && <span className="flex items-center gap-1.5 text-xs text-gray-500"><MapPin className="w-3.5 h-3.5" />{location}</span>}
              {profile.empCode && <span className="flex items-center gap-1.5 text-xs text-gray-500"><Briefcase className="w-3.5 h-3.5" />{profile.empCode}</span>}
            </div>
          </div>
        </div>
        <Link href="/dashboard/profile/edit" className="flex items-center gap-2 border border-[#FFB900] text-[#FFB900] text-sm font-medium px-4 py-2 rounded-xl hover:bg-amber-50 transition-colors whitespace-nowrap">
          <span className="text-lg">+</span> Request Edit Profile
        </Link>
      </div>

      {/* ── Tabs ── */}
      <div className="flex border-b border-gray-200 gap-6">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`pb-3 text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === tab.key
                ? "text-gray-900 border-b-2 border-gray-900"
                : "text-gray-400 hover:text-gray-600"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Overview ── */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white border border-gray-100 rounded-xl p-5">
            <h2 className="font-semibold text-gray-800 mb-4">About</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <InfoItemWithIcon icon={UserRound}  label="Designation"  value={profile.position} />
              <InfoItemWithIcon icon={Building2}  label="Department"   value={profile.department} />
              <InfoItemWithIcon icon={Calendar}   label="Joined"       value={profile.joiningDate} />
              <InfoItemWithIcon icon={TrendingUp} label="Reports To"   value={profile.managerName} />
              <InfoItemWithIcon icon={Phone}      label="Phone"        value={profile.phone} />
              <InfoItemWithIcon icon={Mail}       label="Email"        value={profile.email} />
            </div>
          </div>
          <div className="bg-white border border-gray-100 rounded-xl p-5">
            <h2 className="font-semibold text-gray-800 mb-4">Quick Stats</h2>
            <ProgressBar label="Attendance Reliability" pct={65} />
            <ProgressBar label="Goals Completed"        pct={80} />
            <ProgressBar label="Training Progress"      pct={75} />
          </div>
        </div>
      )}

      {/* ── Personal Information ── */}
      {activeTab === "personal" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Left: personal info */}
          <div className="lg:col-span-2 bg-white border border-gray-100 rounded-xl p-5">
            <h2 className="font-semibold text-gray-800 mb-5">Personal Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
              <InfoItem icon={UserRound} label="Full Name"         value={profile.name} />
              <InfoItem icon={Calendar}  label="Date of birth"     value={profile.dateOfBirth ?? ""} />
              <InfoItem icon={UserRound} label="Gender"            value={profile.gender ?? ""} />
              <InfoItem icon={UserRound} label="Marital status"    value="—" />
              <InfoItem icon={MapPin}    label="Nationality"       value={profile.country ?? ""} />
              <InfoItem icon={UserRound} label="CNIC"              value="—" />
              <InfoItem icon={MapPin}    label="Address"           value={[profile.address, profile.city, profile.country].filter(Boolean).join(", ")} />
              <InfoItem icon={Phone}     label="Emergency contact" value={profile.emergencyPhone ?? ""} />
            </div>
          </div>

          {/* Right: Digital Employee Card */}
          <div className="bg-white border border-gray-100 rounded-xl p-5">
            <h2 className="font-semibold text-gray-800 mb-4 text-center">Digital Employee Card</h2>

            <div className="border border-gray-100 rounded-xl overflow-hidden">
              {/* Card header */}
              <div className="bg-[#D10056] px-4 py-3 flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#FFB900] flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <circle cx="12" cy="12" r="3" />
                    <circle cx="4"  cy="6"  r="2" />
                    <circle cx="20" cy="6"  r="2" />
                    <circle cx="4"  cy="18" r="2" />
                    <circle cx="20" cy="18" r="2" />
                    <line x1="9"  y1="10.5" x2="6"  y2="7.5" />
                    <line x1="15" y1="10.5" x2="18" y2="7.5" />
                    <line x1="9"  y1="13.5" x2="6"  y2="16.5" />
                    <line x1="15" y1="13.5" x2="18" y2="16.5" />
                  </svg>
                </div>
                <span className="font-bold text-white text-base">
                  Emp<span className="text-[#FFB900]">HCM</span>
                </span>
              </div>

              {/* Card body */}
              <div className="bg-white px-4 py-4 flex flex-col items-center text-center">
                {profile.avatar ? (
                  <img src={profile.avatar} alt={profile.name} className="w-16 h-16 rounded-full object-cover mb-3" />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-[#FFB900] flex items-center justify-center text-white text-xl font-bold mb-3">
                    {initials}
                  </div>
                )}
                <p className="text-sm font-bold text-gray-900">{profile.name}</p>
                <p className="text-xs text-gray-500 mt-0.5">{profile.position}</p>
                <p className="text-xs font-semibold text-gray-700 mt-1">{profile.department}</p>
                <p className="text-xs text-gray-400 mt-0.5">{profile.empCode}</p>

                {/* QR Code */}
                <div className="mt-3 p-2 border border-gray-100 rounded-lg">
                  <QRCodeSVG
                    value={`EMP:${profile.empCode}:${profile.name}`}
                    size={80}
                    fgColor="#D10056"
                  />
                </div>
                <p className="text-[9px] text-gray-400 mt-1 uppercase tracking-wider">Scan to verify</p>
              </div>

              {/* Card footer */}
              <div className="bg-[#D10056] px-4 py-2 text-center">
                <p className="text-xs font-semibold text-white">EMP HCM. Digital Badge</p>
              </div>
            </div>

            {/* Download buttons */}
            <div className="grid grid-cols-2 gap-2 mt-3">
              <button className="flex items-center justify-center gap-1.5 border border-gray-200 rounded-lg py-2 text-xs text-gray-600 hover:bg-gray-50">
                <Download className="w-3.5 h-3.5" /> Download PNG
              </button>
              <button className="flex items-center justify-center gap-1.5 border border-gray-200 rounded-lg py-2 text-xs text-gray-600 hover:bg-gray-50">
                <Download className="w-3.5 h-3.5" /> Download PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Employment ── */}
      {activeTab === "employment" && (
        <div className="bg-white border border-gray-100 rounded-xl p-6">
          <h2 className="font-semibold text-gray-800 mb-6">Employment Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-16 gap-y-6">
            <InfoItem icon={Briefcase}  label="Employee ID"       value={profile.empCode} />
            <InfoItem icon={UserRound}  label="Designation"       value={profile.position} />
            <InfoItem icon={Building2}  label="Department"        value={profile.department} />
            <InfoItem icon={Briefcase}  label="Employment type"   value={profile.employmentType} />
            <InfoItem icon={Calendar}   label="Date joined"       value={profile.joiningDate} />
            <InfoItem icon={TrendingUp} label="Reporting manager" value={profile.managerName} />
            <InfoItem icon={MapPin}     label="Work location"     value={profile.workLocation ?? [profile.city, profile.country].filter(Boolean).join(", ")} />
            <InfoItem icon={UserRound}  label="Status"            value={profile.status ?? "Active"} />
          </div>
        </div>
      )}

      {/* ── Documents ── */}
      {activeTab === "documents" && (
        <div className="bg-white border border-gray-100 rounded-xl p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Documents</h2>
          {documents.length === 0 ? (
            /* Figma sample docs when no real docs exist */
            <div className="divide-y divide-gray-50">
              {["Employment Contract.pdf","Offer Letter.pdf","NDA Agreement.pdf","Tax Certificate 2025.pdf"].map((doc) => (
                <div key={doc} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#FFB900]" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="4" y="2" width="16" height="20" rx="2" />
                        <line x1="8" y1="8" x2="16" y2="8" />
                        <line x1="8" y1="12" x2="16" y2="12" />
                        <line x1="8" y1="16" x2="12" y2="16" />
                      </svg>
                    </div>
                    <span className="text-sm text-gray-700">{doc}</span>
                  </div>
                  <button className="flex items-center gap-1.5 text-xs text-[#FFB900] hover:underline font-medium">
                    <Download className="w-3.5 h-3.5" /> Download
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {documents.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#FFB900]" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="4" y="2" width="16" height="20" rx="2" />
                        <line x1="8" y1="8" x2="16" y2="8" />
                        <line x1="8" y1="12" x2="16" y2="12" />
                        <line x1="8" y1="16" x2="12" y2="16" />
                      </svg>
                    </div>
                    <span className="text-sm text-gray-700">{doc.name}</span>
                  </div>
                  <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs text-[#FFB900] hover:underline font-medium">
                    <Download className="w-3.5 h-3.5" /> Download
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
