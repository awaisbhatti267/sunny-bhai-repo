import { z } from "zod";
import { ROLES } from "./rbac";

export {
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  leaveCreateSchema,
  expenseCreateSchema,
  zodErrorMessage,
} from "./schemas/client-forms";

export const RoleSchema = z.enum(ROLES);

const nonempty = (msg: string) => z.string().trim().min(1, msg);
const optionalString = z.string().trim().optional().nullable();
const idString = nonempty("ID is required");
const email = z
  .string()
  .trim()
  .email("Valid email required")
  .transform((e) => e.toLowerCase());

const dateLike = z.union([
  z.string().min(1, "Date is required"),
  z.date(),
]);

export const loginSchema = z.object({
  email,
  password: nonempty("Password is required"),
});

const companyEmail = z
  .string()
  .trim()
  .email("Valid company email required (Contact Details step)")
  .transform((e) => e.toLowerCase());

const adminEmailField = z
  .string()
  .trim()
  .email("Valid admin email required")
  .transform((e) => e.toLowerCase());

export const registerSchema = z.object({
  companyName: z.string().trim().min(2, "Company name required"),
  industry: z.string().optional(),
  size: z.string().optional(),
  country: z.string().optional(),
  city: z.string().optional(),
  phone: z.string().optional(),
  email: companyEmail,
  website: z.string().optional(),
  adminName: z.string().trim().min(2, "Admin name required"),
  adminEmail: adminEmailField,
  adminPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Za-z]/, "Password must include a letter")
    .regex(/[0-9]/, "Password must include a number"),
});

export const employeeCreateSchema = z.object({
  firstName: nonempty("First name required"),
  lastName: nonempty("Last name required"),
  email,
  phone: optionalString,
  departmentId: idString,
  positionId: idString,
  joiningDate: dateLike,
  employmentType: z.string().optional(),
  workLocation: optionalString,
  biometricPin: optionalString,
  basicSalary: z.coerce.number().nonnegative().optional(),
  managerId: optionalString,
  dateOfBirth: optionalString,
  gender: optionalString,
  nationalId: optionalString,
  address: optionalString,
  city: optionalString,
  country: optionalString,
  bankName: optionalString,
  bankAccount: optionalString,
  avatar: optionalString,
  cnicFront: optionalString,
  cnicBack: optionalString,
  status: z.string().optional(),
  emergencyName: optionalString,
  emergencyRelation: optionalString,
  emergencyPhone: optionalString,
});

export const employeeUpdateSchema = employeeCreateSchema.partial().extend({
  firstName: z.string().trim().min(1).optional(),
  lastName: z.string().trim().min(1).optional(),
  departmentId: z.string().trim().min(1).optional(),
  positionId: z.string().trim().min(1).optional(),
  joiningDate: dateLike.optional(),
  confirmationDate: optionalString,
  status: z.string().optional(),
  basicSalary: z.coerce.number().nonnegative().optional(),
  /** Login / system role (User.role) — e.g. HR, HR_MANAGER, EMPLOYEE, COMPANY_PM */
  systemRole: RoleSchema.optional(),
});

export const leaveStatusSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "CANCELLED", "PENDING"]),
  comments: optionalString,
  /** HR sets at approval: PAID = no salary cut, UNPAID = LOP deduction */
  approvedPayImpact: z.enum(["PAID", "UNPAID"]).optional(),
  hrOverrideReason: optionalString,
});

export const leaveBalanceQuerySchema = z.object({
  employeeId: idString,
  leaveTypeId: idString,
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

export const attendanceCreateSchema = z.object({
  employeeId: idString,
  date: dateLike,
  checkIn: optionalString,
  checkOut: optionalString,
  status: z.string().optional(),
  notes: optionalString,
});

export const attendanceBulkSchema = z.object({
  employeeIds: z.array(idString).min(1, "At least one employee required").max(500),
  date: dateLike,
  checkIn: optionalString,
  checkOut: optionalString,
  status: z.string().optional(),
  notes: optionalString,
});

export const payrollRunSchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
  allowances: z.coerce.number().nonnegative().optional().default(0),
});

