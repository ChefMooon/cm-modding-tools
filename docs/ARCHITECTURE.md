# CM Modding Tools Architecture

This document describes the current implementation. Product direction and constraints are in [VISION.md](../VISION.md).

## 1. Shape

CM Modding Tools is a static, browser-based React and TypeScript single-page application for Minecraft Java Edition modding. The current tool is the Collision Box Builder. The repository contains no application server or project-sync service; project editing, file processing, and Java output generation run in the browser.

`src/main.tsx` mounts the app and TanStack Router. File-based routes provide the home, about, and collision builder pages. The root route supplies the shared navigation, layout, and theme.

## 2. Components

| Path | Owns | Must not |
|---|---|---|
| `src/main.tsx`, `src/routes/__root.tsx` | App startup, router, shared shell, and theme | Own feature-specific project data |
| `src/routes/` | Page composition and route-level interactions | Manually edit the generated `src/routeTree.gen.ts` |
| `src/feature/collision-box-builder/` | Builder UI, state operations, model and backup import, viewport, and Java output | Require an account to use the tool |
| `src/components/ui/` | Shared interface primitives | Own collision-builder-specific state |
| `src/lib/`, `src/hooks/`, `src/index.css` | Shared utilities, hooks, and styles | Depend on a particular route's state |
| `public/` | Static assets and hosting files, including the SPA redirect | Replace the SPA fallback without an equivalent host configuration |

These are intended ownership boundaries; the route currently also coordinates builder-specific transient UI state.

## 3. Key flows

