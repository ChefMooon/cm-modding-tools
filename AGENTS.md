## Project overview
This repository is a Vite-powered React 19 + TypeScript single-page app with TanStack Router and Tailwind CSS v4. Start with [README.md](README.md) for the workflow, [VISION.md](VISION.md) for the project vision, and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the implementation and its boundaries.
Read [STRATEGY.md](STRATEGY.md) after the vision to understand current priorities.

## Working conventions
- Use the package scripts in [package.json](package.json):
  - `npm run dev` for local development
  - `npm run build` for a production build
  - `npm run lint` for static checks
  - `npm run capture:readme-screenshots` regenerates the light and dark pair used by the README picture block; run it after a visible UI change.
- Prefer TypeScript and keep props, state, and component boundaries explicit.
- Route work belongs under [src/routes](src/routes). New route files are picked up by TanStack Router automatically.
- Do not edit [src/routeTree.gen.ts](src/routeTree.gen.ts) manually; it is generated from the route tree.
- Follow [docs/DESIGN.md](docs/DESIGN.md) for UI behavior, accessibility, and visual conventions. Use Tailwind utilities and existing shared primitives in [src/components/ui](src/components/ui); keep shared styles in [src/index.css](src/index.css) when appropriate.
- Place feature-specific components, hooks, utilities, and types under the relevant folder in [src/feature](src/feature). Shared utilities and hooks live in [src/lib](src/lib) and [src/hooks](src/hooks).
- The `@` import alias resolves to `src`.
- Preserve SPA behavior for deployment by keeping [public/_redirects](public/_redirects) intact.
- Collision Box Builder projects are stored in browser localStorage and can be imported or exported as backups. When changing persisted data or import/export formats, preserve existing user data and compatibility, and check the normalization and validation paths in [persistence.ts](src/feature/collision-box-builder/lib/persistence.ts).

## Change guidance
- Prefer small, focused changes that match existing patterns in the current route or component.
- Before claiming completion for code changes, run `npm run build` and `npm run lint`; report any checks that could not run. There is currently no test script in [package.json](package.json).
- For UI changes, check the affected interactions and responsive layout in a browser when practical; report any meaningful gaps in verification.
