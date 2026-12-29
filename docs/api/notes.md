# Notes API (`/api/v1/notes`)

Source: `apps/server/src/routes/notes/note-router.ts`.

---

## `GET /notes`

Lists sticky notes belonging to the specified workspace and user, ordered by `created_at ASC`.

- **Query**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `workspaceId` | `string` (min 1) | Yes | Active workspace ID. |
  | `user_id` | `string` | No | Defaults to active user ID. |
- **Response** (`200`): `CARObject<{ notes: NoteObject[] }>`
- **Errors**: `500` `INTERNAL_SERVER_ERROR`

---

## `POST /notes`

Creates a sticky note owned by the active user in the specified workspace.

- **Body**:
  | Field | Type | Required | Default | Description |
  | --- | --- | --- | --- | --- |
  | `workspaceId` | `string` (min 1) | Yes | — | Target workspace ID. |
  | `title` | `string` (trimmed) | No | `""` | Optional heading. |
  | `content` | `string` (trimmed, min 1) | Yes | — | Note body. |
  | `color` | `"butter" \| "sky" \| "sage" \| "blush"` | No | `"butter"` | Paper tint. |
- **Response** (`201`): `CARObject<NoteObject>`
- **Errors**: `500` `NOTE_CREATE_FAILED`

---

## `DELETE /notes/:id`

Deletes a sticky note only if it belongs to the active user.

- **Params**: `id: string`
- **Response** (`200`): `CARObject<{ id: string, deleted: true }>`
- **Errors**: `404` `NOTE_NOT_FOUND`, `500` `NOTE_DELETE_FAILED`
