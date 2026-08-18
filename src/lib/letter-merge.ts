/** Merge {{placeholders}} used in company letter templates. */
export function mergeLetterTemplate(
  template: string,
  vars: Record<string, string>
): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replace(new RegExp(`\\{\\{${key}\\}\\}`, "g"), value ?? "");
  }
  return out;
}

export function employeeMergeVars(input: {
  firstName: string;
  lastName: string;
  empCode: string;
  email: string;
  phone?: string | null;
  nationalId?: string | null;
  basicSalary: number;
  joiningDate?: string | Date | null;
  bankName?: string | null;
  bankAccount?: string | null;
  department: { name: string };
  position: { title: string };
  companyName: string;
  companyEmail?: string | null;
  companyPhone?: string | null;
  companyAddress?: string | null;
  today: string;
}): Record<string, string> {
  const fullName = `${input.firstName} ${input.lastName}`;
  const joining =
    input.joiningDate
      ? new Date(input.joiningDate).toLocaleDateString("en-PK", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : "—";
  return {
    name: fullName,
    first_name: input.firstName,
    last_name: input.lastName,
    firstName: input.firstName,
    lastName: input.lastName,
    designation: input.position.title,
    department: input.department.name,
    emp_code: input.empCode,
    empCode: input.empCode,
    salary: `PKR ${input.basicSalary.toLocaleString("en-PK")}`,
    cnic: input.nationalId ?? "",
    joining_date: joining,
    email: input.email,
    phone: input.phone ?? "",
    bank_name: input.bankName ?? "",
    bank_account: input.bankAccount ?? "",
    date: input.today,
    company: input.companyName,
    company_email: input.companyEmail ?? "",
    company_phone: input.companyPhone ?? "",
    company_address: input.companyAddress ?? "",
  };
}
