# FINAL QA REPORT — WorkNest HCM

**Date:** 2026-08-13  
**Audit type:** Complete testing audit (phased execution)  
**Application code modified during audit:** No  
**Environment:** Local Next.js (`http://localhost:3000`) + seeded demo data on cloud Supabase Postgres  
**Destructive DB tests:** Blocked (no dedicated `TEST_DATABASE_URL`; remote DB treated as non-destructive)

---

## 1. Executive Summary

WorkNest HCM was audited across **database, functional/API, auth/RBAC/security, UI/E2E, performance, error handling, and regression**.

| Phase | Report | Tests | Pass | Fail | Blocked/Skip | Status |
|-------|--------|------:|-----:|-----:|-------------:|--------|
| 1 Database | `DATABASE_TEST_REPORT.md` | 229 | 216 | 7 | 6 | PASS WITH ISSUES |
| 2 Functional/API | `FUNCTIONAL_API_TEST_REPORT.md` | 127 | 106 | 21 | 0 | PASS WITH ISSUES |
| 3 Auth/Security | `SECURITY_AUTH_TEST_REPORT.md` | 63 | 59 | 3 | 1 | PASS WITH ISSUES |
| 4 UI/E2E/Perf/Error/Regression | `UI_E2E_PERF_ERROR_TEST_REPORT.md` + `REGRESSION_TEST_REPORT.md` | 80 | 74 | 6 | 0 | PASS WITH ISSUES |

**Combined executed tests (phase runners):** **499** — **455 PASS**, **37 FAIL**, **7 BLOCKED/SKIP** (phase-local IDs; some FAIL rows are contract/test-debt, not production crashes).

**Overall audit verdict: PASS WITH ISSUES**

Core auth, page RBAC, leave approve flows, IDOR protections on key ESS APIs, password hashing, middleware API auth, and major dashboard UI surfaces work. Highest-priority product risks are **stored XSS via SVG avatars**, **tenant isolation relying on app JOINs without `companyId` on core tables**, **missing versioned migrations**, and **ESS create APIs requiring `employeeId` in body**.

---

## 2. Project Architecture

| Layer | Technology |
|-------|------------|
| UI + API | Next.js App Router (TypeScript), React 19 |
| Auth | Auth.js / NextAuth (credentials + JWT) |
| ORM / DB | Prisma → Supabase PostgreSQL |
| Files | Supabase Storage (`avatars`, `cnic`, `documents`) |
| Deploy shape | Single Next app (no separate backend process) |

**Pattern:** Server Components read Prisma (tenant-scoped helpers); mutations via `/api/*` + Zod validation + shared `api-client`.

---

## 3. Features Tested

See also `FEATURE_INVENTORY.md`.

Covered: login/roles, dashboard ESS (leave, attendance, expense, travel, helpdesk, tasks, training, performance, community, settings, my-payslips, regularization), HR modules (employees, payroll, alerts, separation, recruitment, onboarding, reports, letters, manpower, profile/payslip requests), leave balance/approve, payslip + profile change workflows, notifications pending, careers (with company query), health, upload guards, export RBAC, biometric devices (HR), existing `verify:phase5–10` suites.

**Not fully covered:** deep community DM paths, payroll run mark-paid edge matrix, employee import commit, iclock/ADMS biometric device protocol, large-tenant pagination stress, browser console/Playwright visual matrix, DB RLS, destructive unique/FK/transaction suite.

---

## 4. Database Testing Results

| Metric | Value |
|--------|------:|
| Total | 229 |
| Passed | 216 |
| Failed | 7 |
| Blocked | 6 |

**Status:** PASS WITH ISSUES  

Passed live checks: tables present, PKs, unique indexes, no obvious orphans / cross-company mismatches sampled, passwords bcrypt-shaped.  
Blocked: destructive unique/FK/transaction tests (no safe local test DB).

Details: `TESTING/DATABASE_TEST_REPORT.md`

---

## 5. Functional Testing Results

