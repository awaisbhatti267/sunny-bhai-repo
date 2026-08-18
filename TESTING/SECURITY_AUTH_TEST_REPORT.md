# SECURITY / AUTH / RBAC TEST REPORT — WorkNest HCM

**Date:** 2026-08-13T10:08:56.803Z  
**Phase:** 3 — Authentication, Authorization, Security  
**Application code modified:** No  
**Destructive actions:** None (no password resets, no user deactivation, no mass deletes)  
**Base URL:** http://localhost:3000  

## Summary

| Metric | Count |
|--------|------:|
| TOTAL TESTS | 63 |
| PASSED | 59 |
| FAILED | 3 |
| SKIPPED | 1 |
| INFO | 0 |

### Failure severity

| Severity | Count |
|----------|------:|
| CRITICAL | 0 |
| HIGH | 1 |
| MEDIUM | 2 |
| LOW | 0 |

## Scope covered

- Authentication: login success/fail, case email, session shape, unauth API/page, invalid token, open-redirect probe, light brute-force observation
- Authorization: page RBAC matrix, API privilege checks, finance payroll
- IDOR: leave/expense/attendance/travel/balance/profile-approve cross-employee probes
- Injection: benign SQLi/XSS probes
- Upload: exe reject, traversal filename, SVG XSS risk, unauth upload
- Headers / secrets: CTO/XFO, service role server-only, bcrypt usage, middleware API auth, known temp password

## Overall security status

**PASS WITH ISSUES**

## Bugs / findings


### BUG-SEC-001: Login rate-limit / lockout after repeated failures

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-SEC-001 |
| **TITLE** | Login rate-limit / lockout after repeated failures |
| **SEVERITY** | MEDIUM |
| **AREA** | Security |
| **ENVIRONMENT** | http://localhost:3000 (local/demo; non-destructive) |
| **TEST ID** | AUTH-NO-LOCKOUT |
| **PRECONDITION** | Seeded demo users; server running |
| **EXPECTED RESULT** | Rate limit or temporary lockout after repeated failures |
| **ACTUAL RESULT** | No lockout/rate-limit detected after 5 failures; valid login still immediate |
| **SECURITY IMPACT** | Hardening gap |
| **EVIDENCE** | n/a |
| **RECOMMENDED FIX** | Add rate limiting / lockout / CAPTCHA on /api/auth/callback/credentials |

**STEPS TO REPRODUCE**
1. 5 wrong passwords
2. Then correct Emp@123456


### BUG-SEC-002: SVG upload with script should be rejected for avatars (XSS risk)

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-SEC-002 |
| **TITLE** | SVG upload with script should be rejected for avatars (XSS risk) |
| **SEVERITY** | HIGH |
| **AREA** | Security |
| **ENVIRONMENT** | http://localhost:3000 (local/demo; non-destructive) |
| **TEST ID** | SEC-UPLOAD-SVG |
| **PRECONDITION** | Seeded demo users; server running |
| **EXPECTED RESULT** | reject SVG for avatar or sanitize |
| **ACTUAL RESULT** | HTTP 200 accepted |
| **SECURITY IMPACT** | Elevated risk if exploitable |
| **EVIDENCE** | n/a |
| **RECOMMENDED FIX** | Remove image/svg+xml from AVATAR_ALLOWED_MIMES or serve with Content-Disposition:attachment |

**STEPS TO REPRODUCE**
1. POST avatar xss.svg image/svg+xml


### BUG-SEC-003: Employee import uses well-known default temp password (policy risk)