export const payrollStatusSchema = z.object({
  status: z.literal("PAID"),
});

export const payrollBulkStatusSchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
  employeeId: idString.optional(),
});

export const payrollMonthQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

export const expenseStatusSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "PAID", "PENDING"]),
});

export const travelCreateSchema = z.object({
  employeeId: z.string().trim().optional().nullable(),
  destination: nonempty("Destination required"),
  purpose: optionalString,
  departureDate: optionalString,
  departDate: optionalString,
  returnDate: optionalString,
  transport: optionalString,
  accommodation: optionalString,
  estimatedCost: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : v),
    z.coerce.number().nonnegative().nullable().optional()
  ),
  notes: optionalString,
}).superRefine((val, ctx) => {
  if (!val.departureDate && !val.departDate) {
    ctx.addIssue({
      code: "custom",
      message: "Departure date required",
      path: ["departureDate"],
    });
  }
});

export const travelStatusSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "PENDING", "CANCELLED"]),
});

export const ticketCreateSchema = z.object({
  employeeId: z.string().trim().optional().nullable(),
  category: nonempty("Category required"),
  title: nonempty("Title required"),
  description: nonempty("Description required").max(
    5000,
    "Description must be at most 5000 characters"
  ),
  priority: z.string().optional(),
});

export const ticketPatchSchema = z.object({
  status: z.string().optional(),
  resolution: optionalString,
  assignedToId: optionalString,
});

export const ticketCommentSchema = z.object({
  content: nonempty("Comment required"),
});

export const communityMessageSchema = z.object({
  body: nonempty("Message required").max(2000, "Message too long (max 2000 chars)"),
});

export const taskCreateSchema = z.object({
  title: nonempty("Title required"),
  assigneeId: idString,
  assignedById: z.string().optional(),
  description: optionalString,
  dueDate: optionalString,
  priority: z.string().optional(),
  category: z.string().optional(),
  tags: optionalString,
});

export const taskPatchSchema = z.object({
  status: z.string().optional(),
  title: z.string().optional(),
  description: optionalString,
  dueDate: optionalString,
  priority: z.string().optional(),
  category: z.string().optional(),
  tags: optionalString,
});

export const taskCommentSchema = z.object({
  content: nonempty("Comment required"),
});

export const taskSubmitSchema = z.object({
  notes: nonempty("Please describe what you completed").min(
    10,
    "Notes must be at least 10 characters"
  ),
  linkUrl: z
    .union([
      z.string().trim().url("Enter a valid URL (e.g. Google Drive link)"),
      z.literal(""),
      z.null(),
    ])
    .optional()
    .transform((v) => (v ? v : null)),
});

export const taskSubmissionReviewSchema = z.object({
  action: z.enum(["ACCEPT", "CHANGES"]),
  reviewNote: z.string().trim().max(500).optional().nullable(),
});

export const trainingCourseSchema = z.object({
  title: nonempty("Title required"),
  description: optionalString,
  category: z.string().optional(),
  instructor: optionalString,
  trainer: optionalString,
  duration: z.coerce.number().int().positive().optional(),
  mode: z.string().optional(),
  maxCapacity: z.coerce.number().int().positive().optional().nullable(),
  maxParticipants: z.coerce.number().int().positive().optional().nullable(),
  cost: z.coerce.number().nonnegative().optional().nullable(),
  startDate: optionalString,
  endDate: optionalString,
});

export const trainingEnrollSchema = z.object({
  courseId: idString,
  employeeId: idString,
});

export const enrollmentPatchSchema = z.object({
  status: z.enum(["ENROLLED", "IN_PROGRESS", "COMPLETED", "DROPPED"]).optional(),
  score: z.coerce.number().min(0).max(100).optional().nullable(),
  certificate: optionalString,
});