1. **Start and navigate:** Vite's TanStack Router plugin generates the route tree from `src/routes/`. The root route wraps the selected page in the shared shell.
2. **Edit:** The builder route composes the viewport, project controls, shape panels (`ShapeSetSwitcher` inside `ShapesListSidebar`), import dialog, and output. `useCollisionBuilderState` manages projects, the active shape set (`activeSet`, defaulting to `collision` on load and project changes), shape operations, selection, and per-project undo/redo snapshots. Active-set scoping and the project-wide 50-shape limit across collision and selection shapes live in `lib/shapeSets.ts` (enforced on add, duplicate, paste, copy across sets, and model/merge imports; moves between sets remain allowed at 50). Viewport move and face-resize gestures begin a shape interaction, preview bounds through `previewShapeBounds`, and commit a single history snapshot on release; cancel restores the starting bounds without adding history. The route also handles keyboard shortcuts and movement: `S` switches the active set (ignored on repeat, with modifiers, while typing, or inside `[role="menu"]`), left/right arrows choose the dominant X/Z camera-right axis, up/down arrows use the other X/Z axis and the camera-forward direction projected onto X/Z (falling back to camera-up when that projection is nearly vertical), and PageUp/PageDown always move along +Y/-Y. The route holds other transient controls, per-set visibility state, keyboard handling, and drag-and-drop state.
3. **Visualize:** `CollisionViewport` renders both shape sets together with Three.js through React Three Fiber and Drei: collision shapes draw as filled boxes with `Edges`, while selection shapes draw as `Edges` outlines with an invisible picking mesh. Inactive-set shapes render at reduced opacity and accept no pointer events; pivot markers and resize handles show for the active set only, hidden sets draw nothing, and the bottom-left stack displays an anchored `Editing:` badge. The viewport gizmo includes a 2D canvas overlay. Shape dragging and face handles preview through the builder's interaction callbacks and commit on release, while camera-relative keyboard movement uses the camera quaternion exposed by the viewport.
4. **Import:** `JSONImport` reads supported model JSON (`sourceType: 'model'`, creating shapes in `collision`) and builder backups (`sourceType: 'backup'`, preserving each shape's `set`), converts input into project and shape data, and offers import targets and conflict choices. `importFileUtils.ts` collects selected files and traverses dropped directories. The state hook aborts the whole import before any change if a model import or any merge into the current project would exceed 50 shapes in a project (new or overwritten backup restores are exempt), and activates the first imported shape's set and selects it after a merge.
5. **Output and backup:** `JavaCodeGenerator` delegates code generation and per-set redundancy warnings to `lib/javaOutput.ts`, including hidden shapes and ignoring set visibility. With no selection shapes, it emits one constant named from the trimmed `Name prefix` input (falling back to `SHAPE`) with unchanged code and a reuse note when collision shapes exist. With selection shapes, `resolveConstantNames` trims the prefix and repeatedly strips trailing underscores and any trailing `COLLISION_SHAPE`, `SELECTION_SHAPE`, or `SHAPE` (as the whole value or after an underscore, case-insensitive), yielding `<PREFIX>_COLLISION_SHAPE` and `<PREFIX>_SELECTION_SHAPE` (or bare `COLLISION_SHAPE` and `SELECTION_SHAPE` when the prefix is empty), and emits `Shapes.empty()` with a walk-through note when collision is empty. The persistence helpers serialize a backup to a downloaded JSON file; clipboard and downloads use browser APIs.

## 4. Data and storage

`types/types.ts` defines collision shapes, projects, the stored state, and limits. A project contains shapes; each shape includes a `set` (`collision` or `selection`), bounds, visibility, marker color, pivot, and rotation. The current limits are 50 projects and 50 shapes per project; coordinate bounds are -16 to 32.

The builder stores normalized project state in localStorage under `cm-modding-tools:collision-builder-state`, currently version `1.2.0`. Active set (defaulting to `collision` on load and project changes) and per-set visibility (both visible on load) are transient view state and are not persisted. The resize-handle visibility preference is stored separately under `cm-modding-tools:collision-builder-resize-handles` and is off by default. On startup, the hook uses a valid `project` query parameter when supplied, otherwise it selects the most recently modified project. Undo and redo snapshots are held in memory rather than persisted. The root route separately stores the theme under `theme`.

`lib/persistence.ts` creates defaults, normalizes stored or backup data (mapping missing or unknown shape `set` values to `collision` without truncating projects over 50 shapes), clones backup projects with new shape IDs, and provides import checks and backup serialization. Reads fall back to a default state if storage or parsing fails; write failures are caught without a success guarantee. Browser storage can be cleared or unavailable, so exported backups are the portable copy. Changes to the schema or import/export format need to consider existing saved data and backups.

## 5. Boundaries and invariants

- **[Useful with no setup](../VISION.md#useful-with-no-setup):** the current builder operates without an account; its saved data is browser-local and users can export a backup.
- **[Tools do one job and hand off](../VISION.md#tools-do-one-job-and-hand-off):** the builder is organized as a feature with its own route and produces Java shape code for use in a mod.
- **[Fast to use mid-workflow](../VISION.md#fast-to-use-mid-workflow):** compact layout, stable control sizes, responsive behavior, and keyboard interaction guide UI changes; see [DESIGN.md](DESIGN.md).
- **[Measured only anonymously](../VISION.md#measured-only-anonymously):** any future analytics must not identify people or read project contents.
- **[Scope](../VISION.md#scope):** tools target Minecraft Java Edition; the collision builder is not a general model editor or mod build system.

## 6. External dependencies

React and TanStack Router provide the UI and routing. Three.js, React Three Fiber, and Drei support the 3D viewport. Tailwind CSS, Radix-based primitives, Lucide icons, and shared CSS support the interface. Vite, TypeScript, and ESLint provide development, build, and static checks. Dependency versions and scripts are defined in [package.json](../package.json).

The application uses browser localStorage, file, clipboard, canvas, and WebGL APIs. No application API calls are present in the current source; that observation does not establish offline support.

## 7. Build, run and deploy

Install dependencies with `npm install`; use `npm run dev` for development. `npm run build` runs `tsc -b` followed by `vite build`, `npm run lint` runs ESLint, `npm test` runs the Vitest unit tests, and `npm run preview` serves the production build locally.

Deploy the Vite build as a static SPA. [public/_redirects](../public/_redirects) supplies an `index.html` fallback for hosts that support that format; other hosts need an equivalent route fallback.

## 8. Decisions

No architecture decision records are currently present. Record consequential decisions in `docs/decisions/` as they are made.

## 9. Known gaps

- Unit tests in `npm test` cover `lib/persistence.ts`, `lib/shapeSets.ts`, and `lib/javaOutput.ts`, while there are no automated component or WebGL tests (browser interactions, 3D rendering, and keyboard handling are not verified by `npm test`, `npm run build`, or `npm run lint`).
- Merging an import into the current project is not undoable in the current undo/redo history.
- Loading `1.2.0` localStorage or backup data on an older `1.1.0` build drops unknown shape fields, turning selection shapes into collision shapes.
- Storage writes can fail silently, and browser-local data is not synchronized by the current implementation.
- `index.html` contains placeholder canonical and Open Graph URLs that need real deployment values.
