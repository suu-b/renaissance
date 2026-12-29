# Shared Package Design (`@renaissance/shared`)

## Index

1. [Overview & Why This Package Exists](#1-overview--why-this-package-exists)
2. [Package Structure](#2-package-structure)
3. [What Belongs in `shared/` (and What Doesn't)](#3-what-belongs-in-shared-and-what-doesnt)
4. [Schemas (`shared/src/schemas/`)](#4-schemas-sharedsrcschemas)
   - [Single Source of Truth for Validation & Types](#41-single-source-of-truth-for-validation--types)
   - [Module Breakdown](#42-module-breakdown)
   - [Schema Design Conventions](#43-schema-design-conventions)
5. [Response Helpers & Error Registry (`shared/src/util/`)](#5-response-helpers--error-registry-sharedsrcutil)
   - [Common API Response Helpers](#51-common-api-response-helpers)
   - [Centralized Error Registry (`errorRegistry.ts`)](#52-centralized-error-registry-errorregistryts)
6. [How `server` and `client` Consume `@renaissance/shared`](#6-how-server-and-client-consume-renaissanceshared)
7. [Build Workflow & Common Gotchas](#7-build-workflow--common-gotchas)
8. [Related Documentation](#8-related-documentation)

---

## 1. Overview & Why This Package Exists

`@renaissance/shared` (`shared/`) is the **contract layer** sitting between the local Fastify server (`apps/server`) and the Electron desktop client (`apps/client`).

In a monorepo where both frontend and backend are written in TypeScript, the easiest way for bugs to creep in is when each side defines its own copy of a request payload, response object, or error code. A column gets renamed on the server, a validation rule gets tightened in a wizard, and suddenly the client silently parses `undefined` or shows a raw error string.

`@renaissance/shared` prevents that drift by keeping **runtime Zod schemas**, **inferred TypeScript types**, **CAR envelope helpers**, and the **error code registry** in one small, zero-framework package that both apps depend on via pnpm workspaces (`"@renaissance/shared": "workspace:*"`).

---

## 2. Package Structure

```text
shared/
├── package.json                 # Package name: @renaissance/shared (ESM, Zod 4.4.3)
├── tsconfig.json                # Compiles src/ → dist/ with declarations (NodeNext)
└── src/
    ├── index.ts                 # Barrel file re-exporting all schemas and utils
    ├── schemas/
    │   ├── common.ts            # CAR, errors, User, search/sort/filter, legacy auth types
    │   ├── workspace.ts         # Workspace DTOs, requests, reconciliation items
    │   ├── project.ts           # Project, Branch, search, diff, and merge schemas
    │   ├── chapter.ts           # Chapter DTOs, SlateElementSchema, content/bulk-delete
    │   ├── note.ts              # NoteColorSchema, NoteSchema, CreateNoteRequestSchema
    │   └── repo.ts              # InitResponseSchema (legacy remote/repo init)
    └── util/
        ├── errorRegistry.ts     # Centralized Errors constant ({ code, message })
        ├── errorResponse.ts     # sendError() helper
        └── successResponse.ts   # sendSuccess() helper
```

Everything is re-exported from `shared/src/index.ts`, so consumers always import cleanly from `@renaissance/shared` rather than reaching into internal paths.

---

## 3. What Belongs in `shared/` (and What Doesn't)

Think of `shared/` as pure contract code that runs identically in Node.js and Chromium:

**Good fits for `shared/`:**
- Zod schemas describing HTTP request bodies, API response DTOs, and reusable enums (`NoteColorSchema`, `DiffFileStatusSchema`, `FilterOperatorSchema`).
- TypeScript types inferred from those schemas (`z.infer` / `z.input`).
- Pure response formatting helpers (`sendSuccess`, `sendError`).
- Stable error codes and default messages (`Errors`).

**Does NOT belong in `shared/`:**
- Node-only APIs (`node:fs`, `node:sqlite`, `node:crypto`, `node:child_process`) — those would break the renderer bundle.
- Browser/Electron APIs (`window`, DOM types, React components, Tailwind classes).
- Raw SQLite row types (like `ProjectWithUserRow` with `snake_case` columns and internal foreign keys) — those stay in `apps/server/src/services/index/models.ts`.
- Database or Git business logic — keep that inside `apps/server/src/services/`.

---

## 4. Schemas (`shared/src/schemas/`)

### 4.1 Single Source of Truth for Validation & Types

Rather than writing a TypeScript `interface` *and* a separate validator, every model is defined once as a **Zod schema**, and its TypeScript type is inferred from it:

```ts
export const NoteColorSchema = z.enum(["butter", "sky", "sage", "blush"]);
export type NoteColor = z.infer<typeof NoteColorSchema>;

export const NoteSchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string().min(1),
  color: NoteColorSchema,
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});
export type NoteObject = z.infer<typeof NoteSchema>;
```

When a schema has default values (like `CreateNoteRequestSchema`, where `title` defaults to `""` and `color` defaults to `"butter"`), we export **`z.input<typeof Schema>`** instead of `z.infer` so callers on the client are allowed to omit optional defaulted fields while the server still receives the parsed defaults.

### 4.2 Module Breakdown

For exact field-by-field definitions, see [docs/api/objects.md](../api/objects.md). Here is what each file owns:

- **`common.ts`** — The shared envelope and generic types used across endpoints: `CARObjectSchema`, `CARResponses` (used by Fastify route schemas), `ErrorObjectSchema`, `ErrorRegistryObjectSchema`, `UserSchema`, `SortObjectSchema`, `FilterOperatorSchema`, `FilterObjectSchema`, and the `GitCommit` type. *(Also contains a few legacy remote/auth schemas — `SessionSchema`, `LoginRequestSchema`, `RegisterUserRequestSchema`, etc. — that are unused by the current local-only server.)*
- **`workspace.ts`** — `WorkspaceSchema`, create/update/reconcile request schemas, and `ReconciledWorkspaceItemSchema` (`status: "verified" | "recreated" | "orphan"`).
- **`project.ts`** — `ProjectSchema`, search/create/update project requests, `BranchSchema`, branch create/diff/merge requests and responses, `DiffFileStatusSchema`, `FileDiffSchema`, and `CommitDiffResponseSchema`.
- **`chapter.ts`** — `ChapterSchema`, create/update/bulk-delete requests, `ChapterContentSchema`, `SlateElementSchema`, and `SaveChapterRequestSchema`.
- **`note.ts`** — `NoteColorSchema`, `NoteSchema`, and `CreateNoteRequestSchema` (requires `workspaceId`).
- **`repo.ts`** — `InitResponseSchema` (legacy helper from an earlier repository-init endpoint).

### 4.3 Schema Design Conventions

1. **CamelCase DTOs, no internal foreign keys** — Response DTOs omit internal DB columns like `user_id`, `workspace_id`, `project_id`, and `branch_id`. The server's `mappers.ts` converts `snake_case` SQLite rows into clean `camelCase` DTOs before returning them.
2. **Every entity exposes `createdAt` and `updatedAt`** — Both use `z.coerce.date()`, so JSON ISO-8601 strings automatically parse into real `Date` objects on the client (and pass cleanly through Fastify serialization).
3. **Trim before validating user input** — Request schemas for human-entered strings use `.trim()` before `.min(...)` (for example, `CreateProjectRequestSchema` and `UpdateProjectRequestSchema` enforce trimmed `name >= 2` and `description >= 10`) so whitespace-only payloads are rejected.
4. **Keep schemas OpenAPI/Swagger-friendly** — When validating recursive structures like Slate documents (`SlateElementSchema`), avoid `z.lazy()`, which can break OpenAPI schema conversion under `fastify-type-provider-zod`. Instead, `SlateElementSchema` uses `{ type: z.string(), children: z.array(z.unknown()) }` with `.passthrough()` so nested lists and formatting marks pass validation safely.

---

## 5. Response Helpers & Error Registry (`shared/src/util/`)

### 5.1 Common API Response Helpers

Both helpers produce literal-typed envelopes that match the `CARObjectSchema` discriminated union:

- **`sendSuccess<T>(data: T)`** ([successResponse.ts](../../shared/src/util/successResponse.ts)) — Returns `{ success: true, data }`.
- **`sendError(error: ErrorRegistryObject)`** ([errorResponse.ts](../../shared/src/util/errorResponse.ts)) — Returns `{ success: false, error: { code, message } }`.

Because `success` is typed as `true as const` / `false as const`, TypeScript narrows the union automatically on the client after checking `if (!car.success)`.

See [API Documentation — Response Envelope](../api/README.md#response-envelope-car) for examples.

### 5.2 Centralized Error Registry (`errorRegistry.ts`)

`Errors` in [errorRegistry.ts](../../shared/src/util/errorRegistry.ts) is an `as const` map of `{ code, message }` entries shared across server routes and Fastify's global error/not-found handlers (for example, `PROJECT_NOT_FOUND`, `CANNOT_DELETE_DEFAULT_BRANCH`, `CANNOT_DELETE_LAST_WORKSPACE`, `NOTE_NOT_FOUND`, `INVALID_REQUEST`, `INTERNAL_SERVER_ERROR`).

Keeping codes and human-readable defaults here prevents ad-hoc error strings scattered across route handlers and gives the client stable codes to react to if needed. *(Some older entries for publishing/auth/remote flows still exist in the file; the active local-server subset is listed in [docs/api/README.md](../api/README.md#error-codes-used-by-local-server).)*

---

## 6. How `server` and `client` Consume `@renaissance/shared`

| Consumer | How It Uses `@renaissance/shared` |
| --- | --- |
| **`apps/server`** | Uses request schemas & `CARResponses` in Fastify route definitions (`fastify-type-provider-zod`), uses entity schemas in `mappers.ts` to validate mapped SQLite rows, and uses `sendSuccess`, `sendError`, and `Errors` in every route plus global error/not-found handlers in `app.ts`. |
| **`apps/client`** | Uses `CARObjectSchema.parse(...)` strictly in `api/client.ts`, validates endpoint payloads with entity schemas inside each resource client (`notesClient`, `projectsClient`, etc.), and imports shared types (`ProjectObject`, `ChapterObject`, `BranchObject`, `NoteColor`, `FileDiffObject`, `GitCommit`) directly in contexts and UI components. |

---

## 7. Build Workflow & Common Gotchas

Unlike `apps/server` (which runs TypeScript directly via `tsx` in dev), `@renaissance/shared` points its `main` and `types` fields in `package.json` to **`./dist/index.js`** and **`./dist/index.d.ts`**.

That leads to two very important habits:

1. **Always rebuild `@renaissance/shared` after editing it** — If you change a schema or add a new export in `shared/src/` and forget to run the build, both `apps/server` and `apps/client` will keep reading the stale `dist/` output and fail to see your changes:
   ```bash
   pnpm --filter @renaissance/shared build
   ```
   *(Or run `tsc -p shared/tsconfig.json`.)*
2. **Keep `.js` extensions on relative imports inside `shared/src/`** — Because `tsconfig.json` uses `"module": "NodeNext"` and `"moduleResolution": "NodeNext"`, `shared/src/index.ts` and internal imports must use `.js` extensions (e.g., `export * from "./schemas/note.js";`).
3. **Remember `user.json` when changing `UserSchema`** — The server's `resolveCurrentUser()` parses `~/renaissance/user.json` directly with `UserSchema`. Adding a required field to `UserSchema` means updating `apps/client/src/main/startup.ts` and `UserProfilePopover.tsx` as well.

---

## 8. Related Documentation

- [API Documentation & Error Codes](../api/README.md)
- [API Data Objects](../api/objects.md)
- [Local Server Design](local-server-design.md)
- [Frontend Design](frontend-design.md)
- [Local Database Architecture](database.md)
