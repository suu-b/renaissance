# Branches API (`/api/v1/branches`)

Source: `apps/server/src/routes/branches/branch-router.ts`.

---

## `GET /branches`

Lists all branches for a project ordered by `created_at ASC`.

- **Query**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `projectId` | `string` | Yes | Project ID. |
- **Response** (`200`): `CARObject<BranchObject[]>`
- **Errors**: `500` `INTERNAL_SERVER_ERROR`

---

## `POST /branches`

Checks out `fromBranch` (or project's `defaultBranch`), creates a new Git branch, inserts the branch row in SQLite, copies chapter rows from the source branch, and bumps `projects.updated_at`.

- **Body**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `projectId` | `string` | Yes | Project ID. |
  | `name` | `string` (min 1) | Yes | New branch name (trimmed; unique per project). |
  | `fromBranch` | `string` | No | Source branch name or ID. |
- **Response** (`201`): `CARObject<BranchObject>`
- **Errors**:
  - `400` `BRANCH_ALREADY_EXISTS`
  - `404` `PROJECT_NOT_FOUND`
  - `500` `BRANCH_CREATE_FAILED`

---

## `DELETE /branches/:id`

Deletes a non-default branch from Git and SQLite (cascading its `chapters` rows) and bumps `projects.updated_at`.

- **Params**: `id: string`
- **Response** (`200`): `CARObject<{ id: string, deleted: true }>`
- **Errors**:
  - `400` `CANNOT_DELETE_DEFAULT_BRANCH`
  - `404` `BRANCH_NOT_FOUND`
  - `404` `PROJECT_NOT_FOUND`
  - `500` `BRANCH_DELETE_FAILED`

---

## `POST /branches/diff`

Returns changed file names and diffs between `base` and `target` (`base...target`).

- **Body**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `projectId` | `string` | Yes | Project ID. |
  | `base` | `string` (min 1) | Yes | Base branch name. |
  | `target` | `string` (min 1) | Yes | Target branch name. |
- **Response** (`200`): `CARObject<{ changedFiles: string[], diffs: FileDiffObject[] }>`
- **Errors**: `404` `PROJECT_NOT_FOUND`, `500` `BRANCH_DIFF_FAILED`

---

## `POST /branches/merge`

Merges `source` into `target` in Git, upserts `chapters` rows into `target` (`ON CONFLICT DO UPDATE` updating `name` and `updated_at`), prunes target chapter rows whose `<id>.json` files no longer exist, and bumps `branches.updated_at` and `projects.updated_at`.

- **Body**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `projectId` | `string` | Yes | Project ID. |
  | `source` | `string` (min 1) | Yes | Source branch name or ID. |
  | `target` | `string` (min 1) | Yes | Target branch name or ID. |
  | `message` | `string` | No | Optional merge commit message. |
- **Response** (`200`): `CARObject<{ success: true, message: string }>`
- **Errors**: `404` `PROJECT_NOT_FOUND`, `500` `BRANCH_MERGE_FAILED`
