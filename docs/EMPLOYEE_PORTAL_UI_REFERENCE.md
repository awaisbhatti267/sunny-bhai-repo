# EmpHCM — Employee (Self-Service) Experience Reference

**Scope of this document:** everything a user with role `EMPLOYEE` can see and do after logging in to EmpHCM, based on the current codebase (`hcm-platform`, Next.js App Router + Prisma + NextAuth). Admin/HR/Manager/Recruiter/Finance-only screens are intentionally **excluded** except where a shared page changes behavior for an employee.

**Purpose:** reference for redesigning the Employee frontend/UI while preserving existing functionality and flow.

**How roles work here:** the system has 9 roles (`SUPER_ADMIN`, `HR_MANAGER`, `HR`, `DEPT_HEAD`, `COMPANY_PM`, `EMPLOYEE`, `GENERAL_MANAGER`, `RECRUITER`, `FINANCE`). There is **one shared codebase and one URL tree** (`/dashboard/...`) for every role — there are no separate `/employee/...` routes. Most pages branch internally on `role` (an `employeeView` boolean, `role === "EMPLOYEE"`) to show a cut-down, self-scoped version of the same screen. `GENERAL_MANAGER` is treated as an "employee view" role too (`isEmployeeRole()` returns true for both `EMPLOYEE` and `GENERAL_MANAGER`), so functionally they see the same screens described here.

---

## 1. Employee Login Flow

**Route:** `/login` (public; redirects to `/dashboard` if already authenticated with a valid session)

- Full-screen split layout: left/top panel is a static "EmpHCM — Employee Human Capital Management" banner image; right/bottom panel holds the sign-in form on a white card, centered on a dark navy page background.
- A "Secure Login" badge (green pill, checkmark icon) sits top-right of the form panel.
- Form fields: **Username / Email** (email input, user icon), **Password** (password input, lock icon, show/hide eye toggle).
- **Remember me** checkbox (UI only).
- **"Forgot password?"** is rendered as *disabled/greyed-out text*, not a link — hovering shows the tooltip "Password reset by email is coming soon. Contact your administrator for now." (A `/forgot-password` self-service page and flow exist in the codebase but are not currently reachable from the login screen.)
- Primary button: **Sign In** (gradient blue→green), shows a spinner + "Signing in…" while pending.
- Below the form: "Need help? Contact your administrator" (links to the public `/contact` page).
- Banner messages appear above the form when redirected in with query params: `?registered=1` ("Company registered! Sign in with your admin credentials."), `?passwordUpdated=1` ("Password updated. Sign in with your new password.").
- **Auth mechanics:** credentials (email + password) login via NextAuth; server-side rate limiting locks an email out after repeated failed attempts (error shown inline: "Too many failed attempts. Try again in Ns."). On success the user is redirected to `/dashboard`.
- **Forced password change:** if the account has `mustChangePassword` set (e.g., first login on a temp password issued by HR), middleware redirects every `/dashboard/*` request to `/dashboard/settings?forcePassword=1` until the password is changed — the employee cannot use any other page until this is done. The Settings page shows an amber banner: "You signed in with a temporary password. Please set a new password before using the rest of the app."
- Logout: a single icon button (top-right of the topbar, see §3) posts to a `logoutAction` and returns to `/login`.

---

## 2. Post-Login Landing — Dashboard (`/dashboard`)

Same URL for every role; content is swapped via `employeeView`.

**1. Greeting banner** — dark gradient (slate→blue) hero strip: "Good morning/afternoon/evening, {FirstName} 👋" + today's full date.

**2. Quick-links grid** (2×2 on mobile, 4-across on desktop) — for an employee these 4 cards are:
| Label | Destination | Icon |
|---|---|---|
| My Leave | `/dashboard/leave` | Calendar |
| My Attendance | `/dashboard/attendance` | Clock |
| My Tasks | `/dashboard/tasks` | CheckSquare |
| Help Desk | `/dashboard/helpdesk` | HelpCircle |

(HR/Admin instead see: Add Employee, Process Payroll, View Reports, Post Job.)

**3. Stats strip** — dark banner showing **Attendance Rate %** (company-wide rate; the "Payroll This Month" figure next to it is hidden for employees).

