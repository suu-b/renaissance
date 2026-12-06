# Local Server Design Document

## 1. Overview

The local server is a lightweight Fastify-based backend serving the Renaissance Desktop client. It runs locally on the user's machine (`127.0.0.1`), executing business logic and managing data according to the [Local Schema Design](./database/local-schema-design.md) and [Data Ownership Boundary](./data-ownership-boundary.md).

It operates under two core persistence mechanisms:
1. **SQLite (`node:sqlite`)**: Stores all application metadata, relational hierarchies (`users` -> `workspaces` -> `projects` -> `branches` / `chapters`), and indexes.
2. **Git**: Stores chapter document content, commit history, timeline milestones, version diffs, and branch states.

---

## 2. Architecture & Technology Stack

- **Runtime**: Node.js
- **Framework**: Fastify 5.x
- **Language**: TypeScript
- **Database**: SQLite with WAL mode (`PRAGMA journal_mode = WAL;`) and Foreign Key enforcement (`PRAGMA foreign_keys = ON;`)
- **Version Control**: Git (interfaced via `VandcService` provider)
- **Validation**: Zod with `fastify-type-provider-zod`
- **Response Format**: Common API Response (CAR)

---

## 3. Core Principles & Design Patterns

### 3.1 Common API Response (CAR)
All API endpoints return a uniform JSON envelope to guarantee predictable client-side consumption:

- **Success**:
  ```json
  {
    "success": true,
    "data": { ... }
  }
  ```
- **Error**:
  ```json
  {
    "success": false,
    "error": {
      "code": "PROJECT_NOT_FOUND",
      "message": "Project with id '...' does not exist"
    }
  }
  ```

### 3.2 Service and Plugin Architecture
- **Plugins**: Provide infrastructure utilities and lifecycle management:
  - `config-plugin`: Loads application paths and environment configuration.
  - `sqlite-plugin`: Manages the SQLite database connection, WAL pragmas, and clean teardown.
  - `services-plugin`: Instantiates and registers core services on the Fastify instance.
- **Services**: Encapsulate domain logic:
  - `IndexService`: Handles relational SQLite CRUD operations across workspaces, projects, branches, and chapters.
  - `VandcService`: Abstracts local Git operations (branching, commits, diffs, merges, working tree reads/writes).
  - `DataService`: Provides reusable filtering, sorting, pagination, and projection utilities.

### 3.3 Strict RESTful Routing
Routes adhere to standard HTTP verbs and plural resource collections (`/workspaces`, `/projects`, `/branches`, `/chapters`):
- `GET`: Retrieve resource(s) (idempotent, safe).
- `POST`: Create resource or execute non-idempotent domain actions (e.g. search with query body, diffs, merges).
- `PATCH`: Partially update resource metadata.
- `PUT`: Idempotently replace resource content.
- `DELETE`: Remove resource.

---

## 4. Database Schema Alignment

The local server aligns strictly with `docs/database/local-schema-design.dbml`:

- **`users`**: Single local user record (`id`, `display_name`, `created_at`).
- **`workspaces`**: Workspaces organizing projects (`id`, `user_id`, `name`, `created_at`).
- **`projects`**: Projects linked to a workspace (`id`, `workspace_id`, `name`, `description`, `created_at`, `updated_at`).
- **`branches`**: Branch metadata (`id`, `project_id`, `name`, `created_at`) unique per `(project_id, name)`.
- **`chapters`**: Branch-scoped chapter metadata (`id`, `branch_id`, `project_id`, `name`, `created_at`) with composite primary key `(id, branch_id)` and `ON DELETE CASCADE` on both `project_id` and `branch_id`.

> [!NOTE]
> Fields related to multi-tenancy and remote repository synchronization (such as `owner_data`, `is_private`, and `project_contributors`) are excluded from the local-only server schema.

---

## 5. API Endpoints Specification


### 5.1 System 

| Method | Path       | Description                        |
| :----- | :--------- | :--------------------------------- |
| `GET`  | `/health`  | Server health and readiness check. |
| `POST` | `/migrate` | Run database migrations.           |

---

Base URL: `/api/v1` from here on:

### 5.2 User & Profile (`/api/v1/user`)

Manages the local profile record.

| Method  | Path    | Description                 | Payload / Query                 |
| :------ | :------ | :-------------------------- | :------------------------------ |
| `GET`   | `/user` | Get the local user profile. | -                               |
| `PATCH` | `/user` | Update display name.        | Body: `{ displayName: string }` |

---

### 5.3 Workspaces (`/api/v1/workspaces`)

Manages workspaces that contain user projects.

| Method   | Path              | Description                                                  | Payload / Query            |
| :------- | :---------------- | :----------------------------------------------------------- | :------------------------- |
| `GET`    | `/workspaces`     | List all workspaces.                                         | Query: `limit?`, `offset?` |
| `POST`   | `/workspaces`     | Create a workspace.                                          | Body: `{ name: string }`   |
| `GET`    | `/workspaces/:id` | Get workspace by ID.                                         | -                          |
| `PATCH`  | `/workspaces/:id` | Rename workspace.                                            | Body: `{ name: string }`   |
| `DELETE` | `/workspaces/:id` | Delete workspace (cascades to projects, branches, chapters). | -                          |

