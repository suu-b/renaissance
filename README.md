<img
  src="./renaissance_logo.png"
  alt="Renaissance"
  height="100"
/>
# Renaissance

## What It Is

Renaissance is a desktop application for literary creation and collaboration. It lets authors write, branch, and share their work — privately or publicly — without ever touching a terminal or understanding version control.

---

## V1 Architecture

![Architecture showsio6 the three-tiered architecture of Renaissance](image.png)

### Process Model

The application runs as **three** tiers.

- **Electron process/UI View** — thin renderer. Translates data models and JSON configs into UI. No business logic lives here.
- **Local server process** — spawned by Electron's main process at startup, killed on quit. Runs on the user's machine, under the user's control. All *local* application logic lives here: local git operations, staging, commits to local history, mediating renderer traffic to Supabase. It may hold user-scoped credentials (session tokens, anon keys) that are safe to expose, because the user already legitimately owns them. It must never hold a credential capable of writing to shared, cross-user infrastructure — anything this process can do, its own user can do, including extracting its secrets.
- **Remote service** — infrastructure Renaissance operates, not the user. This is the only place a credential with cross-user write power may live. The local server sends publish requests here; the remote service authenticates the request, checks it against a policy record, and performs the actual write to shared storage using a credential the local server never sees.


### Key Design Decisions

**Port selection** — the local server scans for an available port at startup. Port is never hardcoded.

**Process communication** — renderer to local server communication is HTTP. 

**Remote content store abstraction** — the remote service never knows it is talking to a specific git repository. It talks to a content store interface. The current adapter is git-based. Future adapters (Supabase Storage, S3) can be swapped quietly.

**Git dependency** — v1 requires git to be installed on the user's machine, for local operations. This is a known limitation, surfaced clearly at onboarding.

### Security Model — Shared Repository Write Access

This section did not exist in the original design and was added after a defect was found mid-implementation: a single shared git repository can only be protected by a credential scoped to *the whole repository*, because neither git nor GitHub support path-level or directory-level write scoping. A username-prefixed directory convention is a UX convention, not an enforced boundary — any credential capable of writing to the repository can write anywhere inside it, regardless of intent.

Consequence: the credential capable of writing to the shared repository must never exist on any user's machine, including inside the local server process. It exists only within the remote service, which Renaissance operates and users cannot access, debug, or extract secrets from.

Publish flow:
1. User writes and stages changes locally. This is purely local — local server, local git, no shared-repo credential involved, no risk regardless of scope.
2. On publish, the local server sends the change (as a patch) to the remote service over an authenticated request.
3. The remote service checks the requesting user's identity and target path against a policy table (`user_id` → `allowed_path_prefix`), populated at project creation.
4. Only if the check passes does the remote service perform the git write, using a credential the local server has never held.

This closes the gap without requiring per-user repositories in v1 — the shared single-repository decision stands, but is now safe under a credential model that matches what git and GitHub actually support, rather than one that assumed finer-grained scoping that doesn't exist.

**Discovery Index**
- A discovery index on Supabase (`project_id`, `user_id`, `path`, `visibility`, `title`, `updated_at`), populated at project creation and updated on every publish.

### Technology

- **Electron** — desktop shell
- **Node.js** — local server and remote service
- **pnpm workspaces** — monorepo package management
- **Supabase** — authentication, critical data, and policy storage
- **Git** — version control abstraction for local and shared data

---

## Known V1 Limitations

**Git as external dependency** — users must have git installed. Non-negotiable for v1. Mitigated by clear onboarding instructions.

**Shared data on a single remote repository** — all public content lives in one git repository on the maintainer's account. Single point of failure for availability. Write access to it is now mediated exclusively by the remote service (see Security Model), so it is no longer also a single point of cross-user authorization failure. Acceptable for v1 scale. Not a permanent solution.

**No real-time collaboration** — v1 is async. Users write, publish, branch. No simultaneous editing.

---

## Future Plan

**V2 — Bundle git binary**
Ship git inside the Electron application package. Eliminate the external dependency entirely. Users install Renaissance and nothing else.

**V3 — Infrastructure migration**
Replace the personal git repository with a proper content backend — Supabase Storage, S3, or equivalent. The content store abstraction layer means this swap touches only the adapter, not the application logic. The remote service's role as sole holder of write credentials is unaffected by this swap — only the adapter underneath it changes.

**El Dorado — Full cloud**
All data lives remotely. Local machine is stateless. Full PaaS model. User data, private projects, and shared content are all cloud-native. This is the long-term vision, deferred for budget and infrastructure reasons.