# Chapters API (`/api/v1/chapters`)

Source: `apps/server/src/routes/chapters/chapter-router.ts`.

---

## `GET /chapters`

Lists chapter metadata (no file content) for a project, scoped to `branchId` (or project `defaultBranch` if set).

- **Query**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `projectId` | `string` | Yes | Project ID. |
  | `branchId` | `string` | No | Branch ID or name. |
- **Response** (`200`): `CARObject<ChapterObject[]>`
- **Errors**: `500` `INTERNAL_SERVER_ERROR`

---

## `POST /chapters`

Creates a chapter row in SQLite, writes `<id>.json` on the resolved branch (defaulting to an empty Slate paragraph), commits it to Git, and bumps `projects.updated_at`.

- **Body**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `projectId` | `string` (min 1) | Yes | Project ID. |
  | `name` | `string` (min 1) | Yes | Chapter name. |
  | `content` | `any` | No | Optional initial content (string or Slate JSON array). |
  | `branchId` | `string` | No | Branch ID or name (defaults to `defaultBranch`). |
- **Response** (`201`): `CARObject<ChapterObject>`
- **Errors**:
  - `400` `INVALID_REQUEST` (no target branch resolved)
  - `404` `PROJECT_NOT_FOUND`
  - `500` `INTERNAL_SERVER_ERROR`

---

## `GET /chapters/:id`

Gets chapter metadata.

- **Params**: `id: string`
- **Query**: `branchId?: string`
- **Response** (`200`): `CARObject<ChapterObject>`
- **Errors**: `404` `RESOURCE_NOT_FOUND`, `500` `INTERNAL_SERVER_ERROR`

---

## `PATCH /chapters/:id`

Renames a chapter on the target branch, updating both `chapters.updated_at` and `projects.updated_at`.

- **Params**: `id: string`
- **Body**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `name` | `string` (min 1) | Yes | New chapter name. |
  | `branchId` | `string` | No | Target branch ID or name. |
- **Response** (`200`): `CARObject<ChapterObject>`
- **Errors**: `404` `RESOURCE_NOT_FOUND`, `500` `INTERNAL_SERVER_ERROR`

---

## `DELETE /chapters/:id`

Unlinks `<id>.json`, commits deletion, removes `(id, branchId)` from SQLite, and bumps `projects.updated_at`.

- **Params**: `id: string`
- **Query**: `branchId?: string`
- **Response** (`200`): `CARObject<{ id: string, deleted: true }>`
- **Errors**: `404` `RESOURCE_NOT_FOUND`, `404` `PROJECT_NOT_FOUND`, `500` `INTERNAL_SERVER_ERROR`

---

## `POST /chapters/bulk-delete`

Deletes multiple chapters on the target branch and bumps `projects.updated_at` for each deleted chapter's project.

- **Body**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `ids` | `string[]` (min 1) | Yes | Chapter IDs to delete. |
  | `branchId` | `string` | No | Target branch ID or name. |
- **Response** (`200`): `CARObject<{ deletedCount: number }>`
- **Errors**: `500` `INTERNAL_SERVER_ERROR`

---

## `GET /chapters/:id/content`

Checks out the target branch and reads `<id>.json` (falls back to an empty Slate paragraph if file is missing or unparseable).

- **Params**: `id: string`
- **Query**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `branch` | `string` | No | Branch name or ID. |
  | `branchId` | `string` | No | Preferred branch ID or name. |
- **Response** (`200`): `CARObject<{ id: string, project: string, name: string, content: unknown }>`
- **Errors**: `404` `RESOURCE_NOT_FOUND`, `404` `PROJECT_NOT_FOUND`, `500` `INTERNAL_SERVER_ERROR`

---

## `PUT /chapters/:id/content`

Writes `<id>.json`, commits to Git (no-op if `"nothing to commit"`), and bumps `chapters.updated_at` and `projects.updated_at`.

- **Params**: `id: string`
- **Body**:
  | Field | Type | Required | Default | Description |
  | --- | --- | --- | --- | --- |
  | `content` | `string \| SlateElement[]` | Yes | — | `SlateElementSchema` accepts `{ type: string, children: unknown[] }` with `.passthrough()` for nested lists and marks. |
  | `message` | `string` | No | `"Update chapter"` | Stream commit message. |
  | `branchId` | `string` | No | — | Target branch ID or name. |
  | `branch` | `string` | No | — | Alias for `branchId`. |
- **Response** (`200`): `CARObject<{ id: string, saved: true, message: string }>`
- **Errors**: `404` `RESOURCE_NOT_FOUND`, `404` `PROJECT_NOT_FOUND`, `500` `INTERNAL_SERVER_ERROR`

---

## `GET /chapters/:id/diff`

Returns raw diff for `<id>.json` at the given commit.

- **Params**: `id: string`
- **Query**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `commitHash` | `string` | Yes | Git commit hash. |
- **Response** (`200`): `CARObject<{ diff: string }>`
- **Errors**: `404` `RESOURCE_NOT_FOUND`, `404` `PROJECT_NOT_FOUND`, `500` `INTERNAL_SERVER_ERROR`
