# REGRESSION TEST REPORT — WorkNest HCM

**Date:** 2026-08-13T10:53:04.906Z  
**Phase:** 4 (regression section)  
**Base URL:** http://localhost:3000  
**Application code modified:** No  

## Summary

| Metric | Count |
|--------|------:|
| TOTAL | 10 |
| PASSED | 7 |
| FAILED | 3 |
| OTHER | 0 |

## Existing suites

- **REG-PHASE5** npm run verify:phase5: **PASS** — exit=0 tail=s openJobs=1 OK bankExport sampleRows=3 OK dashboardParallel 2455ms ALL PASSED in 35523ms npm warn Unknown env config "devdir". This will stop working in the next major version of npm. npm warn Unknown env config "devdir". This 
- **REG-PHASE6** npm run verify:phase6: **FAIL** — exit=1 tail=ike-flow-HCM\software complete like FLow HCM\hcm-platform\node_modules\ts-node\src\index.ts:1621:12) at Module.load (node:internal/modules/cjs/loader:1481:32) at Module._load (node:internal/modules/cjs/loader:1300:12) at Tracing
- **REG-PHASE7** npm run verify:phase7: **PASS** — exit=0 tail=K login email normalize OK query + upload schemas OK field-level error helpers ALL PASSED npm warn Unknown env config "devdir". This will stop working in the next major version of npm. npm warn Unknown env config "devdir". This 
- **REG-PHASE8** npm run verify:phase8: **PASS** — exit=0 tail=es paginate; payroll uses groupBy; bulk /api/attendance/bulk; JWT 10m; React.cache tenant npm warn Unknown env config "devdir". This will stop working in the next major version of npm. npm warn Unknown env config "devdir". This 
- **REG-PHASE10** npm run verify:phase10 E2E: **FAIL** — exit=1 tail=\software complete like FLow HCM\hcm-platform\scripts\verify-phase10-e2e.ts:43:20) at main (D:\Software-complete_like-flow-HCM\software complete like FLow HCM\hcm-platform\scripts\verify-phase10-e2e.ts:353:5) at processTicksAndR

## Critical smokes

- **REG-LOGIN-SMOKE**: **PASS** — Regression: employee login still works
- **REG-ME-PROFILE**: **PASS** — Regression: /api/me/profile returns self
- **REG-DASH-SMOKE**: **PASS** — Regression: dashboard still loads
- **REG-ADMIN-DASH**: **PASS** — Regression: admin dashboard loads
- **REG-EXPENSE-EMPID**: **FAIL** — Regression probe: expense create without employeeId

## Regression bugs

### BUG-REG-001: npm run verify:phase6

- **Severity:** MEDIUM
- **Expected:** exit 0
- **Actual:** exit=1 tail=ike-flow-HCM\software complete like FLow HCM\hcm-platform\node_modules\ts-node\src\index.ts:1621:12) at Module.load (node:internal/modules/cjs/loader:1481:32) at Module._load (node:internal/modules/cjs/loader:1300:12) at TracingChannel.traceSync (node:diagnostics_channel:328:14) 
- **Steps:** npm run verify:phase6
- **Fix:** Update brittle verify script or product rule; do not weaken production checks blindly

### BUG-REG-002: npm run verify:phase10 E2E

- **Severity:** MEDIUM
- **Expected:** exit 0
- **Actual:** exit=1 tail=\software complete like FLow HCM\hcm-platform\scripts\verify-phase10-e2e.ts:43:20) at main (D:\Software-complete_like-flow-HCM\software complete like FLow HCM\hcm-platform\scripts\verify-phase10-e2e.ts:353:5) at processTicksAndRejections (node:internal/process/task_queues:103:5) 
- **Steps:** npm run verify:phase10
- **Fix:** Update brittle verify script or product rule; do not weaken production checks blindly

### BUG-REG-003: Regression probe: expense create without employeeId

- **Severity:** MEDIUM
- **Expected:** accepts self-scoped create OR clear validation
- **Actual:** HTTP 400 {"error":"Invalid input","code":"VALIDATION","details":{"fields":{"employeeId":"Invalid input"}}}
- **Steps:** POST /api/expense without employeeId as employee
- **Fix:** Default employeeId from session for ESS creates (or document required field in UI)


## Notes

- `verify:phase6` may fail if it still expects employees blocked from Settings (product now allows ESS Settings).
- `verify:phase10` may fail on attendance/leave date conflicts (brittle date selection).
- Full Phase 4 details: `TESTING/UI_E2E_PERF_ERROR_TEST_REPORT.md`
