# CM Modding Tools

CM Modding Tools is a lightweight collection of browser-based utilities for Minecraft Java Edition mod development. The current tool helps creators build and review collision box shapes.

> **AI disclosure:** This software was built with AI assistance under human design and review. Found a problem? Please report it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/builder-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="./docs/images/builder-light.png">
  <img src="./docs/images/builder-light.png" alt="CM Modding Tools collision box builder">
</picture>

## Features

- Collision Box Builder for visually constructing collision and selection shape sets and generating single or dual Java VoxelShape code
- Browser-local projects with JSON backup import and export
- A simple, fast single-page experience for use during modding workflows
- Routing and layout built with React, TypeScript, Vite, and TanStack Router

## Tech stack

- Vite
- React 19 + TypeScript
- TanStack Router
- Tailwind CSS v4
- shadcn/ui-style primitives

## Getting started

**To run locally:**

```bash
npm install
npm run dev
```

## Development

| Command | Purpose |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Start the local dev server |
| `npm run build` | Create a production build |
| `npm run lint` | Run lint checks |
| `npm test` | Run unit tests |
| `npm run preview` | Preview the production build |
| `npm run capture:readme-screenshots` | Regenerate README screenshots |

Full npm script list: [package.json](package.json).

## Contributing

Follow [AGENTS.md](AGENTS.md) for project conventions, and consult the [architecture](docs/ARCHITECTURE.md) and [design guide](docs/DESIGN.md) when making changes. Run the test, build, and lint checks above before submitting changes.

## Project structure

See [Architecture](docs/ARCHITECTURE.md) for the current components, data flows, and boundaries.

- public/ — static assets and deployment files such as _redirects, robots.txt, and sitemap.xml
- src/routes/ — file-based routes for the app
- src/feature/collision-box-builder/ — the main tool implementation and supporting UI
- src/components/ui/ — shared UI primitives

## Deployment notes

The site is designed as a static single-page app. The existing redirect fallback in public/_redirects is intended for hosts that need SPA routing support such as Cloudflare Pages.

