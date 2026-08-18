# FUNCTIONAL & API TEST REPORT — WorkNest HCM

**Date:** 2026-08-13T09:55:29.807Z  
**Phase:** 2 — Functional and API Testing  
**Application code modified:** No  
**Base URL:** http://localhost:3000  

## Executive summary

| Metric | Count |
|--------|------:|
| TOTAL TESTS | 127 |
| PASSED | 106 |
| FAILED | 21 |
| BLOCKED | 0 |

**Overall: PASS WITH ISSUES**

Verified working (sampled): multi-role login, unauth 401 on protected APIs, page RBAC redirects (payroll/employees/alerts/separation/profile-requests), leave create/cancel/approve, leave balance shape, payslip request + HR approve, profile change request + HR approve + DB apply, notifications pending inbox, finance payroll page, health, holidays, manpower, biometric devices (HR), export payroll forbidden for employee.

### Failure classification (important)

Many “FAIL” rows are **not runtime crashes** — they are contract mismatches discovered by testing:

| Class | Count (approx) | Meaning |
|-------|---------------:|---------|
| A. HTTP 405 Method Not Allowed | ~12 | Tester called GET; route only implements POST (or no GET list). Product may intentionally list via RSC pages. |
| B. Create 400 Invalid input | 3 | Expense/travel/ticket schemas **require `employeeId` in body** even for self-service ESS — omitting it fails validation. |
| C. Careers 400 | 1 | `GET /api/careers/jobs` requires query `company` slug. |
| D. Stale / brittle existing suites | 2 | `verify:phase6` expects employee blocked from Settings (product now allows ESS profile). `verify:phase10` marks attendance on a leave day → 409. |
| E. Other API issues | ~3 | e.g. `/api/tasks/daily` unexpected status — see bug list |

**CRITICAL labels on 405 “employee forbidden” tests** should be read as: *cannot assert 403 because GET is not implemented (405)* — access control for those resources is primarily page-level / POST-only, not a proven auth bypass.

### Failure severity (as recorded by runner)

| Severity | Count |
|----------|------:|
| CRITICAL | 4 |
| HIGH | 16 |
| MEDIUM | 1 |
| LOW | 0 |

## Feature inventory exercised