export const performanceCreateSchema = z.object({
  employeeId: idString,
  reviewerId: idString,
  period: nonempty("Period required"),
  type: z.string().optional(),
  kpiScore: z.coerce.number().min(0).max(5).optional().nullable(),
  behaviorScore: z.coerce.number().min(0).max(5).optional().nullable(),
  strengths: optionalString,
  improvements: optionalString,
  goals: optionalString,
  reviewDate: optionalString,
});

export const performancePatchSchema = z.object({
  kpiScore: z.coerce.number().min(0).max(5).optional().nullable(),
  behaviorScore: z.coerce.number().min(0).max(5).optional().nullable(),
  strengths: optionalString,
  improvements: optionalString,
  goals: optionalString,
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED"]).optional(),
});

export const jobPostingSchema = z.object({
  title: nonempty("Title required"),
  departmentId: idString,
  location: nonempty("Location required"),
  description: nonempty("Description required"),
  requirements: z.string().optional(),
  deadline: dateLike,
  positions: z.coerce.number().int().positive().optional(),
  type: z.string().optional(),
  salaryMin: z.coerce.number().nonnegative().optional().nullable(),
  salaryMax: z.coerce.number().nonnegative().optional().nullable(),
});

export const jobPatchSchema = z.object({
  status: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  deadline: optionalString,
  positions: z.coerce.number().int().positive().optional(),
  requirements: optionalString,
  location: optionalString,
});

export const applicationCreateSchema = z.object({
  jobPostingId: idString,
  candidateName: nonempty("Candidate name required"),
  candidateEmail: email,
  phone: optionalString,
  coverLetter: optionalString,
  resumeUrl: optionalString,
});

export const applicationPatchSchema = z.object({
  status: z.string().trim().min(1).optional(),
  notes: optionalString,
});

export const interviewCreateSchema = z.object({
  applicationId: idString,
  scheduledAt: dateLike,
  type: z.string().optional(),
  duration: z.coerce.number().int().positive().optional(),
  location: optionalString,
  notes: optionalString,
});

export const interviewPatchSchema = z.object({
  result: optionalString,
  feedback: optionalString,
  scheduledAt: optionalString,
  notes: optionalString,
  type: optionalString,
  location: optionalString,
  duration: z.coerce.number().int().positive().optional(),
});

export const careersApplySchema = applicationCreateSchema;

export const careersJobsQuerySchema = z.object({
  /** Defaults to demo company slug when omitted. */
  company: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : "emphcm-demo")),
});

export const manpowerCreateSchema = z.object({
  departmentId: idString,
  positionId: idString,
  year: z.coerce.number().int().min(2000).max(2100),
  plannedHeadcount: z.coerce.number().int().nonnegative(),
  notes: optionalString,
  status: z.string().optional(),
});

