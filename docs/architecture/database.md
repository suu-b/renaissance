# Local Database Architecture

Renaissance uses **SQLite** (via Node's built-in `node:sqlite` `DatabaseSync` API) as its local indexing and metadata store. Document content and stream history live in **Git**.

---

## 1. Storage Engine & Connection Lifecycle

The database is initialized by the Fastify plugin [sqlite-plugin.ts](../../apps/server/src/plugins/sqlite-plugin.ts):

- **File path**: `path.join(app.config?.USER_DATA_PATH || envPaths("renaissance").data, "renaissance.db")` (parent directory is created with `mkdirSync(..., { recursive: true })`).
- **PRAGMAs enabled on startup**:
  ```sql
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  ```
- **Lifecycle**: Attached to the Fastify instance as `app.db` and closed cleanly inside the `onClose` hook.

> **Important:** `PRAGMA foreign_keys = ON` is mandatory on every SQLite connection — cascading deletes across `users → workspaces → projects → branches → chapters` and `notes` depend on it.

---

## 2. Data Ownership Boundary

Currently scoped to local desktop storage only. Ownership is split between **SQLite** (metadata) and **Git** (content and stream history):

| Responsibility | SQLite | Git | Notes |
| --- | --- | --- | --- |
| User profiles | Yes | No | Active user snapshot is also mirrored to `user.json` |
| Workspaces | Metadata | Directory boundary | Filesystem folder per workspace |
| Projects | Metadata | Repository boundary | Separate Git repo per project |
| Branches | Metadata | Actual branches & history | `branches.id` maps to Git branch name |
| Chapters | Metadata | Actual chapter content (`<id>.json`) | Composite PK `(id, branch_id)` |
| Notes | Yes | No | Scoped by `user_id` and `workspace_id` |
| Content history | No | Yes | Evolution across edits and merges |
| Stream timeline | No | Yes | Git commit log for a project |
| Application preferences | No *(current)* | No | Currently in-memory React state (`PreferencesContext.tsx`); the older `data-ownership-boundary.md` listed SQLite as the target |

- **Content history**: evolution of `<id>.json` chapter files across saves and merges.
- **Stream timeline**: the ordered history of changes logged in Git for a project.

---

## 3. Entity Relationship Diagram

Source DBML: [local-schema-design.dbml](assets/local-schema-design.dbml).

![Local Database ER Diagram](assets/local-schema-design-chart.png)

### Hierarchy Flow

1. A **user** installs the app and starts with one or more **workspaces** (at least one workspace must remain — deleting the last workspace is blocked by the API and UI).
2. A **workspace** contains **projects** and **notes** (notes also reference `user_id`).
3. A **project** contains **branches** (with `default_branch` storing the default branch ID) and **chapters**.
4. **Chapters** are keyed by `(id, branch_id)`, so branches can share the same `<id>.json` document lineage while renaming or deleting chapters independently per branch.

*(Cloud backup / remote profiles are planned separately in the legacy PostgreSQL draft [database-modelling.dbml](../database-modelling.dbml) and are not part of the local SQLite database.)*

---

## 4. Schema Reference

All six domain tables live in `apps/server/src/db/migrations/` and use `TEXT` UUID primary keys and ISO-8601 `TEXT` timestamps.

### `users`
Source: [001_create_table_users.sql](../../apps/server/src/db/migrations/001_create_table_users.sql)

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `display_name` | `TEXT` | `NOT NULL` | Editable via `PATCH /api/v1/user` |
| `created_at` | `TEXT` | `NOT NULL` | ISO-8601 timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO-8601 timestamp; bumped on rename |

### `workspaces`
Source: [002_create_table_workspaces.sql](../../apps/server/src/db/migrations/002_create_table_workspaces.sql)

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `user_id` | `TEXT` | `NOT NULL`, `FK → users(id) ON DELETE CASCADE` | Owner |
| `name` | `TEXT` | `NOT NULL` | Workspace name |
| `created_at` | `TEXT` | `NOT NULL` | ISO-8601 timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO-8601 timestamp; bumped on rename |

### `projects`
Sources: [003_create_table_projects.sql](../../apps/server/src/db/migrations/003_create_table_projects.sql), [006_add_default_branch_to_projects.sql](../../apps/server/src/db/migrations/006_add_default_branch_to_projects.sql)

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `workspace_id` | `TEXT` | `NOT NULL`, `FK → workspaces(id) ON DELETE CASCADE` | Parent workspace |
| `name` | `TEXT` | `NOT NULL` | API/UI enforces trimmed length `>= 2` |
| `description` | `TEXT` | Nullable in SQL | API/UI enforces trimmed length `>= 10` |
| `default_branch` | `TEXT` | Nullable, added in migration `006` | Stores the default branch ID (no FK constraint so `main` can be created after insert) |
| `created_at` | `TEXT` | `NOT NULL` | ISO-8601 timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO-8601 timestamp; bumped on project updates **and** any branch/chapter mutation |

### `branches`
Source: [004_create_table_branches.sql](../../apps/server/src/db/migrations/004_create_table_branches.sql)

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `project_id` | `TEXT` | `NOT NULL`, `FK → projects(id) ON DELETE CASCADE` | Parent project |
| `name` | `TEXT` | `NOT NULL`, `UNIQUE (project_id, name)` | Branch names are unique per project |
| `created_at` | `TEXT` | `NOT NULL` | ISO-8601 timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO-8601 timestamp; bumped on merge into branch |

### `chapters`
Source: [005_create_table_chapters.sql](../../apps/server/src/db/migrations/005_create_table_chapters.sql)

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `TEXT` | `NOT NULL`, `PK (id, branch_id)` | Shared document ID matching `<id>.json` in Git |
| `branch_id` | `TEXT` | `NOT NULL`, `PK (id, branch_id)`, `FK → branches(id) ON DELETE CASCADE` | Branch scope |
| `project_id` | `TEXT` | `NOT NULL`, `FK → projects(id) ON DELETE CASCADE` | Parent project |
| `name` | `TEXT` | `NOT NULL` | Branch-local display name |
| `created_at` | `TEXT` | `NOT NULL` | ISO-8601 timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO-8601 timestamp; bumped on rename, content save, and merge |

### `notes`
Source: [007_create_table_notes.sql](../../apps/server/src/db/migrations/007_create_table_notes.sql)

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `user_id` | `TEXT` | `NOT NULL`, `FK → users(id) ON DELETE CASCADE` | Author |
| `workspace_id` | `TEXT` | `NOT NULL`, `FK → workspaces(id) ON DELETE CASCADE` | Active workspace scope |
| `title` | `TEXT` | `NOT NULL DEFAULT ''` | Optional heading |
| `content` | `TEXT` | `NOT NULL` | Sticky note body |
| `color` | `TEXT` | `NOT NULL DEFAULT 'butter' CHECK (color IN ('butter', 'sky', 'sage', 'blush'))` | Paper tint |
| `created_at` | `TEXT` | `NOT NULL` | ISO-8601 timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO-8601 timestamp |

### `migrations` (internal)
Created automatically by [migrationRunner.ts](../../apps/server/src/db/migrationRunner.ts):

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` |
| `name` | `TEXT` | `NOT NULL UNIQUE` |
| `applied_at` | `TEXT` | `NOT NULL DEFAULT current_timestamp` |

---

## 5. Key Design Decisions & Conventions

1. **Composite primary key on `chapters` (`(id, branch_id)`)**: lets creating a branch copy metadata rows with the same chapter `id` (`copy_branch_chapters.sql`) while keeping names and deletions independent per branch. Merging upserts via `ON CONFLICT(id, branch_id) DO UPDATE`.
2. **No UI-only layout fields in `notes`**: visual properties like card `tilt` and board side are intentionally **not** stored in SQLite; `tilt` is derived deterministically from `note.id` on the client.
3. **Consistent `created_at` / `updated_at` timestamps**:
   - Every entity table stores ISO-8601 strings written on insert (`created_at = updated_at = now`).
   - Direct mutations update `updated_at`.
   - Child mutations propagate upward: creating/merging/deleting branches and creating/renaming/saving/deleting/bulk-deleting chapters all call `projectsIndex.touchProject(projectId)`. Saving chapter content also calls `chaptersIndex.touchChapter(id, branchId)`.
4. **DTO boundary**: internal foreign keys (`user_id`, `workspace_id`, `project_id`, `branch_id`) stay in SQLite row types (`models.ts`) and are stripped by `mappers.ts` when returning `@renaissance/shared` Zod DTOs over HTTP.
5. **User profile mirror**: `resolveCurrentUser` reads `user.json` and validates it against `UserSchema`. Any change to `UserSchema` (such as adding `updatedAt`) must also be persisted by `startup.ts` and profile update calls in the client.
6. **Validation vs. DDL**: `projects.description` remains nullable in SQLite migration `003`, while UI and shared/server Zod schemas enforce trimmed minimum lengths (`name >= 2`, `description >= 10`).

---

## 6. Migrations

Handled by `MigrationRunner` in [migrationRunner.ts](../../apps/server/src/db/migrationRunner.ts):

1. Triggered during desktop startup via `POST /migrate` on the local server.
2. Ensures the `migrations` table exists.
3. Reads all `.sql` files in `apps/server/src/db/migrations/` sorted alphabetically.
4. Skips any filename already recorded in `migrations`.
5. Executes each pending file inside an explicit `BEGIN TRANSACTION` / `COMMIT` block (rolling back on error) and records its filename in `migrations`.

| # | File | Purpose |
| --- | --- | --- |
| 001 | `001_create_table_users.sql` | Create `users` table (`created_at`, `updated_at`) |
| 002 | `002_create_table_workspaces.sql` | Create `workspaces` table with FK to `users` |
| 003 | `003_create_table_projects.sql` | Create `projects` table with FK to `workspaces` |
| 004 | `004_create_table_branches.sql` | Create `branches` table with unique `(project_id, name)` |
| 005 | `005_create_table_chapters.sql` | Create `chapters` table with composite PK `(id, branch_id)` |
| 006 | `006_add_default_branch_to_projects.sql` | Add nullable `default_branch` column to `projects` |
| 007 | `007_create_table_notes.sql` | Create `notes` table with `user_id`, `workspace_id`, `color CHECK` |

> **Development note:** Because migrations `001`, `002`, `004`, `005`, and `007` were edited in place during development (without adding separate `ALTER TABLE` migrations), existing local dev databases created before those edits must be deleted/recreated (along with `user.json`).

---

## 7. Query Layer & `IndexingService`

All SQL queries live as standalone `.sql` files under `apps/server/src/db/queries/`, separate from TypeScript business logic so SQL errors are easy to isolate.

### `QueryLoader`
Implemented in [query_loader.ts](../../apps/server/src/services/index/query_loader.ts):
- Resolves relative paths inside `apps/server/src/db/queries/` and rejects path traversal (`..`).
- Reads each `.sql` file once, trims it, and caches it in an in-memory `Map<string, string>`.
- Exposes `clearCache()` for tests/reloads.

### `IndexingService` & Mappers
Implemented in [indexing-service.ts](../../apps/server/src/services/index/indexing-service.ts):
- Instantiates one declarative index class per table sharing the `DatabaseSync` connection and `QueryLoader`:
  - `usersIndex` ([users-index.ts](../../apps/server/src/services/index/users-index.ts))
  - `workspacesIndex` ([workspaces-index.ts](../../apps/server/src/services/index/workspaces-index.ts))
  - `projectsIndex` ([projects-index.ts](../../apps/server/src/services/index/projects-index.ts))
  - `branchesIndex` ([branches-index.ts](../../apps/server/src/services/index/branches-index.ts))
  - `chaptersIndex` ([chapters-index.ts](../../apps/server/src/services/index/chapters-index.ts))
  - `notesIndex` ([notes-index.ts](../../apps/server/src/services/index/notes-index.ts))
- Raw SQLite row types and internal input Zod schemas live in [models.ts](../../apps/server/src/services/index/models.ts).
- [mappers.ts](../../apps/server/src/services/index/mappers.ts) converts snake_case DB rows to validated camelCase `@renaissance/shared` DTOs (e.g., `created_at → createdAt`, `display_name → displayName`).

### SQL Query Inventory

#### `users/`
- `get_all_users.sql` — list all local users
- `get_user_by_id.sql` — fetch single user by `id`
- `insert_user.sql` — insert `(id, display_name, created_at, updated_at)`
- `update_user_display_name.sql` — update `display_name` and `updated_at`
- `delete_user_by_id.sql` — delete user (cascades)

#### `workspaces/`
- `get_all_workspaces.sql` — list all workspaces
- `get_workspaces_by_user_id.sql` — list workspaces for a user
- `get_workspace_by_id.sql` — fetch single workspace
- `get_workspace_hierarchy.sql` — left-join `workspaces → projects → branches → chapters` for a workspace
- `insert_workspace.sql` — insert `(id, user_id, name, created_at, updated_at)`
- `update_workspace_name_by_id.sql` — update `name` and `updated_at`
- `delete_workspace_by_id.sql` — delete workspace (cascades)

#### `projects/`
- `get_all_projects.sql` — join `workspaces` & `users` (including `u.updated_at`), ordered by `p.updated_at DESC`
- `get_project_by_id.sql` — single project with owner user fields
- `get_projects_by_workspace.sql` — projects in a workspace, ordered by `p.updated_at DESC`
- `get_projects_by_workspace_and_user.sql` — projects filtered by workspace and owner
- `create_project.sql` — insert project with `created_at` and `updated_at`
- `update_project_by_id.sql` — template `UPDATE projects SET {{fields}} WHERE id = ?;` (always appends `updated_at = ?`)
- `touch_project.sql` — bump `projects.updated_at` on child mutations
- `delete_project_by_id.sql` — delete project (cascades)

#### `branches/`
- `get_branch_by_id.sql` — fetch single branch
- `get_branch_by_name.sql` — fetch branch by `(project_id, name)`
- `get_branches_by_project_id.sql` — list branches for a project, ordered by `created_at ASC`
- `create_branch.sql` — insert `(id, project_id, name, created_at, updated_at)`
- `touch_branch.sql` — bump `branches.updated_at` on merge
- `delete_branch_by_id.sql` — delete branch (cascades to branch chapters)

#### `chapters/`
- `get_chapter_by_id.sql` — fallback lookup by `id LIMIT 1`
- `get_chapter_by_id_and_branch.sql` — lookup by composite PK `(id, branch_id)`
- `get_chapters_by_project_id.sql` — list chapters for a project, ordered by `created_at ASC`
- `get_chapters_by_branch_id.sql` — list chapters for `(project_id, branch_id)`, ordered by `created_at ASC`
- `create_chapter.sql` — insert `(id, branch_id, project_id, name, created_at, updated_at)`
- `update_chapter_name.sql` — update `name` and `updated_at` for `(id, branch_id)`
- `touch_chapter.sql` — bump `chapters.updated_at` on content save
- `copy_branch_chapters.sql` — `INSERT OR IGNORE` branch chapter rows including `updated_at` when creating a new branch
- `merge_branch_chapters.sql` — upsert `name` and `updated_at` on `(id, branch_id)` conflict when merging branches
- `delete_chapter_by_id_and_branch.sql` — delete chapter from one branch
- `delete_chapter_by_id.sql` — delete chapter across all branches

#### `notes/`
- `get_notes_by_workspace_and_user.sql` — list notes for `(workspace_id, user_id)`, ordered by `created_at ASC`
- `get_note_by_id.sql` — fetch single note
- `create_note.sql` — insert `(id, user_id, workspace_id, title, content, color, created_at, updated_at)`
- `delete_note_by_id_and_user_id.sql` — delete note enforcing ownership (`id` and `user_id`)

---

## 8. Related Files & Legacy Docs

- Schema DBML (source of truth): [local-schema-design.dbml](assets/local-schema-design.dbml)
- Legacy PostgreSQL/remote draft (not used by local SQLite server): [database-modelling.dbml](../database-modelling.dbml)
- Earlier standalone docs superseded by this page:
  - [docs/database/local-schema-design.md](../database/local-schema-design.md)
  - `docs/server/indexing-service.md` *(removed; merged into this page and [local-server-design.md](local-server-design.md))*
  - [docs/data-ownership-boundary.md](../data-ownership-boundary.md)
- Note: [local-schema-design-chart.png](assets/local-schema-design-chart.png) is a static diagram and may lag behind recent schema changes (`workspace_id` and `updated_at`); regenerate it from [local-schema-design.dbml](assets/local-schema-design.dbml) when updated.
