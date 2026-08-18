# UI Responsiveness Audit — WorkNest HCM

**Date:** 2026-08-13  
**Scope:** Frontend layout/CSS only (no API/DB/permission changes)  
**Stack:** Next.js App Router, Tailwind v4, hand-rolled components  

| Component/page | Current problem | Mobile issue | Tablet issue | Desktop issue | Recommended solution |
|----------------|-----------------|--------------|--------------|---------------|----------------------|
| `dashboard/layout.tsx` | Fixed `p-6`; sidebar always in flow | Content squeezed beside `w-60` | Same | OK | Responsive padding; `min-w-0`; drawer below `lg` |
| `SidebarClient.tsx` | Always visible `w-60`/`w-16`; no off-canvas | Permanent width loss; no hamburger | Collapse icons only | Collapse OK | Overlay drawer `<lg`; keep desktop collapse |
| `Topbar.tsx` | No menu control; `px-6` | Overlap risk; search hidden | Search OK at `md` | OK | Hamburger; tighter padding; touch targets |
| `TopbarSearch.tsx` | `hidden md:block` `w-64` | No search | OK | OK | Icon/popover search on small screens |
| Auth `LoginClient` / `RegisterClient` | Panel `hidden lg:flex` | Mostly OK | OK | Split layout | Light pass only |
| `DashboardPanels.tsx` | Partial breakpoints | Some dense grids | OK-ish | OK | Align remaining grids |
| `employees/page.tsx` | Table `overflow-hidden` only | Columns clip | Tight | OK | `ResponsiveTable` + `min-w` |
| `leave/LeaveContent.tsx` | `grid-cols-3`; table no scroll | Stats crush; table overflow | Tight | OK | Responsive grid + table wrap |
| `attendance/*` | Table no scroll; ESS `grid-cols-3` | Overflow / crush | Tight | OK | Same |
| `payroll/PayrollContent.tsx` | Already `overflow-x-auto` `min-w-[960px]` | Scroll OK | Scroll OK | OK | Keep; share primitive |
| `expense` / `travel` / `helpdesk` | `grid-cols-4`; tables | Overflow | Tight | OK | Grids + table wrap |
| `recruitment` / `training` / `separation` | Same pattern | Overflow | Tight | OK | Same |
| `performance` / `alerts` / `hr-letters` / `reports` | Mixed grids/tables | Overflow | Partial | OK | Same |
| Settings managers | Tables no scroll; forms | Overflow | OK | OK | Table wrap |
| Forms (leave/employee/task/ticket) | Some bare `grid-cols-2/3/4` | Crushed inputs | OK | OK | `grid-cols-1 sm:…` |
| Modals (community/events/tasks) | Ad-hoc `fixed inset-0` | May exceed viewport | OK | OK | `ModalShell` max-height/scroll |
| `CommunityChat.tsx` | Has mobile list toggle | Mostly OK | OK | OK | Preserve; fix shell conflicts only |
| Charts | Metric cards only | N/A | N/A | N/A | Responsive card grids |

**Breakpoint strategy:** base phone → `sm`/`md` content → shell drawer until `lg` → persistent sidebar `lg+`.