| Field | Value |
|-------|-------|
| **BUG ID** | BUG-SEC-003 |
| **TITLE** | Employee import uses well-known default temp password (policy risk) |
| **SEVERITY** | MEDIUM |
| **AREA** | Security |
| **ENVIRONMENT** | http://localhost:3000 (local/demo; non-destructive) |
| **TEST ID** | SEC-TEMP-PASSWORD |
| **PRECONDITION** | Seeded demo users; server running |
| **EXPECTED RESULT** | random per-user temp password |
| **ACTUAL RESULT** | Welcome@123 / DEFAULT_TEMP_PASSWORD found in src/lib |
| **SECURITY IMPACT** | Hardening gap |
| **EVIDENCE** | n/a |
| **RECOMMENDED FIX** | Generate random temp passwords; force change on first login |

**STEPS TO REPRODUCE**
1. Inspect employee-import-commit.ts and DEFAULT_TEMP_PASSWORD definition


---

## Full log

| Status | ID | Name | Area |
|--------|----|------|------|
| PASS | SEC-CONN-001 | Server health reachable | Auth |
| PASS | AUTH-OK-EMP | Employee login succeeds | Auth |
| PASS | AUTH-OK-HR | HR login succeeds | Auth |
| PASS | AUTH-OK-ADMIN | Admin login succeeds | Auth |
| PASS | AUTH-BAD-PW | Wrong password rejected | Auth |
| PASS | AUTH-BAD-EMAIL | Unknown email rejected | Auth |
| PASS | AUTH-EMPTY | Empty credentials rejected | Auth |
| PASS | AUTH-CASE-EMAIL | Email login is case-insensitive | Auth |
| PASS | AUTH-SESSION-NO-PW | Session JSON does not expose password hash | Auth |
| PASS | AUTH-SESSION-HAS-ROLE | Session includes user role | Auth |
| PASS | AUTH-UNAUTH-_api_me_profile | Unauthenticated blocked: /api/me/profile | Auth |
| PASS | AUTH-UNAUTH-_api_employees | Unauthenticated blocked: /api/employees | Auth |
| PASS | AUTH-UNAUTH-_api_leave | Unauthenticated blocked: /api/leave | Auth |
| PASS | AUTH-UNAUTH-_api_upload | Unauthenticated blocked: /api/upload | Auth |
| PASS | AUTH-UNAUTH-_api_settings | Unauthenticated blocked: /api/settings | Auth |
| PASS | AUTH-UNAUTH-_api_export_module_employees | Unauthenticated blocked: /api/export?module=employees | Auth |
| PASS | AUTH-PUBLIC-_api_health | Public OK: /api/health | Auth |
| PASS | AUTH-PUBLIC-_api_auth_csrf | Public OK: /api/auth/csrf | Auth |
| PASS | AUTH-PUBLIC-_api_careers_jobs_company_worknest_demo | Public OK: /api/careers/jobs?company=worknest-demo | Auth |
| PASS | AUTH-DASH-REDIRECT | Unauth /dashboard redirects to login | Auth |
| PASS | AUTH-OPEN-REDIRECT | Login callbackUrl does not open-redirect to external evil host | Security |
| FAIL | AUTH-NO-LOCKOUT | Login rate-limit / lockout after repeated failures | Security |
| PASS | SEC-CSRF-NO-SESSION | State-changing API without session is rejected | Security |
| PASS | RBAC-PAGE-EMP-_dashboard | Employee allow /dashboard | RBAC |
| PASS | RBAC-PAGE-EMP-_dashboard_settings | Employee allow /dashboard/settings | RBAC |
| PASS | RBAC-PAGE-EMP-_dashboard_leave | Employee allow /dashboard/leave | RBAC |
| PASS | RBAC-PAGE-EMP-_dashboard_payroll | Employee deny /dashboard/payroll | RBAC |
| PASS | RBAC-PAGE-FIN-_dashboard_payroll | Finance allow /dashboard/payroll | RBAC |
| PASS | RBAC-PAGE-EMP-_dashboard_employees | Employee deny /dashboard/employees | RBAC |
| PASS | RBAC-PAGE-EMP-_dashboard_alerts | Employee deny /dashboard/alerts | RBAC |
| PASS | RBAC-PAGE-EMP-_dashboard_separation | Employee deny /dashboard/separation | RBAC |
| PASS | RBAC-PAGE-EMP-_dashboard_settings_profile_requests | Employee deny /dashboard/settings/profile-requests | RBAC |
| PASS | RBAC-PAGE-EMP-_dashboard_payroll_payslip_requests | Employee deny /dashboard/payroll/payslip-requests | RBAC |
| PASS | RBAC-PAGE-FIN-_dashboard_payroll_payslip_requests | Finance allow /dashboard/payroll/payslip-requests | RBAC |
| PASS | RBAC-PAGE-EMP-_dashboard_settings_departments | Employee deny /dashboard/settings/departments | RBAC |
| PASS | RBAC-PAGE-EMP-_dashboard_manpower | Employee deny /dashboard/manpower | RBAC |
| PASS | RBAC-API-EMP-_api_biometric_devices | Employee cannot GET /api/biometric/devices | RBAC |
| PASS | RBAC-API-EMP-_api_export_module_payroll_from_2026_01_ | Employee cannot GET /api/export?module=payroll&from=2026-01-01&to=2026-12-31 | RBAC |
| PASS | RBAC-API-EMP-_api_payroll_run | Employee cannot POST /api/payroll/run | RBAC |
| PASS | RBAC-API-EMP-_api_profile_change_requests_does_not_ex | Employee cannot PATCH /api/profile-change-requests/does-not-exist | RBAC |
| PASS | IDOR-LEAVE-CREATE | Employee cannot create leave for another employee | IDOR |
| PASS | IDOR-LEAVE-BALANCE | Employee cannot read another employee's leave balance | IDOR |
| PASS | IDOR-EXPENSE | Employee cannot create expense for another employee | IDOR |
| PASS | IDOR-ATTENDANCE | Employee cannot mark attendance for another employee | IDOR |
| SKIP | IDOR-PROFILE-APPROVE | Employee cannot approve profile change requests | IDOR |
| PASS | IDOR-TRAVEL | Employee cannot create travel for another employee | IDOR |
| PASS | SEC-SQLI-BALANCE | SQLi-like employeeId in leave balance does not 500 / dump data | Security |
| PASS | SEC-XSS-LEAVE-REASON | XSS payload in leave reason does not cause 500 stack leak | Security |
| PASS | SEC-MASS-ASSIGN-PROFILE | Profile change ignores privilege fields (role/salary/password) | Security |
| PASS | SEC-UPLOAD-EXE | Executable .exe upload rejected | Security |
| PASS | SEC-UPLOAD-TRAVERSAL | Path-traversal filename does not 500 | Security |
| FAIL | SEC-UPLOAD-SVG | SVG upload with script should be rejected for avatars (XSS risk) | Security |
| PASS | SEC-UPLOAD-UNAUTH | Upload requires authentication | Security |
| PASS | SEC-HDR-XCTO | X-Content-Type-Options present (nosniff) | Security |
| PASS | SEC-HDR-XFO | X-Frame-Options or CSP frame-ancestors set | Security |
| PASS | SEC-ENV-EXAMPLE | .env.example does not embed real secrets | Security |
| PASS | SEC-SERVICE-ROLE-SERVER | SUPABASE_SERVICE_ROLE_KEY only used server-side helper | Security |
| PASS | SEC-BCRYPT-COMPARE | Login uses bcrypt.compare (not plaintext compare) | Security |
| PASS | SEC-MW-API-AUTH | Middleware blocks unauthenticated /api (except public) | Security |
| PASS | SEC-INVALID-TOKEN | Invalid session token yields 401 without stack traces | Security |
| PASS | SEC-ME-SCOPE | /api/me/profile returns only self profile | Security |
| PASS | AUTH-INACTIVE | Inactive user cannot login | Auth |
| FAIL | SEC-TEMP-PASSWORD | Employee import uses well-known default temp password (policy risk) | Security |
