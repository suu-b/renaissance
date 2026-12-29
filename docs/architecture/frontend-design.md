# Frontend Design Document

## Index

1. [Overview & Technology Stack](#1-overview--technology-stack)
2. [How the Electron Client Is Split (`main`, `preload`, `renderer`)](#2-how-the-electron-client-is-split-main-preload-renderer)
   - [The Main Process (`src/main/`)](#21-the-main-process-srcmain)
   - [The Preload Script (`src/preload/`)](#22-the-preload-script-srcpreload)
   - [The Renderer Process (`src/renderer/`)](#23-the-renderer-process-srcrenderer)
3. [Preload IPC Bridge vs. Local HTTP Server](#3-preload-ipc-bridge-vs-local-http-server)
4. [Inside the Renderer: App Shell, Routing & API Client](#4-inside-the-renderer-app-shell-routing--api-client)
   - [Bootstrap & Provider Order (`main.tsx`)](#41-bootstrap--provider-order-maintsx)
   - [Routing & App Shell (`App.tsx`)](#42-routing--app-shell-apptsx)
   - [Discovering the Server Port (`config.ts`)](#43-discovering-the-server-port-configts)
   - [The API Layer (`src/renderer/src/api/`)](#44-the-api-layer-srcrenderersrcapi)
5. [Styling with Tailwind CSS v4 & Design Tokens](#5-styling-with-tailwind-css-v4--design-tokens)
6. [Components: CVA Variants and `ui/` vs `layout/` vs `common/`](#6-components-cva-variants-and-ui-vs-layout-vs-common)
   - [Why We Use CVA (Class Variance Authority)](#61-why-we-use-cva-class-variance-authority)
   - [How to Decide Between `ui/`, `layout/`, and `common/`](#62-how-to-decide-between-ui-layout-and-common)
   - [Component Inventory](#63-component-inventory)
7. [Pages & What Each One Owns](#7-pages--what-each-one-owns)
8. [React Contexts & Where Each One Is Used](#8-react-contexts--where-each-one-is-used)
9. [Notable Frontend Patterns & Gotchas](#9-notable-frontend-patterns--gotchas)
10. [Build & Tooling](#10-build--tooling)
11. [Related Documentation](#11-related-documentation)

---

## 1. Overview & Technology Stack

The Renaissance desktop client (`apps/client`) is an **Electron** application built with **electron-vite**. Inside the window runs a **React 19** single-page app styled with **Tailwind CSS v4**, using **Slate** for rich-text chapter writing and reading, and sharing its Zod schemas and API response types with the backend through `@renaissance/shared`.

The key technologies in `apps/client/package.json` are:

- **Desktop shell**: Electron 39, `electron-vite` 5, `@electron-toolkit/preload`, `@electron-toolkit/utils`, `electron-builder`
- **UI library**: React 19, `react-dom` 19, `react-router-dom` 7 (`HashRouter`)
- **Styling & variants**: Tailwind CSS v4 (`@tailwindcss/vite`), `class-variance-authority` (CVA), bundled Poppins font (`@fontsource/poppins`)
- **Icons**: `react-icons` (primarily Feather `fi` and Lucide `lu`)
- **Rich-text editor**: `slate`, `slate-react`, `slate-history`
- **Shared contracts**: `@renaissance/shared` (Zod schemas, `CARObjectSchema`, TypeScript DTO types)
- **Runtime helpers (main process)**: `get-port` (ephemeral port selection), `extract-zip` (SQLite/Git archive extraction)

A helpful way to picture the whole client is as a **clean browser app sitting inside a thin desktop host**. Almost all product features live in React and talk to the local Fastify server over HTTP. Electron's desktop-specific layer exists only to boot the environment, manage the frameless window, and hand the user off to OS features like opening a link in the default browser.

---

## 2. How the Electron Client Is Split (`main`, `preload`, `renderer`)

Electron divides every desktop app into separate runtime environments for security and stability. In `apps/client/src/`, we follow that split strictly.

```text
apps/client/src/
├── main/        # Node.js process with full OS & Electron access
│   ├── config.ts
│   ├── index.ts
│   └── startup.ts
├── preload/     # Narrow, typed bridge injected into the browser window
│   ├── index.ts
│   └── index.d.ts
└── renderer/    # Standard React + Tailwind web app (no direct Node access)
    ├── index.html
    └── src/
        ├── api/
        ├── assets/
        ├── components/
        │   ├── ui/
        │   ├── layout/
        │   └── common/
        ├── context/
        ├── pages/
        ├── services/
        ├── types/
        ├── utils/
        ├── App.tsx
        ├── config.ts
        ├── index.css
        └── main.tsx
```

### 2.1 The Main Process (`src/main/`)

The **main process** is the entry point of the desktop app. It runs in Node.js and is the *only* part of the client allowed to create OS windows, spawn child processes, read and write arbitrary files on disk, or invoke native OS shells.

Here is what each file does:

- **`config.ts`** — Holds pinned binary versions (`GIT_VERSION = '2.53.0'`, `SQLITE_VERSION = '3.50.4'`) and computes all OS-specific paths: where app internals and downloaded runtimes live (`<userData>/renaissance/runtime`), where user data lives (`~/renaissance`), and where the active user snapshot is stored (`~/renaissance/user.json`).
- **`index.ts`** — Sets up the Electron application lifecycle:
  - Enforces a single running instance (`app.requestSingleInstanceLock()`).
  - Creates the frameless `BrowserWindow` (`frame: false`, `autoHideMenuBar: true`, shown on `ready-to-show` to avoid a white flash).
  - Opens DevTools **only in development** (`if (is.dev)`).
  - Intercepts `target="_blank"` window opens via `setWindowOpenHandler`, handing them to `shell.openExternal` so external links open in the user's real browser instead of spawning a stray Electron window.
  - Registers all IPC listeners and handlers (`minimize-window`, `maximize-window`, `toggle-maximize-window`, `close-window`, `open-external`, `get-port`, `save-user-profile`, `load-user-profile`, and `start-up`).
- **`startup.ts`** — Implements `Startup.main()`, the two-phase reconciliation process that prepares runtime directories, downloads/verifies SQLite and Git, spawns the local Fastify server on a free port, triggers `/migrate`, ensures a user and `user.json` exist, and reconciles/ensures at least one workspace. See [User Onboarding](user-onboarding.md) for the step-by-step sequence.

### 2.2 The Preload Script (`src/preload/`)

The **preload script** runs in a privileged middle layer *before* the web page loads. Its job is security and discipline: instead of exposing raw Node.js or `ipcRenderer` to React, it uses `contextBridge.exposeInMainWorld('api', ...)` to expose a tiny, explicit list of safe functions on `window.api`.

- **`index.ts`** — Defines `window.api` (and also exposes `@electron-toolkit/preload`'s `electronAPI` as `window.electron`). Notice that it handles both `process.contextIsolated === true` and the fallback branch so behavior stays consistent.
- **`index.d.ts`** — Declares the TypeScript interface for `window.api` and `StartupResult`. Any time you add or change an IPC method in `main/index.ts` and `preload/index.ts`, you update `index.d.ts` so the renderer stays type-safe.

For request/response calls that return data or a Promise (like `startUp`, `getServerPort`, `openExternal`, `saveUserProfile`, `loadUserProfile`), we use `ipcRenderer.invoke` paired with `ipcMain.handle`. For pure fire-and-forget actions (like `minimizeWindow` or `closeWindow`), we use `ipcRenderer.send` paired with `ipcMain.on`.

### 2.3 The Renderer Process (`src/renderer/`)

The **renderer process** is the React app you actually see and click on. It runs inside Chromium with a Content Security Policy defined in `renderer/index.html` (`connect-src` allows `http://localhost:*` and `http://127.0.0.1:*` so the app can talk to the local server).

The renderer should be thought of as a **normal web application**:
- It has **no business importing `fs`, `path`, or `child_process`**.
- It talks to the OS only through `window.api`.
- It talks to domain data (users, workspaces, projects, branches, chapters, notes, Git history/diffs) only through `fetch` against the local Fastify server.

---

## 3. Preload IPC Bridge vs. Local HTTP Server

New contributors often ask: *"If the renderer can talk to `main` via IPC, why do we also have a local HTTP server? Which one should I use for a new feature?"*

The rule of thumb is straightforward:

- **Use the Preload IPC bridge (`window.api`)** for things that belong to the **desktop shell or OS** — actions a regular web browser cannot do.
- **Use the Local Fastify Server (`/api/v1/*`)** for things that belong to the **product domain** — reading or mutating data, running Git operations, or enforcing business rules.

Why keep that boundary? Because keeping domain logic inside the Fastify server means the frontend behaves like a standard REST client, API contracts are validated with Zod (`@renaissance/shared`), errors are uniform (CAR envelope), and the same backend could later be tested independently or hosted remotely without rewriting UI logic.

| Concern | Channel | Reason |
| --- | --- | --- |
| Minimize / maximize / close frameless window | Preload IPC (`send`/`on`) | Window chrome belongs to Electron |
| Open external URL in system browser | Preload IPC (`openExternal` via `invoke`/`handle`) | Needs `shell.openExternal` and lets UI await launch completion |
| Run startup sequence & spawn backend | Preload IPC (`startUp`) | Needs filesystem + `child_process` |
| Onboarding user/workspace prompt handshake | Preload IPC (`onboarding:*` events) | Main process pauses `Startup.main()` until user picks in `Welcome.tsx` |
| Get dynamic local server port | Preload IPC (`getServerPort`) | Only main process knows which port `get-port` picked |
| Read/write `~/renaissance/user.json` snapshot | Preload IPC (`loadUserProfile` / `saveUserProfile`) | Local file mirrored before/alongside server startup |
| Users, workspaces, projects, branches, chapters, notes | Local HTTP Server (`/api/v1/*`) | Domain data owned by SQLite & Git |
| Chapter diffs, branch diffs, stream history, merges | Local HTTP Server (`/api/v1/*`) | Powered by `VandcService` (`GitProvider`) |

---

## 4. Inside the Renderer: App Shell, Routing & API Client

### 4.1 Bootstrap & Provider Order (`main.tsx`)

`src/renderer/src/main.tsx` mounts React into `#root` and wraps `<App />` with the global context providers in a deliberate outer-to-inner order:

```tsx
<StrictMode>
  <AuthProvider>
    <WorkspaceProvider>
      <PreferencesProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </PreferencesProvider>
    </WorkspaceProvider>
  </AuthProvider>
</StrictMode>
```

That nesting order matters because inner providers depend on outer ones:
- `WorkspaceProvider` calls `useAuth()` to pass `user?.id` when refreshing workspaces.
- Everything inside `App` (including `TopBar`, `StickyNotesBoard`, and `ProjectProvider`) can call `useToast()` to surface feedback or errors.

### 4.2 Routing & App Shell (`App.tsx`)

We use **`HashRouter`** instead of `BrowserRouter`. In a packaged Electron app, the renderer is loaded from a `file://` URL (`renderer/index.html`). `BrowserRouter` relies on rewriting real URL paths, which breaks relative asset loading and reloads under `file://`. `HashRouter` keeps navigation safely inside `#/...`.

`App.tsx` also wraps the routes in `BreadcrumbProvider` and renders two distinct shells:

- **Welcome route (`/`)** — Renders `<Welcome />` cleanly on its own with no `TopBar`, no `Sidebar`, and no `StickyNotesBoard`, because setup and onboarding are not finished yet.
- **Main application routes** — Renders the persistent frame:
  - `TopBar` at the top (window logo, workspace switcher/create/delete, breadcrumbs, Feedback button, preferences popover, profile popover, window controls).
  - Optional `Sidebar` (currently gated behind `config.ENABLE_NAVIGATION`, which is `false`).
  - A relative content area containing `<StickyNotesBoard />` (mounted once so your workspace notes stay pinned across Dashboard, Project, Chapter, and Stream Diff pages) alongside the scrollable `<Routes>` outlet.

Current routes:

| Route | Component | Purpose |
| --- | --- | --- |
| `/` | `Welcome` | Startup reconciliation, optional user/workspace chooser |
| `/dashboard` | `Dashboard` | Greeting, project search, and all projects in active workspace |
| `/project/:projectId` | `ProjectLayout` → `Project` | Project overview, branch toolbar, chapters list, info & stream popovers |
| `/project/:projectId/chapter/:chapterId` | `ProjectLayout` → `Chapter` | Read/write chapter view (`?mode=read` or `?mode=write`) |
| `/project/:projectId/diff/:hash` | `ProjectLayout` → `CommitDiff` | Stream diff viewer for a specific commit hash |

### 4.3 Discovering the Server Port (`config.ts`)

Because Electron chooses a free port dynamically on each launch, `src/renderer/src/config.ts` does not hardcode a port. Instead, `initializeServerUrl()` asks `window.api.getServerPort()` and caches `http://127.0.0.1:${port}`. It also runs a top-level `await initializeServerUrl()` at module load, and `api/client.ts` lazily calls `initializeServerUrl()` again if `config.serverUrl` is still `null` (for example, on the first API call right after `startUp()` finishes).

`config.ts` also holds external site URLs (such as `GET_RENAISSANCE_FEEDBACK_URL`) and the `ENABLE_NAVIGATION` feature flag.

### 4.4 The API Layer (`src/renderer/src/api/`)

Every HTTP request in the renderer flows through one helper: **`request<T>(endpoint, options)`** in `api/client.ts`.

What `request()` guarantees:
1. Ensures `baseUrl` is resolved via `config.serverUrl` / `initializeServerUrl()`.
2. Automatically sets `Content-Type: application/json` whenever a request includes a `body`.
3. Parses the JSON response strictly with `CARObjectSchema.parse(rawJson)` from `@renaissance/shared`.
4. If `car.success` is `false`, throws `new Error(car.error.message)` — so callers can simply `catch (err)` and pass `err.message` straight to `toast.error(...)`.
5. If `car.success` is `true`, returns `car.data`.

On top of `client.ts`, each domain has its own small wrapper object that validates returned payloads with the matching Zod schema from `@renaissance/shared`:

- `userClient.ts` — `updateDisplayName`
- `workspacesClient.ts` — `list`, `create`, `delete`
- `projectsClient.ts` — `list`, `search`, `getById`, `create`, `update`, `delete`, `getHistory`, `getCommitDiff`
- `branchesClient.ts` — `list`, `create`, `delete`, `diff`, `merge`
- `chaptersClient.ts` — `list`, `getById`, `create`, `update`, `delete`, `getContent`, `saveContent`, `getDiff`, `bulkDelete`
- `notesClient.ts` — `list`, `create`, `delete`

*(Older unused files like `authClient.ts` and `genericClient.ts` remain from an earlier iteration and are not re-exported by `api/index.ts`.)*

---

## 5. Styling with Tailwind CSS v4 & Design Tokens

Global styling lives in `src/renderer/src/index.css` and uses **Tailwind CSS v4** (configured via the `@tailwindcss/vite` plugin — no separate `tailwind.config.js` needed).

Three key choices shape how styling works here:

1. **Locally bundled Poppins font** — We import `@fontsource/poppins/300.css` through `900.css` directly instead of loading Google Fonts over the network, because external font requests can be blocked or unavailable offline and in packaged Linux AppImages.
2. **Semantic CSS variables mapped into Tailwind via `@theme inline`** — Core colors and typography are declared once in `:root` and exposed as Tailwind utility tokens (`bg-background`, `text-foreground`, `bg-primary`, `border-border`, `font-sans`):
   - `--background: #fdfdfc` (warm off-white paper canvas)
   - `--foreground: #1c1c1c` (deep ink text)
   - `--primary: #9bcded` (soft powder-blue accent)
   - `--primary-foreground: #1c1c1c`
   - `--border: rgba(28, 28, 28, 0.2)`
   - `--muted: rgba(28, 28, 28, 0.58)`
3. **Calm, minimal defaults** — Custom `::selection` highlight in `--primary`, subtle custom WebKit scrollbars, and a lightweight `fade-in` utility animation (`.animate-fade-in`). Slate editor styling is isolated in `components/ui/slate-editor.css`.

> **Note:** `PreferencesContext` already stores a `theme` value (`'light' | 'dark'`), and `PreferencesPopover` renders a toggle for it, but `index.css` currently defines only the light `:root` palette (`color-scheme: light`). Wiring dark tokens is a future enhancement.

---

## 6. Components: CVA Variants and `ui/` vs `layout/` vs `common/`

### 6.1 Why We Use CVA (Class Variance Authority)

Instead of scattering long conditional template strings (`isSmall ? '...' : isLarge ? '...' : '...'`) across components, reusable primitives define their styling variations declaratively with **CVA (`cva` + `VariantProps`)**.

For example, `Button.tsx` defines visual `variant` options (`primary`, `highlight`, `secondary`, `ghost`, `danger`) and `size` options (`sm`, `md`, `lg`) in one place:

```tsx
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-3 font-semibold uppercase tracking-wider transition-all duration-300 ease-out leading-none rounded',
  {
    variants: {
      variant: {
        primary: 'bg-foreground text-background hover:bg-foreground/90 hover:-translate-y-0.5',
        highlight: 'bg-primary text-foreground hover:bg-primary/90 hover:-translate-y-0.5',
        secondary: 'border border-foreground text-foreground hover:bg-foreground/5 hover:-translate-y-0.5',
        ghost: 'text-foreground hover:bg-foreground/3',
        danger: 'bg-red-600 text-white hover:bg-red-700 hover:-translate-y-0.5'
      },
      size: {
        sm: 'px-6 py-3 text-xs min-w-[130px]',
        md: 'px-8 py-4 text-sm min-w-[150px]',
        lg: 'px-10 py-5 text-base min-w-[170px]'
      }
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md'
    }
  }
);
```

This gives us two big benefits:
- **Consistent visual language** — Every caller picks from the approved variants and sizes rather than inventing slightly different padding or borders.
- **Full TypeScript autocomplete** — `VariantProps<typeof buttonVariants>` automatically keeps component props in sync with the declared variant names.

You will see the same CVA pattern in `Page`, `Typography`, `Card`, `ListItem`, `Input`, `Toast`, `Breadcrumbs`, `SearchableDropdown`, and the toolbar icon buttons (`NewTool`, `MergeTool`, `CommitTool`, etc.).

### 6.2 How to Decide Between `ui/`, `layout/`, and `common/`

We organize components into three folders based on **how much domain knowledge they carry**:

- **`components/layout/`** — Spatial structure and page framing. These components control widths, margins, centering, and responsive alignment — they do not know about projects, chapters, or API calls. Today this holds `Page.tsx`, which uses CVA (`variant`: `default | center | compact`, `align`: `left | center | right`) and reads `contentAlignment` from `PreferencesContext` so the whole app shifts smoothly when a user changes their alignment preference (leaving comfortable margin space for sticky notes!).
- **`components/ui/`** — Reusable, mostly generic building blocks. Ideally you could drop these into another React app with minimal changes: buttons, inputs, modals, wizards, dropdowns, toasts, cards, typography, diff renderers, and the Slate editor primitives. *(A couple of app-specific popovers like `PreferencesPopover` and `UserProfilePopover` also currently live here because they started as generic popover widgets.)*
- **`components/common/`** — Feature-level, domain-aware widgets composed *from* `ui/` primitives. They know about Renaissance concepts (workspaces, projects, branches, chapters, sticky notes, stream history), connect to contexts, call API clients, and orchestrate multi-step workflows like wizards.

If you are creating a new component, ask:
1. Does it only define where content sits on screen? → `layout/`
2. Is it a generic control or visual atom that takes props and renders UI? → `ui/`
3. Does it know about Renaissance domains, contexts, or API endpoints? → `common/`

### 6.3 Component Inventory

#### `components/layout/`
- `Page.tsx` — Main page wrapper with CVA `variant` (`default`, `center`, `compact`) and `align` (`left`, `center`, `right`) driven by `PreferencesContext`.

#### `components/ui/`
- **Core atoms**: `Button`, `Typography`, `Input`, `Textarea`, `Label`, `Select`, `Checkbox`, `Image`, `Logo`, `TextHighlight`, `Veil`
- **Forms & feedback**: `Form`, `FormField`, `FormMessage`, `Toast` (+ `ToastProvider` & `useToast`), `Modal`, `Wizard`
- **Navigation & menus**: `BackLink`, `Breadcrumbs`, `Dropdown`, `SearchableDropdown`, `SearchBar`, `Pagination`, `PreferencesPopover`, `UserProfilePopover`
- **Display**: `Card`, `ListItem`, `FilterBuilder`, `ActivityLog`
- **Action tool buttons**: `NewTool`, `EditTool`, `DeleteTool`, `MergeTool`, `CommitTool`, `LocalSaveTool`, `CancelTool`
- **Writing & diffs**: `TextEditor`, `TextEditorToolbar`, `SlateRenderer`, `slateUtils.tsx`, `slate-editor.css`, `ChapterReader`, `DiffRenderer`, `DiffAccordion`

#### `components/common/`
- **App chrome**: `TopBar`, `Sidebar`, `ControlPanel` (window min/max/close), `Footer`
- **Workspaces & projects**: `WorkspaceSwitcher`, `CreateWorkspacePopover`, `DeleteWorkspaceButton`, `ProjectList`, `CreateProjectWizard`
- **Chapters, branches & stream**: `ChapterList`, `ChapterReadView`, `ChapterWriteView`, `CreateChapterWizard`, `MergeWizard`, `Stream`, `ToolKit`
- **Sticky notes**: `StickyNotesBoard` (workspace-scoped pinboard rendered in the open margins around `<Page variant="compact">`)
- **Misc / older widgets**: `ArtistOfTheDay`, `Contributions`, `Explore`, `Activity.jsx`

---

## 7. Pages & What Each One Owns

Pages live in `src/renderer/src/pages/` and act as thin coordinators connecting contexts, wizards, breadcrumbs, and API actions:

- **`Welcome.tsx` (`/`)** — Owns the startup screen. Calls `window.api.startUp()`, listens for `onboarding:select-user` and `onboarding:select-workspace` IPC prompts when multiple records exist, displays the setup progress indicator, refreshes `AuthContext` and `WorkspaceContext`, maximizes the window, and navigates to `/dashboard`.
- **`Dashboard.tsx` (`/dashboard`)** — The home screen after setup. Greets the active user (`user?.name`), provides a search bar, renders **all** projects belonging to the active workspace via `ProjectList` (with bulk-delete confirmation modal), and lets users launch `CreateProjectWizard`.
- **`ProjectLayout.tsx` (layout wrapper for `/project/:projectId/*`)** — Does not render visible chrome of its own; it reads `:projectId` from the URL and wraps child routes (`Project`, `Chapter`, `CommitDiff`) in `<ProjectProvider projectId={projectId}>` so switching between a project, its chapters, and its diffs shares the same loaded state without losing the active branch.
- **`Project.tsx` (`/project/:projectId`)** — Displays the project header (truncated title and description with hover tooltips), the info popover (owner, created/updated dates), the Stream history popover, the branch toolbar (compact branch dropdown, `New branch` button, merge button, edit/delete `ToolKit`, `New Chapter` button), chapter search, `ChapterList`, and modals/wizards (`CreateChapterWizard`, `MergeWizard`, edit project modal, new branch modal, bulk-delete confirm). Sets breadcrumbs to `Dashboard / <project.name>`.
- **`Chapter.tsx` (`/project/:projectId/chapter/:chapterId`)** — Handles both reading (`?mode=read`) and writing (`?mode=write`). Fetches chapter content for the active branch, supports local draft caching in `localStorage` (`renaissance:chapter:<projectId>:<chapterId>`), previous/next chapter navigation, chapter renaming, deletion, and saving to the stream with an optional message. Sets breadcrumbs to `Dashboard / <project.name> / <chapterName>`.
- **`CommitDiff.tsx` (`/project/:projectId/diff/:hash`)** — Fetches the structured stream diff (`projectsClient.getCommitDiff`) and chapter names for the active branch, then renders expandable per-file diffs via `DiffAccordion` / `DiffRenderer`. Sets breadcrumbs to `Dashboard / <project.name> / <message or "Stream Diff">`.

---

## 8. React Contexts & Where Each One Is Used

We keep state management simple using standard React Context (no Redux or Zustand). Each context has a clear, narrow responsibility:

| Context | Scope / Mounted In | What It Holds | Specifically Used In |
| --- | --- | --- | --- |
| **`AuthContext`** (`useAuth`) | Global (`main.tsx`) | `authenticated`, `user`, `email`, `checkAuth`, `setAuthenticatedUser`, `setUser`, `logout` | Loaded from `window.api.loadUserProfile()` on mount; refreshed by `Welcome` after startup; read by `Dashboard` (greeting), `TopBar` (profile icon/popover), `WorkspaceContext` (`user?.id`), `StickyNotesBoard` (`user?.id`); updated by `UserProfilePopover` after inline display-name rename. |
| **`WorkspaceContext`** (`useWorkspace`) | Global (`main.tsx`) | `workspaces`, `currentWorkspace`, `workspacePath`, `projects`, `totalProjects`, loading/error states, plus `refreshWorkspaces`, `createWorkspace`, `deleteWorkspace`, `refreshProjects`, `deleteProjects` | Set by `Welcome` on startup; read/mutated by `WorkspaceSwitcher`, `CreateWorkspacePopover`, `DeleteWorkspaceButton`, `Dashboard` (`projects` list & bulk delete), `CreateProjectWizard` (`currentWorkspace.id` & `refreshProjects`), `Project` (`refreshProjects` after edit), `ProjectContext` (`deleteProjects`), and `StickyNotesBoard` (`currentWorkspace.id`). Automatically refreshes `projects` whenever `currentWorkspace.id` changes. |
| **`PreferencesContext`** (`usePreferences`) | Global (`main.tsx`) | `contentAlignment` (`left \| center \| right`), `theme`, `focusMode`, `hideNotes` and their setters | Updated by `PreferencesPopover` (in `TopBar`); read by `Page` (shifts page alignment), `StickyNotesBoard` (moves notes to the free margin, dims notes in focus mode, or hides them completely). *(Currently in-memory state only — resets on app restart.)* |
| **`ToastContext`** (`useToast`) | Global (`main.tsx`) | `showToast`, memoized `toast.{ info, alert, error }` helpers, active toast queue (max ~5 visible) | Used across the app for success/validation/error notifications: `Welcome`, `TopBar` (Feedback error), `Dashboard`, `Project`, `Chapter`, `CommitDiff`, `StickyNotesBoard`, `CreateProjectWizard`, `CreateChapterWizard`, `MergeWizard`, `DeleteWorkspaceButton`, `WorkspaceSwitcher`, `UserProfilePopover`, and `ProjectContext`. |
| **`BreadcrumbContext`** (`useBreadcrumb`) | App shell (`App.tsx`) | `breadcrumbs` array (`{ label, path?, onClick? }[]`) and `setBreadcrumbs` | Read by `TopBar` to render `<Breadcrumbs />`; set by `App.tsx` (`/dashboard` and clearing non-project routes), `Project`, `Chapter`, and `CommitDiff`. |
| **`ProjectContext`** (`useProject`) | Route-scoped (`ProjectLayout.tsx`) | Active `project`, `chapters`, `history`, `branches`, `currentBranch`, loading flags, fetch/refresh actions, chapter prev/next helpers, and branch/chapter/project mutations | Shared across `Project`, `Chapter` (prev/next nav, delete, active branch), `CommitDiff` (active branch, project name for breadcrumb), and `MergeWizard` (chapter names for diff titles). |

---

## 9. Notable Frontend Patterns & Gotchas

- **Toasts render in the browser top layer** — `StickyNotesBoard`'s composer uses native HTML `popover="auto"`, which always paints above normal `z-index` stacking contexts (even `z-[100]`). To ensure validation and error toasts stay visible over both modals (`z-50` portal) and open native popovers, `ToastProvider` renders its container with `popover="manual"` and calls `showPopover()` whenever toasts are active.
- **Consistent truncation with hover tooltips** — All user-entered text (project names/descriptions, chapter names, branch names, workspace names, user display name, breadcrumbs, wizard summaries) is truncated using the shared `truncateText()` helper and `DISPLAY_LIMITS` in `utils/truncate.ts`. Whenever a string is truncated with `...`, the element receives a `title` attribute with the full text on hover.
- **Sticky notes store no `tilt` in the database** — `StickyNotesBoard` persists `title`, `content`, `color`, `user_id`, `workspace_id`, and timestamps in SQLite, while computing each card's slight rotation deterministically on the client by hashing `note.id`. That keeps cards stable across reloads and deletions without polluting the schema with layout trivia.
- **`currentBranchRef` prevents cascading refetches** — In `ProjectContext.tsx`, callbacks like `fetchChapters` and `fetchHistory` read the active branch from a ref (`currentBranchRef`) instead of listing `currentBranch` in their `useCallback` dependency arrays. That avoids recreating callbacks and triggering double fetches during branch switches.
- **Keep `user.json` in sync with `UserSchema`** — Whenever `UserProfilePopover` renames the user via `PATCH /api/v1/user`, it also saves the updated object (`id`, `displayName`, `createdAt`, `updatedAt`) to `~/renaissance/user.json` via `window.api.saveUserProfile` so the server's `resolveCurrentUser()` stays in sync across restarts.
- **Feedback button redirect cue** — Because `shell.openExternal` resolves as soon as the OS accepts the link, `TopBar` swaps the Feedback button label to a spinning `FiLoader` icon for 20 seconds on success (cleaning up the timer on unmount) and shows a toast only if launching fails.
- **Editing chapters caches drafts locally** — `Chapter.tsx` writes in-progress Slate JSON to `localStorage` under `renaissance:chapter:<projectId>:<chapterId>` so accidental navigation doesn't lose text. Saving to the stream or clicking Cancel clears the draft.
- **Rich-text rendering & reading** — Both `TextEditor` (write mode) and `SlateRenderer` (read mode) share `renderElement` and `renderLeaf` from `components/ui/slateUtils.tsx`, guaranteeing that what you write looks identical when you switch to read mode. List icons in `TextEditorToolbar` use `LuListOrdered` and `LuList`.
- **Stream terminology** — Across the UI, history entries and diffs consistently use the word **Stream** (e.g., `Stream Diff`, `Stream Message (Optional)`, `Save to Stream`).

---

## 10. Build & Tooling

From `apps/client/package.json`:

- **Development**: `pnpm --filter @renaissance/client dev` (`ELECTRON_DISABLE_SANDBOX=1 electron-vite dev`)
- **Typecheck (main + preload)**: `pnpm --filter @renaissance/client typecheck:node` (`tsconfig.node.json`)
- **Typecheck (renderer)**: `pnpm --filter @renaissance/client typecheck:web` (`tsconfig.web.json`)
- **Full build**: `pnpm --filter @renaissance/client build` (runs both typechecks, then `electron-vite build`)
- **Packaging**: `build:unpack`, `build:win`, `build:mac`, `build:linux` via `electron-builder` (see [packaging.md](packaging.md))

---

## 11. Related Documentation

- [Local Server Design](local-server-design.md)
- [Local Database Architecture](database.md)
- [User Onboarding](user-onboarding.md)
- [API Documentation](../api/README.md)
- [Packaging](packaging.md)
