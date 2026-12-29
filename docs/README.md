# Renaissance Documentation

Welcome to the Renaissance docs. This folder is the single source of truth for how the desktop app, local server, database, shared contracts, and API fit together.

---

## Top-Level Folders

| Folder | What It Contains |
| --- | --- |
| [`architecture/`](architecture/) | System design docs covering how Renaissance is built and why: [overview](architecture/overview.md), [principles](architecture/principles.md), [frontend design](architecture/frontend-design.md), [local server design](architecture/local-server-design.md), [database](architecture/database.md), [shared package](architecture/shared-design.md), [pnpm workspace](architecture/pnpm-workspace.md), [user onboarding](architecture/user-onboarding.md), [production logging](architecture/logging.md), and [packaging](architecture/packaging.md), plus diagram/DBML files in `architecture/assets/`. |
| [`api/`](api/README.md) | Reference documentation for the local Fastify HTTP API (`/api/v1/*`): response envelope (CAR), error codes, shared data objects, filter operators, and per-resource endpoint specs (`users`, `workspaces`, `projects`, `branches`, `chapters`, `notes`). |
| [`archive/`](archive/) | Superseded or historical docs kept for reference only (older pre-v1 specs, remote-service drafts, legacy schemas). Do not treat these as current behavior. |
