export type LetterEmployee = {
  id: string; firstName: string; lastName: string; empCode: string;
  email: string; phone: string | null; basicSalary: number;
  joiningDate: string | Date; nationalId: string | null;
  bankName: string | null; bankAccount: string | null;
  address: string | null; city: string | null;
  employmentType: string; confirmationDate: string | Date | null;
  department: { name: string }; position: { title: string };
};

export type ExtraField = { key: string; label: string; type?: string; placeholder?: string };

function fmtDate(d: string | Date | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-PK", { year: "numeric", month: "long", day: "numeric" });
}

function money(n: number) {
  return `PKR ${n.toLocaleString("en-PK")}`;
}

function headers(emp: LetterEmployee, today: string) {
  const fullName = `${emp.firstName} ${emp.lastName}`;
  const joining = fmtDate(emp.joiningDate);
  const toEmp = `Date: ${today}\n\nTo,\n${fullName}\n${emp.position.title}, ${emp.department.name}\nEmployee Code: ${emp.empCode}\n\n`;
  const toWhom = `Date: ${today}\n\nTo Whom It May Concern,\n\n`;
  return { fullName, joining, toEmp, toWhom };
}

function warningBody(
  level: string,
  emp: LetterEmployee,
  extra: Record<string, string>,
  companyName: string,
  today: string,
) {
  const { fullName, toEmp } = headers(emp, today);
  return `${toEmp}Subject: ${level} — ${extra.issue || "[Issue / Violation]"}\n\nDear ${emp.firstName},\n\nThis ${level.toLowerCase()} is issued to you regarding the following matter:\n\n• Nature of Issue / Violation: ${extra.issue || "[Issue]"}\n• Incident Date: ${extra.incidentDate || "[Date]"}\n• Location / Department: ${extra.location || emp.department.name}\n• Details: ${extra.description || "[Detailed description of the incident / misconduct]"}\n• Policy Violated: ${extra.policy || "Company Code of Conduct / HR Policy"}\n\nThis conduct is unacceptable and in violation of company policies. You are hereby directed to:\n1. Immediately refrain from such behavior.\n2. Comply with all company rules and regulations.\n3. Improve conduct / performance as applicable.\n\n${level.includes("Final")
    ? "This is your FINAL WARNING. Any further misconduct or recurrence will result in termination of employment without further notice."
    : level.includes("Second")
      ? "This is your SECOND WARNING. A further recurrence may result in a final warning or termination of employment."
      : "This is your FIRST WARNING. Recurrence of similar conduct may result in a second warning, final warning, or termination of employment."
  }\n\nPlease acknowledge receipt of this letter by signing the attached copy and returning it to the HR Department within ${extra.ackDays || "2 working days"}.\n\nEmployee: ${fullName} (${emp.empCode})\n\nHR Department\n${companyName}`;
}

