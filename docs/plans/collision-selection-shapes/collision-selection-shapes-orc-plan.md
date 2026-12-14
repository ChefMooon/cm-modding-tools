---
name: collision-selection-shapes
type: orc-plan
status: COMPLETED
source_brainstorm: none
planner: claude-sonnet-5-5
implementer: antigravity gemini-4-hydrogen
dispatch: ctx_e80296bba266
created: 2026-12-10
phases: 6/6
size: L
files: 26
plan_time: pending
plan_usage: pending
review: fixed
reviewer: claude/sonnet
review_rounds: 7
findings: 16
fixed: 7
dropped: 9
fix_cats: {conv: 1, ac: 2, ui: 2, bug: 1, doc: 1}
fix_roots: {skill: 1, plan: 2, impl: 4}
---
# Plan: collision-selection-shapes

## Plan (approved)

### Summary
Add Vitest first, with fixtures of the current 1.1.0 data. Then give each shape a `set` (`collision` or `selection`), add an active-set switcher, a copy/move menu and a two-style viewport overlay, and export two Java constants when selection shapes exist.

Feature note (read only, closed decisions and acceptance criteria): `C:\Users\justi\Documents\Git\obsidian-vaults\croak-n-chirp\01 - Project\General Development\web\cm-modding-tools\features\Compare collision and selection shapes.md`.

Fit with the project: aligned with the vision (a more exact existing tool); within the strategy's builder focus, though not listed as a named bet.

### Overview
| Phase | Goal | Files | Steps | parallel_safe | Effort | Size |
|---|---|---|---|---|---|---|
| P1 | Branch setup, Vitest, 1.1.0 fixtures, persistence tests | 11 | 6 | no | medium | L |
| P2 | Data model and migration (note phase 1) | 5 | 5 | no | medium | L |
| P3 | Set-aware state and project-wide limit (note phase 2, state) | 6 | 5 | no | medium | L |
| P4 | Switcher, shape menu, viewport overlay (note phase 2, interface) | 4 | 6 | no | heavy (layout, 3D interaction and global keyboard handling together) | M |
| P5 | Java output: two constants and fallbacks (note phase 3) | 4 | 5 | no | medium | M |
| P6 | End-to-end verification, docs, screenshots (note phase 4) | 4 | 4 | no | medium | M |

`Size L · 6 phases · 26 files · 0 parallel_safe · longest chain P1 → P2 → P3 → P4 → P5 → P6 · risk medium (stored-data migration; WebGL and keyboard behavior have no automated tests)`

### Owner decisions (settled, do not reopen)
- One project holds two shape sets. Every existing shape becomes a collision shape.
- Collision shapes are drawn solid, selection shapes as wireframe; marker colours are kept.
- The 50-shape limit is per project, shared by both sets. Shapes can be copied and moved between sets.
- Model JSON import always targets the collision set.
- Vitest is the first phase.
- Build on `dev` after fast-forwarding it to `main`. **No merge to `main`, no push to `main`, no release.**
- The Java variable name field becomes a prefix. Blank gives `COLLISION_SHAPE` and `SELECTION_SHAPE`; `LAMP` gives `LAMP_COLLISION_SHAPE` and `LAMP_SELECTION_SHAPE`. With no selection shapes the output stays one constant named as today and says selection reuses it.
- Collision set empty with selection shapes: the collision constant is `Shapes.empty()`, with a note that the block can be clicked but walked through.
- Approved 2026-12-10, each as recommended:
  1. "Selection reuses it" appears as a note in the output panel only, so copied Java stays identical to today.
  2. An `S` shortcut switches sets, because Tab already cycles shapes and keyboard users cannot Tab to the switcher.
  3. The 50 limit blocks model JSON imports (and any merge into the current project) that would exceed it, including a single model with more than 50 elements as a new project; restoring a backup as its own project is never blocked.
  4. "Clear Shapes" clears the active set only, named in the confirmation.
  5. An inactive-set shape cannot be clicked in the viewport; switch sets first.

### Design decisions

#### Data
- **Field:** `set: ShapeSet` on `CollisionShape`, where `type ShapeSet = 'collision' | 'selection'`. Required in the type; any missing or unknown stored value normalizes to `'collision'`. Reason: shapes stay in one array, so undo snapshots, ids and backups need no new structure.
- **Version:** `STORAGE_VERSION` goes to `'1.2.0'`. Same storage key, same backup `format` string. No version gate: normalization is by field.
- **Known drop points** (each must carry `set`): `createShape` builds a fixed field list and is used by `readStoredState`; `parseBackupFile` in `JSONImport.tsx:57-78` rebuilds every shape from a fixed field list. The second one moves into `persistence.ts` as an exported function so it can be tested.
- **Not persisted:** active set (resets to Collision on load and on project change) and per-set visibility (both visible on load). Per-shape `visible` stays persisted. Reason: view state, like the pivot toggle.