Priority happy/negative paths for ESS + HR approvals exercised via HTTP + page access. Leave create/approve, payslip request, profile change + DB apply verified.

Details: `TESTING/FUNCTIONAL_API_TEST_REPORT.md`, `TESTING/FEATURE_INVENTORY.md`

---

## 6. API Testing Results

~90 API route modules discovered; priority matrix tested. Many GET 405 failures are **POST-only / RSC-list** contracts (not crashes). Real product gaps: ESS creates need `employeeId`; careers requires `?company=`; `/api/tasks/daily` is manager-only (403 for employee).

---

## 7. Authentication Results

Logins (employee/HR/admin), bad password/email/empty, case-insensitive email, inactive user blocked, session without password hash, unauth API 401, dashboard redirect, open-redirect probe passed.

Gaps: no login rate-limit/lockout after repeated failures.

---

## 8. Authorization Results

Page RBAC (payroll/employees/alerts/separation/HR request queues) verified for employee deny / HR-finance allow. API IDOR probes for leave/expense/attendance/travel/balance passed. Middleware blocks unauthenticated `/api/*` (except public).

Note: Phase 2 “CRITICAL” employee GET→405 rows are **method/contract**, not proven privilege escalation (page RBAC + Phase 3 IDOR still hold).

---

## 9. Security Results

| Metric | Value |
|--------|------:|
| Total | 63 |
| Passed | 59 |
| Failed | 3 |

**Status:** PASS WITH ISSUES  

Verified: bcrypt compare, service-role server-only, exe upload reject, mass-assignment ignore on profile privilege fields, benign SQLi/XSS probes, security headers (XCTO/XFO).  
Failed: SVG avatar with script accepted (**HIGH**), no login lockout (**MEDIUM**), known default temp password `Welcome@123` (**MEDIUM**).

Details: `TESTING/SECURITY_AUTH_TEST_REPORT.md`

---

## 10. Performance Results

Controlled (non-DoS) probes: concurrent 8× health OK; concurrent key pages OK; leave balance averages **~8s** under remote Supabase (MEDIUM); oversized leave reason not length-capped (MEDIUM). Dev SSR budgets for login/dashboard generally acceptable with remote DB.

---

## 11. UI Results

Employee ESS + HR module page smoke: **38/38 PASS** (including intentional employee redirect from `/dashboard/attendance/mark`). Login/register load, viewport meta, form markers, responsive class heuristics passed. No Playwright console matrix in this audit.

---

## 12. Attendance Results

Employee can mark attendance on leave-free dates (Phase 4 E2E + DB verify). Product correctly returns **409** when marking on approved leave day (`verify:phase10` brittle). Physical/biometric ADMS paths not deeply exercised.

---

## 13. Data Integrity Results

App-layer tenant joins verified in read-only DB tests. Missing denormalized `companyId` on many operational tables increases risk if a query omits joins. Free-string statuses allow invalid values at DB level. `PerformanceReview.reviewerId` lacks FK. Explicit `onDelete` missing on some relations (defaults Restrict).

---

## 14. Regression Results

| Suite | Result |
|-------|--------|
| `verify:phase5` | PASS (final Phase 4 run) |
| `verify:phase6` | FAIL (stale: employee Settings) |
| `verify:phase7` | PASS |
| `verify:phase8` | PASS |
| `verify:phase10` | FAIL (leave-day attendance date) |
| Login / me / dashboard smokes | PASS |

Details: `TESTING/REGRESSION_TEST_REPORT.md`

---

## 15. Test Automation Coverage

| Level | Status |
|-------|--------|
| Unit | Limited (`verify:phase6/7/8` script assertions) |
| Integration / API | Strong via `TESTING/run-*-tests.ts` |
| Database | Strong static + read-only live; destructive BLOCKED |
| E2E | Partial (`verify:phase10` + Phase 4 tagged flows) |
| Security | Dedicated Phase 3 runner |
| UI browser automation | Not used (fetch/HTML smoke only) |