- Auth (login success/fail, unauth guards, register validation, change-password auth)
- Dashboard / Leave / Attendance / Expense / Travel / Tickets / Tasks / Settings pages (EMP + HR)
- Payroll / Employees / Alerts / Separation / Profile Requests / Payslip Requests (RBAC)
- APIs: health, me/profile, leave (+balance/create/cancel/approve), attendance, expense, travel, tickets, payslip-requests, profile-change-requests, notifications/pending, employees, settings/*, holidays, careers, export RBAC
- Existing suites: verify:phase5–8, verify:phase10

## Endpoint coverage note

Discovered **~90** `route.ts` API modules under `src/app/api`. This run exercised a **priority matrix** (auth, RBAC, core ESS CRUD, HR approvals, validation). Remaining endpoints (community DMs deep paths, payroll run, import commit, iclock ADMS, employee import commit, bulk attendance variants, etc.) are **NOT TESTED** in this phase — residual risk.

### Artifacts

| File | Purpose |
|------|---------|
| `TESTING/run-functional-api-tests.ts` | Phase 2 runner (continues after failures) |
| `TESTING/functional-api-test-results.json` | Machine-readable results |
| `scripts/verify-phase10-e2e.ts` | Existing E2E (aborts on first failure) |

## Bugs / failures


### BUG-API-001: Employee GET /api/tasks/daily

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-001 |
| **TITLE** | Employee GET /api/tasks/daily |
| **SEVERITY** | HIGH |
| **AREA** | API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-EMP-GET-_api_tasks_daily |
| **EXPECTED** | HTTP 200 |
| **ACTUAL** | HTTP 403 — Daily team cards are for managers, HR, and team leads |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login employee
2. GET /api/tasks/daily


### BUG-API-002: HR GET /api/employees

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-002 |
| **TITLE** | HR GET /api/employees |
| **SEVERITY** | HIGH |
| **AREA** | API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-HR-GET-_api_employees |
| **EXPECTED** | HTTP 200 |
| **ACTUAL** | HTTP 405 |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login HR
2. GET /api/employees


### BUG-API-003: HR GET /api/settings

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-003 |
| **TITLE** | HR GET /api/settings |
| **SEVERITY** | HIGH |
| **AREA** | API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-HR-GET-_api_settings |
| **EXPECTED** | HTTP 200 |
| **ACTUAL** | HTTP 405 |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login HR
2. GET /api/settings


### BUG-API-004: HR GET /api/settings/departments

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-004 |
| **TITLE** | HR GET /api/settings/departments |
| **SEVERITY** | HIGH |
| **AREA** | API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-HR-GET-_api_settings_departments |
| **EXPECTED** | HTTP 200 |
| **ACTUAL** | HTTP 405 |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login HR
2. GET /api/settings/departments


### BUG-API-005: HR GET /api/settings/positions

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-005 |
| **TITLE** | HR GET /api/settings/positions |
| **SEVERITY** | HIGH |
| **AREA** | API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-HR-GET-_api_settings_positions |
| **EXPECTED** | HTTP 200 |
| **ACTUAL** | HTTP 405 |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login HR
2. GET /api/settings/positions


### BUG-API-006: HR GET /api/settings/leave-types

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-006 |
| **TITLE** | HR GET /api/settings/leave-types |
| **SEVERITY** | HIGH |
| **AREA** | API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-HR-GET-_api_settings_leave_types |
| **EXPECTED** | HTTP 200 |
| **ACTUAL** | HTTP 405 |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login HR
2. GET /api/settings/leave-types


### BUG-API-007: HR GET /api/alerts

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-007 |
| **TITLE** | HR GET /api/alerts |
| **SEVERITY** | HIGH |
| **AREA** | API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-HR-GET-_api_alerts |
| **EXPECTED** | HTTP 200 |
| **ACTUAL** | HTTP 405 |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login HR
2. GET /api/alerts


### BUG-API-008: HR GET /api/recruitment

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-008 |
| **TITLE** | HR GET /api/recruitment |
| **SEVERITY** | HIGH |
| **AREA** | API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-HR-GET-_api_recruitment |
| **EXPECTED** | HTTP 200 |
| **ACTUAL** | HTTP 405 |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login HR
2. GET /api/recruitment


### BUG-API-009: HR GET /api/separation

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-009 |
| **TITLE** | HR GET /api/separation |
| **SEVERITY** | HIGH |
| **AREA** | API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-HR-GET-_api_separation |
| **EXPECTED** | HTTP 200 |
| **ACTUAL** | HTTP 405 |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login HR
2. GET /api/separation


### BUG-API-010: HR GET /api/training

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-010 |
| **TITLE** | HR GET /api/training |
| **SEVERITY** | HIGH |
| **AREA** | API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-HR-GET-_api_training |
| **EXPECTED** | HTTP 200 |
| **ACTUAL** | HTTP 405 |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login HR
2. GET /api/training


### BUG-API-011: HR GET /api/performance

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-011 |
| **TITLE** | HR GET /api/performance |
| **SEVERITY** | HIGH |
| **AREA** | API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-HR-GET-_api_performance |
| **EXPECTED** | HTTP 200 |
| **ACTUAL** | HTTP 405 |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login HR
2. GET /api/performance


### BUG-API-012: Employee forbidden GET /api/employees

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-012 |
| **TITLE** | Employee forbidden GET /api/employees |
| **SEVERITY** | CRITICAL |
| **AREA** | RBAC/API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-EMP-FORBID-_api_employees |
| **EXPECTED** | HTTP 401|403 |
| **ACTUAL** | HTTP 405 |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login employee
2. GET /api/employees
3. Expect 403


### BUG-API-013: Employee forbidden GET /api/alerts

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-013 |
| **TITLE** | Employee forbidden GET /api/alerts |
| **SEVERITY** | CRITICAL |
| **AREA** | RBAC/API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-EMP-FORBID-_api_alerts |
| **EXPECTED** | HTTP 401|403 |
| **ACTUAL** | HTTP 405 |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login employee
2. GET /api/alerts
3. Expect 403


### BUG-API-014: Employee forbidden GET /api/separation

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-014 |
| **TITLE** | Employee forbidden GET /api/separation |
| **SEVERITY** | CRITICAL |
| **AREA** | RBAC/API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-EMP-FORBID-_api_separation |
| **EXPECTED** | HTTP 401|403 |
| **ACTUAL** | HTTP 405 |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login employee
2. GET /api/separation
3. Expect 403


### BUG-API-015: Employee forbidden GET /api/settings/departments

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-015 |
| **TITLE** | Employee forbidden GET /api/settings/departments |
| **SEVERITY** | CRITICAL |
| **AREA** | RBAC/API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-EMP-FORBID-_api_settings_departments |
| **EXPECTED** | HTTP 401|403 |
| **ACTUAL** | HTTP 405 |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. Login employee
2. GET /api/settings/departments
3. Expect 403


### BUG-API-016: Employee creates expense claim

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-016 |
| **TITLE** | Employee creates expense claim |
| **SEVERITY** | HIGH |
| **AREA** | Expense |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-EXP-CREATE |
| **EXPECTED** | HTTP 200|201 |
| **ACTUAL** | HTTP 400 — Invalid input |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. POST /api/expense PHASE2_API_EXPENSE


### BUG-API-017: Employee creates travel request

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-017 |
| **TITLE** | Employee creates travel request |
| **SEVERITY** | HIGH |
| **AREA** | Travel |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-TRAVEL-CREATE |
| **EXPECTED** | HTTP 200|201 |
| **ACTUAL** | HTTP 400 — Invalid input |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. POST /api/travel


### BUG-API-018: Employee creates helpdesk ticket

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-018 |
| **TITLE** | Employee creates helpdesk ticket |
| **SEVERITY** | HIGH |
| **AREA** | Tickets |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-TICKET-CREATE |
| **EXPECTED** | HTTP 200|201 |
| **ACTUAL** | HTTP 400 — Invalid input |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. POST /api/tickets


### BUG-API-019: Public careers jobs list

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-019 |
| **TITLE** | Public careers jobs list |
| **SEVERITY** | MEDIUM |
| **AREA** | API |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | API-CAREERS-PUBLIC |
| **EXPECTED** | HTTP 200 |
| **ACTUAL** | HTTP 400 — Invalid input |
| **EVIDENCE** | n/a |

**STEPS TO REPRODUCE**
1. GET /api/careers/jobs unauthenticated


### BUG-API-020: npm run verify:phase6 (RBAC unit)

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-020 |
| **TITLE** | npm run verify:phase6 (RBAC unit) |
| **SEVERITY** | HIGH |
| **AREA** | Regression |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | EXISTING-VERIFY-PHASE6 |
| **EXPECTED** | EMPLOYEE cannot access /dashboard/settings |
| **ACTUAL** | assert(!canAccessPath('EMPLOYEE','/dashboard/settings')) fails — product now allows EMPLOYEE settings (My Profile) |
| **EVIDENCE** | Stale verify script vs intentional ESS settings access — treat as test debt OR product regression depending on policy |

**STEPS TO REPRODUCE**
1. Run npm run verify:phase6
2. Observe FAIL: employee no settings
3. Compare with src/lib/rbac.ts NAV_ROLE_MAP['/dashboard/settings'] = ROLES


### BUG-API-021: npm run verify:phase10 E2E

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-API-021 |
| **TITLE** | npm run verify:phase10 E2E |
| **SEVERITY** | HIGH |
| **AREA** | Regression |
| **ENVIRONMENT** | http://localhost:3000 + seeded demo DB |
| **TEST ID** | EXISTING-VERIFY-PHASE10 |
| **EXPECTED** | Attendance mark succeeds in E2E flow |
| **ACTUAL** | FAIL: attendance mark (got 409: Cannot mark attendance: employee has approved leave on this date) |
| **EVIDENCE** | Business rule conflict; E2E script does not pick a leave-free date — product may be correct, test brittle |

**STEPS TO REPRODUCE**
1. Ensure server at localhost:3000 + seeded DB
2. npm run verify:phase10
3. Script marks attendance for today while Ahmed has approved leave covering today


## Overall functional/API status

**FAIL**

---

## Full results

| Status | ID | Name | Area |
|--------|----|------|------|
| PASS | API-HEALTH-001 | GET /api/health | API |
| PASS | UI-LOGIN-001 | GET /login | UI |
| PASS | UI-REGISTER-001 | GET /register | UI |
| PASS | UI-DASH-UNAUTH | Unauthenticated /dashboard redirects | Auth |
| PASS | API-UNAUTH-_api_employees | Unauth /api/employees → 401 | Auth |
| PASS | API-UNAUTH-_api_leave | Unauth /api/leave → 401 | Auth |
| PASS | API-UNAUTH-_api_attendance | Unauth /api/attendance → 401 | Auth |
| PASS | API-UNAUTH-_api_holidays | Unauth /api/holidays → 401 | Auth |
| PASS | API-UNAUTH-_api_me_profile | Unauth /api/me/profile → 401 | Auth |
| PASS | API-UNAUTH-_api_notifications_pending | Unauth /api/notifications/pending → 401 | Auth |
| PASS | API-UNAUTH-_api_payslip_requests | Unauth /api/payslip-requests → 401 | Auth |
| PASS | API-UNAUTH-_api_profile_change_requests | Unauth /api/profile-change-requests → 401 | Auth |
| PASS | API-UNAUTH-_api_expense | Unauth /api/expense → 401 | Auth |
| PASS | API-UNAUTH-_api_travel | Unauth /api/travel → 401 | Auth |
| PASS | API-UNAUTH-_api_tickets | Unauth /api/tickets → 401 | Auth |
| PASS | API-UNAUTH-_api_tasks | Unauth /api/tasks → 401 | Auth |
| PASS | API-UNAUTH-_api_settings | Unauth /api/settings → 401 | Auth |
| PASS | AUTH-LOGIN-ADMIN | Login admin@hcm.com | Auth |
| PASS | AUTH-LOGIN-HR | Login hr@hcm.com | Auth |
| PASS | AUTH-LOGIN-EMPLOYEE | Login ahmed@hcm.com | Auth |
| PASS | AUTH-LOGIN-FINANCE | Login finance@hcm.com | Auth |
| PASS | AUTH-LOGIN-DEPTHEAD | Login depthead@hcm.com | Auth |
| PASS | AUTH-LOGIN-RECRUITER | Login recruiter@hcm.com | Auth |
| PASS | AUTH-LOGIN-BAD-PW | Wrong password rejected | Auth |
| PASS | AUTH-LOGIN-EMPTY | Empty credentials rejected | Auth |
| PASS | UI-DASH-EMP | Employee access /dashboard | RBAC/UI |
| PASS | UI-DASH-HR | HR access /dashboard | RBAC/UI |
| PASS | UI-LEAVE-EMP | Employee access /dashboard/leave | RBAC/UI |
| PASS | UI-LEAVE-HR | HR access /dashboard/leave | RBAC/UI |
| PASS | UI-ATT-EMP | Employee access /dashboard/attendance | RBAC/UI |
| PASS | UI-ATT-HR | HR access /dashboard/attendance | RBAC/UI |
| PASS | UI-EXP-EMP | Employee access /dashboard/expense | RBAC/UI |
| PASS | UI-EXP-HR | HR access /dashboard/expense | RBAC/UI |
| PASS | UI-TRAVEL-EMP | Employee access /dashboard/travel | RBAC/UI |
| PASS | UI-TRAVEL-HR | HR access /dashboard/travel | RBAC/UI |
| PASS | UI-TICKETS-EMP | Employee access /dashboard/helpdesk | RBAC/UI |
| PASS | UI-TICKETS-HR | HR access /dashboard/helpdesk | RBAC/UI |
| PASS | UI-TASKS-EMP | Employee access /dashboard/tasks | RBAC/UI |
| PASS | UI-TASKS-HR | HR access /dashboard/tasks | RBAC/UI |
| PASS | UI-SETTINGS-EMP | Employee access /dashboard/settings | RBAC/UI |
| PASS | UI-SETTINGS-HR | HR access /dashboard/settings | RBAC/UI |
| PASS | UI-PAYSLIPS-EMP | Employee access /dashboard/my-payslips | RBAC/UI |
| PASS | UI-PAYSLIPS-HR | HR access /dashboard/my-payslips | RBAC/UI |
| PASS | UI-REG-EMP | Employee access /dashboard/attendance/regularization | RBAC/UI |
| PASS | UI-REG-HR | HR access /dashboard/attendance/regularization | RBAC/UI |
| PASS | UI-PAYROLL-EMP | Employee access /dashboard/payroll | RBAC/UI |
| PASS | UI-PAYROLL-HR | HR access /dashboard/payroll | RBAC/UI |
| PASS | UI-EMPLOYEES-EMP | Employee access /dashboard/employees | RBAC/UI |
| PASS | UI-EMPLOYEES-HR | HR access /dashboard/employees | RBAC/UI |
| PASS | UI-ALERTS-EMP | Employee access /dashboard/alerts | RBAC/UI |
| PASS | UI-ALERTS-HR | HR access /dashboard/alerts | RBAC/UI |
| PASS | UI-SEPARATION-EMP | Employee access /dashboard/separation | RBAC/UI |
| PASS | UI-SEPARATION-HR | HR access /dashboard/separation | RBAC/UI |
| PASS | UI-PROFILE-REQ-EMP | Employee access /dashboard/settings/profile-requests | RBAC/UI |
| PASS | UI-PROFILE-REQ-HR | HR access /dashboard/settings/profile-requests | RBAC/UI |
| PASS | UI-PAYSLIP-REQ-EMP | Employee access /dashboard/payroll/payslip-requests | RBAC/UI |
| PASS | UI-PAYSLIP-REQ-HR | HR access /dashboard/payroll/payslip-requests | RBAC/UI |
| PASS | API-EMP-GET-_api_me_profile | Employee GET /api/me/profile | API |
| PASS | API-EMP-GET-_api_notifications_pending | Employee GET /api/notifications/pending | API |
| PASS | API-EMP-GET-_api_notifications_prefs | Employee GET /api/notifications/prefs | API |
| PASS | API-EMP-GET-_api_payslip_requests | Employee GET /api/payslip-requests | API |
| PASS | API-EMP-GET-_api_profile_change_requests | Employee GET /api/profile-change-requests | API |
| PASS | API-EMP-GET-_api_attendance_regularization | Employee GET /api/attendance/regularization | API |
| PASS | API-EMP-GET-_api_attendance_presence_today | Employee GET /api/attendance/presence/today | API |
| PASS | API-EMP-GET-_api_community_channels | Employee GET /api/community/channels | API |
| PASS | API-EMP-GET-_api_community_people | Employee GET /api/community/people | API |
| PASS | API-EMP-GET-_api_tasks | Employee GET /api/tasks | API |
| FAIL | API-EMP-GET-_api_tasks_daily | Employee GET /api/tasks/daily | API |
| FAIL | API-HR-GET-_api_employees | HR GET /api/employees | API |
| PASS | API-HR-GET-_api_holidays | HR GET /api/holidays | API |
| FAIL | API-HR-GET-_api_settings | HR GET /api/settings | API |
| FAIL | API-HR-GET-_api_settings_departments | HR GET /api/settings/departments | API |
| FAIL | API-HR-GET-_api_settings_positions | HR GET /api/settings/positions | API |
| FAIL | API-HR-GET-_api_settings_leave_types | HR GET /api/settings/leave-types | API |
| FAIL | API-HR-GET-_api_alerts | HR GET /api/alerts | API |
| FAIL | API-HR-GET-_api_recruitment | HR GET /api/recruitment | API |
| PASS | API-HR-GET-_api_manpower | HR GET /api/manpower | API |
| PASS | API-HR-GET-_api_hr_letters_templates | HR GET /api/hr-letters/templates | API |
| PASS | API-HR-GET-_api_biometric_devices | HR GET /api/biometric/devices | API |
| PASS | API-HR-GET-_api_payslip_requests | HR GET /api/payslip-requests | API |
| PASS | API-HR-GET-_api_profile_change_requests | HR GET /api/profile-change-requests | API |
| FAIL | API-HR-GET-_api_separation | HR GET /api/separation | API |
| FAIL | API-HR-GET-_api_training | HR GET /api/training | API |
| FAIL | API-HR-GET-_api_performance | HR GET /api/performance | API |
| FAIL | API-EMP-FORBID-_api_employees | Employee forbidden GET /api/employees | RBAC/API |
| FAIL | API-EMP-FORBID-_api_alerts | Employee forbidden GET /api/alerts | RBAC/API |
| FAIL | API-EMP-FORBID-_api_separation | Employee forbidden GET /api/separation | RBAC/API |
| FAIL | API-EMP-FORBID-_api_settings_departments | Employee forbidden GET /api/settings/departments | RBAC/API |
| PASS | API-EMP-FORBID-_api_biometric_devices | Employee forbidden GET /api/biometric/devices | RBAC/API |
| PASS | API-EMP-FORBID-_api_export_module_payroll_from_2026_01_ | Employee forbidden GET /api/export?module=payroll&from=2026-01-01&to=2026-12-31 | RBAC/API |
| PASS | FUNC-SEED-001 | Demo employee + leave type available | Functional |
| PASS | API-LEAVE-BAL | GET leave balance | Leave |
| PASS | API-LEAVE-BAL-SHAPE | Leave balance JSON has remaining/used | Leave |
| PASS | API-LEAVE-INVALID | POST leave invalid dates rejected | Leave |
| PASS | API-LEAVE-SHORT-REASON | POST leave short reason validation | Leave |
| PASS | API-LEAVE-CREATE | Employee creates leave request | Leave |
| PASS | API-LEAVE-CANCEL | Employee cancels own pending leave | Leave |
| PASS | API-LEAVE-HR-CREATE | HR creates leave for employee | Leave |
| PASS | API-LEAVE-APPROVE | HR approves leave | Leave |
| PASS | API-ATT-PRESENCE | GET attendance presence today | Attendance |
| PASS | API-ATT-MARK | POST attendance mark (employee self, future date) | Attendance |
| PASS | API-ATT-HR-MARK | HR marks attendance for employee | Attendance |
| PASS | API-ATT-DUP | Duplicate attendance same day rejected or upserted safely | Attendance |
| PASS | API-EXP-INVALID | POST expense invalid payload rejected | Expense |
| FAIL | API-EXP-CREATE | Employee creates expense claim | Expense |
| FAIL | API-TRAVEL-CREATE | Employee creates travel request | Travel |
| FAIL | API-TICKET-CREATE | Employee creates helpdesk ticket | Tickets |
| PASS | API-PAYSLIP-CREATE | Employee creates payslip request | Payslip |
| PASS | API-PAYSLIP-APPROVE | HR approves payslip request | Payslip |
| PASS | API-PROFILE-CREATE | Employee creates profile change request | Profile |
| PASS | API-PROFILE-DUP-PENDING | Second pending profile request blocked | Profile |
| PASS | API-PROFILE-APPROVE | HR approves profile change (applies fields) | Profile |
| PASS | FUNC-PROFILE-APPLIED | Approved profile fields persisted on Employee | Profile |
| PASS | API-NOTIF-PENDING | HR GET notifications pending | Notifications |
| PASS | API-NOTIF-SHAPE | Pending notifications include total + items | Notifications |
| PASS | API-MALFORMED-JSON | Malformed JSON rejected | API |
| PASS | API-ME-PROFILE | GET /api/me/profile | API |
| FAIL | API-CAREERS-PUBLIC | Public careers jobs list | API |
| PASS | API-REGISTER-INVALID | Register invalid payload rejected | Auth |
| PASS | API-CHGPW-UNAUTH | Change password requires auth | Auth |
| PASS | UI-FINANCE-PAYROLL | Finance can open payroll page | RBAC/UI |
| PASS | EXISTING-VERIFY-PHASE5 | npm run verify:phase5 | Regression |
| FAIL | EXISTING-VERIFY-PHASE6 | npm run verify:phase6 (RBAC unit) | Regression |
| PASS | EXISTING-VERIFY-PHASE7 | npm run verify:phase7 | Regression |
| PASS | EXISTING-VERIFY-PHASE8 | npm run verify:phase8 | Regression |
| FAIL | EXISTING-VERIFY-PHASE10 | npm run verify:phase10 E2E | Regression |
| PASS | RBAC-SETTINGS-EMP | canAccessPath EMPLOYEE /dashboard/settings (current code) | RBAC |
