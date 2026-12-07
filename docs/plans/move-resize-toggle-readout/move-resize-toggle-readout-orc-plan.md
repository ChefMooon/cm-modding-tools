---
name: move-resize-toggle-readout
type: orc-plan
status: COMPLETED
impl_time: 9m00s
impl_usage: +1% session
models: [codex/gpt-6.1-terra, codex/gpt-6-luna (requested, unverified), antigravity/gemini-4-neon]
source_brainstorm: none
planner: sonnet/low
implementer: codex gpt-6.1-terra
dispatch: ctx_484ef236f047
created: 2026-12-07
phases: 1/1
size: M
files: 4
plan_time: 1m41s
plan_usage: +2% session
---
# Plan: move-resize-toggle-readout

## Plan (approved)

### Summary
Move the resize-handles toggle into `ViewportToolbar` as an icon button below the compass, and move the resize readout into a bottom-left stack above the "Facing" badge. The readout's live region stays mounted and is visually hidden when empty. No state, persistence or drag-logic changes.

Fit with the project: not checked (small layout change).

### Overview
| Phase | Goal | Files | Steps | parallel_safe | Effort | Size |
|---|---|---|---|---|---|---|
| P1 | Move toggle and readout, refresh screenshots | 4 | 5 | no | low | M |

`Size M · 1 phase · 4 files · 0 parallel_safe · longest chain P1 · risk low (layout only; browser behavior not yet run)`

### Design decisions
- **Owner decisions:** the toggle goes inside the expandable top-left toolbar; the readout goes bottom left. This supersedes the placement in `docs/plans/move-resize-shapes-viewport/`.
- **Props:** `CollisionViewport` passes its existing `showResizeHandles` and `onResizeHandlesChange` to `ViewportToolbar`. The route keeps the state and preference key, so it needs no edit.
- **Live region:** one always-rendered `role="status" aria-live="polite"` element, with `sr-only` when empty. No conditional rendering, `hidden`, `display:none` or `invisible`, which can lose announcements.
- **Stacking:** one bottom-anchored flex column holds the readout, then the badge. The badge doesn't move when the readout appears.
- **Docs:** no updates. `docs/ARCHITECTURE.md:36` mentions the handle preference and default, not its position.

#### UI spec
- **Source:** `docs/DESIGN.md` (clear states, stable control sizes, no color-only cues) and `docs/button-and-panel-styles-spec.md` (accessible names and tooltips for icon buttons). Web app, Tailwind v4, tokens in `src/index.css`.
- **Tokens:** `foreground`, `background`, `border`, `muted-foreground`, `ring`, in light and dark. No new tokens or hard-coded colors; the badge's `text-amber-500` stays.
- **Components:** existing `Button` (`variant="ghost" size="icon"`) and `Tooltip` from `src/components/ui`; lucide-react `Scaling` icon. No new components or dependencies.
- **Toggle:**
  - Sits directly after the compass `Popover`, inside `#viewport-toolbar-controls`.
  - Base: `h-9 w-9 rounded-lg border border-border/50`.
  - Off: `bg-background/90 text-foreground`, ghost hover.
  - On: `bg-foreground text-background border-foreground hover:bg-foreground/90 hover:text-background dark:hover:bg-foreground/90`.
  - Focus and pressed: shared `Button` ring and base-layer scale. No disabled, pending or error state.
- **Content:** `aria-label="Resize handles"` (constant), `aria-pressed` carries state. Tooltip `Resize handles: On` / `Resize handles: Off`, `side="right"`, `className="pointer-events-none"`, inside `<Tooltip disableHoverableContent>`.
- **Layout:**
  - Stack: `pointer-events-none absolute bottom-2.5 left-2.5 z-10 flex max-w-[calc(100%-6rem)] flex-col items-start gap-1.5`.
  - Readout with text: current border, background, padding, mono `text-[10px]`, `min-w-[14ch]`, `truncate`; `max-w-full` replaces `max-w-[45%]`; `text-left`; no positioning of its own.
  - Badge: same styling, minus `absolute bottom-2.5 left-2.5 z-10`.
- **Fit (estimated, not measured):** the expanded toolbar fits in the 320px viewport (section about 78px, within `max-h-56`) without meeting the stack. The longest readout (like `maxZ -15.75 — limit`, about 135px) shouldn't truncate.
- **Interaction:** Enter and Space toggle; inert while the toolbar is collapsed.
- **Accessibility:** practical WCAG 2.2 AA; named control, pressed state, visible focus, polite announcements.
- **Avoid:** side-tab accent borders, gradient text or neon and purple-blue fills, new glassmorphism, nested cards, emoji as icons, decorative glows, blobs or uniform heavy rounding. Existing `backdrop-blur` stays.

