# Projects API (`/api/v1/projects`)

Source: `apps/server/src/routes/projects/project-router.ts`.

---

## `GET /projects`

Lists projects ordered by `updated_at DESC`.

- **Query**:
  | Field | Type | Required | Default | Description |
  | --- | --- | --- | --- | --- |
  | `workspaceId` | `string` | No | — | Filter to a single workspace (lists all if omitted). |
  | `limit` | `integer` (1–100) | No | `25` | Page size. |
  | `offset` | `integer` (>= 0) | No | `0` | Offset. |
  | `sort` | `string` | No | — | Accepted by query schema; currently not applied by handler. |
- **Response** (`200`): `CARObject<{ projects: ProjectObject[], total: number, limit: number, offset: number }>`
- **Errors**: `500` `PROJECT_GET_FAILED`

---

## `POST /projects/search`

Searches projects with filtering, sorting, pagination, and field projection via `DataService.processSearch`.

- **Body**: `SearchProjectRequestObject` (see [objects.md](objects.md#searchprojectrequestobject))
- **Response** (`200`): `CARObject<{ projects: ProjectObject[], total: number, limit: number, offset: number }>`
- **Errors**: `500` `PROJECT_GET_FAILED`

---

## `POST /projects`

Creates project directory, runs `git init`, commits initial `README.md`, creates project row, creates default `main` branch in SQLite & Git, and updates `projects.default_branch`.

- **Body**:
  | Field | Type | Required | Default | Description |
  | --- | --- | --- | --- | --- |
  | `workspaceId` | `string` (min 1) | Yes | — | Target workspace ID. |
  | `name` | `string` (trimmed, min 2) | Yes | — | Project name. |
  | `description` | `string` (trimmed, min 10) | Yes | — | Project description. |
  | `isPrivate` | `boolean` | No | `true` | Accepted by schema; not stored in local SQLite. |
- **Response** (`201`): `CARObject<ProjectObject>`
- **Errors**: `404` `RESOURCE_NOT_FOUND` (workspace missing), `500` `PROJECT_CREATE_FAILED`

---

## `GET /projects/:id`

Fetches project metadata and its owner `UserObject`.

- **Params**: `id: string`
- **Response** (`200`): `CARObject<ProjectObject>`
- **Errors**: `404` `PROJECT_NOT_FOUND`, `500` `PROJECT_GET_FAILED`

---

## `PATCH /projects/:id`

Updates project name and/or description and bumps `updated_at`.

- **Params**: `id: string`
- **Body**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `name` | `string` (trimmed, min 2) | No | Updated project name. |
  | `description` | `string` (trimmed, min 10) | No | Updated project description. |
- **Response** (`200`): `CARObject<ProjectObject>` (returns existing unchanged if both fields omitted)
- **Errors**: `404` `PROJECT_NOT_FOUND`, `500` `PROJECT_UPDATE_FAILED`

---

## `DELETE /projects/:id`

Removes the project directory on disk (warning logged if `rm` fails) and cascades removal of DB rows (`branches`, `chapters`).

- **Params**: `id: string`
- **Response** (`200`): `CARObject<{ id: string, deleted: true }>`
- **Errors**: `404` `PROJECT_NOT_FOUND`, `500` `PROJECT_DELETE_FAILED`

---

## `GET /projects/:id/history`

Returns Git stream commit history for a project. Checks out `branch` (or resolved `branchId`) first if supplied.

- **Params**: `id: string`
- **Query**:
  | Field | Type | Required | Default | Description |
  | --- | --- | --- | --- | --- |
  | `branch` | `string` | No | — | Git branch name. |
  | `branchId` | `string` | No | — | DB branch ID resolved to branch name. |
  | `limit` | `integer` (1–100) | No | `20` | Max commits returned. |
- **Response** (`200`): `CARObject<GitCommit[]>`
- **Errors**: `404` `PROJECT_NOT_FOUND`, `500` `INTERNAL_SERVER_ERROR`

---

## `GET /projects/:id/diff`

Returns a structured commit diff for all files changed in a stream entry.

- **Params**: `id: string`
- **Query**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `commitHash` | `string` (min 1) | Yes | Git commit hash. |
- **Response** (`200`): `CARObject<CommitDiffResponseObject>`
- **Errors**: `404` `PROJECT_NOT_FOUND`, `500` `INTERNAL_SERVER_ERROR`
