import { z } from "zod";

/** Small schemas used by client forms — keep out of the big validators.ts graph. */

const nonempty = (msg: string) => z.string().trim().min(1, msg);
const optionalString = z.string().trim().optional().nullable();
const idString = nonempty("ID is required");
const dateLike = z.union([z.string().min(1, "Date is required"), z.date()]);
const positiveMoney = z.coerce.number().finite().nonnegative("Amount must be ≥ 0");

export const changePasswordSchema = z.object({
  currentPassword: nonempty("Current password required"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .regex(/[A-Za-z]/, "Password must include a letter")
    .regex(/[0-9]/, "Password must include a number"),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Valid email required")
    .transform((e) => e.toLowerCase()),
});

export const resetPasswordSchema = z.object({
  token: nonempty("Reset token required"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .regex(/[A-Za-z]/, "Password must include a letter")
    .regex(/[0-9]/, "Password must include a number"),
});

export const leaveCreateSchema = z
  .object({
    employeeId: z.string().trim().optional().nullable(),
    leaveTypeId: nonempty("Please select a leave type"),
    fromDate: dateLike,
    toDate: dateLike,
    reason: nonempty("Reason is required").max(
      2000,
      "Reason must be at most 2000 characters"
    ),
  })
  .superRefine((val, ctx) => {
    const from = new Date(val.fromDate as string | Date);
    const to = new Date(val.toDate as string | Date);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      ctx.addIssue({ code: "custom", message: "Invalid dates", path: ["fromDate"] });
      return;
    }
    if (to < from) {
      ctx.addIssue({
        code: "custom",
        message: "End date must be on or after start date",
        path: ["toDate"],
      });
    }
  });

export const expenseCreateSchema = z.object({
  employeeId: z.string().trim().optional().nullable(),
  title: nonempty("Title required"),
  amount: positiveMoney.refine((n) => n > 0, "Amount must be greater than 0"),
  category: z.string().optional(),
  currency: z.string().optional(),
  expenseDate: optionalString,
  description: optionalString,
  receipt: optionalString,
});

export function zodErrorMessage(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Validation failed";
}