#### State
- `shapes` returned by the hook means **the active set's shapes**; `activeProject.shapes` is all of them. Selection, Tab cycling, delete fallback and "Clear Shapes" are scoped to the active set.
- Add, duplicate and paste put the shape in the active set (duplicate keeps its source's set, which is the active one). Paste therefore also copies across sets by keyboard: Ctrl+C, switch set, Ctrl+V.
- Copy to other set: new id, same name and values. Move: same id, only `set` changes. Both are one undo step and leave the active set unchanged.
- Undo and redo do not switch the active set; both sets are visible in the viewport.
- **Limit:** counts `activeProject.shapes.length`. Enforced on add, duplicate, paste, copy to other set and model JSON import (see Owner decisions, item 3). Move is always allowed. Loading or restoring existing data never truncates, even above 50 (today's paste, duplicate and merge paths do not check the limit, so such data can exist).
- Limit message: `This project has reached 50 shapes (collision and selection combined). Remove a shape first.`

#### Java output
- Export includes hidden shapes and ignores set visibility, as today.
- Let `typed = field.trim()`.
  - **No selection shapes:** one constant named `typed || 'SHAPE'`, code byte-identical to today's.
  - **Selection shapes exist:** `prefix = typed` with trailing underscores removed, then a trailing `SHAPE`, `COLLISION_SHAPE` or `SELECTION_SHAPE` removed (case-insensitive, only as the whole value or after `_`), then trailing underscores removed again, repeating until nothing changes (so `SHAPE_SHAPE` also counts as blank). Names are `prefix ? prefix + '_COLLISION_SHAPE' : 'COLLISION_SHAPE'`, and the same for selection. So `SHAPE`, `shape` and blank all give `COLLISION_SHAPE`; `LAMP_SHAPE` gives `LAMP_COLLISION_SHAPE`; `MYSHAPE` gives `MYSHAPE_COLLISION_SHAPE`.
- The field now starts **empty** with placeholder `SHAPE`, and blur no longer writes `SHAPE` into it. The field is component state only (never persisted), so there is no stored value to migrate.
- Collision empty, selection non-empty: `public static final VoxelShape <name> = Shapes.empty();`.
- No shapes at all: unchanged from today.
- Redundancy warnings are computed **within each set**; a selection box enclosing a collision box is intended, not redundant.
- Generation moves to a pure module, `lib/javaOutput.ts`.

#### UI spec
- **Source:** `docs/DESIGN.md` (compact panels, stable control sizes, visible states, no colour-only cues). Web app, works on phone and desktop; Tailwind v4, tokens in `src/index.css`; light, dark, system.
- **Tokens:** existing `background`, `foreground`, `card`, `muted`, `muted-foreground`, `accent`, `border`, `ring`. No new tokens. 3D materials keep the existing marker colour map and selected amber (`#f59e0b` / `#fbbf24`).
- **Components:** create `components/ShapeSetSwitcher.tsx`. Reuse `AnchoredMenuContent` / `AnchoredMenuItem` (`src/components/ui/anchored-menu.tsx`) with `DropdownMenu` from `radix-ui`, and `Tooltip`. Icons from `lucide-react`: `Box` (collision), `SquareDashed` (selection), `Eye` / `EyeOff`, `Ellipsis`, `Copy`, `ArrowRightLeft`, `Info`. No new dependencies.
- **Set switcher** (top of the Shapes card in the sidebar):
  - Two equal columns (`grid grid-cols-2 gap-1`). Each holds a set button (icon, `Collision` or `Selection`, count) and a separate 32px eye button.
  - Set button: `aria-pressed`; active `bg-foreground text-background`, inactive `border-border bg-background text-foreground hover:bg-accent`; visible focus ring. Count uses `tabular-nums` in a `min-w-[2ch]` slot, so 9 → 10 moves nothing.
  - Eye button: icon button, name and tooltip `Hide collision shapes` / `Show collision shapes` (same for selection), `aria-pressed` true when hidden.
  - At 320px both columns fit on one row; the label truncates before the eye button shrinks.
- **Shapes list:** heading `Collision shapes` / `Selection shapes`. Rows keep copy dimensions, visibility and remove, plus an `Ellipsis` icon button (`More actions for <name>`, tooltip `More actions`) before remove. Menu items (text with icon): `Copy to selection set`, `Move to selection set` (reversed when in selection). Copy is disabled at the limit and reads `Copy to selection set (50-shape limit)`.
- **Empty states** (one line inside the list):
  - Selection active and empty: `No selection shapes. Selection reuses the collision shape.`
  - Collision empty, selection has shapes: `No collision shapes. The block can be clicked but walked through.`
  - Both empty: `No shapes yet.`
- **Viewport:**
  - Collision: filled box in marker colour (opacity 0.35, selected 0.5) with box edges. Selection: box edges only, `lineWidth` 1.5 (selected 3), plus an invisible mesh for picking. (Proposal: replaces today's triangle wireframe on all boxes so the two styles are clearly different.)
  - Inactive set draws at lower strength (collision fill 0.15; selection edges at opacity 0.5) and takes **no** pointer events. Pivot markers and resize handles show for the active set only.
  - A hidden set draws nothing; it stays editable from the list and keyboard.
  - A badge `Editing: Collision` / `Editing: Selection` (plus ` (hidden)`) is the **last** item of the existing bottom-left stack in `CollisionViewport.tsx:560`, so it stays anchored while the resize readout and Facing badge appear above it. Always shown; `min-w-[19ch]`; `border-border bg-background/90`, no new blur. It does not overlap the bottom-right gizmo at 320px.
- **Java panel:**
  - One constant: today's layout (header `Code Snippet`, `Copy All`).
  - Two constants: a `Copy All` button (both, separated by a blank line), then two code blocks, each headed by its constant name (mono, truncating) with its own copy button, `min-w-[86px]` for `Copy` / `Copied`. Per-line element copy buttons stay, with ids unique per block.
  - Notes use `Info` icon plus text in a full 1px `border-border bg-muted/60` box: `No selection shapes: selection reuses this shape.` (only when there is at least one collision shape) and `No collision shapes: the block can be clicked but walked through.`
  - Variable field label `Name prefix`, with a fixed helper line below showing the resulting name or names (wraps, does not resize the input).
- **Keyboard:** new shortcut `S` (no Ctrl, Cmd or Alt; not while typing) switches the active set and is listed in the Shortcuts panel. The route's window key handler returns early when the event target is inside `[role="menu"]`, so arrows, Tab, Escape and Delete work the menu and do not edit shapes. Menu focus returns to its trigger.
- **Announcements:** set switch, copy and move are announced through the route's existing `sr-only` live region (`Editing selection shapes`, `Moved <name> to selection`). The red status banner is for errors only.
- **Accessibility:** practical WCAG 2.2 AA; state never by colour alone (pressed state, text, icon, solid versus outline).
- **Avoid:** side-tab accent borders, gradient text or neon and purple-blue fills, new glassmorphism, nested cards, emoji as icons, decorative glows and blobs, uniform heavy rounding.

### Rules for every phase
- Work on `dev` (set up in P1). Never merge to or push `main`; no release or tag. Do not push at all unless the owner asks.
- Browser checks use **Edge only**, never Chrome: `chromium.launch({ channel: 'msedge' })` with the installed `playwright` package, or another tool pointed at Edge. Keep check scripts and screenshots outside the repo. Use a fresh browser context and seeded localStorage; do not touch a real profile.
- Start the app with `npm run dev -- --port 5199 --strictPort`; stop it afterwards.
- A browser check that cannot run is reported as not run, never as passed.
- Do not edit `src/routeTree.gen.ts`, `public/_redirects`, `VISION.md`, `STRATEGY.md` or anything in the Obsidian vault.
- After P1, the two fixture JSON files are frozen: no later phase edits them.

### Phases

#### P1: Test setup and 1.1.0 baseline
**depends_on:** none · **parallel_safe:** no · **effort:** medium · **docs:** `AGENTS.md` (commands, change guidance), `README.md` (command table), `docs/ARCHITECTURE.md` §7 and §9

**Files owned:** `package.json`, `package-lock.json`, `vitest.config.ts` (new), `tsconfig.node.json`, `tsconfig.app.json` (only if JSON imports need `resolveJsonModule`), `src/feature/collision-box-builder/lib/persistence.test.ts` (new), `lib/__fixtures__/state-1.1.0.json` (new), `lib/__fixtures__/backup-1.1.0.json` (new), `AGENTS.md`, `README.md`, `docs/ARCHITECTURE.md`.

**Steps**
1. Branch: confirm with `git rev-list --left-right --count main...dev` that the right number (dev-only commits) is `0` (checked 2026-12-10: `19 0`, main at `f77e77c`). Then `git switch dev` and `git merge --ff-only main`. If dev has its own commits, or the working tree has changes other than this plan folder and the untracked `docs/plans/bounding-shape/` folder (also expected), stop and report. This branch switch is authorized by the owner.
2. `npm install -D vitest` (5.x supports Vite 8 and the local Node 22.23). Add `"test": "vitest run"`.
3. Add `vitest.config.ts`, separate from `vite.config.ts` so the router plugin does not run: `environment: 'node'`, `include: ['src/**/*.test.ts']`, the `@` alias (use `fileURLToPath(new URL('./src', import.meta.url))`). Add it to `tsconfig.node.json` `include`.
4. **Before touching any source**, capture the fixtures from the running app in Edge: seed `cm-modding-tools:collision-builder-state` with two or more projects (one with no shapes; shapes with non-zero pivot and rotation, one hidden, both `markerColorSource` values, fractional coordinates), reload, save the stored value as `state-1.1.0.json`, and trigger "Download JSON backup" to save `backup-1.1.0.json`. Both must say `"version": "1.1.0"`.
5. Write `persistence.test.ts` against current behavior, importing test functions from `vitest`; stub `window.localStorage` with `vi.stubGlobal`. Cases:
   - `readStoredState` loads the state fixture with every project and shape field preserved.
   - `readStoredState` returns a default state for no value, invalid JSON and an empty project list.
   - A legacy shape without `pivot*`, `rotation*` or `markerColorSource` gets zeros and a source; an invalid rotation becomes 0.
   - `parseBackupPayload` loads the backup fixture, preserving all shape fields; returns `null` for a non-object, `{}` and a Blockbench model (`{ elements: [] }`).
   - `createBackupPayload` → `JSON.stringify` → `parseBackupPayload` round trips the fixture's projects.
   - `writeStoredState` then `readStoredState` round trips; a throwing `setItem` does not throw.
   - `clampCollisionCoordinate` clamps to -16..32 and rounds to 2 decimals.
   Compare shapes with `toMatchObject` against fixture values so later added fields do not break these cases, and compare versions with `STORAGE_VERSION`.
6. Document `npm test` in `AGENTS.md` (add to the script list; replace "There is currently no test script" so completion requires `npm test`, `npm run build` and `npm run lint`). Update the README command table and the two ARCHITECTURE statements that say there is no test script.

**Acceptance criteria**
- Current branch is `dev`, containing `main`'s tip; `main` is unmoved.
- `npm test` passes, runs once and exits.
- Fixtures are real 1.1.0 output captured before any change under `src/` other than new test files.
- `AGENTS.md` documents `npm test`.

**Checks:** `npm test`, `npm run lint`, `npm run build`; `git diff main --stat -- src` shows only new test and fixture files.

#### P2: Data model and migration
**depends_on:** P1 · **parallel_safe:** no · **effort:** medium · **docs:** `docs/ARCHITECTURE.md` §4 (set field, version 1.2.0, normalization)

**Files owned:** `types/types.ts`, `lib/persistence.ts`, `lib/persistence.test.ts`, `components/JSONImport.tsx`, `docs/ARCHITECTURE.md`.

**Steps**
1. Add `ShapeSet`, `SHAPE_SETS` and `set` to `CollisionShape`; set `STORAGE_VERSION = '1.2.0'`.
2. Add a `normalizeShapeSet(value: unknown): ShapeSet` helper. Use it in `createShape` (default collision) and in the shape mapping of `normalizeState`; confirm `readStoredState` keeps it.
3. Move the backup shape rebuild out of `JSONImport.tsx` `parseBackupFile` into an exported `cloneBackupProjects(state)` in `persistence.ts` (new ids, every field including `set`); `parseBackupFile` calls it.
4. Extend tests (below).
5. Update ARCHITECTURE §4.

**Acceptance criteria**
- Both 1.1.0 fixtures load with every shape in `collision` and all other fields unchanged.
- A 1.2.0 state with both sets survives write → read, backup → parse, and `cloneBackupProjects`, with each shape's set intact.
- Mixed data (some shapes with `set`, some without, one with `set: "bogus"`) loads: valid values kept, the rest become `collision`.
- A project with more than 50 shapes loads with all of them.
- The import dialog still imports a backup and a Blockbench model.

**Checks:** `npm test` (new cases for each criterion above), `npm run build`, `npm run lint`.

#### P3: Set-aware state and limit
**depends_on:** P2 · **parallel_safe:** no · **effort:** medium · **docs:** `docs/ARCHITECTURE.md` §3 (Edit and Import flows)

**Files owned:** `lib/shapeSets.ts` (new), `lib/shapeSets.test.ts` (new), `hook/useCollisionBuilderState.ts`, `components/JSONImport.tsx`, `src/routes/collision-box-builder.tsx`, `docs/ARCHITECTURE.md`.

**Steps**
1. `lib/shapeSets.ts`, pure and immutable: `shapesInSet`, `otherSet`, `canAddShapes(shapes, count)`, `copyShapeToSet` (null at the limit), `moveShapeToSet`, `removeShapesInSet`, `appendShapes` (null when the result would exceed 50).
2. Hook: add `activeSet` and `setActiveSet` (clears the shape selection, cancels any shape interaction). `shapes` and the selection fallback use the active set. Reset to `collision` in `switchProject`, `createNewProject`, `deleteProject`, `clearStorage` and imports that change project.
3. Hook operations: add (name `shape_<n>` counted within the set), duplicate and paste enforce the limit before saving history; paste sets `set: activeSet`; `removeShape` selects the next shape in the same set; rename `clearCurrentProjectShapes` to `clearActiveSetShapes`; add `copyShapeToOtherSet` and `moveShapeToOtherSet`.
4. Import: add `sourceType: 'model' | 'backup'` to `ImportProjectPayload`. Before any change, `handleImport` aborts the whole import if a model item would take a project (merge target or new project) over 50, with the limit message. Backup restores are exempt for new and overwritten projects; a backup **merged into the current project** is checked. Model shapes are collision (via `createShape`); backup shapes keep their sets. After a merge, activate the first imported shape's set and select it.
5. Route: the header count uses `activeProject.shapes.length`; pass `shapesInSet(all, 'collision')` to `JavaCodeGenerator` for now; update the clear-shapes confirmation to name the active set (`Clear collision shapes?`) and the limit-related names.

**Acceptance criteria**
- Unit tests cover: copy gives a new id in the other set and leaves the source; move keeps the id; copy and append refuse at 50 combined (for example 30 + 20); move works at 50; clearing one set leaves the other.
- With only collision shapes the app behaves as before, except the limit now also blocks duplicate, paste and over-limit model import.
- No operation mutates its input array.

**Checks:** `npm test`, `npm run build`, `npm run lint`. Edge: add, duplicate, paste, delete, undo, redo; seed 50 shapes and confirm add, duplicate and paste are blocked with the message; import a model JSON into the current project.

#### P4: Switcher, menu and viewport (`ui: yes`)
**depends_on:** P3 · **parallel_safe:** no · **effort:** heavy (layout, 3D interaction and global keyboard handling together) · **docs:** `docs/ARCHITECTURE.md` is updated in P6; `docs/DESIGN.md` none

**Files owned:** `components/ShapeSetSwitcher.tsx` (new), `components/ShapesListSidebar.tsx`, `components/CollisionViewport.tsx`, `src/routes/collision-box-builder.tsx`.

**Steps**
1. Build `ShapeSetSwitcher` per the UI spec.
2. `ShapesListSidebar`: render the switcher, per-set heading, empty states and the row menu.
3. Route: hold `setVisibility` state; pass all shapes, `activeSet` and `setVisibility` to the viewport; wire copy and move with announcements.
4. Route keyboard: `S` switches set; early return inside `[role="menu"]`; add `S` to the Shortcuts panel.
5. `CollisionViewport`: solid and outline rendering, inactive styling, pointer handlers only on active-set shapes, pivot and handles for the active set only, editing badge. Use `Edges` from `@react-three/drei`.
6. Run the Edge checks.

**Acceptance criteria**
- Both sets draw together: collision filled, selection outline only, each in its marker colour; the difference is visible in light and dark screenshots.
- Each eye button hides only its set; the choice does not change stored data.
- The active set is shown by the switcher's pressed state, the list heading and the viewport badge.
- Add, edit, hide, delete, drag, resize, arrow movement, Tab cycling, undo and redo act on the active set only. Dragging on an inactive-set box does not move it.
- Copy and move from the row menu work and each undoes in one step; copy is disabled at 50.
- With the menu open, arrows, Enter and Escape operate the menu and no shape moves or is deleted. `S`, Ctrl+C, `S`, Ctrl+V copies a shape across.
- Switcher and badge keep their position and size as counts go 9 → 10 and the set changes.
- At 320x480 there is no horizontal page scroll and no overlap among toolbar, axis bar, badge stack and gizmo.
- Icon buttons have accessible names and tooltips; nothing from the Avoid line.

**Checks:** `npm test`, `npm run build`, `npm run lint`. Edge at 320x480, 390x844 and 1440x900, light and dark, with screenshots the agent opens and inspects; drive the acceptance list by clicks and key presses, reading localStorage to confirm which shapes changed.

#### P5: Java output (`ui: yes`)
**depends_on:** P4 · **parallel_safe:** no · **effort:** medium · **docs:** `docs/ARCHITECTURE.md` is updated in P6

**Files owned:** `lib/javaOutput.ts` (new), `lib/javaOutput.test.ts` (new), `components/JavaCodeGenerator.tsx`, `src/routes/collision-box-builder.tsx`.

**Steps**
1. Move the existing generation into `lib/javaOutput.ts` without changing behavior, and first write tests pinning today's exact strings: 0, 1 and 3 shapes; both flavors; comments on and off; blank shape name.
2. Add the set split, name rules, `Shapes.empty()` and note type. Suggested return: `{ constants: [{ key, name, rows, code }], allCode, note }`.
3. Update the component per the UI spec; compute redundancy warnings per set and name the set when two sets exist.
4. Route passes all project shapes.
5. Tests and Edge checks.

**Acceptance criteria**
- No selection shapes: output is byte-identical to the pinned strings, one constant named `SHAPE` or the typed name, with the reuse note.
- Both sets: `COLLISION_SHAPE` and `SELECTION_SHAPE`, each containing only its own boxes, each with its own copy button; Copy All gives both.
- Name cases tested in both modes: blank, spaces, `SHAPE`, `shape`, `LAMP`, `LAMP_`, `LAMP_SHAPE`, `COLLISION_SHAPE`, `SELECTION_SHAPE`, `LAMP_COLLISION_SHAPE`, `MYSHAPE`. No pair name ever contains `SHAPE_COLLISION_SHAPE` or `SHAPE_SELECTION_SHAPE` when `SHAPE` was a whole word.
- Empty collision with selection shapes: `... = Shapes.empty();` and the walk-through note.
- A selection box enclosing a collision box raises no warning.
- Copy buttons keep their size between `Copy` and `Copied`; long names truncate at 320px with no horizontal page scroll.

**Checks:** `npm test`, `npm run build`, `npm run lint`. Edge with clipboard permission: for each of the three states, click each copy button and compare the clipboard text; screenshot at 320x480 and 1440x900.

#### P6: Verification, docs and screenshots (`ui: yes`)
**depends_on:** P5 · **parallel_safe:** no · **effort:** medium · **docs:** `docs/ARCHITECTURE.md` §3, §4, §9; `README.md` feature bullet

**Files owned:** `docs/ARCHITECTURE.md`, `README.md`, `docs/images/builder-light.png`, `docs/images/builder-dark.png`. A defect found here is fixed in the file that owns it and listed in the report.

**Steps**
1. End-to-end in Edge:
   a. Seed `state-1.1.0.json`, load: all shapes in Collision, nothing else changed, Java output one constant.
   b. Import `backup-1.1.0.json` through the import dialog: same result.
   c. Add selection shapes, download a backup, clear all storage, import it, and compare both sets field by field (ids excepted).
   d. Import a Blockbench-style JSON while Selection is active: shapes land in Collision.
   e. Undo and redo across add, copy, move, delete and clear in both sets.
   f. Narrow layout at 320x480 across builder, import dialog and Java panel.
2. Update ARCHITECTURE (two sets, outline rendering, new `lib` modules, output rules, tests and remaining gaps) and the README bullet.
3. `npm run capture:readme-screenshots`; open both images.
4. Final full checks.

**Acceptance criteria:** a–f pass; docs match the code; screenshots show the current UI with no warning or error.

**Checks:** `npm test`, `npm run build`, `npm run lint`, `npm run capture:readme-screenshots`.

### Acceptance criteria (overall)
Mapped to the feature note:
1. A project holds two sets; existing shapes are all collision after upgrade. (P2)
2. Overlay with solid versus wireframe, marker colours, per-set visibility, clear active set. (P4)
3. Add, edit, hide, delete, undo, redo and keyboard use work in the active set. (P3, P4)
4. Copy and move from a shape's menu. (P3, P4)
5. 50-shape limit across both sets. (P3)
6. Model JSON import always adds to collision. (P3, P6)
7. Two constants with their own copy buttons. (P5)
8. Empty selection exports one shape and says selection reuses it. (P5)
9. Old state and backups load unchanged; new backups round trip both sets. (P2, P6)
10. Stable control sizes and a working narrow layout. (P4, P5, P6)

Also: empty collision gives `Shapes.empty()` with its note (P5), and `npm test` exists and is documented (P1).

### Checks (overall)
- `npm test`, `npm run lint`, `npm run build`: all exit 0 (the existing chunk-size warning is acceptable).
- Edge browser checks from P3–P6.
- `git log main..dev` holds all the work; `main` and `origin/main` are unchanged.

### Manual checks (owner)
None blocks a phase.
1. **Your real data:** on `dev`, import a backup exported from your current site. Your projects should look as before, all under Collision.
2. **In game:** paste a two-constant output into a mod, return them from `getShape` and `getCollisionShape`, and confirm it compiles and that the outline and collision differ as built.
3. **Feel:** on your phone, open both sets and check you can tell them apart and switch comfortably.

### Risks
- **Downgrade loses sets:** the current release's loader drops unknown shape fields. Running `main` against 1.2.0 data on the same origin (for example localhost) turns selection shapes into collision shapes. Export a backup before switching branches.
- **No component or WebGL tests:** hook wiring, rendering and keyboard behavior are verified only by Edge checks. Pure logic is moved into `lib/` to keep that gap small.
- **WebGL in headless Edge:** the screenshot script already renders there, but line weight differences may be hard to judge; manual check 3 covers feel.
- **Not changed here:** Tab handling in the route (pre-existing), and merge import not being undoable (pre-existing).
- `STRATEGY.md` "Current facts" will be stale about the test script after P1; it is owner-approved text, so this plan does not edit it.

### Out of scope / do not touch
- Merging to `main`, pushing `main`, releasing, version tags, changing `package.json` `version`.
- Directional or rotated shape generation, new viewport editing tools, the visual redesign.
- Component testing libraries, jsdom, end-to-end test files in the repo, CI.
- Drag and resize math (`lib/viewportInteraction.ts`, `ShapeResizeHandles.tsx`), `ViewportGizmo.tsx`, `ViewportToolbar.tsx`.
- The Obsidian vault.

## Run log
### 1. Implementer started, P1 only (2026-12-14)
- antigravity gemini-4-hydrogen high, dispatch ctx_caa76aebf644. Pre-start usage: Gemini weekly 93% (resets Mon 10:07 a.m.), five-hour 6%.
- Scope per owner: P1 only; P2 to P6 not started. Reviewer: claude sonnet.
- Drift vs plan: plan says work on dev (P1 step 1 branch switch); owner says stay on main, commit locally, never push. main is d151bb5 (plan said f77e77c; docs-only difference). dev is 20 commits behind main. P1 acceptance "branch is dev" and check "git diff main --stat" replaced by "branch stays main; only new test/fixture files under src".
- README has a command table (no "test script" sentence to replace); AGENTS.md line 22 and ARCHITECTURE.md lines 56 and 66 carry the "no test script" statements.
### 2. Implementer report, P1 (2026-12-14)
STATUS done, DELEGATION direct. Files: package.json (+vitest ^5.1.2, test script), package-lock.json, vitest.config.ts, tsconfig.node.json, lib/__fixtures__/state-1.1.0.json, backup-1.1.0.json, lib/persistence.test.ts (7 tests), AGENTS.md, README.md, docs/ARCHITECTURE.md. Checks reported: npm test, npm run lint, npm run build, git hygiene all pass; branch main at d151bb5. Manual checks pending: owner checks.
cost: stage=implement harness=antigravity model=gemini-4-hydrogen/high time=4m51s usage=Gemini weekly 93% -> 94%, five-hour 6% -> 10%
### 3. Review round 1 (2026-12-14)
Reviewer claude/sonnet (subagent, medium). VERDICT partial; npm test 7/7, lint, build pass; LF, diff --check clean, no scratch files.
- F1 major conv root=skill package-lock.json: unrelated churn (emnapi entries, data-uri-to-buffer removed; picomatch, sourcemap-codec bumped) -> restore and re-add vitest only.
- F2 minor ac root=plan fixtures: capture provenance unverifiable from repo -> implementer states how each was captured.
Owner pre-authorized review and fix; both sent to implementer (dispatch ctx_f2394e31d115). Dropped: none.
### 4. Fixes round 1 and stop after P1 (2026-12-14)
F1 fixed: lockfile regenerated; remaining diff is vitest tree, picomatch 4.0.7 and sourcemap-codec 1.6.0 bumps (vitest needs), orphan data-uri-to-buffer pruned, and the duplicate @emnapi/runtime and wasi-threads keys that HEAD carried are now single (emnapi entries are still present). F2: worker states both fixtures are unmodified app output from headless Edge (seeded localStorage reload re-save; Download JSON backup button), captured before source changes. Coordinator re-ran npm test 7/7, lint, build: pass; git diff --check clean.
cost: stage=fixes harness=antigravity model=gemini-4-hydrogen/high usage=Gemini weekly 94%
Run stopped by owner scope after P1 (P2 to P6 not started; owner decides after usage report). Committed locally on main, not pushed.
### 5. Resumed, P2 to P6 one phase at a time (2026-12-14)
- Owner go after Gemini reset. antigravity gemini-4-hydrogen high, dispatch ctx_e80296bba266 (kept open; phases sent one at a time). Pre-start usage: Gemini weekly 0%, five-hour 29%. Reviewer claude sonnet (read-only). Commits local on main by coordinator; no push; docs/plans/bounding-shape untouched.
- P2 drift check vs code: no drift beyond the known dev-to-main override (types.ts, persistence.ts createShape/normalizeState/parseBackupPayload, JSONImport.parseBackupFile all as the plan describes).
### 6. P2 report, review, commit (2026-12-14)
- Implementer report P2: STATUS done, direct. Files: types.ts, persistence.ts, persistence.test.ts (12 tests), JSONImport.tsx, ARCHITECTURE.md §4. npm test, build, lint pass; Edge import check of backup and Blockbench JSON passed. Manual checks pending.
- Review round 1 (claude sonnet subagent, medium): PASS, no findings; npm test 12/12, lint, build, diff --check pass; fixtures unmodified.
- Committed locally on main (explicit paths).
cost: stage=implement harness=antigravity model=gemini-4-hydrogen/high time=4m46s usage=Gemini weekly 0% -> 1%, five-hour 29% -> 33%
### 7. P3 report, review, commit (2026-12-14)
- P3 drift: plan names ImportProjectPayload (does not exist); worker added sourceType to the hook inline type and JSONImport ImportPayload. Report: STATUS done, direct; 18 tests, build, lint pass; Edge check (add, duplicate, paste, delete, undo, redo, 50 limit blocking, model merge, clear) passed.
- Review round 1 (claude sonnet subagent): PASS. Two minors, both dropped (not fixed): no hook-level automated test (not required by plan; Edge check covered it); a misnamed test variable `thirtyCollision` in shapeSets.test.ts (cosmetic).
- Committed locally on main.
cost: stage=implement harness=antigravity model=gemini-4-hydrogen/high usage=Gemini weekly 1% -> 2%, five-hour 33% -> 37%
### 8. P4 report and review (2026-12-14)
- Report P4: STATUS done, direct; new ShapeSetSwitcher.tsx, ShapesListSidebar, CollisionViewport, route; 18 tests, build, lint pass; Edge checks at 3 sizes light/dark passed (3D box/handle drag by raycast not exercised). Deviation: axis bar max-w fix for a 320px overlap (accepted).
cost: stage=implement harness=antigravity model=gemini-4-hydrogen/high usage=Gemini weekly 2% -> 3%, five-hour 37% -> 42%
- Review round 1 (claude sonnet subagent): PARTIAL, no major, 8 minors. Fixed (sent back): heading wraps at 1440 (F1), badge width varies with (hidden) state (F3), S key repeat (F6), extra screenshots of selection-active, hidden and menu-open states (F8). Dropped: 320px label truncation (accepted per spec), no new unit tests (plan accepts), useCallback no-op, tooltip/hit-target (matches neighbours).
### 9. P4 fixes, re-review, commit (2026-12-14)
- Fix round 1 done (F1, F3, F6, F8 fixed; Edge rechecked; 18 tests, build, lint pass). Re-review (sonnet low): PASSED, no findings. Committed locally on main.
- Open for owner: P4 screenshots in C:UsersjustiAppDataLocalTempcm-modding-tools-p4 ; WebGL line weight, 3D drag/resize and keyboard feel have no automated test.
cost: stage=fixes harness=antigravity model=gemini-4-hydrogen/high usage=n/a
### 10. P5 report, review, commit (2026-12-14)
- Report P5: STATUS done, direct; lib/javaOutput.ts + tests (27 total), JavaCodeGenerator, route; build, lint pass; Edge clipboard checks of 3 states passed (collision-only 320px/dark not separately screenshotted). Screenshots: C:UsersjustiAppDataLocalTempcm-modding-tools-p5.
- Review round 1 (sonnet medium): PASS, byte-identity vs HEAD and all 12 name cases verified by hand. Two minors dropped (row copy aria-label numbering counts the header row, pre-existing pattern; circular collision-only test, covered by pinned strings).
- Committed locally on main.
cost: stage=implement harness=antigravity model=gemini-4-hydrogen/high usage=Gemini weekly 3% -> 4%, five-hour 42% -> 45%
### 11. P6 report, review, completion (2026-12-14)
- Report P6: STATUS done, direct; Edge E2E a-f passed, docs (ARCHITECTURE §3/§4/§9, README) and both README screenshots regenerated; no defects found.
- Review round 1 (sonnet medium): PASS, 2 minors: output name rules under-documented in ARCHITECTURE (fixed, doc-only follow-up, git diff --check clean), README screenshots show no selection shapes (dropped; would need a capture-script change, out of scope).
- Final checks by coordinator: npm test 27/27, npm run lint, npm run build all pass; git diff --check clean.
- Open for owner: WebGL and keyboard behavior (no automated tests); P4 and P6 UI screenshots in C:UsersjustiAppDataLocalTempcm-modding-tools-p4, -p5 and -p6; manual checks 1-3 of the plan. All commits local on main, nothing pushed.
cost: stage=implement harness=antigravity model=gemini-4-hydrogen/high usage=Gemini weekly 4% (resumed run, P2-P6)
<!-- run-log-end -->
