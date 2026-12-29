# Objects

Reusable data models defined in `@renaissance/shared` (`shared/src/schemas/`) and returned by `/api/v1/*` endpoints.

Internal foreign keys (`user_id`, `workspace_id`, `project_id`, `branch_id`) are omitted from DTO responses by `apps/server/src/services/index/mappers.ts`. All timestamps serialize as ISO-8601 strings and parse via `z.coerce.date()`.

---

## `CARObject`

Discriminated union on `success`:

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `success` | `boolean` | Yes | `true` for success, `false` for error. |
| `data` | `any` | No | Present when `success = true`. |
| `error` | `ErrorObject` | No | Present when `success = false`. |

---

## `ErrorObject`

| Field | Type | Description |
| --- | --- | --- |
| `code` | `string` | Machine-readable error code from `Errors`. |
| `message` | `string` | Human-readable error message. |

---

## `UserObject`

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | User UUID. |
| `displayName` | `string` | User display name. |
| `createdAt` | `Date` (ISO string) | Creation timestamp. |
| `updatedAt` | `Date` (ISO string) | Last update timestamp. |

---

## `WorkspaceObject`

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Workspace UUID. |
| `name` | `string` (min 1) | Workspace name. |
| `createdAt` | `Date` (ISO string) | Creation timestamp. |
| `updatedAt` | `Date` (ISO string) | Last update timestamp. |

`POST /workspaces` and `GET /workspaces/:id` also include `path: string` (filesystem path).

---

## `ReconciledWorkspaceItemObject`

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string \| null` | DB workspace ID (`null` when `status = "orphan"`). |
| `name` | `string` | Workspace name or disk folder name. |
| `path` | `string` | Filesystem directory path. |
| `status` | `"verified" \| "recreated" \| "orphan"` | Reconciliation outcome. |
| `userId` | `string \| null` | Owner user ID. |

---

## `ProjectObject`

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Project UUID. |
| `name` | `string` (min 1) | Project name. |
| `description` | `string` | Project description (`""` fallback in mapper if SQLite value is `NULL`). |
| `createdAt` | `Date` (ISO string) | Creation timestamp. |
| `updatedAt` | `Date` (ISO string) | Last update timestamp (bumped on project, branch, and chapter mutations). |
| `user` | `UserObject` | Owner user object. |
| `defaultBranch` | `string \| null` | Default branch ID (`null` only briefly during creation). |

---

## `BranchObject`

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Branch UUID. |
| `name` | `string` (min 1) | Branch name (unique per project). |
| `createdAt` | `Date` (ISO string) | Creation timestamp. |
| `updatedAt` | `Date` (ISO string) | Last update timestamp (bumped on merge into this branch). |

---

## `ChapterObject`

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Chapter ID (matches `<id>.json` in Git). |
| `name` | `string` (min 1) | Branch-scoped chapter name. |
| `createdAt` | `Date` (ISO string) | Creation timestamp. |
| `updatedAt` | `Date` (ISO string) | Last update timestamp (bumped on rename, content save, and merge). |

---

## `NoteObject`

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Note UUID. |
| `title` | `string` | Optional heading (`""` when omitted). |
| `content` | `string` (min 1) | Sticky note body text. |
| `color` | `"butter" \| "sky" \| "sage" \| "blush"` | Paper tint. |
| `createdAt` | `Date` (ISO string) | Creation timestamp. |
| `updatedAt` | `Date` (ISO string) | Last update timestamp. |

---

## `GitCommit`

| Field | Type | Description |
| --- | --- | --- |
| `hash` | `string` | Git commit SHA. |
| `message` | `string` | Stream commit message. |

---

## `FileDiffObject`

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `filePath` | `string` | Yes | Repo-relative path (e.g. `<chapterId>.json` or `README.md`). |
| `diff` | `string` | Yes | Raw unified diff text. |
| `status` | `"added" \| "modified" \| "deleted"` | No | File change status. |
| `beforeContent` | `array \| null` | No | Parsed Slate content before change. |
| `afterContent` | `array \| null` | No | Parsed Slate content after change. |
| `beforeText` | `string \| null` | No | Plain-text snapshot before change. |
| `afterText` | `string \| null` | No | Plain-text snapshot after change. |

---

## `CommitDiffResponseObject`

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `hash` | `string` | Yes | Commit hash. |
| `message` | `string` | Yes | Commit message. |
| `date` | `string` | No | Commit timestamp string. |
| `files` | `FileDiffObject[]` | Yes | Per-file structured diffs. |
| `diff` | `string` | Yes | Combined raw diff output. |

---

## `SearchProjectRequestObject`

| Field | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `workspaceId` | `string` | No | — | Filter projects to a workspace. |
| `includePrivate` | `boolean` | No | `true` | Accepted by schema; unused in local server. |
| `limit` | `integer` (1–100) | No | `25` | Maximum number of results. |
| `offset` | `integer` (>= 0) | No | `0` | Pagination offset. |
| `sort` | `SortObject` | No | — | Sort specification. |
| `filters` | `FilterObject[]` | No | `[]` | Filter expressions (see [operators.md](operators.md)). |
| `fields` | `string[]` | No | `[]` | Field projection list. |

## `SortObject`

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `field` | `string` | Yes | Field name to sort by. |
| `order` | `"asc" \| "desc"` | Yes | Sort direction. |

## `FilterObject`

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `field` | `string` | Yes | Field name to filter on. |
| `operator` | `FilterOperator` | Yes | See [operators.md](operators.md). |
| `value` | `any` | Yes | Value to compare against. |
