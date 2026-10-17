export type EmpFigmaNavChild = {
  href: string;
  label: string;
};

export type EmpFigmaNavItem = {
  href: string;
  label: string;
  icon: string;
  children?: EmpFigmaNavChild[];
};

/** Exact labels from Figma Dashboard Check In sidebar (249:484). */
export const EMP_FIGMA_NAV: EmpFigmaNavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: "dashboard-square-02.svg",
  },
  {
    href: "/dashboard/attendance",
    label: "Attendance",
    icon: "calendar-02.svg",
    children: [
      { href: "/dashboard/attendance", label: "My Attendance" },
      { href: "/dashboard/attendance/calendar", label: "Calendar" },
      {
        href: "/dashboard/attendance/regularization",
        label: "Attendance Fixes",
      },
      { href: "/dashboard/leave", label: "Leave" },
    ],
  },
  {
    href: "/dashboard/my-earnings",
    label: "Earning",
    icon: "money-01.svg",
    children: [
      { href: "/dashboard/my-earnings", label: "My Earnings" },
      { href: "/dashboard/my-payslips", label: "My Payslips" },
    ],
  },
  {
    href: "/dashboard/performance",
    label: "Performance",
    icon: "trending-up.svg",
  },
  {
    href: "/dashboard/tasks",
    label: "My Tasks",
    icon: "task-01.svg",
  },
  {
    href: "/dashboard/expense",
    label: "Expenses",
    icon: "wallet-03.svg",
  },
  {
    href: "/dashboard/travel",
    label: "Travel",
    icon: "plane.svg",
  },
  {
    href: "/dashboard/helpdesk",
    label: "Help Desk",
    icon: "message-circle-question-mark.svg",
  },
  {
    href: "/dashboard/community",
    label: "Community Group",
    icon: "messages-square.svg",
  },
  {
    href: "/dashboard/profile",
    label: "Profile",
    icon: "user.svg",
  },
];