export function generateTemplate(
  type: string,
  emp: LetterEmployee,
  extra: Record<string, string>,
  today: string,
  companyName: string,
): string {
  const { fullName, joining, toEmp, toWhom } = headers(emp, today);
  const cnic = extra.cnic || emp.nationalId || "[CNIC No.]";

  switch (type) {
    case "OFFER":
      return `${toEmp}Subject: Offer of Employment — ${emp.position.title}\n\nDear ${emp.firstName},\n\nWe are pleased to offer you the position of ${emp.position.title} in our ${emp.department.name} department, effective ${extra.startDate || "[Start Date]"}.\n\nCompensation & Terms:\n• Basic Salary: ${money(emp.basicSalary)} per month\n• Employment Type: ${emp.employmentType.replace(/_/g, " ")}\n• Probation Period: ${extra.probation || "3 months"}\n• Working Hours: ${extra.hours || "9:00 AM – 6:00 PM (Monday–Friday)"}\n• Work Location: ${extra.location || emp.city || "[Location]"}\n\nPlease confirm your acceptance of this offer by ${extra.deadline || "[Deadline]"} by signing and returning a copy of this letter.\n\nWe look forward to welcoming you to ${companyName}.\n\nWarm regards,\nHuman Resources\n${companyName}`;

    case "APPOINTMENT":
      return `${toEmp}Subject: Appointment Letter\n\nDear ${emp.firstName},\n\nWe are pleased to appoint you as ${emp.position.title} in the ${emp.department.name} department of ${companyName}, effective ${joining}.\n\nAppointment Details:\n• Employee Code: ${emp.empCode}\n• Designation: ${emp.position.title}\n• Department: ${emp.department.name}\n• Basic Salary: ${money(emp.basicSalary)} per month\n• Employment Type: ${emp.employmentType.replace(/_/g, " ")}\n• Probation Period: ${extra.probation || "3 months"}\n• Working Hours: ${extra.hours || "9:00 AM – 6:00 PM (Monday–Friday)"}\n• Reporting To: ${extra.reportingTo || "[Manager / HOD]"}\n\nYou are required to comply with all company policies, rules, and regulations.\n\nSincerely,\nHuman Resources\n${companyName}`;

    case "CONFIRMATION":
      return `${toEmp}Subject: Confirmation of Employment\n\nDear ${emp.firstName},\n\nWe are pleased to confirm your employment as ${emp.position.title} in the ${emp.department.name} department with effect from ${extra.effectiveDate || fmtDate(emp.confirmationDate) || "[Effective Date]"}, upon successful completion of your probation period.\n\nConfirmation Details:\n• Employee Code: ${emp.empCode}\n• Designation: ${emp.position.title}\n• Confirmed Salary: ${extra.newSalary ? money(Number(extra.newSalary)) : money(emp.basicSalary)} per month\n• Employment Status: Permanent / Confirmed\n\nWe appreciate your contributions and look forward to your continued dedication.\n\nBest regards,\nHuman Resources\n${companyName}`;

    case "PROBATION_EXT":
      return `${toEmp}Subject: Extension of Probation Period\n\nDear ${emp.firstName},\n\nThis is to inform you that your probation period as ${emp.position.title} is being extended.\n\n• Original Probation End: ${extra.originalEnd || "[Original End Date]"}\n• Extended Until: ${extra.newEnd || "[New End Date]"}\n• Reason: ${extra.reason || "[Reason for extension]"}\n\nDuring the extended period, your performance will be reviewed. Confirmation of employment will be subject to satisfactory performance.\n\nAll other terms of employment remain unchanged.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "PROMOTION":
      return `${toEmp}Subject: Promotion Letter\n\nDear ${emp.firstName},\n\nBased on your outstanding performance and contributions, we are pleased to promote you.\n\nPromotion Details:\n• Previous Designation: ${emp.position.title}\n• New Designation: ${extra.newTitle || "[New Title]"}\n• Department: ${extra.newDept || emp.department.name}\n• Effective Date: ${extra.effectiveDate || "[Effective Date]"}\n• Revised Salary: ${extra.newSalary ? money(Number(extra.newSalary)) : "[New Salary]"} per month\n\nCongratulations on this well-deserved achievement.\n\nBest regards,\nHuman Resources\n${companyName}`;

    case "DEMOTION":
      return `${toEmp}Subject: Demotion / Change of Grade Letter\n\nDear ${emp.firstName},\n\nThis is to inform you of a change in your designation / grade as follows:\n\n• Previous Designation: ${emp.position.title}\n• New Designation: ${extra.newTitle || "[New Title]"}\n• Department: ${extra.newDept || emp.department.name}\n• Effective Date: ${extra.effectiveDate || "[Effective Date]"}\n• Revised Salary: ${extra.newSalary ? money(Number(extra.newSalary)) : "[Revised Salary]"} per month\n• Reason: ${extra.reason || "[Reason]"}\n\nYou are expected to continue performing your duties diligently in the new role.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "INCREMENT":
      return `${toEmp}Subject: Salary Increment Letter\n\nDear ${emp.firstName},\n\nWe are pleased to inform you of a salary revision in recognition of your contributions to ${companyName}.\n\nIncrement Details:\n• Employee: ${fullName} (${emp.empCode})\n• Designation: ${emp.position.title}\n• Current Basic Salary: ${money(emp.basicSalary)}\n• Revised Basic Salary: ${extra.newSalary ? money(Number(extra.newSalary)) : "[New Salary]"}\n• Increment Amount: ${extra.incrementAmount ? money(Number(extra.incrementAmount)) : (extra.newSalary ? money(Number(extra.newSalary) - emp.basicSalary) : "[Amount]")}\n• Effective From: ${extra.effectiveDate || "[Effective Date]"}\n\nWe trust you will continue to excel.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "TRANSFER":
      return `${toEmp}Subject: Transfer Letter\n\nDear ${emp.firstName},\n\nYou are hereby informed that you have been transferred as follows:\n\n• From Department: ${emp.department.name}\n• To Department: ${extra.newDept || "[New Department]"}\n• New Location: ${extra.newLocation || "[New Location]"}\n• Effective Date: ${extra.effectiveDate || "[Effective Date]"}\n• Designation: ${extra.newTitle || emp.position.title}\n• Salary: Remains unchanged unless separately notified\n\nPlease report to your new department head on the effective date and complete handover formalities.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "DEPUTATION":
      return `${toEmp}Subject: Deputation / Temporary Posting Letter\n\nDear ${emp.firstName},\n\nYou are hereby deputed / posted as follows:\n\n• Current Department: ${emp.department.name}\n• Deputed To: ${extra.newDept || "[Department / Project / Client Site]"}\n• Location: ${extra.newLocation || "[Location]"}\n• Period: From ${extra.startDate || "[Start]"} to ${extra.endDate || "[End]"}\n• Purpose: ${extra.purpose || "[Purpose of deputation]"}\n\nDuring deputation, you will continue to be an employee of ${companyName}. All company policies apply.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "CONTRACT_EXT":
      return `${toEmp}Subject: Contract Extension Letter\n\nDear ${emp.firstName},\n\nWe are pleased to extend your employment contract with ${companyName}.\n\n• Current Contract End: ${extra.currentEnd || "[Current End Date]"}\n• Extended Until: ${extra.newEnd || "[New End Date]"}\n• Designation: ${emp.position.title}\n• Salary: ${extra.newSalary ? money(Number(extra.newSalary)) : money(emp.basicSalary)} per month\n\nAll other terms and conditions remain unchanged. Please sign and return a copy as acknowledgment.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "DESIGNATION":
      return `${toEmp}Subject: Change of Designation Letter\n\nDear ${emp.firstName},\n\nThis is to inform you that your designation has been changed as follows:\n\n• Previous Designation: ${emp.position.title}\n• New Designation: ${extra.newTitle || "[New Title]"}\n• Department: ${extra.newDept || emp.department.name}\n• Effective Date: ${extra.effectiveDate || "[Effective Date]"}\n• Salary: ${extra.newSalary ? money(Number(extra.newSalary)) + " per month" : "Unchanged"}\n\nPlease update your records and email signature accordingly.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "REJOINING":
      return `${toEmp}Subject: Rejoining Letter\n\nDear ${emp.firstName},\n\nWe are pleased to confirm your rejoining ${companyName} as ${extra.newTitle || emp.position.title} in the ${extra.newDept || emp.department.name} department, effective ${extra.effectiveDate || "[Rejoining Date]"}.\n\n• Employee Code: ${emp.empCode}\n• Designation: ${extra.newTitle || emp.position.title}\n• Salary: ${extra.newSalary ? money(Number(extra.newSalary)) : money(emp.basicSalary)} per month\n• Previous Separation Date: ${extra.lastDay || "[Previous Last Day]"}\n\nWelcome back. We look forward to your continued contributions.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "BONUS":
      return `${toEmp}Subject: Bonus / Incentive Award Letter\n\nDear ${emp.firstName},\n\nIn recognition of your performance during ${extra.period || "[Period]"}, we are pleased to award you a bonus.\n\n• Bonus Amount: ${extra.bonusAmount ? money(Number(extra.bonusAmount)) : "[Bonus Amount]"}\n• Period: ${extra.period || "[Period]"}\n• Payment Date: ${extra.paymentDate || "[Payment Date]"}\n\nThank you for your dedication.\n\nBest regards,\nHuman Resources\n${companyName}`;

    case "APPRECIATION":
      return `${toEmp}Subject: Letter of Appreciation\n\nDear ${emp.firstName},\n\nOn behalf of ${companyName}, we extend our sincere appreciation for ${extra.reason || "your outstanding contribution and dedication"}.\n\n${extra.details || "Your commitment, professionalism, and positive attitude have been exemplary and are highly valued by the organization."}\n\nPlease accept this letter as a token of our gratitude.\n\nWarm regards,\nHuman Resources\n${companyName}`;

    case "APPRAISAL":
      return `${toEmp}Subject: Performance Appraisal Letter — ${extra.period || "[Period]"}\n\nDear ${emp.firstName},\n\nThis letter confirms the outcome of your performance appraisal for ${extra.period || "[Period]"}.\n\n• Overall Rating: ${extra.rating || "[Rating]"}\n• Overall Score: ${extra.score || "[Score]"}\n• Key Strengths: ${extra.strengths || "[Strengths]"}\n• Areas for Improvement: ${extra.improvements || "[Areas]"}\n\n${extra.remarks || "We encourage you to continue building on your strengths."}\n\nRegards,\nHuman Resources\n${companyName}`;

    case "SHIFT_CHANGE":
      return `${toEmp}Subject: Shift / Timing Change Letter\n\nDear ${emp.firstName},\n\nYour work shift / timing has been changed as follows:\n\n• Previous Shift: ${extra.oldShift || "[Previous Shift]"}\n• New Shift: ${extra.newShift || "[New Shift]"}\n• Effective Date: ${extra.effectiveDate || "[Effective Date]"}\n• Reason: ${extra.reason || "Operational requirements"}\n\nPlease report as per the new schedule. Contact your supervisor for any clarification.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "WFH":
      return `${toEmp}Subject: Work From Home Approval Letter\n\nDear ${emp.firstName},\n\nYour request for work-from-home arrangement has been ${extra.status || "approved"} as follows:\n\n• Period: From ${extra.startDate || "[Start]"} to ${extra.endDate || "[End]"}\n• Days / Frequency: ${extra.frequency || "[e.g. Mon–Wed / Full period]"}\n• Reason: ${extra.reason || "[Reason]"}\n\nYou are expected to remain available during working hours, attend meetings as required, and maintain productivity standards.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "LEAVE_LETTER":
      return `${toEmp}Subject: Leave ${extra.status || "Approval"} Letter\n\nDear ${emp.firstName},\n\nYour leave application has been ${extra.status || "approved"} as follows:\n\n• Leave Type: ${extra.leaveType || "[Annual / Sick / Casual / Unpaid]"}\n• From: ${extra.startDate || "[From Date]"}\n• To: ${extra.endDate || "[To Date]"}\n• Total Days: ${extra.days || "[Days]"}\n• Reason: ${extra.reason || "[Reason]"}\n\n${(extra.status || "approved").toLowerCase().includes("reject")
        ? "Please contact HR if you need further clarification."
        : "Please ensure proper handover of duties before proceeding on leave. Report back on duty on the next working day after leave ends."
      }\n\nRegards,\nHuman Resources\n${companyName}`;

    case "MATERNITY":
      return `${toEmp}Subject: ${extra.leaveType || "Maternity"} Leave Letter\n\nDear ${emp.firstName},\n\nYour ${extra.leaveType || "maternity"} leave has been approved as follows:\n\n• Leave Type: ${extra.leaveType || "Maternity Leave"}\n• From: ${extra.startDate || "[Start Date]"}\n• To: ${extra.endDate || "[End Date]"}\n• Total Days: ${extra.days || "[Days as per policy / law]"}\n\nYou are entitled to benefits as per company policy and applicable labour laws. Please keep HR informed of any changes and confirm your expected return date.\n\nWe wish you and your family good health.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "SALARY_HOLD":
      return `${toEmp}Subject: Salary Hold Letter\n\nDear ${emp.firstName},\n\nThis is to inform you that your salary for the period ${extra.period || "[Period]"} is being held due to the following reason:\n\n• Reason: ${extra.reason || "[Reason for hold]"}\n• Amount Held: ${extra.amount ? money(Number(extra.amount)) : "Full salary / as applicable"}\n• Effective: ${extra.effectiveDate || today}\n\nThe held amount will be released upon resolution of the above matter / completion of required formalities. Please contact HR / Finance for clarification.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "SALARY_RELEASE":
      return `${toEmp}Subject: Salary Release Letter\n\nDear ${emp.firstName},\n\nThis is to inform you that your previously held salary has been released.\n\n• Period: ${extra.period || "[Period]"}\n• Amount Released: ${extra.amount ? money(Number(extra.amount)) : "[Amount]"}\n• Payment Date: ${extra.paymentDate || "[Payment Date]"}\n• Mode: ${extra.mode || "Bank transfer / as per payroll"}\n\nRegards,\nHuman Resources\n${companyName}`;

    case "ASSET_ALLOC":
      return `${toEmp}Subject: Asset Allocation / Issuance Letter\n\nDear ${emp.firstName},\n\nThe following company asset(s) have been allocated to you:\n\n• Asset Type: ${extra.assetType || "[Laptop / Mobile / Vehicle / ID Card / etc.]"}\n• Description / Model: ${extra.assetDesc || "[Description]"}\n• Serial / Asset Tag: ${extra.serialNo || "[Serial No.]"}\n• Issue Date: ${extra.issueDate || today}\n• Condition: ${extra.condition || "Good / New"}\n\nYou are responsible for the safe custody and proper use of the asset. It must be returned in good condition upon exit or on demand. Loss or damage may result in recovery as per company policy.\n\nPlease acknowledge receipt by signing below.\n\nRegards,\nHuman Resources / Admin\n${companyName}`;

    case "HANDOVER":
      return `${toEmp}Subject: Handing Over / Taking Over Charge Letter\n\nDear ${emp.firstName},\n\nThis letter confirms the handing over / taking over of charge as follows:\n\n• Charge / Role: ${extra.charge || emp.position.title}\n• Handed Over By: ${extra.fromPerson || "[Outgoing person]"}\n• Taken Over By: ${extra.toPerson || fullName}\n• Effective Date: ${extra.effectiveDate || today}\n• Items / Responsibilities: ${extra.items || "[List of duties, documents, assets, access, pending work]"}\n\nBoth parties confirm that charge has been transferred satisfactorily.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "POLICY_ACK":
      return `${toEmp}Subject: Policy / Document Acknowledgement\n\nDear ${emp.firstName},\n\nThis confirms that you have received, read, and understood the following company policy / document:\n\n• Document: ${extra.policyName || "[Policy / NDA / Code of Conduct / Employee Handbook]"}\n• Version / Date: ${extra.version || today}\n\nBy acknowledging this letter, you agree to comply with all terms stated therein. Violation may result in disciplinary action.\n\nEmployee Acknowledgement:\nName: ${fullName}\nCode: ${emp.empCode}\nDate: ${today}\nSignature: ____________________\n\nHuman Resources\n${companyName}`;

    case "SALARY_CERT": {
      const allowances = Number(extra.allowances || 0);
      const gross = emp.basicSalary + allowances;
      return `${toWhom}Subject: Salary Certificate\n\nThis is to certify that ${fullName}, holding CNIC No. ${cnic}, Employee Code ${emp.empCode}, is a permanent / regular employee of ${companyName}.\n\nEmployment Details:\n• Designation: ${emp.position.title}\n• Department: ${emp.department.name}\n• Date of Joining: ${joining}\n• Employment Type: ${emp.employmentType.replace(/_/g, " ")}\n\nSalary Details (Monthly):\n• Basic Salary: ${money(emp.basicSalary)}\n${allowances > 0 ? `• Allowances: ${money(allowances)}\n• Gross Salary: ${money(gross)}\n` : ""}\nThis certificate is issued upon the request of the employee for ${extra.purpose || "official purposes"} and is valid as of the date of issue.\n\nSincerely,\nHuman Resources\n${companyName}`;
    }

    case "BANK_SALARY": {
      const allowances = Number(extra.allowances || 0);
      const gross = emp.basicSalary + allowances;
      return `${toWhom}Subject: Salary Certificate for Banking / Loan Purposes\n\nThis is to certify that ${fullName}, CNIC No. ${cnic}, Employee Code ${emp.empCode}, is employed with ${companyName} as ${emp.position.title} in the ${emp.department.name} department since ${joining}.\n\nSalary Particulars:\n• Basic Salary: ${money(emp.basicSalary)}\n${allowances > 0 ? `• Allowances: ${money(allowances)}\n• Gross Monthly Salary: ${money(gross)}\n` : `• Gross Monthly Salary: ${money(emp.basicSalary)}\n`}• Bank Name: ${extra.bankName || emp.bankName || "[Bank Name]"}\n• Account Number: ${extra.bankAccount || emp.bankAccount || "[Account Number]"}\n\nThis certificate is issued at the request of the employee for submission to ${extra.bankName || "the bank / financial institution"} for ${extra.purpose || "loan / banking purposes"}.\n\nSincerely,\nAuthorized Signatory\nHuman Resources\n${companyName}`;
    }

    case "INCOME_CERT": {
      const annual = Number(extra.annualIncome || emp.basicSalary * 12);
      return `${toWhom}Subject: Income Certificate\n\nThis is to certify that ${fullName}, CNIC No. ${cnic}, Employee Code ${emp.empCode}, is employed with ${companyName} as ${emp.position.title}.\n\n• Date of Joining: ${joining}\n• Monthly Basic Salary: ${money(emp.basicSalary)}\n• Annual Income (approx.): ${money(annual)}\n• Period Covered: ${extra.period || "Current financial year"}\n\nThis certificate is issued for ${extra.purpose || "official / tax / visa purposes"}.\n\nSincerely,\nHuman Resources\n${companyName}`;
    }

    case "EMPLOYMENT_CERT":
      return `${toWhom}Subject: Employment Certificate\n\nThis is to certify that ${fullName}, CNIC No. ${cnic}, Employee Code ${emp.empCode}, is currently employed with ${companyName} as ${emp.position.title} in the ${emp.department.name} department.\n\n• Date of Joining: ${joining}\n• Employment Type: ${emp.employmentType.replace(/_/g, " ")}\n• Status: Active / Currently Employed\n\nThis certificate is issued upon request for ${extra.purpose || "official purposes"}.\n\nSincerely,\nHuman Resources\n${companyName}`;

    case "EXPERIENCE":
      return `${toWhom}Subject: Experience Certificate\n\nThis is to certify that ${fullName}, CNIC No. ${cnic}, Employee Code ${emp.empCode}, was employed with ${companyName} as ${emp.position.title} in the ${emp.department.name} department from ${joining} to ${extra.lastDay || "[Last Working Day]"}.\n\nDuring the period of employment, ${emp.firstName} performed duties with professionalism, dedication, and integrity. ${extra.remarks || "We found the employee to be hardworking, sincere, and a valuable member of the team."}\n\nWe wish ${emp.firstName} all the best in future endeavors.\n\nSincerely,\nHuman Resources\n${companyName}`;

    case "BONAFIDE":
      return `${toWhom}Subject: Bonafide Certificate\n\nThis is to certify that ${fullName}, CNIC No. ${cnic}, Employee Code ${emp.empCode}, is a bonafide employee of ${companyName}, currently serving as ${emp.position.title} in the ${emp.department.name} department since ${joining}.\n\nResidential Address: ${extra.address || emp.address || emp.city || "[Address]"}\n\nThis certificate is issued upon request for ${extra.purpose || "official purposes"}.\n\nSincerely,\nHuman Resources\n${companyName}`;

    case "NOC":
      return `${toWhom}Subject: No Objection Certificate (NOC)\n\nThis is to certify that ${fullName}, CNIC No. ${cnic}, Employee Code ${emp.empCode}, is employed with ${companyName} as ${emp.position.title} since ${joining}.\n\nThe management of ${companyName} has no objection to ${emp.firstName} ${extra.purpose || "proceeding with the stated purpose"}.\n\nThis NOC is valid for ${extra.validity || "30 days"} from the date of issue.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "ACHIEVEMENT":
      return `${toWhom}Subject: Certificate of Achievement\n\nThis is to certify that ${fullName}, Employee Code ${emp.empCode}, serving as ${emp.position.title} in the ${emp.department.name} department, has been awarded this Certificate of Achievement for:\n\n${extra.achievement || "[Describe the achievement]"}\n\nPeriod / Event: ${extra.period || "[Period / Event]"}\nDate of Award: ${extra.awardDate || today}\n\n${extra.remarks || "This recognition is given in appreciation of outstanding performance and contribution to the organization."}\n\nSincerely,\nHuman Resources\n${companyName}`;

    case "TRAINING_CERT":
      return `${toWhom}Subject: Training Completion Certificate\n\nThis is to certify that ${fullName}, Employee Code ${emp.empCode}, ${emp.position.title}, has successfully completed:\n\n• Course / Training: ${extra.courseName || "[Course Name]"}\n• Duration: ${extra.duration || "[Duration]"}\n• From: ${extra.startDate || "[Start]"} To: ${extra.endDate || "[End]"}\n• Mode: ${extra.mode || "In-person / Online"}\n• Instructor / Provider: ${extra.instructor || "[Instructor]"}\n• Score / Grade: ${extra.score || "Successfully Completed"}\n\nSincerely,\nHuman Resources\n${companyName}`;

    case "INTERNSHIP":
      return `${toEmp}Subject: ${extra.mode === "completion" ? "Internship Completion Certificate" : "Internship Offer Letter"}\n\nDear ${emp.firstName},\n\n${extra.mode === "completion"
        ? `This certifies that ${fullName} has successfully completed an internship as ${emp.position.title} in the ${emp.department.name} department from ${extra.startDate || "[Start]"} to ${extra.lastDay || "[End]"}.\n\n${emp.firstName} showed dedication and a strong learning attitude throughout the internship.`
        : `We are pleased to offer you an internship as ${emp.position.title} in the ${emp.department.name} department.\n\n• Start Date: ${extra.startDate || "[Start Date]"}\n• End Date: ${extra.lastDay || "[End Date]"}\n• Stipend: ${extra.stipend ? money(Number(extra.stipend)) : "[Stipend]"} per month`
      }\n\nBest regards,\nHuman Resources\n${companyName}`;

    case "CLEARANCE":
      return `${toWhom}Subject: Clearance Certificate\n\nThis is to certify that ${fullName}, Employee Code ${emp.empCode}, formerly employed as ${emp.position.title}, has completed all exit formalities and clearance procedures as of ${extra.lastDay || "[Last Working Day]"}.\n\n• Department Clearance: ${extra.deptClearance || "Completed"}\n• IT / Assets Clearance: ${extra.itClearance || "Completed"}\n• Finance / Accounts: ${extra.financeClearance || "Completed"}\n• HR Clearance: Completed\n\nThere are no outstanding dues or liabilities against the employee as of the date of this certificate.\n\nSincerely,\nHuman Resources\n${companyName}`;

    case "REFERENCE":
      return `${toWhom}Subject: Reference / Character Certificate\n\nThis is to certify that ${fullName}, CNIC No. ${cnic}, Employee Code ${emp.empCode}, ${extra.lastDay ? "was employed" : "is employed"} with ${companyName} as ${emp.position.title} ${extra.lastDay ? `from ${joining} to ${extra.lastDay}` : `since ${joining}`}.\n\nDuring association with our organization, ${emp.firstName} has been found to be ${extra.character || "honest, hardworking, sincere, and of good moral character"}.\n\n${extra.remarks || "We have no hesitation in recommending the employee for any suitable opportunity."}\n\nSincerely,\nHuman Resources\n${companyName}`;

    case "GRATUITY":
      return `${toWhom}Subject: Gratuity Certificate\n\nThis is to certify that ${fullName}, CNIC No. ${cnic}, Employee Code ${emp.empCode}, was employed with ${companyName} as ${emp.position.title} from ${joining} to ${extra.lastDay || "[Last Working Day]"}.\n\n• Years of Service: ${extra.years || "[Years]"}\n• Gratuity Amount: ${extra.amount ? money(Number(extra.amount)) : "[Amount]"}\n• Payment Date: ${extra.paymentDate || "[Payment Date]"}\n• Payment Mode: ${extra.mode || "Bank transfer"}\n\nThis certificate is issued as proof of gratuity payment as per company policy / applicable law.\n\nSincerely,\nHuman Resources\n${companyName}`;

    case "WARNING":
      return warningBody("First Warning Letter", emp, extra, companyName, today);

    case "WARNING_2":
      return warningBody("Second Warning Letter", emp, extra, companyName, today);

    case "FINAL_WARNING":
      return warningBody("Final Warning Letter", emp, extra, companyName, today);

    case "SHOW_CAUSE":
      return `${toEmp}Subject: Show Cause Notice\n\nDear ${emp.firstName},\n\nYour attention is drawn to the following incident / allegation:\n\n• Date of Incident: ${extra.incidentDate || "[Date]"}\n• Allegation: ${extra.issue || "[State the allegation]"}\n• Details: ${extra.description || "[Detailed description]"}\n• Policy / Rule Violated: ${extra.policy || "Company Code of Conduct"}\n\nYou are hereby required to submit a written explanation within ${extra.deadline || "3 working days"} of receiving this notice, explaining why disciplinary action should not be taken against you.\n\nYour reply should be addressed to the HR Department. Failure to respond within the stipulated time will be treated as acceptance of the allegation and may result in disciplinary action without further notice.\n\nHR Department\n${companyName}`;

    case "CHARGE_SHEET":
      return `${toEmp}Subject: Charge Sheet / Statement of Charges\n\nDear ${emp.firstName},\n\nThe following charges are hereby framed against you:\n\nCharge(s):\n${extra.charges || "1. [Charge 1]\n2. [Charge 2]"}\n\n• Date(s) of Incident: ${extra.incidentDate || "[Date]"}\n• Particulars: ${extra.description || "[Full particulars of misconduct]"}\n• Witnesses / Evidence: ${extra.evidence || "[If any]"}\n\nYou are required to:\n1. Submit a written reply to these charges within ${extra.deadline || "7 working days"}.\n2. Appear for a personal hearing on ${extra.hearingDate || "[Hearing Date]"} at ${extra.hearingTime || "[Time]"} if required.\n\nAn inquiry officer may be appointed. You may present your defence and evidence. Failure to respond may result in ex-parte proceedings.\n\nHR Department\n${companyName}`;

    case "SUSPENSION":
      return `${toEmp}Subject: Suspension from Duties\n\nDear ${emp.firstName},\n\nYou are hereby suspended from duties with effect from ${extra.effectiveDate || today} pending inquiry / investigation into the following matter:\n\n• Reason: ${extra.reason || "[Reason for suspension]"}\n• Period: ${extra.period || "Until further notice / pending inquiry"}\n• Salary During Suspension: ${extra.salaryStatus || "As per company policy (full / half / withheld)"}\n\nDuring suspension you shall:\n1. Not attend office or perform official duties unless called.\n2. Not contact clients / colleagues regarding official matters without permission.\n3. Remain available for inquiry proceedings.\n4. Return company assets if directed.\n\nThis suspension does not constitute a finding of guilt. Further action will follow the inquiry outcome.\n\nHR Department\n${companyName}`;

    case "ABSENTEEISM":
      return `${toEmp}Subject: Unauthorized Absence / Absenteeism Letter\n\nDear ${emp.firstName},\n\nIt has been observed that you remained absent from duty without prior approval / intimation as follows:\n\n• Absence Period: From ${extra.startDate || "[From]"} to ${extra.endDate || "[To]"}\n• Total Days Absent: ${extra.days || "[Days]"}\n• Previous Warnings (if any): ${extra.previousWarnings || "None / as on record"}\n\nUnauthorized absence is a serious misconduct under company policy. You are directed to:\n1. Report for duty immediately / by ${extra.reportBy || "[Date]"}.\n2. Submit a written explanation for your absence within ${extra.deadline || "2 working days"}.\n\nFailure to report or respond may result in disciplinary action including termination of employment and treatment of absence as abandonment of service.\n\nHR Department\n${companyName}`;

    case "PIP":
      return `${toEmp}Subject: Performance Improvement Plan (PIP)\n\nDear ${emp.firstName},\n\nFollowing review of your performance, you are being placed on a Performance Improvement Plan.\n\nPIP Details:\n• Start Date: ${extra.startDate || "[Start Date]"}\n• End Date / Review Date: ${extra.endDate || "[End Date]"}\n• Duration: ${extra.duration || "30 / 60 / 90 days"}\n• Areas of Concern: ${extra.areas || "[List performance gaps]"}\n• Expected Improvements: ${extra.expectations || "[Clear measurable expectations]"}\n• Support / Training: ${extra.support || "[Coaching / training provided]"}\n• Review Frequency: ${extra.reviewFreq || "Weekly / Bi-weekly"}\n• Reviewer: ${extra.reviewer || "[Manager name]"}\n\nSuccessful completion of the PIP is required for continued employment in the current role. Failure to meet expectations may result in further action including demotion, role change, or termination.\n\nPlease acknowledge receipt and commitment to this plan.\n\nHR Department\n${companyName}`;

    case "MEMORANDUM":
      return `Date: ${today}\n\nMEMORANDUM / CIRCULAR\n\nTo: ${fullName} (${emp.empCode}) / ${extra.audience || "All Concerned"}\nFrom: Human Resources\nSubject: ${extra.subject || "[Subject]"}\nRef No: ${extra.refNo || "[Ref No.]"}\n\n${extra.description || "[Memorandum body / circular content / policy update / instruction]"}\n\nThis is for information and necessary compliance.\n\nHuman Resources\n${companyName}`;

    case "RESIGNATION_ACC":
      return `${toEmp}Subject: Acceptance of Resignation\n\nDear ${emp.firstName},\n\nThis letter confirms receipt and acceptance of your resignation from the position of ${emp.position.title}, effective ${extra.lastDay || "[Last Working Day]"}.\n\nYour contributions to ${companyName} have been valued. Kindly complete all exit formalities, handover of responsibilities, and return of company property before your last working day. Final settlement will be processed as per company policy.\n\nBest wishes,\nHuman Resources\n${companyName}`;

    case "NOTICE_PERIOD":
      return `${toEmp}Subject: Notice Period Confirmation\n\nDear ${emp.firstName},\n\nThis confirms the notice period applicable to your separation from ${companyName}.\n\n• Notice Period: ${extra.noticeDays || "30 / 60 / 90 days"} days\n• Notice Start Date: ${extra.startDate || "[Start Date]"}\n• Last Working Day: ${extra.lastDay || "[Last Working Day]"}\n• Notice Buyout (if any): ${extra.buyout || "Not applicable / as agreed"}\n\nYou are required to serve the full notice period unless otherwise agreed in writing. During notice period, complete all handover and exit formalities.\n\nRegards,\nHuman Resources\n${companyName}`;

    case "RELIEVING":
      return `${toWhom}Subject: Relieving Letter\n\nThis is to certify that ${fullName}, CNIC No. ${cnic}, Employee Code ${emp.empCode}, has been relieved from duties as ${emp.position.title} in the ${emp.department.name} department of ${companyName} with effect from ${extra.lastDay || "[Last Working Day]"}.\n\nPeriod of Employment: ${joining} to ${extra.lastDay || "[Last Working Day]"}\n\nAll dues have been / will be settled as per company policy. There is no outstanding liability against the employee as of the relieving date.\n\nWe wish ${emp.firstName} success in future endeavors.\n\nSincerely,\nHuman Resources\n${companyName}`;

    case "TERMINATION":
      return `${toEmp}Subject: Termination of Employment\n\nDear ${emp.firstName},\n\nThis is to inform you that your employment with ${companyName} is terminated effective ${extra.lastDay || "[Last Day]"}.\n\nReason: ${extra.reason || "[Reason for termination]"}\n\nYou are required to:\n1. Return all company property, documents, and access credentials by your last working day.\n2. Complete exit formalities with HR, IT, and Finance departments.\n3. Settle any outstanding dues.\n\nFinal settlement, if any, will be processed within 30 days as per company policy and applicable law.\n\nHuman Resources\n${companyName}`;

    case "FNF":
      return `${toEmp}Subject: Full & Final Settlement Letter\n\nDear ${emp.firstName},\n\nThis letter confirms the Full & Final (F&F) settlement of your dues upon separation from ${companyName}.\n\n• Last Working Day: ${extra.lastDay || "[Last Working Day]"}\n• Separation Type: ${extra.separationType || "Resignation / Termination / End of Contract"}\n\nSettlement Summary:\n• Outstanding Salary: ${extra.salaryDue ? money(Number(extra.salaryDue)) : "[Amount]"}\n• Leave Encashment: ${extra.leaveEncash ? money(Number(extra.leaveEncash)) : "[Amount]"}\n• Bonus / Incentives: ${extra.bonusDue ? money(Number(extra.bonusDue)) : "[Amount]"}\n• Gratuity (if applicable): ${extra.gratuity ? money(Number(extra.gratuity)) : "[Amount]"}\n• Deductions (loans / assets / notice): ${extra.deductions ? money(Number(extra.deductions)) : "[Amount]"}\n• Net Payable: ${extra.netPayable ? money(Number(extra.netPayable)) : "[Net Amount]"}\n• Payment Date: ${extra.paymentDate || "[Payment Date]"}\n• Payment Mode: ${extra.mode || "Bank transfer"}\n\nThis settlement is full and final. No further claims shall be entertained. Please acknowledge receipt.\n\nHuman Resources\n${companyName}`;

    default:
      return `${toEmp}Subject: ${extra.subject || "[Subject]"}\n\nDear ${emp.firstName},\n\n[Letter content here]\n\nRegards,\nHuman Resources\n${companyName}`;
  }
}

