# Users API (`/api/v1/user` & `/api/v1/users`)

Source: `apps/server/src/routes/user/user-router.ts` (mounted at both `/api/v1/user` and `/api/v1/users`).

---

## `POST /user`

Creates a local user (or returns the existing user if `id` is provided and already exists).

- **Body**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `id` | `string` | No | Optional explicit user ID (defaults to `randomUUID()`). |
  | `displayName` | `string` | No | Preferred display name. |
  | `name` | `string` | No | Fallback display name. |
  | `is_guest` | `boolean` | No | If `true` and no name supplied, defaults name to `"Guest"` (else `"Author"`). |
- **Response** (`201`): `CARObject<UserObject>`
- **Errors**: `500` `INTERNAL_SERVER_ERROR`

---

## `GET /user`

Returns the active user resolved from `~/renaissance/user.json` (`resolveCurrentUser`).

- **Response** (`200`): `CARObject<UserObject>`
- **Errors**: `500` `USER_GET_FAILED`

---

## `GET /user/all`

Lists all users in the local SQLite database (used during startup onboarding).

- **Response** (`200`): `CARObject<UserObject[]>`
- **Errors**: `500` `INTERNAL_SERVER_ERROR`

---

## `GET /user/:id`

Fetches a specific user by ID.

- **Params**: `id: string`
- **Response** (`200`): `CARObject<UserObject>`
- **Errors**: `404` `USER_NOT_FOUND`, `500` `USER_GET_FAILED`

---

## `PATCH /user`

Updates the active user's display name and bumps `updated_at`.

- **Body**:
  | Field | Type | Required | Description |
  | --- | --- | --- | --- |
  | `displayName` | `string` (trimmed, min 1) | Yes | New display name. |
- **Response** (`200`): `CARObject<UserObject>`
- **Errors**: `500` `INTERNAL_SERVER_ERROR`
