# Monorepo & pnpm Workspace Guide

## Index

1. [Overview & Why We Use pnpm](#1-overview--why-we-use-pnpm)
2. [Workspace Layout (`pnpm-workspace.yaml`)](#2-workspace-layout-pnpm-workspaceyaml)
3. [How `workspace:*` Links Packages Together](#3-how-workspace-links-packages-together)
4. [Native Build Script Policies](#4-native-build-script-policies)
5. [Root Scripts & Common Day-to-Day Commands](#5-root-scripts--common-day-to-day-commands)
6. [Practical Tips & Gotchas](#6-practical-tips--gotchas)
7. [Related Documentation](#7-related-documentation)

---

## 1. Overview & Why We Use pnpm

Renaissance is a TypeScript **monorepo** containing multiple apps and a shared contract library in one repository. We pin **`pnpm@10.12.1`** (via the `packageManager` field in the root `package.json`) to manage dependencies, links, and scripts across all packages.

Why pnpm works especially well for this project:

- **One shared lockfile (`pnpm-lock.yaml`)** — Every package (`client`, `server`, `remote-service`, `shared`) resolves against the exact same locked dependency tree, avoiding version mismatches between machines and CI.
- **Fast installs & lower disk usage** — pnpm stores packages in a single global content-addressable store and links them into `node_modules` instead of copying `electron`, `typescript`, `zod`, and `fastify` over and over for each package.
- **Strict dependency isolation** — Unlike flat `node_modules` hoisting in npm/Yarn v1, a package can only import dependencies explicitly listed in its own `package.json`. That prevents accidental cross-package imports (for example, `apps/client` quietly importing a server-only package).
- **First-class workspace linking (`workspace:*`)** — `@renaissance/client`, `@renaissance/server`, and `@renaissance/remote-service` depend directly on the local `shared/` folder without publishing anything to npm.
- **Targeted command execution (`--filter`)** — You can run `dev`, `build`, or `typecheck` on one package or across all packages from the repo root.

---

## 2. Workspace Layout (`pnpm-workspace.yaml`)

Our workspace configuration is declared in [pnpm-workspace.yaml](../../pnpm-workspace.yaml):

```yaml
packages:
  - apps/*
  - shared

ignoredBuiltDependencies:
  - keytar

onlyBuiltDependencies:
  - electron
  - electron-winstaller
  - esbuild
```

This registers four workspace packages:

| Package Name | Folder | Role | Depends on `@renaissance/shared` |
| --- | --- | --- | --- |
| `@renaissance/client` | `apps/client` | Electron + React desktop app | Yes (`workspace:*`) |
| `@renaissance/server` | `apps/server` | Local Fastify + SQLite + Git server | Yes (`workspace:*`) |
| `@renaissance/remote-service` | `apps/remote-service` | Optional/legacy remote Fastify + Supabase service | Yes (`workspace:*`) |
| `@renaissance/shared` | `shared` | Shared Zod schemas, CAR helpers, `Errors` registry | — |

*(The `site/` folder is not part of `pnpm-workspace.yaml` and stays decoupled from the desktop app workspace.)*

---

## 3. How `workspace:*` Links Packages Together

In `apps/client/package.json`, `apps/server/package.json`, and `apps/remote-service/package.json`, you will see:

```json
"dependencies": {
  "@renaissance/shared": "workspace:*"
}
```

Instead of downloading `@renaissance/shared` from the npm registry, pnpm symlinks each app's `node_modules/@renaissance/shared` directly to the local `shared/` directory.

That means:
- Edits to `shared/src/` are immediately available inside the repo once `shared` is built into `shared/dist/`.
- You never have to bump versions, pack tarballs, or run `npm link`.
- In `pnpm-lock.yaml`, the link stays deterministic and self-contained.

---

## 4. Native Build Script Policies

pnpm v10 blocks arbitrary dependency `postinstall` scripts by default for security and reproducibility. In [pnpm-workspace.yaml](../../pnpm-workspace.yaml), we explicitly control which dependencies are allowed to run native build scripts:

- **`onlyBuiltDependencies`**:
  - `electron` — downloads the Electron runtime binary needed to launch and package the desktop app.
  - `electron-winstaller` — Windows installer helper used during packaging.
  - `esbuild` — installs the platform binary used by Vite, `tsx`, and the server bundle step (`build:bundle`).
- **`ignoredBuiltDependencies`**:
  - `keytar` — explicitly skipped so native OS keychain compilation is not required during install.

If you ever add a package that relies on a native postinstall script, pnpm will warn you — decide deliberately whether to add it to `onlyBuiltDependencies` or `ignoredBuiltDependencies`.

---

## 5. Root Scripts & Common Day-to-Day Commands

Root [package.json](../../package.json) provides shortcuts across the workspace:

```bash
# Install all workspace dependencies
pnpm install

# Start client, local server, and remote service in parallel
pnpm dev

# Build every workspace package recursively (respecting workspace order)
pnpm build

# Run tsc --noEmit across every workspace package
pnpm check

# Seed test data
pnpm seed
```

### Targeted commands with `--filter`

```bash
# Rebuild shared contracts after editing shared/src/
pnpm --filter @renaissance/shared build

# Local server only
pnpm --filter @renaissance/server dev
pnpm --filter @renaissance/server build         # tsc --noEmit
pnpm --filter @renaissance/server build:bundle  # esbuild → bundle/index.cjs

# Desktop client only
pnpm --filter @renaissance/client dev
pnpm --filter @renaissance/client typecheck
pnpm --filter @renaissance/client build
pnpm --filter @renaissance/client build:linux   # or build:win / build:mac

# Add a dependency to a specific package (never install app deps at root unless repo-wide)
pnpm --filter @renaissance/client add <pkg>
pnpm --filter @renaissance/server add -D <pkg>
```

---

## 6. Practical Tips & Gotchas

1. **Build `@renaissance/shared` before checking or running apps after schema edits** — `shared` exposes `./dist/index.js` and `./dist/index.d.ts`. Running `pnpm --filter @renaissance/shared build` ensures both `server` and `client` see your updated Zod schemas and types.
2. **Watch `zod` / `typescript` versions across packages** — Because pnpm isolates `node_modules` strictly, each package declares its own versions (`@renaissance/shared`, `@renaissance/server`, and `@renaissance/remote-service` use TypeScript `6.0.x` and `zod ^4.4.3`, while `@renaissance/client` uses TypeScript `~5.9.3` and does not currently declare `zod` directly even though `api/*Client.ts` imports it). Under strict pnpm isolation, any package importing `zod` directly should list it in its own `package.json` dependencies rather than relying on transitive resolution.
3. **Do not commit `npm` or `yarn` lockfiles** — Always use `pnpm` (matching `packageManager: "pnpm@10.12.1"`) so `pnpm-lock.yaml` remains the single lockfile.
4. **Always use `pnpm --filter <pkg> add ...` when adding dependencies** — Avoid installing runtime libraries into the root `package.json`; keep root scripts and dependencies limited to workspace-wide tooling.

---

## 7. Related Documentation

- [Shared Package Design](shared-design.md)
- [Local Server Design](local-server-design.md)
- [Frontend Design](frontend-design.md)
- [Packaging](packaging.md)
