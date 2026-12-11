---
name: shared-menus-and-dialogs
type: orc-plan
status: COMPLETED
source_brainstorm: none
planner: gpt-6.1-terra/medium
implementer: codex gpt-6.1-terra medium
dispatch: ctx_6d6eacd3ba04
created: 2026-12-01
phases: 4/4
size: M
files: 13
plan_time: n/a
plan_usage: n/a
---

# Plan: Shared menus and dialogs

## Plan (approved)

Share accessible anchored overlays and dialogs across existing consumers. Preserve current workflows and visual character. The separate button and panel styles spec is outside implementation scope.

| Phase | Goal | Files | Steps | Parallel safe | Effort | Size |
| --- | --- | ---: | ---: | --- | --- | --- |
| P1 | Share menus and choices | 4 | 3 | No | Medium | M |
| P2 | Standardize popovers and fix viewport toggle | 3 | 2 | Yes after P1 | Medium | M |
| P3 | Share dialog foundation and migrate confirmation | 2 | 2 | Yes after P1 | Medium | S |
| P4 | Migrate import and project dialogs | 4 | 3 | No | Medium | M |

Size M · 4 phases · 13 files · 2 parallel-safe phases · longest chain P1 → P3 → P4 · medium risk from portal, viewport, stacked-dialog, and focus behavior.

### Design decisions and UI spec

- Use the installed Radix menu, select, popover, dialog, and tooltip primitives. Keep navigation as links, project and color selections as choices, and commands as actions. Keep interactive informational popovers distinct from menus.
- Follow `docs/DESIGN.md` for compact web controls, selected indicators, anchored placement, pointer and keyboard support, and focus return. Use Tailwind v4 and existing semantic background, foreground, popover, card, border, accent, muted, and ring tokens across light, dark, and system themes.
- Keep existing trigger geometry and modal maximum widths. Portal overlays, align menus to their triggers, and constrain or flip content at viewport edges. Dialog content scrolls within short or narrow viewports.
- Keep existing labels. Use Lucide for icons and existing Button where already used. Give icon-only close controls accessible names and tooltips on hover and keyboard focus. Keep destructive confirmation actions labeled in text.
- Show visible hover, focus, selected, and disabled states. Communicate selection with accessible state and a visible indicator alongside any swatch. Preserve input and actionable import errors on failure. Target practical WCAG 2.2 AA, including contrast, keyboard operation, zoom and reflow, and reduced motion.
- Support arrow navigation, Home/End, Enter/Space, Escape, and appropriate Tab behavior for menus and selections. Restore trigger focus on Escape and selection where appropriate. Preserve focus on an outside pointer target.
- Trap dialog focus and lock background scrolling. Destructive confirmation initially focuses Cancel. Handle stacked confirmation and restore focus to its invoking control when dismissed. Import and Project Management dismiss through Escape or an explicit close control, and backdrop clicks leave them open. Preserve existing confirmation dismissal behavior.
- Avoid side-tab accent borders, gradient text, purple-blue or neon gradient fills, glassmorphism, nested cards, emoji icons, decorative glows and blobs, and uniform heavy rounding. Retain existing backdrop treatment where needed for modal separation.

### P1 · Shared menus and choices

- **Depends on** none. **UI** yes. **Parallel safe** no. **Effort** medium.
- **Files** Create `src/components/ui/anchored-menu.tsx`. Modify `src/components/ui/toolbox-dropdown.tsx`, `src/feature/collision-box-builder/components/MarkerColorDropdown.tsx`, and `src/feature/collision-box-builder/components/ProjectSwitcherDropdown.tsx`.
- **Steps** Wrap Radix dropdown-menu and select with shared styles, portals, collision handling, and selected indicators. Migrate Toolbox to router links with current-route indication and normal modifier-click behavior. Migrate both choice controls while preserving values, callbacks, labels, empty-project behavior, and swatches.
- **Acceptance and focused checks** Run `npm run dev` and exercise all three controls in both themes at typical and narrow widths. Verify pointer and keyboard selection, arrows, Home/End, Escape, visible focus, outside click, routing and modifier-click, selected announcements, long labels, and a long list with 50 projects. Check viewport-edge placement and the UI Avoid list.
- **Ripple tests** No existing automated tests identified. **Docs** none.

### P2 · Shared popovers

- **Depends on** P1. **UI** yes. **Parallel safe** yes alongside P3. **Effort** medium.
- **Files** Modify `src/components/ui/popover.tsx`, `src/feature/collision-box-builder/components/StorageSafetyBadge.tsx`, and `src/feature/collision-box-builder/components/ViewportToolbar.tsx`.
- **Steps** Use Radix Popover for positioning and dismissal while preserving controlled and uncontrolled usage, trigger composition, side, and alignment. Update both consumers and remove the viewport trigger's competing toggle. Name its icon trigger and preserve directional selection and viewport pointer behavior.
- **Acceptance and focused checks** Check both themes at typical and narrow widths. Verify one open per activation, visible focus, accessible storage information and directional controls, edge placement, Escape and outside input, focus return, setting and resetting direction, and pointer interaction with the viewport. Check the UI Avoid list.
- **Ripple tests** No existing automated tests identified. **Docs** none.

### P3 · Dialog foundation and confirmation

- **Depends on** P1. **UI** yes. **Parallel safe** yes alongside P2. **Effort** medium.
- **Files** Create `src/components/ui/dialog.tsx`. Modify `src/components/ui/confirmation-dialog.tsx`.
- **Steps** Build controlled Radix wrappers for the portal, overlay, title, description, close, focus management, and scroll containment. Migrate confirmation with its existing API and labels, Cancel as initial focus for destructive actions, and support for stacking above Project Management.
- **Acceptance and focused checks** Exercise deletion and clear-storage confirmation with keyboard and pointer in both themes at typical and narrow widths. Verify accessible name and description, visible focus, focus containment, blocked background interaction, Escape, focus restoration, and confirmation opened from Project Management. Check the UI Avoid list.
- **Ripple tests** No existing automated tests identified. **Docs** none.