---

### 5.4 Projects (`/api/v1/projects`)

Manages projects, their database records, and their underlying Git repositories.

| Method   | Path                    | Description                         | Payload / Query                                                                                                                                                                                                   |
| :------- | :---------------------- | :---------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/projects`             | List projects.                      | Query: `workspaceId` (required), `limit?`, `offset?`, `sort?`                                                                                                                                                     |
| `POST`   | `/projects/search`      | Search/filter projects.             | Body: `{ workspaceId, filters?, sort?, limit?, offset?, fields? }`                                                                                                                                                |
| `POST`   | `/projects`             | Create a new project.               | Body: `{ workspaceId: string, name: string, description?: string }`<br>• Creates project directory<br>• Initializes Git repo (`git init`)<br>• Creates default branch ("main") in DB & Git<br>• Inserts DB record |
| `GET`    | `/projects/:id`         | Get project details.                | -                                                                                                                                                                                                                 |
| `PATCH`  | `/projects/:id`         | Update project metadata.            | Body: `{ name?: string, description?: string }`                                                                                                                                                                   |
| `DELETE` | `/projects/:id`         | Delete project.                     | • Cascades DB records<br>• Cleans up project filesystem directory                                                                                                                                                 |
| `GET`    | `/projects/:id/history` | Get Git commit history for project. | Query: `branch?`, `branchId?`, `limit?`                                                                                                                                                                           |
| `GET`    | `/projects/:id/diff`    | Get commit diff for project.        | Query: `commitHash: string`                                                                                                                                                                                       |

---

### 5.5 Branches (`/api/v1/branches`)

Manages branch metadata in SQLite and branch tracking in Git.

| Method   | Path              | Description                                      | Payload / Query                                                                                                    |
| :------- | :---------------- | :----------------------------------------------- | :----------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/branches`       | List all branches for a project.                 | Query: `projectId: string`                                                                                         |
| `POST`   | `/branches`       | Create a new branch.                             | Body: `{ projectId: string, name: string, fromBranch?: string }`<br>• Creates Git branch<br>• Records branch in DB<br>• Copies `chapters` rows from source branch to new `branch_id` |
| `DELETE` | `/branches/:id`   | Delete a branch.                                 | • Checks against deleting the default branch<br>• Deletes Git branch & DB record (cascades that branch's `chapters` rows) |
| `POST`   | `/branches/diff`  | Get changed files and diff between two branches. | Body: `{ projectId: string, base: string, target: string }`                                                        |
| `POST`   | `/branches/merge` | Merge one branch into another.                   | Body: `{ projectId: string, source: string, target: string }`<br>• Merges Git branches<br>• Upserts `chapters` rows into `target` (`ON CONFLICT(id, branch_id) DO UPDATE`) and prunes any `target` rows whose files were removed by the merge |

---

### 5.6 Chapters (`/api/v1/chapters`)

Separates SQLite metadata from Git content operations.

| Method   | Path                    | Description                                 | Payload / Query                                                                                                                                     |
| :------- | :---------------------- | :------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/chapters`             | List chapters for a project/branch (metadata only). | Query: `projectId: string`, `branchId?: string` (defaults to project's `defaultBranch` if set) |
| `POST`   | `/chapters`             | Create a new chapter.                       | Body: `{ projectId: string, name: string, content?: string, branchId?: string }`<br>• Inserts `(id, branchId, projectId, name, createdAt)` row<br>• Creates initial file on disk<br>• Commits creation to Git |
| `GET`    | `/chapters/:id`         | Get chapter metadata.                       | Query: `branchId?: string`                                                                                                                          |
| `PATCH`  | `/chapters/:id`         | Update chapter metadata on a branch (e.g. rename). | Body: `{ name: string, branchId?: string }`                                                                                                  |
| `DELETE` | `/chapters/:id`         | Delete a single chapter from a branch.      | Query: `branchId?: string`<br>• Removes chapter file from disk & commits deletion<br>• Deletes `(id, branchId)` row from `chapters`                |
| `POST`   | `/chapters/bulk-delete` | Bulk delete multiple chapters from a branch. | Body: `{ ids: string[], branchId?: string }` |
| `GET`    | `/chapters/:id/content` | Read chapter document content.              | Query: `branch?` (defaults to current/main branch)                                                                                                  |
| `PUT`    | `/chapters/:id/content` | Save chapter content and commit to Git.     | Body: `{ content: string, message: string, branch?: string }`                                                                                       |
| `GET`    | `/chapters/:id/diff`    | Get commit diff for a chapter file.         | Query: `commitHash: string`                                                                                                                         |