#### Side effects checked in code
- Collapsing the toolbar only closes the direction popover; handles stay on.
- Turning handles off cancels an active resize drag and clears the readout (`CollisionViewport.tsx:199-201` and `finish`). Move drags are unaffected. Keep this.

### Phases

#### P1: Move the toggle and readout (`ui: yes`)
**depends_on:** none · **parallel_safe:** no · **effort:** low · **docs:** none

**Files owned**
- `src/feature/collision-box-builder/components/ViewportToolbar.tsx`
- `src/feature/collision-box-builder/components/CollisionViewport.tsx`
- `docs/images/builder-light.png`
- `docs/images/builder-dark.png`

**Steps**
1. In `ViewportToolbar.tsx`, add props `showResizeHandles: boolean` and `onResizeHandlesChange: (show: boolean) => void`; add the toggle (`type="button"`) after `</Popover>` as specified above and import `Scaling`.
2. In `CollisionViewport.tsx`, pass both props to `<ViewportToolbar>` (about line 551).
3. Delete the "Handles" button (about lines 601-608); leave the axis buttons and step select.
4. Replace the badge (about 558-562) and readout (566) with the stack container. The readout is first and always rendered, `className={resizeReadout ? '<visible classes>' : 'sr-only'}` (do not combine `sr-only` with padding, border or min-width classes); the conditional badge is second.
5. Run build, lint and `npm run capture:readme-screenshots` (needs Edge). Open both PNGs: no Handles button top right and no empty box bottom right. The capture script needs no edit.

**Acceptance criteria**
- The expanded toolbar shows the toggle below the compass; collapsed, it is hidden and inert.
- Clicking flips the handles, `aria-pressed`, tooltip text and filled look. The choice survives reload; a fresh profile is off.
- The button stays 36x36 in both states, and hovering while on keeps the filled look.
- The top-right bar has only Free, X, Y, Z and the step select.
- With no resize text nothing visible renders, but the `role="status"` node stays in the DOM.
- With text, the readout is bottom left, above the badge when not facing North; the badge doesn't move.
- The stack doesn't block pointer events or overlap the gizmo.
- Accessible name and visible focus ring; existing tokens only; nothing from the Avoid line.

**Focused checks**
- `npm run build`, `npm run lint`.
- `npm run dev`, open `/collision-box-builder` at about 360px and 1440px wide, light and dark: expanded toolbar, toggle on and off, Facing badge. Report "visual check not run" if no browser is available.

### Acceptance criteria (overall)
- Expanding the top-left toolbar shows the toggle; it turns handles on and off and the choice survives a reload.
- The top-right bar has no Handles button.
- While resizing, the readout appears bottom left without overlapping the "Facing" badge.
- Nothing empty shows under the gizmo.
- `npm run build` and `npm run lint` pass.
- Resize and drag logic, the preference key and the default are unchanged.

### Checks (overall)
`npm run build`, `npm run lint`, `npm run capture:readme-screenshots`, `git diff --stat` (only the four owned files, plus this plan file). There is no test script.

### Manual checks (owner)
1. Open `/collision-box-builder`, select a shape, expand the top-left toolbar and turn handles on.
2. Drag a face handle: the readout appears bottom left, shows `— limit` at a bound untruncated, and disappears on release.
3. Face South and drag again: the readout sits above "Facing" and the badge doesn't move.
4. Repeat 2 and 3 at about 360px wide and in the other theme.
5. Collapse the toolbar (handles stay), reload (still on), turn off and reload (still off).
6. With a screen reader, resize once and confirm the value is announced, including the first update.

### Risks and open questions
- **Tab (pre-existing, planner finding):** `src/routes/collision-box-builder.tsx:313-321` calls `preventDefault` on Tab to cycle shapes outside text fields, so toolbar buttons are likely unreachable by Tab. Not in this plan; possible follow-up.
- **Discoverability:** the toolbar starts collapsed, with no cue that handles are on beyond the handles themselves.
- **Not run:** sizes are estimates; screen reader and drag behavior are untested.
- **Screenshots:** if Edge is unavailable, report it and leave the PNGs unchanged.

### Out of scope / do not touch
- Resize and drag logic, including `ShapeResizeHandles.tsx` and `lib/viewportInteraction.ts`.
- The preference key, the off default and the toolbar's collapsed default.
- The X/Y/Z/Free buttons, step dropdown and `ViewportGizmo.tsx`.
- The route's keyboard handling, `src/routeTree.gen.ts`, `docs/DESIGN.md` and the old plan under `docs/plans/`.
- No commit or push.