### P4 · Import and Project Management dialogs

- **Depends on** P3. **UI** yes. **Parallel safe** no. **Effort** medium.
- **Files** Create `src/components/ui/tooltip.tsx`. Modify `src/feature/collision-box-builder/components/JSONImport.tsx`, `src/feature/collision-box-builder/components/ProjectManagement.tsx`, and `src/routes/collision-box-builder.tsx`.
- **Steps** Migrate both modal shells and remove the independent Project Management scroll lock. Add named Lucide close controls and shared tooltips. Preserve file selection and drop, preview, warnings, conflict choices, project actions, and nested confirmation. Coordinate route focus restoration, with a stable focusable fallback for drag-and-drop import. Constrain long content to the viewport and prevent backdrop dismissal in both dialogs.
- **Acceptance and focused checks** In both themes at typical and narrow widths, test valid and invalid file selection and drop, conflict choices, project rename/switch/delete, nested confirmation, Escape, explicit close, and clicks on the backdrop. Verify backdrop clicks leave both dialogs open, focus stays visible and returns appropriately, close tooltips work by keyboard, background scrolling is locked, and long content and errors remain usable. Check the UI Avoid list.
- **Ripple tests** No existing automated tests identified. **Docs** none.

### Overall acceptance and verification

- Existing menus, choice controls, popovers, and dialogs use shared foundations with semantics appropriate to their content. Navigation, viewport, confirmation, project, and import workflows are preserved.
- Run `npm run build` and `npm run lint`. There is no repository test script. Use `npm run dev` for focused browser checks. Report any checks that cannot be performed.
- **Owner-only manual checks** None required.
- **Risks** Verify the exact installed Radix TypeScript APIs, portal interaction with viewport handlers, focus restoration in stacked dialogs, and a stable target for drop-triggered imports.
- **Out of scope** Button and panel migration, visual redesign, new tools, catalog, persistence and backup format changes, generated route-tree edits, worktrees, and commits.

## Run log

### 1. Planned (2026-12-01)

- Planner: gpt-6.1-terra, medium effort
- Plan time: n/a
- Plan usage: n/a

### 2. Implementer started (2026-12-01)

- Codex gpt-6.1-terra, medium; dispatch ctx_6d6eacd3ba04.
- Pre-start usage: 41% session, 1% weekly.

### 3. Implementer report (2026-12-01)

- STATUS: partial; P1–P4 implemented by requested gpt-6-luna medium subagents; runtime identities unverified.
- FILES CHANGED: shared menu, popover, dialog and tooltip foundations and the plan's existing consumers; P4 also adjusted the P3 dialog foundation for stacking.
- CHECKS RUN: build passed, including independent rerun (chunk-size warning); lint passed with three existing warnings; diff check passed. No test script.
- OPEN ISSUES: all required browser acceptance scenarios remain unverified; browser host was unavailable.
- cost: stage=implement harness=codex model=gpt-6.1-terra/medium time=17m28s usage=+17% session, +3% weekly

### 4. Coordinator browser checks (2026-12-01)

- Toolbox navigation opened the builder; storage popover opened; clear-storage confirmation initially focused Cancel and dismissed with Escape.
- Import dialog opened with named close control; first Escape dismissed its automatically shown tooltip, second Escape closed the dialog.
- Project management opened; nested delete confirmation dismissed with Escape and restored focus to Delete. At 390 x 844 its dialog fit within the viewport without horizontal document overflow.
- Preview direction trigger could not be clicked: browser hit testing found the canvas at its center and computed pointer-events none on the button. Further investigation is needed to establish intended activation conditions.
- Remaining plan browser acceptance scenarios, including dark theme, file import, 50 projects, backdrop clicks, and full keyboard/viewport coverage, were not checked.

### 5. Browser findings sent (2026-12-01)

- User directed an Antigravity worker to investigate and fix the preview-direction pointer obstruction and Import tooltip/Escape behavior. Dispatch: ctx_0593bbfdec07; requested gemini-4-neon high.

### 6. Browser finding fixes (2026-12-01)

- Antigravity reported both findings fixed: collapsed viewport controls are hidden from focus and accessibility until expanded; dialog focus and Escape behavior were corrected, including modal shortcut handling.
- Worker reports focused desktop light-theme browser checks passed for toolbar, popover, import, project management, stacked confirmation and focus return. Build and lint passed; existing chunk-size and three lint warnings remain.
- Dark theme, narrow layout, import/drop and other plan acceptance scenarios remain unverified.

### 7. Independent review (2026-12-01)

- Claude reviewer verdict: fixes-needed, minor findings only; build and lint passed with existing warnings. Browser and visual acceptance not independently reviewed.
- Triage: focus return for Import was subsequently exercised by the Antigravity worker; the tooltip Escape handler implements the plan's first-Escape dialog dismissal. Remaining suggestions concern fallback outline, redundant state update, and permitted backdrop styling; no demonstrated functional defect. Dark, narrow, import/drop, long-list and edge placement checks remain unverified.

### 8. Closed (2026-12-11)
Marked COMPLETED at the owner's request (relayed by Gina): done means built and committed. Committed (2ecba7a). P1-P4 were implemented per the implementer report; the phase count had never been updated.
Open checks, carried to the release: Dark theme, narrow layout, import/drop, long list and edge placement checks.

<!-- run-log-end -->
