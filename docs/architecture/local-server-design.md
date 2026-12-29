# Local Server Design Document

## Index

1. [Overview](#1-overview)
2. [Architecture & Technology Stack](#2-architecture--technology-stack)
3. [Application Structure](#3-application-structure)
4. [Core Principles & Design Patterns](#4-core-principles--design-patterns)
5. [Core Components & Plugins](#5-core-components--plugins)
6. [Services](#6-services)
7. [Key Data Flows](#7-key-data-flows)
8. [Configuration & Build](#8-configuration--build)
9. [Security & Deployment Considerations](#9-security--deployment-considerations)
10. [Future Enhancements](#10-future-enhancements)
11. [Related Documentation](#11-related-documentation)

---

## 1. Overview

The Renaissance local server is a lightweight Node.js backend built with Fastify that serves the Renaissance Desktop client over `127.0.0.1` on an ephemeral port chosen at startup. It coordinates two persistence mechanisms (detailed in [Local Database Architecture](database.md)):

1. **SQLite (`node:sqlite`, `DatabaseSync`)**: Stores application metadata, relational hierarchies (`users → workspaces → projects → branches → chapters`), and workspace-scoped `notes`.
2. **Git (via `VandcService`)**: Stores chapter document content (`<chapterId>.json`), stream commit history, diffs, and branch states inside one Git repository per project.

---

## 2. Architecture & Technology Stack

- **Runtime**: Node.js (built-in `node:sqlite`, `node:crypto`, `node:fs`, `node:child_process`)
- **Framework**: Fastify 5.8.5
- **Language**: TypeScript ~6.0.3 (`type: "module"`)
- **Database**: SQLite with `PRAGMA journal_mode = WAL;` and `PRAGMA foreign_keys = ON;`
- **Validation**: Zod 4.4.3 with `fastify-type-provider-zod` 7.0.0
- **Shared Contracts**: `@renaissance/shared` workspace package (Zod DTOs, CAR helpers, `Errors` registry)
- **Version Control**: Git CLI invoked via `execFile` in `GitProvider`
- **API Docs**: Optional Swagger / Swagger UI at `/docs` (`ENABLE_SWAGGER` flag, `false` in production bundles)

---

## 3. Application Structure

```text
apps/server/
├── src/
│   ├── index.ts                     # Entry point: starts Fastify on 127.0.0.1:<PORT>
│   ├── app.ts                       # Builds Fastify instance, registers plugins & routes
│   ├── config.ts                    # Required env var loader + feature flags
│   ├── plugins/
│   │   ├── config-plugin.ts         # Decorates app.config
│   │   ├── sqlite-plugin.ts         # Opens renaissance.db, sets PRAGMAs, closes on shutdown
│   │   └── services-plugin.ts       # Decorates app.vandcService & app.indexingService
│   ├── routes/
│   │   ├── router.ts                # Mounts all /api/v1/* routers
│   │   ├── user/                    # /user & /users (alias)
│   │   ├── workspaces/              # /workspaces (+ /reconcile)
│   │   ├── projects/                # /projects (+ /search, /:id/history, /:id/diff)
│   │   ├── branches/                # /branches (+ /diff, /merge)
│   │   ├── chapters/                # /chapters (+ /bulk-delete, /:id/content, /:id/diff)
│   │   └── notes/                   # /notes
│   ├── services/
│   │   ├── dataService.ts           # Filtering, sorting, pagination, field projection
│   │   ├── index/                   # SQLite IndexingService, QueryLoader, mappers, models
│   │   └── vandc/
│   │       ├── vandc-service.ts     # Version control interface
│   │       └── providers/
│   │           └── git.ts           # Git CLI implementation
│   ├── db/
│   │   ├── migrationRunner.ts       # Transactional SQL migration runner
│   │   ├── migrations/              # 001..007 *.sql schema definitions
│   │   └── queries/                 # Standalone *.sql query files grouped by entity
│   ├── utils/
│   │   ├── resolveCurrentUser.ts    # Reads ~/renaissance/user.json & validates against SQLite
│   │   └── workspacePaths.ts        # Resolves workspace & project filesystem paths
│   └── types/
│       └── fastify.d.ts             # FastifyInstance module augmentation
├── package.json
└── tsconfig.json
```

---

## 4. Core Principles & Design Patterns

### 4.1 Common API Response (CAR)
All `/api/v1/*` endpoints — including Zod validation errors, `404` unknown routes, and unhandled errors via Fastify's global `setErrorHandler` / `setNotFoundHandler` in `app.ts` — return the uniform CAR envelope using `sendSuccess()` / `sendError()` and centralized codes from `shared/src/util/errorRegistry.ts` (`Errors`).

See [API Documentation — Response Envelope](../api/README.md#response-envelope-car) for exact payload shapes and error codes.

### 4.2 Strict RESTful Routing
Routes use standard HTTP verbs and resource collections:
- `GET`: retrieve resource(s) (safe, idempotent)
- `POST`: create resources or execute domain actions (`/projects/search`, `/branches/diff`, `/branches/merge`, `/chapters/bulk-delete`)
- `PATCH`: partial metadata update
- `PUT`: idempotent content replacement (`/chapters/:id/content`)
- `DELETE`: delete resource

### 4.3 Plugin & Service Layer Separation
- **Plugins** manage infrastructure lifecycle (`config`, `db`, `vandcService`, `indexingService`).
- **Routes** handle HTTP validation, status codes, CAR envelopes, and coordinating services.
- **Services** encapsulate SQLite access (`IndexingService`), Git operations (`VandcService`), and collection queries (`DataService`).

### 4.4 Interface-Based Version Control
`VandcService` defines the VCS contract, implemented by `GitProvider`. Swapping or mocking the provider requires only changing registration in `services-plugin.ts`.

### 4.5 Branch-Aware Operations
Chapter and history endpoints accept optional `branchId` (or `branch`) parameters. When supplied, the server resolves the branch (falling back to the project's `defaultBranch`), checks out the corresponding Git branch, and scopes SQLite lookups to `(id, branch_id)`.

### 4.6 Timestamp (`updated_at`) Propagation
Every entity table stores `created_at` and `updated_at` ISO-8601 timestamps. In addition to direct updates bumping their own `updated_at`:
- Creating, merging, or deleting a branch calls `projectsIndex.touchProject(projectId)`. Merging also calls `branchesIndex.touchBranch(targetBranch.id)`.
- Creating, renaming, saving content, deleting, or bulk-deleting a chapter calls `projectsIndex.touchProject(projectId)`. Saving chapter content also calls `chaptersIndex.touchChapter(id, targetBranchId)`.

### 4.7 Active User Resolution
`resolveCurrentUser(app)` reads `app.config.USER_PROFILE_PATH` (`~/renaissance/user.json`), validates it against `UserSchema` (including `updatedAt`), and fetches the authoritative row from SQLite via `usersIndex.getUserById(id)`.

---

## 5. Core Components & Plugins

### 5.1 Application Bootstrap (`index.ts`, `app.ts`)
1. Builds Fastify with Zod `validatorCompiler` and `serializerCompiler`.
2. Registers global `setErrorHandler` and `setNotFoundHandler` so all errors (validation, 404, serialization, unexpected) return the CAR envelope.
3. Conditionally registers `@fastify/swagger` and `@fastify/swagger-ui` (`/docs`) when `config.ENABLE_SWAGGER` is `true`.
4. Registers `@fastify/cors` (`origin: "*"`, `credentials: true`).
5. Registers `configPlugin`, `sqlitePlugin`, and `servicesPlugin`.
6. Mounts `/api/v1` router plus top-level `GET /health` and `POST /migrate`.
7. Binds strictly to `127.0.0.1` on `PORT`.

### 5.2 `config-plugin.ts`
Calls `loadConfig()` and decorates `app.config` with validated environment paths and feature flags.

### 5.3 `sqlite-plugin.ts`
Opens `<USER_DATA_PATH>/renaissance.db` (creating parent directories if missing), enables `WAL` mode and `foreign_keys = ON`, decorates `app.db`, and closes the connection on server shutdown.

### 5.4 `services-plugin.ts`
Instantiates and decorates:
- `app.vandcService`: `new GitProvider(app.config.WORKSPACE_PATH, app.config.GIT_PATH)`
- `app.indexingService`: `new IndexingService(app.db)`

---

## 6. Services

### 6.1 `IndexingService`
Server interface to SQLite using standalone `.sql` files loaded and cached by `QueryLoader`. Covers `usersIndex`, `workspacesIndex`, `projectsIndex`, `branchesIndex`, `chaptersIndex`, and `notesIndex`. Full schema, query inventory, and mapper details live in [Local Database Architecture](database.md#7-query-layer--indexingservice).

### 6.2 `DataService`
In-memory collection processing used by `GET /projects` and `POST /projects/search`:
- `applyFilters()` — operators: `eq`, `neq`, `contains`, `startsWith`, `endsWith`, `gt`, `lt`, `gte`, `lte`, `in`, `notIn`, `exists`, `between`
- `applySorting()` — ascending/descending sort by field
- `applyPagination()` — `limit` / `offset` slicing
- `applyFieldSelection()` — project specific fields
- `processSearch()` — orchestrates filter → sort → paginate → field selection

### 6.3 `VandcService` (`GitProvider`)
Local Git CLI wrapper ([git.ts](../../apps/server/src/services/vandc/providers/git.ts)):
- **Core**: `init()`, `scopedSaved()`, `globalSaved()`
  - *Note*: `scopedSaved()` treats `"nothing to commit"` as a clean no-op (after writing the file) so saving unchanged or empty chapter content does not return HTTP `500`. It only creates an `--allow-empty` initial commit when Git reports `"does not have any commits yet"`.
- **Files & Folders**: `createFolder()`, `createFile()`, `deleteFile()`, `deleteFolder()`, `getFileNames()`
- **History & Diffs**: `getScopedHistory()`, `getCommitDiff()`, `getStructuredCommitDiff()`
- **Branches**: `createBranch()`, `changeBranch()`, `deleteBranch()`, `getChangedFilesBetweenBranches()`, `getFilesDiff()`, `mergeBranches()`

---

## 7. Key Data Flows

Endpoint specs, query parameters, request/response schemas, and error codes are maintained in [docs/api/README.md](../api/README.md):
- [System & Error Codes](../api/README.md)
- [Users (`GET|POST|PATCH /user`, `/users`)](../api/users.md)
- [Workspaces (`/workspaces`)](../api/workspaces.md)
- [Projects (`/projects`)](../api/projects.md)
- [Branches (`/branches`)](../api/branches.md)
- [Chapters (`/chapters`)](../api/chapters.md)
- [Notes (`/notes`)](../api/notes.md)

### 7.1 Project Creation (`POST /api/v1/projects`)
```text
Verify workspace exists
  → mkdir project directory (<WORKSPACE_PATH>/<workspaceId>/<projectId>)
  → git init
  → Write README.md & commit "Initial commit"
  → Insert project row (default_branch = null, created_at = updated_at = now)
  → Insert default "main" branch row & create/checkout Git "main"
  → Update project.default_branch = branch.id
  → Return 201 ProjectObject
```

### 7.2 Chapter Save (`PUT /api/v1/chapters/:id/content`)
```text
Resolve chapter, projectPath, and targetBranchId
  → Checkout target Git branch
  → Write <projectPath>/<chapterId>.json
  → Git add & commit (no-op if "nothing to commit")
  → touchChapter(id, targetBranchId)
  → touchProject(projectId)
  → Return 200 { id, saved: true, message }
```

### 7.3 Branch Creation (`POST /api/v1/branches`)
```text
Ensure branch name is unique for project
  → Resolve source branch (fromBranch or project.defaultBranch) & checkout
  → Create Git branch
  → Insert branch row in SQLite
  → Copy chapters rows from sourceBranchId → new branchId (preserving created_at & updated_at)
  → touchProject(projectId)
  → Return 201 BranchObject
```

### 7.4 Branch Merge (`POST /api/v1/branches/merge`)
```text
Resolve source & target branches and projectPath
  → Git merge source into target
  → Upsert chapter rows from source → target (ON CONFLICT DO UPDATE name, updated_at)
  → Prune target chapter rows whose <id>.json files no longer exist on target
  → touchBranch(target.id)
  → touchProject(projectId)
  → Return 200 { success: true, message }
```

---

## 8. Configuration & Build

### Required Environment Variables (`apps/server/src/config.ts`)
| Variable | Purpose |
| :--- | :--- |
| `PORT` | TCP port to bind on `127.0.0.1` |
| `USER_RENAISSANCE_DATA_PATH` | Directory containing `renaissance.db` |
| `USER_RENAISSANCE_WORKSPACES_PATH` | Root directory for workspace & project folders |
| `USER_RENAISSANCE_PROFILE_PATH` | Path to `user.json` active profile snapshot |
| `RENAISSANCE_INSTALL_PATH` | App install root |
| `RENAISSANCE_RUNTIME_PATH` | Managed runtime binaries root |
| `RENAISSANCE_GIT_PATH` | Path to Git executable |
| `RENAISSANCE_SQLITE_PATH` | Path to SQLite tools binary |

Feature flag: `ENABLE_SWAGGER` (defaults to `false` in `config.ts`).

### Scripts (`apps/server/package.json`)
- **Dev**: `pnpm --filter @renaissance/server dev` (`tsx watch src/index.ts`)
- **Typecheck**: `pnpm --filter @renaissance/server build` (`tsc --noEmit`)
- **Production bundle**: `pnpm --filter @renaissance/server build:bundle` (`esbuild` → `bundle/index.cjs`, executed via `ELECTRON_RUN_AS_NODE=1`)

---

## 9. Security & Deployment Considerations

- **Local-only binding**: Listens on `127.0.0.1` only; launched and owned by Electron.
- **CORS**: Permissive (`origin: "*"`) for local Electron renderer traffic.
- **Path safety**: `QueryLoader` rejects query names escaping `apps/server/src/db/queries/`. Filesystem helpers under `workspacePaths.ts` scope project/workspace paths beneath `WORKSPACE_PATH`.
- **Ownership checks**: Note deletion requires both `id` and current `user_id`; last-workspace deletion is blocked server-side.
- **No HTTP auth middleware**: Local single-device trust model; remote multi-user deployment would require auth middleware, strict CORS, rate limiting, HTTPS, and isolated workspace locking (see [Remote Service Architecture](../remote-service/architecture.md)).

---

## 10. Future Enhancements

- Standardize remaining error codes/status handling across all routers (e.g., workspace/user lookup consistency).
- Add automated contract tests verifying every `/api/v1/*` route conforms to `CARObjectSchema`.
- Add merge conflict detection and structured conflict resolution hooks.
- Persist user preferences in SQLite (currently in-memory React state).
- Add SQLite indexes on frequently queried foreign keys and full-text search for chapters if project counts grow large.
- Optional remote backup / sync integration via the separate remote service.

---

## 11. Related Documentation

- [API Documentation](../api/README.md)
- [Local Database Architecture](database.md)
- [User Onboarding](user-onboarding.md)
- [Remote Service Architecture](../remote-service/architecture.md)
- [Abbreviations](../abbreviations.md)
