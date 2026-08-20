"use client";

import Image from "next/image";
import {
  Briefcase,
  Building2,
  Calendar,
  IdCard,
  Mail,
  MapPin,
  Phone,
  UserRound,
} from "lucide-react";
import { getInitials } from "@/lib/utils";
import type { MyProfileDTO } from "@/lib/me-profile";
import dynamic from "next/dynamic";

const EmployeeIdCard = dynamic(
  () => import("./EmployeeIdCard").then((m) => m.EmployeeIdCard),
  { ssr: false }
);
import { ProfileChangeRequestForm } from "./ProfileChangeRequestForm";
import {
  ProfileChangeRequestList,
  type ProfileChangeReqRow,
} from "./ProfileChangeRequestList";
import { canSubmitProfileChangeRequest } from "@/lib/profile-change-request";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Mail;
  label: string;
  value: string | null | undefined;
}) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-slate-100 last:border-0">
      <div className="mt-0.5 h-8 w-8 rounded-lg bg-slate-50 text-slate-500 flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">
          {label}
        </p>
        <p className="text-sm font-medium text-slate-800 break-words">{value}</p>
      </div>
    </div>
  );
}

export function MyProfilePanel({
  profile,
  myRequests = [],
  hasPendingRequest = false,
}: {
  profile: MyProfileDTO;
  myRequests?: ProfileChangeReqRow[];
  hasPendingRequest?: boolean;
}) {
  const emp = profile.employee;
  const displayName = emp
    ? `${emp.firstName} ${emp.lastName}`.trim()
    : profile.userName || profile.email;
  const firstName = emp?.firstName || displayName.split(" ")[0] || "User";
  const lastName =
    emp?.lastName || displayName.split(" ").slice(1).join(" ") || "";

  const location = [emp?.address, emp?.city, emp?.country]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-6 items-start">
      {/* Details */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-5 border-b border-slate-100 bg-gradient-to-br from-slate-50 to-white">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-2xl overflow-hidden bg-sky-100 text-sky-800 flex items-center justify-center text-lg font-bold shrink-0 ring-2 ring-white shadow-sm">
              {profile.avatar ? (
                <Image
                  src={profile.avatar}
                  alt=""
                  width={64}
                  height={64}
                  className="h-full w-full object-cover object-[center_calc(20%+4px)]"
                />
              ) : (
                getInitials(displayName)
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 truncate">
                {displayName}
              </h2>
              <p className="text-sm text-slate-500 truncate">
                {emp?.position || profile.role.replace(/_/g, " ")}
                {emp?.department ? ` · ${emp.department}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {emp?.empCode && (
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                    {emp.empCode}
                  </span>
                )}
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-sky-50 text-sky-800">
                  {profile.role.replace(/_/g, " ")}
                </span>
                {emp?.status && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800">
                    {emp.status.replace(/_/g, " ")}
                  </span>
                )}
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Change photo from the top-right avatar (instant). Contact / address
            corrections go through HR approval below.
          </p>
        </div>

        <div className="px-5 py-2">
          <DetailRow icon={Mail} label="Email" value={emp?.email || profile.email} />
          <DetailRow icon={Phone} label="Phone" value={emp?.phone} />
          <DetailRow icon={IdCard} label="Employee code" value={emp?.empCode} />
          <DetailRow icon={Briefcase} label="Position" value={emp?.position} />
          <DetailRow
            icon={Building2}
            label="Department"
            value={emp?.department}
          />
          <DetailRow
            icon={Building2}
            label="Company"
            value={profile.company?.name}
          />
          <DetailRow
            icon={Calendar}
            label="Joining date"
            value={emp?.joiningDate ? formatDate(emp.joiningDate) : null}
          />
          <DetailRow
            icon={Briefcase}
            label="Employment"
            value={
              emp
                ? `${emp.employmentType.replace(/_/g, " ")} · ${emp.workLocation.replace(/_/g, " ")}`
                : null
            }
          />
          <DetailRow icon={UserRound} label="Manager" value={emp?.managerName} />
          <DetailRow icon={MapPin} label="Location" value={location || null} />
          {emp?.emergency && (
            <DetailRow
              icon={Phone}
              label="Emergency contact"
              value={`${emp.emergency.name} (${emp.emergency.relation}) · ${emp.emergency.phone}`}
            />
          )}
          {!emp && (
            <p className="text-sm text-slate-500 py-4">
              No employee record linked to this login. Contact HR to complete your
              profile.
            </p>
          )}
        </div>
      </div>

      <div className="space-y-5">
        {/* ID Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-slate-800 mb-4">
            Digital employee card
          </h3>
          {emp && profile.company ? (
            <EmployeeIdCard
              data={{
                firstName,
                lastName,
                position: emp.position,
                department: emp.department,
                empCode: emp.empCode,
                avatar: profile.avatar,
                companyName: profile.company.name,
                companyLogo: profile.company.logo,
                companySlug: profile.company.slug,
              }}
            />
          ) : (
            <p className="text-sm text-slate-500">
              ID card appears when an employee profile is linked.
            </p>
          )}
        </div>

        {emp && canSubmitProfileChangeRequest(profile.role) && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
            <ProfileChangeRequestForm
              disabled={hasPendingRequest}
              reviewerLabel={
                profile.role === "HR_MANAGER" || profile.role === "HR"
                  ? "Super Admin"
                  : "HR"
              }
              defaults={{
                phone: emp.phone || "",
                address: emp.address || "",
                city: emp.city || "",
                country: emp.country || "",
                gender: emp.gender || "",
                dateOfBirth: emp.dateOfBirth || "",
                emergencyName: emp.emergency?.name || "",
                emergencyRelation: emp.emergency?.relation || "",
                emergencyPhone: emp.emergency?.phone || "",
                emergencyEmail: emp.emergency?.email || "",
              }}
            />
            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-sm font-semibold text-slate-800 mb-3">
                My profile requests
              </h3>
              <ProfileChangeRequestList
                canReview={false}
                myEmployeeId={emp.id}
                rows={myRequests}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
