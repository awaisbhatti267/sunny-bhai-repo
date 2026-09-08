export type SidebarIconKey =
  | "LayoutDashboard"
  | "Users"
  | "Clock"
  | "Calendar"
  | "DollarSign"
  | "BarChart3"
  | "GraduationCap"
  | "Receipt"
  | "HelpCircle"
  | "Plane"
  | "UserMinus"
  | "FileText"
  | "Bell"
  | "TrendingUp"
  | "UserPlus"
  | "Settings"
  | "Map"
  | "CheckSquare"
  | "MessagesSquare"
  | "Fingerprint"
  | "ClipboardList"
  | "Wallet"
  | "UserRound"
  | "FileStack"
  | "ShieldAlert";

export type SidebarNavItem = {
  href: string;
  label: string;
  icon: SidebarIconKey;
};

export type SidebarNavGroup = {
  label: string;
  items: SidebarNavItem[];
};

export const SIDEBAR_NAV: SidebarNavGroup[] = [
  {
    label: "Overview",
    items: [{ href: "/dashboard", label: "Dashboard", icon: "LayoutDashboard" }],
  },
  {
    label: "Workforce",
    items: [
      { href: "/dashboard/manpower", label: "Manpower Planning", icon: "Map" },
      { href: "/dashboard/recruitment", label: "Recruitment", icon: "UserPlus" },
      { href: "/dashboard/onboarding", label: "Onboarding", icon: "TrendingUp" },
      { href: "/dashboard/employees", label: "Employees", icon: "Users" },
    ],
  },
  {
    label: "Time & Pay",
    items: [
      { href: "/dashboard/attendance", label: "Attendance", icon: "Clock" },
      {
        href: "/dashboard/attendance/physical",
        label: "Physical Attendance",
        icon: "Fingerprint",
      },
      {
        href: "/dashboard/attendance/regularization",
        label: "Attendance Fixes",
        icon: "ClipboardList",
      },
      { href: "/dashboard/leave", label: "Leave", icon: "Calendar" },
      { href: "/dashboard/payroll", label: "Payroll", icon: "DollarSign" },
      {
        href: "/dashboard/payroll/payslip-requests",
        label: "Payslip Requests",
        icon: "FileText",
      },
      {
        href: "/dashboard/my-earnings",
        label: "My Earnings",
        icon: "TrendingUp",
      },
      {
        href: "/dashboard/my-payslips",
        label: "My Payslips",
        icon: "Wallet",
      },
    ],
  },
  {
    label: "Development",
    items: [
      { href: "/dashboard/performance", label: "Performance", icon: "BarChart3" },
      { href: "/dashboard/training", label: "Training", icon: "GraduationCap" },
      { href: "/dashboard/tasks", label: "Tasks", icon: "CheckSquare" },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/dashboard/expense", label: "Expenses", icon: "Receipt" },
      { href: "/dashboard/travel", label: "Travel", icon: "Plane" },
      { href: "/dashboard/helpdesk", label: "Help Desk", icon: "HelpCircle" },
      { href: "/dashboard/hr-letters", label: "HR Letters", icon: "FileText" },
      { href: "/dashboard/separation", label: "Separation", icon: "UserMinus" },
      { href: "/dashboard/community", label: "Community Group", icon: "MessagesSquare" },
    ],
  },
  {
    label: "Admin",
    items: [
      { href: "/dashboard/alerts", label: "Alerts", icon: "Bell" },
      {
        href: "/dashboard/invoices",
        label: "Invoices & Quotations",
        icon: "FileStack",
      },
      {
        href: "/dashboard/community/moderation",
        label: "Message Moderation",
        icon: "ShieldAlert",
      },
      { href: "/dashboard/reports", label: "Reports", icon: "BarChart3" },
      { href: "/dashboard/settings", label: "Settings", icon: "Settings" },
      {
        href: "/dashboard/settings/profile-requests",
        label: "Profile Requests",
        icon: "UserRound",
      },
    ],
  },
];
