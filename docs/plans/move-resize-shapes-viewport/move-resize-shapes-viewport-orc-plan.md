---
name: move-resize-shapes-viewport
type: orc-plan
status: COMPLETED
source_brainstorm: none
planner: sonnet/medium
implementer: codex gpt-6.1-terra medium
dispatch: ctx_00b2a1d7b253
created: 2026-12-03
phases: 4/4
size: M
files: 7
plan_time: 2m38s
plan_usage: n/a
---

# Plan: Move and resize shapes in the viewport

Source: Brainstorm Scope "Move and resize shapes in the viewport" in the CM Modding Tools v0.1.1 handoff (vault, read-only). Owner decisions of 2026-12-03: arrow keys follow the viewport angle; resize uses face handles; the X/Y/Z move-axis buttons stay as a drag-axis lock with a Free state; PageUp/PageDown move the depth axis. Revision 2 (same day) applied the last two and the owner approved the plan. The favicon/logo item is v0.1.2 and is not part of this plan.

## Plan (approved)

### Summary
Shapes get direct manipulation in the 3D viewport. A drag moves a shape, and face handles resize it. The fast-drag bug is fixed first, in a rewrite of the drag logic. Arrow keys then map from the on-screen direction to the nearest world axis, and PageUp/PageDown move the remaining depth axis. Every drag or resize is one undo snapshot, committed on release.

Alignment: aligned with VISION "Fast to use mid-workflow" and in scope; not tied to a named STRATEGY.md bet (STRATEGY.md is advisory). No vision conflict.

### Overview

| id | goal | files | steps | parallel_safe | effort | size |
|---|---|---|---|---|---|---|
| P1 | Drag to move, plus the fast-drag fix, the snapshot-on-release API and the X/Y/Z/Free drag-axis lock | 4 (1 new) | 9 | no | medium | M |
| P2 | Face-handle resize with a live readout | 3 (1 new) | 8 | no | medium | M |
| P3 | Arrow keys follow the viewport angle; PageUp/PageDown depth | 3 (1 new) | 6 | no | low | S |
| P4 | Verification and docs | 1 | 5 | no | low | S |

Size M · 4 phases · 7 distinct files (3 new) · 0 parallel_safe · longest chain P1 → P2 → P3 → P4 · risk medium (pointer/OrbitControls ordering and rotated or preview-direction coordinate mapping cannot be tested by script).

Files:
- `src/feature/collision-box-builder/components/CollisionViewport.tsx`
- `src/feature/collision-box-builder/hook/useCollisionBuilderState.ts`
- `src/routes/collision-box-builder.tsx`
- `src/feature/collision-box-builder/lib/viewportInteraction.ts` (new)
- `src/feature/collision-box-builder/components/ShapeResizeHandles.tsx` (new)
- `src/feature/collision-box-builder/lib/arrowDirection.ts` (new)
- `docs/ARCHITECTURE.md`

No `CHANGELOG.md` exists, so there is no changelog entry.

### Owner decisions recorded (2026-12-03)
1. The X/Y/Z move-axis buttons are kept and become a **drag-axis lock**, with a **Free** state added. They are not removed.
2. **PageUp/PageDown** are the depth axis for keyboard movement. Step modifiers, undo behavior and bounds handling match the arrow keys: one key press is one `moveShapeByDelta` call and one undo step.
4. **Superseding owner decision (2026-12-03, after implementation):** arrow keys move only in the horizontal plane (world X and Z, nearest axis to the on-screen direction; ArrowUp = away from the viewer); PageUp/PageDown move world Y (up/down) regardless of camera. This replaces the camera-forward depth mapping in decisions 2 and 11 and the P3 text below.
5. **Added owner decision (2026-12-03, after implementation):** a toolbar toggle beside the X/Y/Z/Free lock shows or hides the resize handles; default Off, fixed width, text label "Handles: Off/On", remembered in its own localStorage key (not project state; clear-all-data leaves it).
3. The owner approved the plan with these two changes. The earlier open questions about the X/Y/Z buttons and the third arrow axis are closed.

### Findings from the code

**Fast-drag bug (diagnosed from code; not reproduced in a browser, so the exact trigger is unverified)**