Runners:

- `TESTING/run-database-tests.ts`
- `TESTING/run-functional-api-tests.ts`
- `TESTING/run-security-auth-tests.ts`
- `TESTING/run-ui-e2e-perf-tests.ts`

---

## 16–20. Bugs Found (deduplicated, ranked)

> **Ranking note:** Phase runners sometimes labeled HTTP 405 “forbidden GET” as CRITICAL. Final ranking below uses **risk judgment**. Duplicate findings across phases are merged. IDs in parentheses are original phase bug IDs.

### Severity counts (unique product/test findings)

| Severity | Unique bugs |
|----------|------------:|
| CRITICAL | 0 |
| HIGH | 6 |
| MEDIUM | 15 |
| LOW | 3 |
| **Total unique** | **24** |

*(Plus informational test-debt items called out separately.)*

---

### CRITICAL

_None confirmed._ No proven authentication bypass or cross-tenant data leak was reproduced. Phase 2 CRITICAL 405 rows are reclassified under MEDIUM (API contract).

---

### HIGH

| Rank | Final ID | Title | Area | Original IDs | Expected | Actual | Recommended fix |
|-----:|----------|-------|------|--------------|----------|--------|-----------------|
| 1 | **BUG-FINAL-001** | SVG avatar upload accepts `image/svg+xml` with script (stored XSS risk) | Security / Upload | BUG-SEC-002 | Reject or sanitize SVG for avatars | HTTP 200 accepted | Remove `image/svg+xml` from avatar MIME allow-list; or serve as attachment / sanitize |
| 2 | **BUG-FINAL-002** | Core operational tables lack `companyId` (tenant via JOIN only) | Database / Multi-tenant | BUG-DB-003 | Denormalized `companyId` (or DB RLS) on leave/attendance/payroll/expense/etc. | Missing on many core models | Add `companyId` + indexes/RLS; keep fail-closed app filters |
| 3 | **BUG-FINAL-003** | No versioned Prisma migrations (`db push` only) | Database / Migrations | BUG-DB-001 | `prisma/migrations` history | No migrations directory | Adopt `prisma migrate` for reproducible deploys |
| 4 | **BUG-FINAL-004** | ESS create APIs require `employeeId` in body (expense/travel/ticket) | API / UX | BUG-API-016/017/018, BUG-P4-006, BUG-REG-003 | Self-scoped create from session | HTTP 400 validation without `employeeId` | Default `employeeId` from session for ESS; keep override for HR |
| 5 | **BUG-FINAL-005** | Known default temp password on employee import (`Welcome@123`) | Security / Auth | BUG-SEC-003 | Random per-user temp password | `DEFAULT_TEMP_PASSWORD` in source | Generate random temps; force change on first login |
| 6 | **BUG-FINAL-006** | Oversized leave reason (~1.5MB) not rejected by validation | API / Perf / Abuse | BUG-P4-003 | 400/413 on max length | Processed until business conflict (409) | Cap string/body size in Zod + reverse proxy |

---

### MEDIUM