## Run log
### 1. Planned (2026-12-07)
Planner sonnet/low (native). Scout: haiku (UI conventions). plan_time 1m41s, plan_usage +2% session (approximate).
### 2. Implementer started (2026-12-07)
Codex, requested gpt-6.1-terra/medium (user's pick over the copilot default). Run run_1242f4b9538d, dispatch ctx_484ef236f047. Pre-start codex usage: session 12%, weekly 12%.
### 3. Implementer report (2026-12-07)
- STATUS: partial (build fails on an out-of-scope file)
- PHASES: P1, luna_phase_1 (gpt-6-luna/low requested, runtime unverified), implementation and browser checks complete
- FILES CHANGED: ViewportToolbar.tsx (toggle); CollisionViewport.tsx (status stack); docs/images/builder-light.png, builder-dark.png (recaptured)
- CHECKS RUN: lint pass; capture:readme-screenshots pass, images inspected; Edge interactions at 360 and 1440, light and dark, pass; diff scope pass; build FAIL (TS2304 createPortal, content at src/components/ui/popover.tsx:51)
- DEVIATIONS: none
- OPEN ISSUES: build acceptance unmet; manual checks pending (resize and bounds readout, badge stability during drag, narrow and other theme drag, preference reload, screen reader)
- MODELS: gpt-6.1-terra/medium (Orca effective); Luna runtime unverified
- Coordinator check: git status matches the four files; popover.tsx is unmodified and line 51 is leftover code after a return, so the build failure predates this change.

cost: stage=implement harness=codex model=gpt-6.1-terra/medium time=6m06s usage=+1% session
### 4. Fix sent (2026-12-07)
User's choice: remove the leftover line at src/components/ui/popover.tsx:51 (out of plan scope, approved), then review with antigravity gemini-4-neon/high. Follow-up dispatch ctx_d41f8fc64cfd. Pre-start codex usage: session 13%, weekly 12%.
### 5. Fix result (2026-12-07)
STATUS done. src/components/ui/popover.tsx: unreachable return removed (diff confirmed by coordinator). build pass (chunk-size and plugin-timing warnings), lint pass. No deviations or open issues for the fix. Luna runtime unverified.

cost: stage=fixes harness=codex model=n/a (same worker follow-up) time=1m53s usage=+1% session

### 6. Review started (2026-12-07)
antigravity, requested gemini-4-neon/high. Dispatch ctx_0471daab8b0b. Pre-start Gemini usage: weekly 2%, five-hour 6%.
### 7. Review round 1 (2026-12-07)
Reviewer antigravity gemini-4-neon/high. VERDICT: fixes-needed.
- F1 minor, CollisionViewport.tsx:565: the readout gained `backdrop-blur-md`, which the old readout did not have; the UI spec bans new glassmorphism. Fix: remove that class. (Confirmed in the diff by the coordinator.)
Dropped: none. Build and lint pass. Not reviewed: live browser interaction, drag readout, reload persistence, screen reader.

cost: stage=review harness=antigravity model=gemini-4-neon/high time=4m09s usage=+0% session
### 8. Review fix sent (2026-12-07)
User's choice: apply F1. Follow-up dispatch ctx_3efa86155337. Pre-start codex usage: session 15%, weekly 12%.
### 9. Review fix result (2026-12-07)
STATUS done. F1 fixed: backdrop-blur-md removed from the readout; Facing badge blur kept (confirmed by coordinator). build pass (chunk-size warning), lint pass. Screenshots not recaptured (readout is empty in them). Nothing disputed.

cost: stage=fixes harness=codex model=n/a (same worker follow-up) time=1m01s usage=+0% session
### 10. Final summary (2026-12-07)
- Built: resize-handles toggle is now an icon button below the compass in ViewportToolbar; resize readout stacks bottom left above the Facing badge.
- Files: ViewportToolbar.tsx, CollisionViewport.tsx, docs/images/builder-light.png, builder-dark.png, src/components/ui/popover.tsx (approved out-of-plan build fix).
- Checks: build pass (chunk-size warning), lint pass, screenshots recaptured and inspected, implementer's Edge checks at 360 and 1440 in both themes pass.
- Review: one round (antigravity); F1 applied; no re-review (user's choice).
- Open: owner manual checks pending (drag readout and bounds, badge stability, narrow and other theme drag, preference reload, screen reader). Pre-existing Tab handling in the route is a possible follow-up.
- Models: codex gpt-6.1-terra/medium; Luna subagents requested low, runtime unverified; reviewer gemini-4-neon/high.

Cost summary (plan size M)
- plan: claude sonnet/low, 1m41s, +2% session
- implement: codex gpt-6.1-terra/medium, 6m06s, +1% session
- fix (build): codex, 1m53s, +1% session
- review: antigravity gemini-4-neon/high, 4m09s, +0% session
- fix (F1): codex, 1m01s, +0% session
- total time: 14m50s
<!-- run-log-end -->