In `CollisionViewport.tsx`:
- **Line 95-99, `handlePointerDown`:** any pointerdown on a shape starts a drag immediately, with no movement threshold. A click with jitter can move the shape.
- **Line 101-114, `handlePointerMove`:** drag state lives in React state (`dragState`). Several pointermove events can fire before a re-render; each uses the same stale `lastX`/`lastY`, so deltas are applied more than once.
- **Same function:** `lastX/lastY` are overwritten on every move, even when `Math.round(delta/60)` is 0. Slow drags never accumulate. A fast flick of 30 px or more gives a jump of one or more units.
- **Line 258-263:** `pointerup` and `pointerleave` are on the wrapper div, with no pointer capture. A fast release outside the div or on an overlay can leave a stale drag that keeps moving the shape with no button held.
- **Line 268:** OrbitControls listens on the canvas element (`three-stdlib` OrbitControls.js lines 302 and 619). R3F listens on the wrapper div, so OrbitControls gets the pointerdown first and `stopPropagation` in the R3F handler does not stop it. Camera orbit and shape move happen together.
- **Line 109-111:** `onMoveBox` runs per step, so `moveShapeByDelta` (hook lines 435-495) calls `saveHistoryState` per call. One drag becomes many undo entries. It also reads the stale `activeProject` closure.

**Arrow-key bug**

In `src/routes/collision-box-builder.tsx`, lines 323-327: all four arrows call `nudgeSelectedShape(moveAxis, direction)`; `direction` is -1 for Left/Up and +1 for Right/Down. Only the axis picked by the X/Y/Z buttons (`moveAxis`) moves, so only 2 directions.

### Design decisions

1. **Absolute-from-start drag math.** Capture the shape bounds and pointer position at drag start. On every move compute the target from the start values, never from the previous event. This removes the stale-closure and double-apply bugs and makes fast drags exact.
2. **Drag state in a ref plus native pointer events.**
   - New pure module `lib/viewportInteraction.ts`.
   - Inside the Canvas, a small component uses `useThree` for `camera` and `gl.domElement`.
   - It uses `setPointerCapture(pointerId)` on `gl.domElement` at drag start. Native `pointermove`, `pointerup`, `pointercancel` and `lostpointercapture` listeners go on that element.
   - Own raycasting (`Raycaster.setFromCamera`) replaces R3F hit tests during the drag, so fast moves off the mesh keep working.
   - Only `isPrimary` and `button===0` start a drag.
   - Drag starts only after a movement threshold of 4 CSS px (mouse) or 8 px (touch/pen). Proposal; alternative 6 px for all.
3. **OrbitControls.** In the shape or handle `onPointerDown`, set `controls.enabled=false` (via `useThree(s=>s.controls)`, since `makeDefault` is set). Re-enable on release, cancel or unmount.
   - OrbitControls' own pointermove returns early when disabled (OrbitControls.js line 630).
   - Verify during P1 that `onPointerUp` at lines 638-647 resets its state when disabled; if not, dispatch a synthetic pointerup to it.