| Rank | Final ID | Title | Area | Original IDs | Notes / fix |
|-----:|----------|-------|------|--------------|-------------|
| 7 | **BUG-FINAL-007** | No login rate-limit / lockout after repeated failures | Security | BUG-SEC-001 | Add rate limit / temporary lockout / CAPTCHA on credentials callback |
| 8 | **BUG-FINAL-008** | Leave balance API slow (~8s avg) under remote DB | Performance | BUG-P4-002 | Optimize `getLeaveBalance`; reduce round-trips; cache; indexes |
| 9 | **BUG-FINAL-009** | Status/role fields are free `String` (no DB enums/CHECKs) | Database | BUG-DB-002 | Prisma enums or PostgreSQL CHECKs |
| 10 | **BUG-FINAL-010** | `LeaveRequest.employee` missing explicit `onDelete` | Database | BUG-DB-004 | Set explicit `onDelete` (Restrict recommended) |
| 11 | **BUG-FINAL-011** | `Attendance.employee` missing explicit `onDelete` | Database | BUG-DB-005 | Same as above |
| 12 | **BUG-FINAL-012** | `PerformanceReview.reviewerId` has no FK relation | Database | BUG-DB-006 | Add FK to Employee/User |
| 13 | **BUG-FINAL-013** | GET list missing on several HR APIs (405) — contract mismatch | API | BUG-API-002…011 | Document POST-only / RSC lists, or add authenticated GET list handlers |
| 14 | **BUG-FINAL-014** | Employee GET forbidden checks return 405 instead of 403 | RBAC/API contract | BUG-API-012…015 | Prefer 403 on disallowed methods for clearer authz semantics (optional) |
| 15 | **BUG-FINAL-015** | `GET /api/tasks/daily` returns 403 for employee | API / Product | BUG-API-001 | Expected if manager-only; hide UI entry for employees or clarify |
| 16 | **BUG-FINAL-016** | Careers jobs without `?company=` returns 400 | API | BUG-API-019, ERR-CAREERS-QUERY | Document required query; optional default company for demo |
| 17 | **BUG-FINAL-017** | `verify:phase6` stale vs ESS Settings access | Regression / Test debt | BUG-API-020, BUG-P4-004, BUG-REG-001 | Update script to allow EMPLOYEE `/dashboard/settings` |
| 18 | **BUG-FINAL-018** | `verify:phase10` brittle leave-day attendance conflict | Regression / Test debt | BUG-API-021, BUG-P4-005, BUG-REG-002 | Pick leave-free date in E2E (product 409 is correct) |
| 19 | **BUG-FINAL-019** | Pending payslip request blocks new create (409) during retest | E2E / Product rule | BUG-P4-001 | Product correct; clean pending between runs or accept 409 in tests |
| 20 | **BUG-FINAL-020** | No DB RLS asserted for multi-tenant isolation | Database / Security | (Phase 1 notes) | Consider Supabase RLS as defense-in-depth |
| 21 | **BUG-FINAL-021** | Destructive unique/FK/transaction tests blocked | Test coverage gap | Phase 1 BLOCKED×6 | Provide local `TEST_DATABASE_URL` |

---

### LOW

| Rank | Final ID | Title | Area | Original IDs | Fix |
|-----:|----------|-------|------|--------------|-----|
| 22 | **BUG-FINAL-022** | `LeaveRequest.leaveTypeId` not indexed | Database | BUG-DB-007 | `@@index([leaveTypeId])` |
| 23 | **BUG-FINAL-023** | API surface beyond priority matrix not exercised | Coverage | Phase 2 note | Extend runners for payroll run, import, community, ADMS |
| 24 | **BUG-FINAL-024** | No Playwright/browser console error sweep | UI coverage | Phase 4 note | Add smoke Playwright for login→dashboard→leave |

---

## Bug detail templates (top HIGH)

### BUG-FINAL-001 — SVG avatar XSS risk

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-FINAL-001 |
| **TITLE** | SVG upload with script accepted as avatar |
| **SEVERITY** | HIGH |
| **AREA** | Security |
| **ENVIRONMENT** | localhost:3000 / demo |
| **PRECONDITION** | Employee/HR logged in |
| **STEPS TO REPRODUCE** | 1. Authenticate 2. POST avatar as `image/svg+xml` containing script 3. Observe HTTP 200 |
| **EXPECTED RESULT** | Reject SVG or sanitize |
| **ACTUAL RESULT** | Accepted |
| **DATABASE IMPACT** | File metadata/URL stored |
| **SECURITY IMPACT** | Elevated stored XSS risk if SVG rendered inline |
| **EVIDENCE** | Phase 3 `SEC-UPLOAD-SVG` |
| **RECOMMENDED FIX** | Disallow SVG for avatars; raster-only (PNG/JPEG/WebP) |