const warningFields: ExtraField[] = [
  { key: "issue", label: "Issue / Violation" },
  { key: "incidentDate", label: "Incident Date", type: "date" },
  { key: "location", label: "Location / Department" },
  { key: "description", label: "Detailed Description" },
  { key: "policy", label: "Policy Violated", placeholder: "Code of Conduct / Attendance Policy" },
  { key: "ackDays", label: "Acknowledgement Deadline", placeholder: "2 working days" },
];

export const EXTRA_FIELDS: Record<string, ExtraField[]> = {
  OFFER:           [{ key: "startDate", label: "Start Date", type: "date" }, { key: "deadline", label: "Acceptance Deadline", type: "date" }, { key: "probation", label: "Probation Period", placeholder: "3 months" }, { key: "hours", label: "Working Hours" }, { key: "location", label: "Work Location" }],
  APPOINTMENT:     [{ key: "probation", label: "Probation Period", placeholder: "3 months" }, { key: "hours", label: "Working Hours" }, { key: "reportingTo", label: "Reporting To" }],
  CONFIRMATION:    [{ key: "effectiveDate", label: "Effective Date", type: "date" }, { key: "newSalary", label: "Confirmed Salary (PKR)" }],
  PROBATION_EXT:   [{ key: "originalEnd", label: "Original Probation End", type: "date" }, { key: "newEnd", label: "Extended Until", type: "date" }, { key: "reason", label: "Reason for Extension" }],
  PROMOTION:       [{ key: "newTitle", label: "New Job Title" }, { key: "newDept", label: "New Department (optional)" }, { key: "newSalary", label: "New Salary (PKR)" }, { key: "effectiveDate", label: "Effective Date", type: "date" }],
  DEMOTION:        [{ key: "newTitle", label: "New Job Title" }, { key: "newDept", label: "New Department" }, { key: "newSalary", label: "Revised Salary (PKR)" }, { key: "effectiveDate", label: "Effective Date", type: "date" }, { key: "reason", label: "Reason" }],
  INCREMENT:       [{ key: "newSalary", label: "New Salary (PKR)" }, { key: "incrementAmount", label: "Increment Amount (PKR)" }, { key: "effectiveDate", label: "Effective Date", type: "date" }],
  TRANSFER:        [{ key: "newDept", label: "New Department" }, { key: "newLocation", label: "New Location" }, { key: "newTitle", label: "New Title (if changed)" }, { key: "effectiveDate", label: "Effective Date", type: "date" }],
  DEPUTATION:      [{ key: "newDept", label: "Deputed To" }, { key: "newLocation", label: "Location" }, { key: "startDate", label: "Start Date", type: "date" }, { key: "endDate", label: "End Date", type: "date" }, { key: "purpose", label: "Purpose" }],
  CONTRACT_EXT:    [{ key: "currentEnd", label: "Current Contract End", type: "date" }, { key: "newEnd", label: "Extended Until", type: "date" }, { key: "newSalary", label: "Salary (PKR, optional)" }],
  DESIGNATION:     [{ key: "newTitle", label: "New Designation" }, { key: "newDept", label: "Department" }, { key: "effectiveDate", label: "Effective Date", type: "date" }, { key: "newSalary", label: "Salary if changed (PKR)" }],
  REJOINING:       [{ key: "effectiveDate", label: "Rejoining Date", type: "date" }, { key: "lastDay", label: "Previous Last Day", type: "date" }, { key: "newTitle", label: "Designation" }, { key: "newDept", label: "Department" }, { key: "newSalary", label: "Salary (PKR)" }],
  BONUS:           [{ key: "bonusAmount", label: "Bonus Amount (PKR)" }, { key: "period", label: "Period", placeholder: "Q1 2026 / Annual 2025" }, { key: "paymentDate", label: "Payment Date", type: "date" }],
  APPRECIATION:    [{ key: "reason", label: "Reason for Appreciation" }, { key: "details", label: "Additional Details" }],
  APPRAISAL:       [{ key: "period", label: "Appraisal Period" }, { key: "rating", label: "Overall Rating" }, { key: "score", label: "Score" }, { key: "strengths", label: "Key Strengths" }, { key: "improvements", label: "Areas for Improvement" }, { key: "remarks", label: "Remarks" }],
  SHIFT_CHANGE:    [{ key: "oldShift", label: "Previous Shift" }, { key: "newShift", label: "New Shift" }, { key: "effectiveDate", label: "Effective Date", type: "date" }, { key: "reason", label: "Reason" }],
  WFH:             [{ key: "status", label: "Status", placeholder: "approved / rejected" }, { key: "startDate", label: "From", type: "date" }, { key: "endDate", label: "To", type: "date" }, { key: "frequency", label: "Days / Frequency" }, { key: "reason", label: "Reason" }],
  LEAVE_LETTER:    [{ key: "status", label: "Status", placeholder: "approved / rejected" }, { key: "leaveType", label: "Leave Type" }, { key: "startDate", label: "From", type: "date" }, { key: "endDate", label: "To", type: "date" }, { key: "days", label: "Total Days" }, { key: "reason", label: "Reason" }],
  MATERNITY:       [{ key: "leaveType", label: "Type", placeholder: "Maternity / Paternity" }, { key: "startDate", label: "From", type: "date" }, { key: "endDate", label: "To", type: "date" }, { key: "days", label: "Total Days" }],
  SALARY_HOLD:     [{ key: "period", label: "Salary Period" }, { key: "reason", label: "Reason for Hold" }, { key: "amount", label: "Amount Held (PKR)" }, { key: "effectiveDate", label: "Effective Date", type: "date" }],
  SALARY_RELEASE:  [{ key: "period", label: "Period" }, { key: "amount", label: "Amount Released (PKR)" }, { key: "paymentDate", label: "Payment Date", type: "date" }, { key: "mode", label: "Payment Mode" }],
  ASSET_ALLOC:     [{ key: "assetType", label: "Asset Type", placeholder: "Laptop / Mobile / Vehicle" }, { key: "assetDesc", label: "Description / Model" }, { key: "serialNo", label: "Serial / Asset Tag" }, { key: "issueDate", label: "Issue Date", type: "date" }, { key: "condition", label: "Condition" }],
  HANDOVER:        [{ key: "charge", label: "Charge / Role" }, { key: "fromPerson", label: "Handed Over By" }, { key: "toPerson", label: "Taken Over By" }, { key: "effectiveDate", label: "Effective Date", type: "date" }, { key: "items", label: "Items / Responsibilities" }],
  POLICY_ACK:      [{ key: "policyName", label: "Policy / Document Name" }, { key: "version", label: "Version / Date" }],
  SALARY_CERT:     [{ key: "purpose", label: "Purpose of Certificate", placeholder: "visa / loan / official use" }, { key: "allowances", label: "Monthly Allowances (PKR)" }, { key: "cnic", label: "CNIC (if different)" }],
  BANK_SALARY:     [{ key: "purpose", label: "Purpose", placeholder: "personal loan / car loan" }, { key: "allowances", label: "Monthly Allowances (PKR)" }, { key: "bankName", label: "Bank Name" }, { key: "bankAccount", label: "Account Number" }, { key: "cnic", label: "CNIC (if different)" }],
  INCOME_CERT:     [{ key: "annualIncome", label: "Annual Income (PKR)" }, { key: "period", label: "Period Covered" }, { key: "purpose", label: "Purpose" }, { key: "cnic", label: "CNIC (if different)" }],
  EMPLOYMENT_CERT: [{ key: "purpose", label: "Purpose" }, { key: "cnic", label: "CNIC (if different)" }],
  EXPERIENCE:      [{ key: "lastDay", label: "Last Working Day", type: "date" }, { key: "cnic", label: "CNIC (if different)" }, { key: "remarks", label: "Performance Remarks" }],
  BONAFIDE:        [{ key: "cnic", label: "CNIC (if different)" }, { key: "purpose", label: "Purpose" }, { key: "address", label: "Address (if different)" }],
  NOC:             [{ key: "purpose", label: "Purpose / Activity" }, { key: "validity", label: "Validity", placeholder: "30 days" }, { key: "cnic", label: "CNIC (if different)" }],
  ACHIEVEMENT:     [{ key: "achievement", label: "Achievement Description" }, { key: "period", label: "Period / Event" }, { key: "awardDate", label: "Award Date", type: "date" }, { key: "remarks", label: "Additional Remarks" }],
  TRAINING_CERT:   [{ key: "courseName", label: "Course / Training Name" }, { key: "duration", label: "Duration", placeholder: "40 hours / 2 weeks" }, { key: "startDate", label: "Start Date", type: "date" }, { key: "endDate", label: "End Date", type: "date" }, { key: "mode", label: "Mode", placeholder: "Online / In-person" }, { key: "instructor", label: "Instructor / Provider" }, { key: "score", label: "Score / Grade" }],
  INTERNSHIP:      [{ key: "mode", label: "Type (offer / completion)", placeholder: "offer or completion" }, { key: "startDate", label: "Start Date", type: "date" }, { key: "lastDay", label: "End Date", type: "date" }, { key: "stipend", label: "Stipend (PKR)" }],
  CLEARANCE:       [{ key: "lastDay", label: "Last Working Day", type: "date" }, { key: "deptClearance", label: "Dept Clearance Status" }, { key: "itClearance", label: "IT Clearance Status" }, { key: "financeClearance", label: "Finance Clearance Status" }],
  REFERENCE:       [{ key: "lastDay", label: "Last Day (if exited)", type: "date" }, { key: "character", label: "Character Description" }, { key: "remarks", label: "Recommendation Remarks" }, { key: "cnic", label: "CNIC (if different)" }],
  GRATUITY:        [{ key: "lastDay", label: "Last Working Day", type: "date" }, { key: "years", label: "Years of Service" }, { key: "amount", label: "Gratuity Amount (PKR)" }, { key: "paymentDate", label: "Payment Date", type: "date" }, { key: "mode", label: "Payment Mode" }, { key: "cnic", label: "CNIC (if different)" }],
  WARNING:         warningFields,
  WARNING_2:       warningFields,
  FINAL_WARNING:   warningFields,
  SHOW_CAUSE:      [{ key: "issue", label: "Allegation" }, { key: "incidentDate", label: "Incident Date", type: "date" }, { key: "description", label: "Details" }, { key: "policy", label: "Policy Violated" }, { key: "deadline", label: "Response Deadline", placeholder: "3 working days" }],
  CHARGE_SHEET:    [{ key: "charges", label: "Charge(s)" }, { key: "incidentDate", label: "Incident Date(s)" }, { key: "description", label: "Particulars" }, { key: "evidence", label: "Witnesses / Evidence" }, { key: "deadline", label: "Reply Deadline", placeholder: "7 working days" }, { key: "hearingDate", label: "Hearing Date", type: "date" }, { key: "hearingTime", label: "Hearing Time" }],
  SUSPENSION:      [{ key: "reason", label: "Reason for Suspension" }, { key: "effectiveDate", label: "Effective Date", type: "date" }, { key: "period", label: "Period", placeholder: "Until further notice" }, { key: "salaryStatus", label: "Salary During Suspension" }],
  ABSENTEEISM:     [{ key: "startDate", label: "Absent From", type: "date" }, { key: "endDate", label: "Absent To", type: "date" }, { key: "days", label: "Total Days" }, { key: "previousWarnings", label: "Previous Warnings" }, { key: "reportBy", label: "Report By Date", type: "date" }, { key: "deadline", label: "Explanation Deadline" }],
  PIP:             [{ key: "startDate", label: "PIP Start", type: "date" }, { key: "endDate", label: "PIP End / Review", type: "date" }, { key: "duration", label: "Duration", placeholder: "30 / 60 / 90 days" }, { key: "areas", label: "Areas of Concern" }, { key: "expectations", label: "Expected Improvements" }, { key: "support", label: "Support / Training" }, { key: "reviewFreq", label: "Review Frequency" }, { key: "reviewer", label: "Reviewer / Manager" }],
  MEMORANDUM:      [{ key: "subject", label: "Memo Subject" }, { key: "audience", label: "Audience", placeholder: "All Staff / Department" }, { key: "refNo", label: "Reference No." }, { key: "description", label: "Memo Body" }],
  RESIGNATION_ACC: [{ key: "lastDay", label: "Last Working Day", type: "date" }],
  NOTICE_PERIOD:   [{ key: "noticeDays", label: "Notice Days", placeholder: "30 / 60 / 90" }, { key: "startDate", label: "Notice Start", type: "date" }, { key: "lastDay", label: "Last Working Day", type: "date" }, { key: "buyout", label: "Buyout (if any)" }],
  RELIEVING:       [{ key: "lastDay", label: "Last Working Day", type: "date" }, { key: "cnic", label: "CNIC (if different)" }],
  TERMINATION:     [{ key: "lastDay", label: "Last Working Day", type: "date" }, { key: "reason", label: "Reason for Termination" }],
  FNF:             [{ key: "lastDay", label: "Last Working Day", type: "date" }, { key: "separationType", label: "Separation Type" }, { key: "salaryDue", label: "Outstanding Salary (PKR)" }, { key: "leaveEncash", label: "Leave Encashment (PKR)" }, { key: "bonusDue", label: "Bonus Due (PKR)" }, { key: "gratuity", label: "Gratuity (PKR)" }, { key: "deductions", label: "Deductions (PKR)" }, { key: "netPayable", label: "Net Payable (PKR)" }, { key: "paymentDate", label: "Payment Date", type: "date" }, { key: "mode", label: "Payment Mode" }],
  CUSTOM:          [{ key: "subject", label: "Subject" }],
};
