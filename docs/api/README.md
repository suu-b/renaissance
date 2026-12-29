# Local Server API Documentation

Base URL: `http://127.0.0.1:<PORT>/api/v1` (bound to localhost only on the ephemeral port chosen by Electron at startup).

All `/api/v1/*` endpoints (including validation errors, 404s, and unhandled errors via Fastify's global error and not-found handlers) return the **Common API Response (CAR)** envelope defined in `@renaissance/shared`. Top-level system endpoints (`/health` and `/migrate`) do **not** use the CAR envelope.

> **Interactive OpenAPI docs**: Available at `http://127.0.0.1:<PORT>/docs` when `ENABLE_SWAGGER` is set to `true` in `apps/server/src/config.ts` (disabled in production bundles).

---

## Response Envelope (CAR)

### Success
```json
{
  "success": true,
  "data": { ... }
}
```

### Error
```json
{
  "success": false,
  "error": {
    "code": "PROJECT_NOT_FOUND",
    "message": "Project not found."
  }
}
```

---

## System Endpoints (no `/api/v1` prefix)

| Method | Path | Success Status | Response Body |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | `200` | `{ "status": "ok", "timestamp": "<ISO-8601>" }` |
| `POST` | `/migrate` | `200` | `{ "status": "ok", "timestamp": "<ISO-8601>" }` |

---

## Resource Endpoints (`/api/v1`)

- [Users (`GET|POST|PATCH /user`, `/users`)](users.md)
- [Workspaces (`/workspaces`)](workspaces.md)
- [Projects (`/projects`)](projects.md)
- [Branches (`/branches`)](branches.md)
- [Chapters (`/chapters`)](chapters.md)
- [Notes (`/notes`)](notes.md)

## Shared Reference

- [Data Objects & Schemas](objects.md)
- [Filter Operators](operators.md)
- [Abbreviations](../abbreviations.md)
- [Local Server Design](../architecture/local-server-design.md)
- [Local Database Architecture](../architecture/database.md)

---

## Error Codes Used by Local Server

Defined in `shared/src/util/errorRegistry.ts` (`Errors`):

| Code | Message | Typical Status |
| :--- | :--- | :--- |
| `INTERNAL_SERVER_ERROR` | `An internal server error occurred` | `500` |
| `INVALID_REQUEST` | `Invalid request parameters` | `400` |
| `RESOURCE_NOT_FOUND` | `Requested resource was not found` | `404` |
| `USER_NOT_FOUND` | `User not found.` | `404` |
| `USER_GET_FAILED` | `Failed to get user by ID.` | `500` |
| `WORKSPACE_NOT_FOUND` | `Workspace not found` | `404` |
| `WORKSPACE_FS_DEL_FAILED` | `Failed to delete workspace directory` | `500` |
| `WORKSPACE_DEL_FAILED` | `Failed to delete workspace` | `404` |
| `CANNOT_DELETE_LAST_WORKSPACE` | `At least one workspace is required` | `400` |
| `PROJECT_NOT_FOUND` | `Project not found.` | `404` |
| `PROJECT_GET_FAILED` | `Failed to get project.` | `500` |
| `PROJECT_CREATE_FAILED` | `Failed to create project.` | `500` |
| `PROJECT_UPDATE_FAILED` | `Failed to update project.` | `500` |
| `PROJECT_DELETE_FAILED` | `Failed to delete project` | `500` |
| `BRANCH_ALREADY_EXISTS` | `Branch already exists` | `400` |
| `BRANCH_NOT_FOUND` | `Branch not found` | `404` |
| `BRANCH_CREATE_FAILED` | `Failed to create branch` | `500` |
| `BRANCH_DELETE_FAILED` | `Failed to delete branch` | `500` |
| `BRANCH_DIFF_FAILED` | `Failed to compare branches` | `500` |
| `BRANCH_MERGE_FAILED` | `Failed to merge branches` | `500` |
| `CANNOT_DELETE_DEFAULT_BRANCH` | `Cannot delete the default branch` | `400` |
| `NOTE_NOT_FOUND` | `Note not found` | `404` |
| `NOTE_CREATE_FAILED` | `Failed to create note` | `500` |
| `NOTE_DELETE_FAILED` | `Failed to delete note` | `500` |