### BUG-FINAL-002 — Missing companyId on core tables

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-FINAL-002 |
| **TITLE** | Core operational tables lack companyId |
| **SEVERITY** | HIGH |
| **AREA** | Database / Multi-tenant |
| **ENVIRONMENT** | Schema + remote DB read-only |
| **PRECONDITION** | Inspect `prisma/schema.prisma` |
| **STEPS TO REPRODUCE** | Confirm LeaveRequest/Attendance/PayrollRecord/etc. have no `companyId` |
| **EXPECTED RESULT** | Row-level tenant column or RLS |
| **ACTUAL RESULT** | Isolation via Employee→User.companyId joins |
| **DATABASE IMPACT** | Mis-scoped query could leak cross-tenant rows |
| **SECURITY IMPACT** | Defense-in-depth gap |
| **EVIDENCE** | Phase 1 `DB-TENANT-S-001` |
| **RECOMMENDED FIX** | Denormalize `companyId` + enforce in every query / RLS |

### BUG-FINAL-004 — ESS creates require employeeId

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-FINAL-004 |
| **TITLE** | Expense/travel/ticket create require employeeId in JSON body |
| **SEVERITY** | HIGH |
| **AREA** | API / Functional |
| **ENVIRONMENT** | localhost:3000 |
| **PRECONDITION** | Employee session |
| **STEPS TO REPRODUCE** | POST `/api/expense` (or travel/tickets) without `employeeId` |
| **EXPECTED RESULT** | Self create succeeds |
| **ACTUAL RESULT** | HTTP 400 VALIDATION |
| **DATABASE IMPACT** | None |
| **SECURITY IMPACT** | Low (fail closed); UX/integration risk |
| **EVIDENCE** | Phase 2 + Phase 4 regression |
| **RECOMMENDED FIX** | Default from session for ESS roles |

---

## 21. Recommendations (priority order)

1. **Block SVG avatars** (or sanitize) — quick security win.  
2. **Default ESS `employeeId` from session** for expense/travel/tickets.  
3. **Adopt Prisma Migrate** + plan `companyId` denormalization / RLS.  
4. **Replace default import password** with random + forced reset.  
5. **Cap upload/body/string sizes**; add login rate limiting.  
6. **Optimize leave balance** queries (largest measured API latency).  
7. **Refresh stale verify scripts** (phase6 settings; phase10 leave-free dates).  
8. Stand up **local TEST_DATABASE_URL** to unblock destructive integrity tests.  
9. Expand automation to payroll run, import commit, biometric ADMS, Playwright smoke.

---

## 22. Remaining Risks

- App-only tenant isolation without RLS / `companyId` on legacy tables.  
- Remote-DB latency masks/amplifies performance issues in prod regions.  
- Incomplete API GET surface may confuse integrators.  
- Biometric/ADMS and payroll financial edge cases under-tested.  
- Email delivery mocked — alert notification delivery not production-verified.  
- Destructive constraint tests never executed against a safe clone.

---

## Artifact index

| File | Purpose |
|------|---------|
| `TESTING/DATABASE_TEST_REPORT.md` | Phase 1 |
| `TESTING/FEATURE_INVENTORY.md` | Feature map |
| `TESTING/FUNCTIONAL_API_TEST_REPORT.md` | Phase 2 |
| `TESTING/SECURITY_AUTH_TEST_REPORT.md` | Phase 3 |
| `TESTING/UI_E2E_PERF_ERROR_TEST_REPORT.md` | Phase 4 |
| `TESTING/REGRESSION_TEST_REPORT.md` | Regression extract |
| `TESTING/*-test-results.json` | Machine-readable logs |
| `TESTING/run-*-tests.ts` | Audit runners |

---

## Final command fulfillment

Tests were **actually executed** against a running local server and cloud-backed demo DB (read-only / tagged inserts only). Application business code was **not** modified to pass tests. Bugs are reported with reproduction steps; fixes await explicit request.
