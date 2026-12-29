# Workspaces API (`/api/v1/workspaces`)

Source: `apps/server/src/routes/workspaces/workspace-router.ts`.

---

## `GET /workspaces/reconcile`

Reconciles SQLite workspace rows against directories under `WORKSPACE_PATH`:

| DB record | Filesystem dir | Status | Action |
| --- | --- | --- | --- |
| Exists | Exists | `"verified"` | Reuse as-is |
| Exists | Missing | `"recreated"` | Recreate directory |
| Missing | Exists | `"orphan"` | Report and keep untouched |

- **Query**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `user_id` | `string` | No | Defaults to active user ID. |
- **Response** (`200`): `CARObject<{ workspaces: ReconciledWorkspaceItemObject[] }>`
- **Errors**: `500` `INTERNAL_SERVER_ERROR`

> **Note:** In the current implementation, reconciliation compares disk directory names against `ws.name`, whereas `POST /workspaces` and `GET /workspaces/:id` build paths using `ws.id` (`buildWorkspacePath(app, id)`).

---

## `GET /workspaces`

Lists workspaces for a user.

- **Query**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `user_id` | `string` | No | Defaults to active user ID. |
- **Response** (`200`): `CARObject<{ workspaces: WorkspaceObject[] }>`
- **Errors**: `500` `INTERNAL_SERVER_ERROR`

---

## `POST /workspaces`

Creates a workspace directory on disk and inserts a row into SQLite.

- **Body**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `name` | `string` (min 1) | Yes | Workspace name. |
- **Response** (`201`): `CARObject<WorkspaceObject & { path: string }>`
- **Errors**: `500` `INTERNAL_SERVER_ERROR`

---

## `GET /workspaces/:id`

Gets a workspace and its filesystem path.

- **Params**: `id: string`
- **Response** (`200`): `CARObject<WorkspaceObject & { path: string }>`
- **Errors**: `404` `RESOURCE_NOT_FOUND`, `500` `INTERNAL_SERVER_ERROR`

---

## `PATCH /workspaces/:id`

Renames a workspace and bumps `updated_at`.

- **Params**: `id: string`
- **Body**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `name` | `string` (min 1) | Yes | New workspace name. |
- **Response** (`200`): `CARObject<WorkspaceObject>`
- **Errors**: `404` `RESOURCE_NOT_FOUND`, `500` `INTERNAL_SERVER_ERROR`

---

## `DELETE /workspaces/:id`

Deletes a workspace directory and cascades removal of its projects, branches, chapters, and notes. Blocked if it is the active user's last remaining workspace.

- **Params**: `id: string`
- **Response** (`200`): `CARObject<{ id: string, deleted: true }>`
- **Errors**:
  - `400` `CANNOT_DELETE_LAST_WORKSPACE`
  - `404` `WORKSPACE_NOT_FOUND`
  - `404` `WORKSPACE_DEL_FAILED`
  - `500` `WORKSPACE_FS_DEL_FAILED`
  - `500` `INTERNAL_SERVER_ERROR`