**4. Stat cards row** (4 cards for employees, vs. 8 for HR):
- My Leave Hub (pending leave count) → `/dashboard/leave`
- Open Tickets → `/dashboard/helpdesk`
- Open Positions → `/careers` (the **public** careers page, not the internal recruitment module)
- Pending Tasks → `/dashboard/tasks`

Each card is a colored tile with an icon, a numeric value, and a small red "new" badge when the value is > 0.

**5. "Pending Actions" panel** — a 5-column row (mobile: stacked list) of quick links with counts: My Leave, My Expenses, Open Tickets, My Tasks, Open Jobs.

**6. Two-column feed section:**
- Left column (2/3 width):
  - **"My Leave"** card — the employee's own 5 most recent leave requests with status pills (not clickable to a coworker list; no "View all employees" link).
  - **"New Employees"** card — same company-wide "recently joined" list HR sees, but rows are **not clickable** for an employee (no link to a profile) and the "View all" link is hidden.
  - **"Headcount by Department"** — a horizontal bar chart by department; the numeric count column is hidden for employees (bars only, no exact headcount numbers).
- Right column (1/3 width):
  - **"Upcoming Events"** — company events/alerts targeted at "ALL", "EMPLOYEE", the employee's own role, or their own department (filtered server-side); the "All →" management link is hidden.
  - **"Help Desk Tickets"** — 5 most recent tickets **company-wide** (this list is not filtered to the employee's own tickets — see §6 notes on cross-module data visibility). Clicking a row opens the ticket detail page.
  - **"Alerts"** — same list surfaced to both HR and employees (upcoming, unsent, audience-filtered company alerts); no "Manage" link for employees.

---

## 3. Navigation Structure

### 3.1 Sidebar (persistent left rail, collapsible on desktop, off-canvas drawer on mobile)

Built from one shared config (`SIDEBAR_NAV`) filtered per-role by an allow-list (`canAccessPath`). Groups/items with **zero** visible items are hidden entirely. For `EMPLOYEE`, the rendered sidebar is:

- **Overview**
  - Dashboard (`/dashboard`)
- **Time & Pay**
  - Attendance (`/dashboard/attendance`)
  - Attendance Fixes (`/dashboard/attendance/regularization`)
  - Leave (`/dashboard/leave`)
  - My Earnings (`/dashboard/my-earnings`)
  - My Payslips (`/dashboard/my-payslips`)
- **Development**
  - Performance (`/dashboard/performance`)
  - Training (`/dashboard/training`)
  - Tasks (`/dashboard/tasks`)
- **Operations**
  - Expenses (`/dashboard/expense`)
  - Travel (`/dashboard/travel`)
  - Help Desk (`/dashboard/helpdesk`)
  - Community Group (`/dashboard/community`)
- **Admin**
  - Settings (`/dashboard/settings`)

**Notes for redesign:**
- **"Physical Attendance"**, **"Payroll"**, **"Payslip Requests"** (HR queue), **"Manpower Planning"**, **"Recruitment"**, **"Onboarding"**, **"Employees"** (directory), **"HR Letters"**, **"Separation"**, **"Alerts"**, **"Invoices & Quotations"**, **"Message Moderation"**, **"Reports"**, **"Profile Requests"** are all hidden for `EMPLOYEE` (HR/Admin/Finance/DeptHead/Recruiter only).
- The last visible group is literally labeled **"Admin"** but for an employee it contains only **Settings** — this reads oddly in the current UI and is a good candidate to rename/re-home in a redesign (e.g., move Settings under Overview, or rename the group).
- Each item can show a small numeric/badge count (from a "pending inbox" hook) next to the label, and a colored dot/bar when active.
- Sidebar header shows the company logo (or initials avatar) + company name + "Workforce and Project Management" tagline; footer shows "{Company} · Powered by EmpHCM".

### 3.2 Topbar (sticky header, all roles)

Left → right: mobile hamburger (opens sidebar drawer) · global search box (`TopbarSearch`) · **Notifications bell** (dropdown of pending items with unseen-count badge; "Alerts →" link goes to `/dashboard` for employees, `/dashboard/alerts` for HR) · **Settings** icon-link (`/dashboard/settings`) · **avatar** (click to upload/replace profile photo instantly) + **name & role pill** (links to `/dashboard/profile`, "My Profile") · **Sign out** icon button.

Role pill labels/colors: Employee shows a green "Employee" pill (other roles get their own color/label, e.g. purple "Super Admin", blue "HR Manager").

### 3.3 Page relationships / IA tree (employee-visible only)

```
/dashboard                              Landing (stats + quick links + feeds)
├── /dashboard/attendance               My Attendance (ESS clock card + monthly log)
│   └── /dashboard/attendance/regularization   Request/track attendance corrections
├── /dashboard/leave                    My Leave (balances + request list)
│   └── /dashboard/leave/new            New leave request form
│   └── /dashboard/leave/calendar       Leave calendar (team/company view)
├── /dashboard/my-earnings              Live earnings estimate (this month)
├── /dashboard/my-payslips              My Payslips (view-only list)
│   └── /dashboard/my-payslips/[id]     Payslip detail (download only if HR-approved)
├── /dashboard/performance              My Performance (my reviews + company "team overview")
│   └── /dashboard/performance/[id]     Review detail (read-only for employee)
├── /dashboard/training                 Course catalog + "My Enrollments"
│   └── /dashboard/training/[id]        Course detail (Join / enrollment status)
├── /dashboard/tasks                    My Tasks (personal Kanban board)
│   ├── /dashboard/tasks/new            Create a task (assignee locked to self)
│   └── /dashboard/tasks/[id]           Task detail (status, submit work, comments)
├── /dashboard/expense                  Expense claims (company-wide list) + "New Claim"
│   ├── /dashboard/expense/new          Submit expense claim (self)
│   └── /dashboard/expense/[id]         Claim detail
├── /dashboard/travel                   Travel requests (company-wide list) + "New Request"
│   ├── /dashboard/travel/new           Submit travel request (self)
│   └── /dashboard/travel/[id]          Request detail
├── /dashboard/helpdesk                 Support tickets (company-wide list) + "New Ticket"
│   ├── /dashboard/helpdesk/new         Raise ticket (self)
│   └── /dashboard/helpdesk/[id]        Ticket detail (comments, close own ticket)
├── /dashboard/community                Channels · People directory · Message HR · Direct chats
│   └── /dashboard/community/[channel]  (inline, single-page chat workspace)
├── /dashboard/profile                  My Profile (details, digital ID card, change requests)
└── /dashboard/settings                 My Profile tab · Security tab (no Company tab)
```

---

## 4. Page-by-Page Reference

### 4.1 Attendance — `/dashboard/attendance`

**Header:** "My Attendance" / "Clock in/out and review your attendance this month".

**Left panel — Clock card** (dark gradient card):
- "Today" label + full weekday date.
- Status pill: *Not marked / Present / Late / Work From Home* (color-coded).
- Live running-session timer (`HH:MM:SS`) once clocked in, with a **Running/Paused** indicator — the timer keeps counting across tabs/apps and only pauses if the laptop sleeps/shuts down (server-verified heartbeat every ~interval, not just client `setInterval`).
- Check-in / Check-out time readouts.
- Two large buttons: **Clock in** and **Clock out** (mutually exclusive/disabled states; optimistic UI updates immediately, then confirms with the server).
- If an attendance session was left open from a previous day, a warning note appears: "Open session from earlier day — clock out to finish."

**Right panel:**
- 3 stat tiles: **Present days**, **Late**, **Leave days** (this month).
- Amber "Attendance incomplete?" callout with a **Request correction** button → `/dashboard/attendance/regularization` (shows a live pending-request count if any).
- **"This month"** scrollable list of daily records: date, check-in → check-out time range, computed hours, status pill.

**Permissions:** an employee only ever sees **their own** attendance (query is scoped to `myEmployeeId`); no date-range filters, no CSV export, no "Mark Attendance"/"Calendar"/"Physical Attendance" buttons (those are HR-only tools shown on the same route for other roles).

### 4.2 Attendance Fixes (Regularization) — `/dashboard/attendance/regularization`

**Header:** "Attendance Regularization" — subtitle for employees: "Request a correction when presence or gate attendance is incomplete for a genuine reason."

- **Request form:** Date (max = today), Reason type (dropdown, e.g. Seminar/System issue/etc.), From time / To time (auto-calculates "credit hours"), a live preview line ("Period: 13:00 → 14:00 · Auto credit: 1h"), free-text explanation (required, ≥10 chars), up to 5 evidence attachments (image/PDF upload), "Apply to" (Web attendance / Physical / Both).
- Submit button: **Submit to HR**.
- **"My requests"** list below: each request card shows date, reason, requested time range, credit hours, any attached evidence (opens in new tab), status pill (Pending/Approved/Rejected), and HR's review note once reviewed. A pending request can be **cancelled** by the employee.
- Employees do **not** see the HR approve/reject controls or the status-tab filter bar (Pending/Approved/Rejected/All) — those only render for reviewer roles.

### 4.3 Leave — `/dashboard/leave`

**Header:** "My Leave" — "{n} requests · your requests only".

- 3 stat tiles: **Pending Approval, Approved, Rejected** (counts are the employee's own requests only).
- **"My balances"** board: one card per active leave type showing year allowance, used, remaining, a progress bar, this-month usage, and pending-days-reserved note. "Long leave" types (Maternity/Paternity/Unpaid/Sabbatical or ≥30-day pools) are visually flagged amber.
- Status filter chips: All / Pending / Approved / Rejected / Cancelled.
- **Table** of the employee's own requests: Employee, Leave Type, From, To, Days, Reason, Status, Actions. Actions available to the employee: **cancel** a pending request, **delete** a request that isn't yet approved (no approve/reject controls — those are reviewer-only).
- Buttons: **Calendar** (`/dashboard/leave/calendar`) and **New Request** (`/dashboard/leave/new`).
- Company-wide "Leave Types" reference block (list of type/allowance/paid-or-not) is **hidden** for employees.

**New Leave Request (`/dashboard/leave/new`):** employee selector is locked to self ("Requesting leave for: {You}"), From/To date pickers with a live "N days requested" summary, leave-type picker shown as cards with live balance ("X left / Y year", this-month used, pending reserved), a "Long leave" badge on qualifying types, required Reason textarea, **Submit Leave Request** button. Submitting reserves the days immediately (pending), balance updates in place, then redirects back to the list.

### 4.4 My Earnings — `/dashboard/my-earnings`

A single live-updating panel (auto-refreshes every 90s while the tab is visible; manual **Refresh** button).

- Header: "My Earnings" + current pay period label + "Live estimate — refresh to update".
- If payroll has already been finalized for the month: a green banner shows the confirmed final net pay.
- Any calculation caveats/flags render as amber notice strips (e.g., missing schedule data).
- 3 headline cards: **Monthly salary** (+ scheduled work hours/break), **Today's work** (worked vs. expected, check-in time), **Estimated net pay** (gradient highlight card, "Not final until payroll run").
- 8 supporting metric tiles: Today earned, Today OT, Month basic (MTD), Month OT (approved), Allowances, Est. deductions, Est. tax, Est. gross.
- Footer note: "Calculated from server check-in/check-out · Minute rate based on payable working days this month."

This page has no admin equivalent — it exists purely as an employee self-service estimator.

### 4.5 My Payslips — `/dashboard/my-payslips`

**Header:** "My Payslips" — "Online list is view-only. After HR approves your request, View + Download appear on that request for 1–3 months."

- **Latest take-home** hero card: net pay, gross pay, status pill, "View slip" link.
- Grid of payslip cards (one per processed/paid month, newest first): month/year, gross, net pay, status pill; clicking opens the slip detail.
- **Payslip request form:** Months needed (1/2/3), Reason type (dropdown, e.g. Bank Loan), a required, specific written reason (≥15 chars, with placeholder guidance) — **Send request to HR**.
- **"My slip requests"** list: status of each request (pending/approved/rejected), HR's review note, and — once approved — direct links to the now-downloadable slips for that request.

**Payslip detail (`/dashboard/my-payslips/[id]`):** a formatted payslip document (letterhead, employee/department/position/emp-code block, Earnings vs Deductions columns, Net pay highlight). A **Download/Print** button and, if the company has a branded Word/PDF payslip template, extra "Company format" download buttons — but **all download/print controls are hidden unless this specific payslip is unlocked**, either because the employee's HR-approved request covers it or another unlock rule applies; otherwise the page shows "View only" and a "Request official slips →" link back to the list instead of any download control.

### 4.6 Performance — `/dashboard/performance`

**Header:** "My Performance" — "Your reviews and team overview". A **Request review** button (sends a request-for-review notification to HR; shows inline confirmation "Review request sent to HR").

- **"My latest reviews"** section: cards for the employee's own reviews (period, type, date) with three score tiles (KPI, Behavior, Overall — each out of 5, star icon on Overall), a rating pill (Outstanding/Exceeds/Meets/Needs Improvement/Unsatisfactory), a status pill, and — when present — Strengths / Improvements / Goals text blocks. If no employee record is linked: an amber "contact HR" notice. If no reviews yet: "No reviews yet. Use Request review to ask HR to schedule one."
- **"Team overview"** table below: **company-wide** list of reviews (Employee, Period, Type, KPI Score, Overall, Rating, Status, Date) — no per-row "View"/action column for employees (HR sees an extra Actions column with a View link). Employees do not get the date-range filter or the stat tiles (Total/Completed/Pending/Avg Score) that HR sees — those are hidden in employee view.

### 4.7 Training — `/dashboard/training`

**Header:** "Training Courses" — "Browse courses and join the ones you want."

- Course list (title, category/mode/duration, status pill, instructor, enrolled count, start date) with a **Join** link per course (label reads "Manage →" for HR instead).
- **"My Enrollments"** table (instead of HR's "Recent Enrollments"): Course, Enrolled date, Status — scoped to the employee's own enrollments only.
- No "Add Course" button, no CSV export for employees.

**Course detail (`/dashboard/training/[id]`):** stat tiles (Duration, Enrolled/Capacity, Start date, Avg score), instructor/cost/completed-count row, description. If already enrolled: a green "You are enrolled · status {X}" banner. If not enrolled: a self-enroll form (**Join**, no employee picker — always enrolls the logged-in user). Below: "My enrollment" mini-table (Status, Score, Completed) instead of the full company roster HR sees.

### 4.8 Tasks — `/dashboard/tasks`

A personal Kanban board (To Do / In Progress / Review / Done columns) scoped to `scope = "SELF"` for a plain employee — i.e. **only tasks assigned to me or assigned by me**. (Employees who hold a Team-Lead/PM-titled position, or higher roles, get extra "My tasks / Team / Company" navigation and filters not available to a plain employee — those are out of scope here.)

- Header: "Task Board" — "{n} tasks · overdue count · to-do/in-progress/done counts · up to 40/column".
- **New Task** button (`/dashboard/tasks/new`) — for a plain employee this creates a task **assigned to and by themselves only** (no employee picker; the assignee field is locked).
- Assignee filter dropdown and CSV export are present but effectively scoped to the employee's own tasks. No "Daily Cards" link (team/company-scope only).

**Task detail (`/dashboard/tasks/[id]`):** priority/status/overdue pills, description, Assigned To / Assigned By / Due Date / Created metadata, tags. **Update Progress** panel: "Start Task" (To Do → In Progress), **Submit Work** (opens a modal — required notes describing completed work, optional delivery link — moves task to "Review" for the assigner to accept or request changes), and a running submission-status card (Submitted/Accepted/Changes requested, with the assigner's note). A free-text **comment thread** at the bottom (add comments / view history) is available to both the assignee and the assigner.

### 4.9 Expenses — `/dashboard/expense`

**Header:** "Expense Management" — "{n} claims".

- Date-range filter, status filter chips (All/Pending/Approved/Paid/Rejected).
- 4 stat tiles: Pending Claims (+ amount), Approved, Total Paid, Total Claims.
- "Claims by Category" chip row (count + amount per category).
- **Table** of claims — **note: this list is company-wide, not filtered to "my claims" for an employee** (see §6). Columns: Employee, Category, Title, Amount, Claim Date, Status, Actions, and a "View" link to the detail page. Approve/Mark-Paid action buttons only render for reviewer/finance roles.
- **New Claim** button → `/dashboard/expense/new`: employee is locked to self ("Submitting claim for: {You}"), Category (chip picker), Expense Date, Title, Amount + Currency, receipt upload (image/PDF), Description/Justification, **Submit Expense Claim**.

**Claim detail (`/dashboard/expense/[id]`):** employee card, status pill, category, amount/currency/claim date, description, receipt link, approval date if any. Approve/mark-paid controls are role-gated.

### 4.10 Travel — `/dashboard/travel`

Same pattern as Expenses. **Header:** "Travel Management". Stat tiles: Pending, Approved, Total Requests, Est. Total Cost. **Table is company-wide** (see §6), columns: Employee, Destination, Purpose, Travel Dates, Transport, Est. Cost, Status, Actions/View. **New Request** form (`/dashboard/travel/new`) is locked to self: Destination, Purpose, Departure/Return dates, Transport mode (Flight/Train/Bus/Car/Other), Estimated Cost, Accommodation, Notes. Detail page (`/dashboard/travel/[id]`) shows the same fields read-only plus an approve control gated to approver roles.

### 4.11 Help Desk — `/dashboard/helpdesk`

**Header:** "Help Desk Management" — "{n} tickets found". Stat tiles: Open, In Progress, Resolved, High Priority. Status and Priority filter chip rows. **Table is company-wide** (see §6): #, Title/description, Employee, Category, Priority pill, Status pill (rows tinted by status), Created date, View link.

**New Ticket** (`/dashboard/helpdesk/new`): employee locked to self, Category (chip picker: IT/HR/Admin/Finance/Facilities), Priority (chip picker: Low/Medium/High/Critical), Subject, Description, **Submit Ticket**.

**Ticket detail (`/dashboard/helpdesk/[id]`):** for the ticket owner (non-HR), a **"Close your ticket"** action is available while it's open (confirmation prompt) plus a comment box to add updates. Full status-workflow buttons (Mark In Progress / Mark Resolved with resolution note / Close) are reviewer/HR-only.

### 4.12 Community — `/dashboard/community`

A single-page chat workspace with a left rail of 4 tabs:
- **Channels** — company/department channels the employee has joined or can join; unread badge. A "Message moderation" banner link is shown only to `SUPER_ADMIN`. Creating a new channel is only available to HR roles or employees whose position title identifies them as a Team Lead/Project Manager — a plain employee does not get a "create channel" control.
- **People** — a searchable company directory (name, avatar, role, position, department) used to start a direct message.
- **Message HR** — a shortcut list to reach HR contacts directly.
- **Chats** — the employee's 1:1 direct-message conversations (list + active thread), with unread badges. Employees can send messages, and edit their own message within a ~10-minute window; only `SUPER_ADMIN` can delete another person's message (via the separate Message Moderation tool, not shown to employees).

### 4.13 My Profile — `/dashboard/profile`

**Header:** "My Profile" — "Your employee details and digital employee card."

- **Details card:** avatar, name, position · department, chips (employee code, role, status). Note: "Change photo from the top-right avatar (instant). Contact / address corrections go through HR approval below." Read-only detail rows: Email, Phone, Employee code, Position, Department, Company, Joining date, Employment type · Work location, Manager, Location (address/city/country), Emergency contact.
- **Digital employee ID card** (sidebar): company-branded card with photo, name, position, department, employee code, and a QR code ("Scan to verify"); **Download PNG** and **Download PDF** buttons render a print-ready badge.
- **"Request profile update"** form: employees cannot edit these fields directly — they submit a change request (Phone, Gender, Date of birth, Address, City, Country, Emergency contact name/relation/phone/email, optional note) which is routed to HR (or Super Admin, if the requester is themselves HR) for approval. Only one pending request is allowed at a time ("You already have a pending request. Wait for HR, or cancel it below.").
- **"My profile requests"** history list with status and HR's review note.

This same panel is reused inside Settings → "My Profile" tab (see 4.14) — the /dashboard/profile page and the Settings tab render identical content.

### 4.14 Settings — `/dashboard/settings`

For an employee, only **2 of 3 tabs** are visible (the "Company" tab is HR-only):
- **My Profile** — identical panel to §4.13.
- **Security** — two side-by-side cards:
  - **Security & Access**: "Logged in as" (name/email/role chip) + **Change Password** form (current, new, confirm; on success either shows a confirmation or, if a re-login is required, redirects to `/login?passwordUpdated=1`).
  - **Notification Preferences**: toggle switches for Email notifications (master), Birthday alerts, Work anniversaries, Leave balance reminders, Document expiry, Payroll updates (each saved individually with inline "Preferences saved" confirmation).

If arriving via the forced-password-change redirect, an amber banner appears at the top of the Security card explaining the temporary password must be changed before continuing.

---

## 5. Employee Permissions & Limitations — Summary

**Fully hidden from Employees** (route-guarded, redirected to `/dashboard` if visited directly, and not in the sidebar):
Manpower Planning, Recruitment, Onboarding, Employees directory, Payroll (admin run/settings), Payslip Requests queue (HR side), Overtime approvals, Physical Attendance tools, Attendance bulk "Mark Attendance"/"Calendar", HR Letters, Separation, Alerts management, Invoices & Quotations, Message Moderation, Reports, and all of Settings → Company (Departments, Positions, Leave Types, Holidays, Letters, Payroll settings, Profile Requests queue, Password resets).

**Self-scoped for Employees** (the same route exists for everyone, but the query/UI is narrowed to "me"): Attendance, Leave, Tasks (assignee/assigner = self only), My Earnings, My Payslips, Training enrollments, Performance ("My latest reviews" block), Profile/Settings.

**Not self-scoped — shows company-wide data to Employees on the same screen used for self-service submission** (worth flagging explicitly for the redesign, since it may or may not be intentional):
- **Expenses** list (`/dashboard/expense`) — every employee sees *all* company expense claims, not just their own.
- **Travel** list (`/dashboard/travel`) — same pattern.
- **Help Desk** list (`/dashboard/helpdesk`) — same pattern; the dashboard's "Help Desk Tickets" widget is company-wide too.
- **Performance → "Team overview"** table — company-wide, despite the employee-only heading implying a team scope.
- Dashboard's "New Employees" and "Headcount by Department" widgets show company-wide (if reduced-detail) information to employees.

**Approve/manage actions** (approve leave/expense/travel, mark payslip requests, review regularization requests, run payroll, resolve tickets with full workflow, manage training courses/enrollments company-wide, moderate community messages, edit HR-only settings) are **never available** to `EMPLOYEE` — all corresponding buttons/forms are conditionally rendered only for `HR_ROLES` / `APPROVER_ROLES` / `PAYROLL_ROLES`, etc.

**Self-service requests, not direct edits:** profile changes (phone/address/DOB/emergency contact) and payslip downloads both go through an HR-approval request workflow rather than being editable/downloadable directly. Only the avatar photo is a true instant self-edit.

**No self-service password reset today:** the "Forgot password?" control on the login page is disabled; a coded `/forgot-password` flow exists but isn't linked. Employees must contact HR/Admin for a reset (or use the forced-change flow on first login with a temp password).

---

## 6. Cross-Module Notes Relevant to a Redesign

- **One page, two audiences:** almost every module (`Attendance`, `Leave`, `Expense`, `Travel`, `Helpdesk`, `Training`, `Performance`, `Tasks`) is a single React route that branches heavily on role. A redesign that wants a truly separate/optimized Employee UI could split these into dedicated employee-only components (many already have one, e.g. `EmployeeAttendanceEss`, `LiveEarningsPanel`), simplifying the DOM/CSS the employee actually ships and loads.
- **Sidebar grouping is HR-centric.** Group labels ("Workforce", "Time & Pay", "Development", "Operations", "Admin") were designed around the full admin nav; for an employee some groups collapse to 1–2 items (e.g. "Admin" → just "Settings"), which reads oddly and is a natural target for restructuring the Employee IA (e.g., a flatter "My Work / My Requests / My Info" grouping).
- **"My X" self-service pages** (My Attendance, My Leave, My Earnings, My Payslips, My Profile, My Tasks) are consistently the strongest, most polished ESS surfaces in the app (dedicated empty states, balances, live timers) — good candidates to use as the visual/UX baseline for the rest of the employee redesign.
- **Company-wide visibility on Expense/Travel/Helpdesk tables** (see §5) means any redesign that adds a "My Claims only" default filter or a separate "My Requests" tab for employees would be a UI-only change (the API/data layer already supports filtering by employee elsewhere in the app) but should be confirmed as intentional or a gap before changing.
- **Notification badges** on sidebar items and the topbar bell come from a shared "pending inbox" hook (`usePendingInbox`), so any new/rebuilt navigation should keep wiring into the same badge source to preserve behavior.
- **Print/PDF flows** (payslip, ID card) rely on browser print (`window.print()`) and client-side image/PDF generation (`html-to-image`, `jsPDF`) rather than server-rendered files — relevant if the redesign changes how these documents are laid out.

---

*Compiled from the `hcm-platform` codebase (Next.js App Router). Key source files: `src/lib/rbac.ts` (role/nav permission maps), `src/middleware.ts` (route guards), `src/components/layout/sidebar-nav.ts` + `SidebarClient.tsx` (nav), `src/app/dashboard/DashboardPanels.tsx` (landing page), and the per-module `*Content.tsx` / `page.tsx` files under `src/app/dashboard/*`.*