export const manpowerPatchSchema = z.object({
  plannedHeadcount: z.coerce.number().int().nonnegative().optional(),
  notes: optionalString,
  status: z.string().optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

export const holidayCreateSchema = z.object({
  name: nonempty("Name required"),
  date: dateLike,
  isRecurring: z.boolean().optional(),
});

export const separationCreateSchema = z.object({
  employeeId: idString,
  separationType: nonempty("Separation type required"),
  lastWorkingDate: dateLike,
  resignationDate: optionalString,
  noticePeriod: z.coerce.number().int().nonnegative().optional().nullable(),
  exitInterviewDate: optionalString,
  reason: optionalString,
  clearanceStatus: optionalString,
  settlementAmount: z.coerce.number().nonnegative().optional().nullable(),
});

export const separationSuggestSchema = z.object({
  employeeId: idString,
  noticePeriod: z.coerce.number().int().nonnegative().optional().nullable(),
});

export const separationPatchSchema = z.object({
  clearanceStatus: optionalString,
  settlementStatus: optionalString,
  settlementAmount: z.coerce.number().nonnegative().optional().nullable(),
  status: optionalString,
  reason: optionalString,
  clearanceJson: z.union([z.string(), z.array(z.any()), z.record(z.string(), z.any())]).optional(),
});

export const onboardingPatchSchema = z.object({
  steps: z.array(
    z.object({
      id: z.string(),
      label: z.string().optional(),
      done: z.boolean(),
    })
  ),
});

export const hrLetterCreateSchema = z.object({
  employeeId: idString,
  type: nonempty("Letter type required"),
  subject: nonempty("Subject required"),
  content: nonempty("Content required"),
  expiryDate: optionalString,
});

export const hrTemplateCreateSchema = z.object({
  name: nonempty("Name required"),
  content: nonempty("Content required"),
  type: z.string().optional(),
  subject: optionalString,
  variables: optionalString,
});

export const hrTemplateUpdateSchema = z.object({
  name: z.string().trim().min(1).optional(),
  content: z.string().trim().min(1).optional(),
  type: z.string().optional(),
  subject: optionalString,
  variables: optionalString,
});

export const alertCreateSchema = z.object({
  type: nonempty("Type required"),
  title: nonempty("Title required"),
  message: nonempty("Message required"),
  targetRole: z.string().optional(),
  targetDepartmentId: z.string().min(1).optional().nullable(),
  venue: z.string().trim().max(120).optional().nullable(),
  scheduledAt: dateLike,
});

export const notificationPrefsSchema = z.object({
  emailEnabled: z.boolean().optional(),
  birthday: z.boolean().optional(),
  anniversary: z.boolean().optional(),
  leaveBalance: z.boolean().optional(),
  documentExpiry: z.boolean().optional(),
  payroll: z.boolean().optional(),
});

const hexColor = z
  .string()
  .regex(/^#([0-9A-Fa-f]{6})$/, "Use a hex color like #2563EB");

export const settingsCompanySchema = z.object({
  companyId: idString,
  name: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  currency: z.string().optional(),
  workingHours: z.coerce.number().positive().optional(),
  timezone: z.string().optional(),
  industry: z.string().optional(),
  city: z.string().optional(),
  logo: optionalString,
  primaryColor: hexColor.optional(),
  secondaryColor: hexColor.optional(),
  letterheadHeaderUrl: optionalString,
  letterheadFooterUrl: optionalString,
  useCustomLetterhead: z.boolean().optional(),
});

export const departmentCreateSchema = z.object({
  name: nonempty("Name required"),
  code: nonempty("Code required"),
  description: optionalString,
});

export const positionCreateSchema = z.object({
  title: nonempty("Title required"),
  code: nonempty("Code required"),
  departmentId: idString,
  level: z.string().optional(),
  minSalary: z.coerce.number().nonnegative().optional().nullable(),
  maxSalary: z.coerce.number().nonnegative().optional().nullable(),
});

export const leaveTypeCreateSchema = z.object({
  name: nonempty("Name required"),
  description: optionalString,
  daysAllowed: z.coerce.number().int().positive().optional(),
  isPaid: z.boolean().optional(),
});

export const exportQuerySchema = z.object({
  module: nonempty("module is required"),
  from: z.string().optional(),
  to: z.string().optional(),
  month: z.string().optional(),
  year: z.string().optional(),
  employeeId: z.string().optional(),
});

/** Canonical buckets + client aliases used by EmployeeForm / receipts. */
export const uploadTypeSchema = z.enum([
  "avatars",
  "avatar",
  "cnic",
  "cnic_front",
  "cnic_back",
  "documents",
  "document",
  "resume",
  "receipts",
  "payslip-template",
  "letterhead",
  "letterheads",
]);

export function zodFieldErrors(err: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.length ? issue.path.join(".") : "_root";
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}