4. **Move plane.**
   - Take the camera forward vector and pick the dominant world axis `n`. The drag plane passes through the shape's bounds center with normal `n`.
   - Intersect the pointer ray with that plane. The world delta from the start intersection, times 16, gives the unit delta.
   - Then apply the rotation inverse (decision 5), snap to the step, and clamp.
   - The planar drag is axis-aligned, so the third axis (along `n`) is not changed.
   - Fall back to no change if the ray is parallel to the plane (|dot| < 0.05).
   - **Drag-axis lock (owner decision).** The X/Y/Z buttons stay in the viewport toolbar and a fourth **Free** button is added. `Free` means the planar drag above; `X`, `Y` or `Z` locks the drag to that world axis. The lock only affects viewport dragging; arrows and PageUp/PageDown do not use it.
   - Type: `DragAxisLock = MoveAxis | 'Free'`, defined in `lib/viewportInteraction.ts`. `MoveAxis` in `types/types.ts` stays `'X' | 'Y' | 'Z'` (used by `moveShapeByDelta`), so `types.ts` is not touched. The route's `moveAxis` state and the viewport props (`moveAxis`, `onMoveAxisChange`) take `DragAxisLock`.
   - Locked drag math: closest point between the pointer ray and the world axis line through the drag-start bounds center (the same `Ray.distanceSqToSegment` math as resize); the unit delta along that axis is the point's offset from the start point, times 16. Skip the update when the ray is nearly parallel to the axis (|dot| > 0.98). The other two axes do not change. Then apply decision 5, snap and clamp.
   - Default is `Free` (proposal: free planar drag is the direct-manipulation default; alternative: keep today's default `X`). The selected button keeps the existing `bg-foreground text-background` style; the label text also names the state, so color is not the only cue.
5. **Rotation, pivot and preview direction.**
   - Stored min/max are in the unrotated frame. The render is `pivot + R(center - pivot)`, Euler XYZ in degrees.
   - A world displacement `w` is applied as stored delta `d = R⁻¹ w`; the pivot is untouched.
   - For `activePreviewDirection != NORTH`, map the delta back the same way `getPreviewBounds` maps in (lines 207-239): SOUTH: `dX=-dpX`, `dZ=-dpZ`. WEST: `dZ=dpX`, `dX=-dpZ`. EAST: `dZ=-dpX`, `dX=dpZ`.
   - Existing quirk to note, not fix: the pivot is not transformed in preview directions.
   - All of this lives in pure functions in `viewportInteraction.ts`.
6. **Snap and step.** Use the existing `moveStep` and `getEffectiveStepValue(moveStep, event)` (Shift ×10, Ctrl/Meta ÷10, read live from the pointer event). Round `d/step` to the nearest multiple, then `Number(x.toFixed(2))`.
7. **Clamp (slide, don't reject).**
   - Move: clamp the delta per axis so `min >= COORDINATE_MIN` and `max <= COORDINATE_MAX` (-16 and 32). The shape stops at the boundary.
   - Resize: clamp the moved face to the bounds and to the opposite face ± `MIN_THICKNESS` (0.1, proposal; smallest step option). A face cannot cross the opposite face.
   - Show a clamped state (UI spec).
8. **History API in the state hook.** All four calls are no-ops if no project is active.
   - `beginShapeInteraction(id)` stores a clone of `activeProject.shapes` in a ref.
   - `previewShapeBounds(id, patch)` updates bounds via `updateProject` with **no** `saveHistoryState`. The patch is a `Partial` of the six min/max fields.
   - `commitShapeInteraction()` calls `saveHistoryState(projectId, snapshot)` once, only if a preview happened and the bounds differ from the snapshot.
   - `cancelShapeInteraction()` restores the snapshot with no history entry.
   - The viewport coalesces previews to one per `requestAnimationFrame`, because the hook writes localStorage on every state change (line 67-69).
   - The persisted schema is unchanged. `moveShapeByDelta` stays for arrows.
9. **Cancel paths.**
   - Escape, `pointercancel`, `lostpointercapture`, window blur, and unmount all call `cancelShapeInteraction`.
   - The Escape listener is registered in the capture phase on `window` while a drag is active and calls `stopImmediatePropagation`, so the route's Escape handler (deselect) does not fire.
   - While a drag is active, keydown events from the route (arrows, Ctrl+Z) are ignored via the same capture listener.
10. **Face handles (resize).**
    - Six handles, one per face center of the selected shape, rendered inside the shape's rotated group so rotation applies for free and the handle axis is the local axis. Each handle changes only that side's min or max.
    - Component: `ShapeResizeHandles.tsx`.
    - Handles keep a constant screen size via a `useFrame` scale of `distance * 2*tan(fov/2) / canvasHeightPx * px` (owner requirement: stable control size).
    - Visual: a 10 px square. Hit area: an invisible mesh of 24 px (WCAG 2.2 target size minimum), offset about 0.01 outward so it wins the ray test against the shape mesh.
    - Resize math: closest point between the pointer ray and the axis line through the face (`Ray.distanceSqToSegment` against a ±100 unit segment). Skip the update when the ray is nearly parallel to the axis (|dot| > 0.98).
    - Hidden for hidden shapes and for unselected shapes.
    - Far-face handles can be occluded by the shape mesh, so a drag there moves the shape instead. Accepted; the user can orbit.
11. **Arrow-key mapping (P3).**
    - New pure function `getArrowAxisDelta(key, cameraQuaternion)` in `lib/arrowDirection.ts`.
    - Screen vectors right `r=(1,0,0)`, up `u=(0,1,0)`, left `-r`, down `-u`, each rotated by the camera quaternion into world space.
    - For each vector the **nearest world axis** is the axis with the largest |component|, and the sign follows that component.
    - Axis assignment: Left/Right take the nearest world axis `A`. Up/Down take the largest-|component| axis other than `A` (this is the tie-break for degenerate near-diagonal views). The remaining world axis `D` is the depth axis.
    - **PageUp/PageDown (owner decision):** they move along `D`. The sign follows the camera forward vector `f` (the camera's -Z rotated into world space): PageUp moves away from the viewer (sign of `f` on `D`, `+` if that component is 0), PageDown toward the viewer. The sign is a planner proposal; the alternative is the reverse. The arrow signs are unaffected.
    - PageUp/PageDown use the same step and modifiers as the arrows (`getEffectiveStep`: Shift ×10, Ctrl/Meta ÷10), call `moveShapeByDelta` once per press (one undo step, existing bounds check, held-key repeat gives one step per repeat), call `preventDefault` to stop page scrolling, are ignored while a drag is active, and are ignored in the same cases the arrow handler already ignores (modals open, no selected shape).
    - `getArrowAxisDelta` handles `ArrowLeft|ArrowRight|ArrowUp|ArrowDown|PageUp|PageDown`.
    - The viewport exposes the camera quaternion through a mutable ref prop `cameraQuaternionRef`, written in `useFrame` with no re-render. The route reads it at keydown.
    - Examples: front view: Left/Right moves X, Up/Down moves Y. Top view: Left/Right moves X, Up/Down moves Z (Up is -Z). Oblique default view: Left/Right moves X (or Z depending on yaw), Up/Down moves Y.
    - Step modifiers (Shift ×10, Ctrl ÷10) and `moveShapeByDelta` stay.
12. **UI spec**
    - **Source:** `docs/DESIGN.md` ("Keep controls stable in size when their values change to avoid layout shifts"; layouts reflow, wrap or truncate; clear hover, focus, selected and disabled states; visible keyboard focus; no color-only state). Desktop web; Tailwind v4 with `src/index.css` tokens.
    - **Tokens and theme:** DOM overlays use existing semantic classes (`bg-background`, `text-foreground`, `border-border`, `bg-accent`, `text-muted-foreground`), which work in light, dark and system. Three.js handle colors are hex (the viewport already uses hex, such as `#f59e0b` for selection). Handle fill white `#ffffff` with dark outline `#27272a` for 3:1 against light or dark backgrounds; active: filled amber `#f59e0b`.
    - **Drag-axis lock buttons:** existing toolbar buttons X/Y/Z plus Free; selected state is the existing filled style with the visible label; they remain keyboard-focusable buttons with their existing focus ring.
    - **Components:** handles are R3F meshes (create `ShapeResizeHandles.tsx`). The readout is a DOM element inside the viewport wrapper, styled like the existing "Facing" badge. No new Lucide icons. The shared tooltip (`src/components/ui/tooltip.tsx`) is not used on handles (3D meshes); use the `cursor` style instead.
    - **Layout and sizes:** handle visual 10 px, hit target 24 px, constant on screen regardless of zoom or shape size. A fixed-width mono readout slot at the bottom-right of the viewport (min-width about 14ch, `truncate`), always rendered during a drag so layout never shifts, holding text like `maxX 12.5`. Narrow widths: the viewport wrapper is already responsive (h-[320px] and up); handles stay 24 px targets; shapes smaller than the handles stay operable because the handles are screen-sized; overlap is fixed by drawing the handle in front, not by scaling.
    - **States:** default: white square with dark outline on the selected shape only. Hover: cursor changes (`ew-resize`, `ns-resize`, or `nesw-resize` as appropriate) and the handle scales up 1.25×. Pressed/dragging: handle filled amber; readout shows the live value. Shape hover: cursor `grab`; dragging: `grabbing`. Disabled: no handles for hidden shapes. Clamped: the readout appends `limit` plus a line-style marker so color is not the only cue. Focus: handles are pointer-only in this scope; keyboard users get arrow keys and numeric fields.
    - **Interaction:** arrows move (P3), Escape cancels a drag, numeric fields stay, pointer capture is used. Touch and pen supported through pointer events, with `touch-action: none` on the canvas wrapper while a drag is active.
    - **Accessibility:** the readout lives in a polite `aria-live` region (`role="status"`); keyboard moves announce, for example "Moved X to 4". The Escape cancel is documented in the shortcuts help text. Honor `prefers-reduced-motion` (no scale animation). 3:1 handle boundary as above. State is not color alone: shape, outline, cursor and text.
    - **Content (proposals):** readout `minX 3.5`, `maxY 12`; clamped `limit`; shortcut help line "Drag shape / handles — Esc cancels".
    - **Avoid:** no side-tab accent borders, no gradient text or fills, no glassmorphism or glows, no nested cards, no emoji icons, no heavy uniform rounding.

### Phases

**P1: drag to move (with fast-drag fix)** — `ui: yes`, depends_on: none, parallel_safe: no, effort: medium, size M.

Files:
- Create `src/feature/collision-box-builder/lib/viewportInteraction.ts`.
- Modify `src/feature/collision-box-builder/components/CollisionViewport.tsx`.
- Modify `src/feature/collision-box-builder/hook/useCollisionBuilderState.ts`.
- Modify `src/routes/collision-box-builder.tsx`.

Ripple: the `moveAxis` and `onMoveAxisChange` props and state (their type widens to `DragAxisLock`); the `onMoveBox` prop (replaced by the interaction API); the "Arrow keys" shortcut text in the route (line 391). `isDraggingActive` in the route is for file drag and unrelated; leave it.

Steps:
1. Reproduce the bug first. Run `npm run dev`, drag a shape quickly, and add temporary `console.log` of pointer events. Confirm the orbit-plus-move and stale-state causes, then remove the logging.
2. Add the pure helpers to `viewportInteraction.ts`: plane choice, world-to-unit delta, inverse rotation, preview-direction inverse mapping, snap, clamp, and a `MIN_THICKNESS` constant.
3. Add `beginShapeInteraction`, `previewShapeBounds`, `commitShapeInteraction` and `cancelShapeInteraction` to the hook and return them.
4. Remove the old `dragState`, `handlePointerDown`, `handlePointerMove` and `handlePointerUp` from the viewport, plus the wrapper `onPointerMove`, `onPointerUp` and `onPointerLeave`.
5. Add an interaction component inside the Canvas owning the drag ref, capture, threshold, `controls.enabled` toggling, rAF coalescing, and all cancel paths from decision 9.
6. Shape `onPointerDown`: select, record the start, and defer the drag until the threshold is crossed. A click without movement only selects.
7. Keep the X/Y/Z buttons and add a **Free** button (same toolbar, same style). Widen the route's `moveAxis` state and the viewport props to `DragAxisLock`, default `Free`. Make the drag honor the lock (decision 4). Keep the step select.
8. Add the readout slot and the grab/grabbing cursors.
9. Update the shortcuts help line.

Acceptance criteria:
- A shape can be moved by dragging it in the viewport.
- A fast drag or flick moves the shape exactly to the pointer's snapped position, with no camera orbit and no runaway.
- A click without movement does not change the shape.
- Release anywhere, including outside the window, ends the drag.
- Escape restores the original position.
- Bounds are never exceeded.
- One drag is one undo step.
- Numeric fields update live.
- With Free, a drag moves in the view plane; with X, Y or Z locked, the shape moves only along that world axis and the other two axes do not change. The toolbar fits at narrow widths and the Free button does not shift the toolbar layout.
- Nothing from the Avoid line appears; tokens only; the readout slot stays anchored.

Checks: `npm run build` and `npm run lint`, then the Manual checks. UI check: run the dev server, view at narrow (about 360 px) and typical widths, in light and dark.

docs: none

**P2: resize with face handles** — `ui: yes`, depends_on: P1, parallel_safe: no, effort: medium, size M.

Files:
- Create `src/feature/collision-box-builder/components/ShapeResizeHandles.tsx`.
- Modify `src/feature/collision-box-builder/components/CollisionViewport.tsx`.
- Modify `src/feature/collision-box-builder/lib/viewportInteraction.ts`.

Ripple: none beyond P1's interaction component, which is reused.

Steps:
1. Add the axis-line closest-point math and the face clamp (`MIN_THICKNESS`, bounds, opposite face) to `viewportInteraction.ts`.
2. Build the constant-screen-size handle meshes (visual plus 24 px hit area), with hover and active states.
3. Mount the handles inside the selected shape's rotated group.
4. Handle `onPointerDown`: `stopPropagation`, `begin`, and start the shared drag controller in "resize" mode with the axis and side.
5. On each move call `previewShapeBounds` with one min or max key only.
6. Update the readout.
7. Verify the numeric fields in `ShapePropertiesPanel.tsx` update live. They read `selectedShape`, so no panel edit is expected.
8. Run `npm run capture:readme-screenshots` since the UI visibly changed (it writes to `screenshots/`; leave the output uncommitted and report it).

Acceptance criteria:
- Face handles resize the shape; each handle changes only its own side's min or max.
- Numeric fields stay in sync.
- A face cannot cross the opposite face (minimum thickness 0.1).
- The face stays inside -16 to 32.
- Handles keep the same on-screen size when the shape or its values change.
- One resize is one undo step; Escape cancels.
- Shapes with rotation resize along their local axes.
- Nothing from the Avoid line appears.

Checks: `npm run build` and `npm run lint`, and the Manual checks. UI check: narrow and typical widths, light and dark.

docs: none

**P3: arrow keys in every direction, plus PageUp/PageDown depth** — `ui: yes` (help text and status announcement), depends_on: P2, parallel_safe: no, effort: low, size S.

Files:
- Create `src/feature/collision-box-builder/lib/arrowDirection.ts`.
- Modify `src/routes/collision-box-builder.tsx`.
- Modify `src/feature/collision-box-builder/components/CollisionViewport.tsx` (the `cameraQuaternionRef` prop).

Ripple: the `nudgeSelectedShape` signature changes (arrows and Page keys no longer use `moveAxis`) from `(axis, direction)`; the keydown effect (lines 323-327) and its dependency list change.

Steps:
1. Implement `getArrowAxisDelta` from decision 11.
2. In `CollisionViewport`, write the camera quaternion into the ref in `useFrame`.
3. In the route, replace the keydown branch: compute `{axis, sign}` from the arrow key and the ref, then call `moveShapeByDelta(selectedShape.id, axis, sign * getEffectiveStep(event))`.
4. Ignore arrows while a drag is active.
5. Write the status text ("Moved X to 4") to the polite live region.
6. Add the `PageUp`/`PageDown` branch next to the arrows (same handler, `preventDefault`, same step and modifiers, depth axis `D`, sign from the camera forward vector).
7. Update the shortcut help text to say arrows follow the view and PageUp/PageDown move depth.

Acceptance criteria:
- All four arrows move the shape.
- Directions follow the on-screen direction at front, back, left, right, top, bottom and oblique views, via nearest world axis.
- Bounds are respected: a move that would leave -16 to 32 is rejected by the existing check.
- PageUp/PageDown move the shape along the remaining depth axis at every view, away from or toward the viewer; left/right, up/down and depth are three distinct axes.
- Step modifiers still work for arrows and Page keys.
- Each key press is one undo step (held-key repeat gives one step per repeat; existing behavior, left as is).

Checks: `npm run build` and `npm run lint`, and the Manual checks.

docs: none

**P4: verification and docs** — `ui: no`, depends_on: P3, parallel_safe: no, effort: low, size S.

Files: `docs/ARCHITECTURE.md`.

Steps:
1. Run `npm run build` and `npm run lint`; both must pass.
2. Run through the Manual checks and record results (state which could not be run by a worker).
3. Update the ARCHITECTURE.md section 3 "Edit" and "Visualize" flows: viewport drag and face handles preview through `previewShapeBounds` and commit one history snapshot on release; arrow keys map from the camera angle.
4. Confirm `src/routeTree.gen.ts`, `public/_redirects` and `persistence.ts` are untouched (read-only `git diff --stat`).
5. Note the screenshot capture result if P2 ran it.

Acceptance criteria: build and lint pass, the docs match the code, and the touched-file list matches this plan.

Checks: `npm run build` and `npm run lint`.

docs: docs/ARCHITECTURE.md (section 3).

### Acceptance criteria (overall)

| Requirement | Phase |
|---|---|
| Move by dragging | P1 |
| Resize by face handles, numeric fields in sync | P2 |
| Fast click-drag does not move a shape by accident | P1 |
| Arrow keys in every direction, following the viewport angle; PageUp/PageDown depth axis | P3 |
| X/Y/Z drag-axis lock with a Free state (owner decision) | P1 |
| Bounds -16 to 32; one drag or resize is one snapshot on release | P1, P2 |
| Stable control sizes; narrow-width viewport | P1, P2 |

### Checks (overall)
- `npm run build` (runs `tsc -b` and `vite build`) must exit 0.
- `npm run lint` must exit 0 with no new errors.
- There is no test script, so build and lint do not verify pointer, WebGL, undo or bounds behavior. Those are manual.

### Manual checks (owner)

Run `npm run dev` in a live browser.

1. **Fast drag.** Flick-drag a shape across the viewport quickly and release outside the canvas: the shape lands at a snapped position, the camera does not orbit, nothing keeps moving after release. Click a shape with tiny jitter: it selects only and does not move.
2. **Move.** Drag in the front, top and side views, and with a rotated shape and a non-NORTH preview direction. The shape follows the pointer.
2b. **Axis lock.** Select X, then Y, then Z in the toolbar and drag: the shape moves only along that axis. Select Free: the shape moves in the view plane again.
3. **Resize.** Drag each of the six face handles. Only that side's min or max changes and the numeric fields update live. A face stops at the opposite face minus 0.1 and at -16 and 32 (readout shows `limit`).
4. **Undo and redo.** After one drag press Ctrl+Z once: the whole drag undoes. Press Ctrl+Y: it redoes. Repeat for one resize. Undo count rises by exactly one per gesture. Escape mid-drag adds no entry.
5. **Bounds.** Drag a shape to each extreme (-16, 32) on all three axes. Values never pass the limits.
6. **Arrow keys.** At front, back, left, right, top, bottom and oblique camera angles (gizmo view presets and free orbit) press all four arrows. The shape moves along the on-screen direction mapped to the nearest world axis. Press PageUp and PageDown at each angle: the shape moves along the third (depth) axis, away from and toward the viewer, and the page does not scroll. Check the step modifiers and that each key press is one undo step.
7. **Narrow layout.** In responsive mode at about 360 px the viewport is usable, handles are still 24 px targets, and the readout does not shift the layout. Check light and dark themes. Touch or pen drag works if hardware is available.

### Risks and open questions
- **Resolved by the owner (2026-12-03):** the X/Y/Z buttons stay as a drag-axis lock with a Free state, and PageUp/PageDown are the depth axis. No open owner questions remain.
- **PageUp/PageDown sign and Free default:** the direction (PageUp = away from the viewer) and the `Free` default are planner proposals inside the owner's decisions; alternatives are noted in decisions 4 and 11.
- **Page keys in the browser:** PageUp/PageDown scroll the page by default, so the handler must `preventDefault`; verify in the Manual checks.
- **Orbit race:** OrbitControls' pointerdown fires before R3F's. Disabling it inside the handler stops later moves, but the stale-state reset at OrbitControls.js lines 638-647 is unverified. Check in P1.
- **Unreproduced bug:** the fast-drag root cause is from reading code; P1 step 1 confirms it before the fix.
- **Rotation and preview direction:** the delta mapping is derived mathematically but untested in a browser. The existing pivot-not-transformed-in-preview behavior is left as is.
- **localStorage writes per preview:** mitigated by rAF coalescing.
- **Handle occlusion:** far-face handles can be hidden behind the shape; orbit to reach them.
- **Proposals:** MIN_THICKNESS 0.1 and the 4 px / 8 px thresholds (alternatives 1/16 and 6 px).
- **Docs:** `docs/ARCHITECTURE.md` matches the code the planner read; no discrepancy found.

### Out of scope / do not touch
- The favicon and logo (v0.1.2).
- The persisted schema, `types.ts`, and `lib/persistence.ts`.
- `src/routeTree.gen.ts` (never edit by hand).
- `public/_redirects`.
- `docs/DESIGN.md` and `VISION.md`.
- Corner handles, pivot dragging, and rotation dragging.
- Changing the `MoveAxis` type in `types/types.ts` (the lock type lives in `lib/viewportInteraction.ts`).
- Any change to import, export, or the Java generator.
- Do not commit or push.

### The implementer's report must include
- How the arrow-key mapping works: the camera quaternion rotates the screen right and up vectors; the nearest world axis (largest |component|, with the up/down tie-break) gets the sign.
- How undo was verified: the manual steps above (one snapshot per drag or resize, none on Escape, redo working).
- How bounds were verified: the extremes check at -16 and 32 including the clamped readout, plus `npm run build` and `npm run lint` results.

## Run log

### 1. Planned (2026-12-03)
Planner: sonnet (native Plan subagent), effort medium. plan_time 2m38s (one planner call; no scouts). plan_usage n/a (usage probe not run).

### 2. Revised and approved (2026-12-03)
Owner approved the plan and answered the open questions: X/Y/Z buttons kept as a drag-axis lock with a Free state; PageUp/PageDown added as the depth axis. Plan edited by the coordinating worker (no planner call); file count unchanged at 7 (the lock type lives in `viewportInteraction.ts`, so `types.ts` stays untouched).

### 3. Implementer started (2026-12-03)
Codex gpt-6.1-terra medium, dispatch ctx_00b2a1d7b253 (requested by the owner via implementer=). Pre-start usage: codex session 56%, weekly 9%. Reviewer chosen: claude. finalize stays manual.

### 4. Implementer report (2026-12-03)
STATUS done. PHASES P1-P4 via Luna subagents (medium/low). Files: CollisionViewport.tsx, useCollisionBuilderState.ts, collision-box-builder.tsx, viewportInteraction.ts (new), ShapeResizeHandles.tsx (new), arrowDirection.ts (new), docs/ARCHITECTURE.md, docs/images/builder-light.png + builder-dark.png (regenerated). Checks: npm run build pass, npm run lint pass (2 existing warnings), tsc -b pass, capture:readme-screenshots pass. Deviations: screenshots regenerated per AGENTS.md. Open: manual checks pending (fast drag, axis lock, move, resize, undo/redo, bounds, camera angles, narrow layout, themes, touch); undo/bounds/fast-drag logic code-read only; worker could not verify runtime model/effort of subagents.
cost: stage=implement harness=codex model=gpt-6.1-terra/medium time=21m (19:49-20:10 UTC) usage=+12% session, +2% weekly (codex)

### 5. Review (2026-12-03)
Reviewer: claude sonnet subagent (orc-phase-verifier, medium). Verdict: fixes-needed. Build and lint pass. Findings: (1) BLOCKER ShapeResizeHandles.tsx:20-40 outer group scaled so face positions shrink toward center and handles sit inside the shape (confirmed by coordinator reading the code; matches screenshots with no handles); (2) MAJOR collision-box-builder.tsx ~322-333 arrow/PageUp/PageDown not mapped through activePreviewDirection, so wrong axis or sign in SOUTH/EAST/WEST views; (3) minor misleading isDraggingActive guard; (4) minor cursor-grab on whole wrapper; (5) minor hover 1.25x scale and amber pressed fill missing; (6) unverified: touch-action, OrbitControls state, no unit tests. Fixes not applied: apply_fixes gate is manual and nobody approved them. Status left IN_REVIEW; nothing committed.
cost: stage=review harness=claude model=sonnet/medium time=82s usage=n/a

### 6. Fixes sent (2026-12-03)
Owner approved apply_fixes for findings 1 (resize handle placement) and 2 (preview-direction mapping for arrows/PageUp/PageDown) only; minor findings skipped. Sent to Codex dispatch ctx_00b2a1d7b253.

### 7. Fixes result (2026-12-03)
Codex follow-up ctx_1eb3d1db96ec: STATUS done. Fix 1: ShapeResizeHandles.tsx now keeps face groups unscaled at face positions and scales only an inner group. Fix 2: inverse preview mapping helper in arrowDirection.ts, applied in collision-box-builder.tsx. Checks (sequential): build, tsc -b, lint (2 old warnings), capture:readme-screenshots all pass. Coordinator viewed builder-light.png: dark cube handles are visible on the faces of the selected table_top (white inner fill not visible). Throwaway node script mapping for NORTH/SOUTH/EAST/WEST (positive X,Y,Z): N +X +Y +Z, S -X +Y -Z, E -Z +Y +X, W +Z +Y -X. Still unverified: click/drag on handles, runtime in all preview directions, undo, bounds, fast drag, touch. Minor findings 3-5 skipped by owner decision. Nothing committed.
cost: stage=fixes harness=codex model=gpt-6.1-terra/medium usage=n/a (session 0% to measured baseline only)

### 8. Keyboard mapping changed by owner (2026-12-03)
Sent to Codex follow-up ctx_01a479689a16. STATUS done. Arrows: horizontal X/Z only, nearest axis from camera right and projected forward (top-down fallback to projected up); PageUp/PageDown: +Y/-Y. build, tsc -b, lint (2 old warnings) pass; files: arrowDirection.ts, collision-box-builder.tsx, docs/ARCHITECTURE.md. Node script mapping (stored axes, order Left Right Up Down PageUp PageDown): NORTH -X +X -Z +Z +Y -Y; SOUTH +X -X +Z -Z +Y -Y; EAST +Z -Z -X +X +Y -Y; WEST -Z +Z +X -X +Y -Y (same for oblique and near top-down cameras). Unverified: all keyboard behavior in a browser, bounds, undo, varied camera angles. Plan decisions 2 and 11 annotated by a superseding note (decision 4). Nothing committed.
cost: stage=fixes harness=codex model=gpt-6.1-terra/medium usage=n/a

### 9. Resize handles toggle (2026-12-03)
Sent to Codex follow-up ctx_e12a65d71859. STATUS done. Fixed-width "Handles: Off/On" toggle in CollisionViewport.tsx, default Off, handles not rendered when off, disabling cancels an active resize via the resize cancel path; preference stored with the existing guarded useLocalStorage hook under its own key from collision-box-builder.tsx; clear-all-data leaves it. ARCHITECTURE.md updated. build, tsc -b, lint (2 old warnings), capture:readme-screenshots, git diff --check pass; builder-light.png shows Handles: Off beside the axis controls without overlap and no handles (expected). Unverified: 360 px layout, storage-blocked and reload behavior, active-resize cancel, all manual interactions. Nothing committed.
cost: stage=fixes harness=codex model=gpt-6.1-terra/medium usage=n/a

### 10. Closed (2026-12-11)
Marked COMPLETED at the owner's request (relayed by Gina): done means built and committed. Committed (689a2a2, follow-ups through f77e77c). The review blocker and major finding were fixed; the owner skipped the minor findings.
Open checks, carried to the release: Manual drag, resize, keyboard, undo, bounds, touch and narrow layout checks.

<!-- run-log-end -->
