# Server Design Document

## Overview

The Renaissance server is a local Node.js backend service built with Fastify that serves the Renaissance Desktop client. It provides a RESTful API for managing projects, chapters, branches, and version control operations using Git as the underlying version control system.

## Architecture

### Technology Stack

- **Framework**: Fastify 5.8.5 - High-performance web framework
- **Language**: TypeScript 6.0.3
- **Database**: SQLite (node:sqlite) with WAL mode for local indexing
- **Validation**: Zod 4.4.3 with fastify-type-provider-zod
- **Version Control**: Git (via shell commands)
- **Documentation**: Swagger/OpenAPI (optional, disabled in production)

### Application Structure

```
apps/server/
├── src/
│   ├── index.ts              # Entry point - starts server on configured port
│   ├── app.ts                # Fastify app builder - registers plugins and routes
│   ├── config.ts             # Configuration flags (Swagger toggle)
│   ├── plugins/              # Fastify plugins
│   │   ├── config.ts         # App paths and environment configuration
│   │   ├── services.ts       # Service registration (IndexService, VandcService, RepositoryService)
│   │   └── sqlite-plugin.ts  # SQLite database initialization
│   ├── routes/               # API route handlers
│   │   ├── router.ts         # Main router aggregation
│   │   ├── health.ts         # Health check endpoint
│   │   ├── global/           # Global (non-user-specific) routes
│   │   └── user/             # User-specific routes
│   │       ├── auth-router.ts
│   │       └── data/         # Data management routes
│   │           ├── project-router.ts
│   │           ├── chapter-router.ts
│   │           └── repo/     # Repository operations
│   ├── services/             # Business logic services
│   │   ├── index-service.ts  # Database operations (CRUD for projects, chapters, branches)
│   │   ├── dataService.ts    # Search, filter, sort, pagination utilities
│   │   ├── vandc/            # Version control service
│   │   │   ├── vandc-service.ts  # Interface definition
│   │   │   └── providers/
│   │   │       └── git.ts   # Git provider implementation
│   │   └── repository/      # Remote repository service
│   │       ├── repository-service.ts  # Interface definition
│   │       └── providers/
│   │           └── github.ts # GitHub provider implementation
│   ├── db/                   # Database migrations
│   │   ├── migrationRunner.ts
│   │   └── migrations/
│   │       ├── 001_create_table_users.sql
│   │       ├── 002_create_table_workspaces.sql
│   │       ├── 003_create_table_projects.sql
│   │       ├── 004_create_table_branches.sql
│   │       └── 005_create_table_chapters.sql
│   ├── utils/
│   │   └── userProfile.ts    # User profile utilities
│   └── types/
│       └── fastify.d.ts      # TypeScript type definitions
├── package.json
└── tsconfig.json
```

## Core Components

### 1. Application Bootstrap (`index.ts`, `app.ts`)

The server starts by:
1. Building the Fastify application with plugins
2. Listening on a port configured via `PORT` environment variable
3. Running on `127.0.0.1` (localhost only)

Key features:
- Debug-level logging
- Optional Swagger documentation (`/docs` endpoint)
- CORS enabled for all origins
- Zod type provider for request/response validation
- Manual migration trigger (`/migrate` endpoint)

### 2. Configuration Plugin (`plugins/config.ts`)

Registers application paths and environment variables:
- `userDataPath`: OS-specific data directory for Renaissance
- `workspacePath`: Temporary workspace directory (from env)
- `userProfilePath`: User profile file path (from env)
- `remoteUrl`: GitHub repository URL for CGS
- `remotePath`: Relative path for remote repository
- Various runtime paths (install, git, sqlite)

### 3. SQLite Plugin (`plugins/sqlite-plugin.ts`)

Initializes SQLite database:
- Database location: OS data directory (`renaissance.db`)
- WAL (Write-Ahead Logging) mode for better concurrency
- Foreign keys enabled
- Automatic cleanup on application close

### 4. Services Plugin (`plugins/services.ts`)

Registers core services:
- **IndexService**: Manages database operations for projects, chapters, branches
- **VandcService**: Version control operations (Git provider)
- **RepositoryService**: Remote repository operations (GitHub provider)

## Database Schema

### Tables

#### `users`
```sql
CREATE TABLE users (
    id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    created_at TEXT NOT NULL
);
```

#### `workspaces`
```sql
CREATE TABLE workspaces (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

#### `projects`
```sql
CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);
```

**Note**: The actual implementation extends this schema with additional columns:
- `is_private`: Integer flag (0/1)
- `path`: File system path to project
- `owner_id`: User ID of project owner
- `owner_data`: JSON string with owner details
- `default_branch`: Branch ID of default branch

#### `branches`
```sql
CREATE TABLE branches (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    UNIQUE (project_id, name)
);
```

**Note**: Implementation uses `branch_name` column instead of `name`, and includes `updated_at`.

#### `chapters`
```sql
CREATE TABLE chapters (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);
```

**Note**: Implementation includes `updated_at` column.

### Relationships

- User → Workspaces (1:N)
- Workspace → Projects (1:N)
- Project → Branches (1:N)
- Project → Chapters (1:N)
- Project → Contributors (N:M via `project_contributors` table)

## Services

### IndexService

Handles all database CRUD operations:

**Project Operations:**
- `createProject()`: Creates project with optional default branch
- `getProjectById()`: Retrieves single project with contributors
- `getAllProjects()`: Search projects with filters (owner, contributors, privacy)
- `updateProject()`: Update name, description, privacy
- `updateProjectDefaultBranch()`: Set default branch
- `deleteProject()`: Delete project (cascades to branches, chapters)
- `addContributor()` / `removeContributor()`: Manage project collaborators

**Chapter Operations:**
- `createChapter()`: Create chapter record
- `getChapterById()`: Retrieve chapter by ID
- `getChaptersByProjectId()`: Get all chapters for a project
- `updateChapter()`: Update chapter name
- `deleteChapter()`: Delete chapter

**Branch Operations:**
- `createBranch()`: Create branch record
- `getBranchById()`: Retrieve branch by ID
- `getBranchesByProjectId()`: Get all branches for a project
- `getBranchByName()`: Find branch by name within project
- `deleteBranch()`: Delete branch

### DataService

Provides search, filtering, sorting, and pagination utilities:

**Methods:**
- `applyFilters()`: Apply filter conditions (eq, neq, contains, startsWith, endsWith, gt, lt, gte, lte, in, notIn, exists, between)
- `applySorting()`: Sort by field with ascending/descending order
- `applyPagination()`: Paginate results with limit/offset
- `applyFieldSelection()`: Select specific fields from results
- `processSearch()`: Orchestrates filter → sort → paginate → field selection

### VandcService (Interface)

Version control operations implemented by Git provider:

**Core Operations:**
- `init()`: Initialize Git repository
- `scopedSaved()`: Stage and commit changes for a specific file
- `globalSaved()`: Commit changes at repository level

**File System Operations:**
- `createFolder()`: Create directory
- `createFile()`: Create file with content
- `deleteFile()`: Delete file
- `deleteFolder()`: Delete directory

**History Operations:**
- `getScopedHistory()`: Get commit history with limit
- `getCommitDiff()`: Get diff for a specific commit and file

**Branch Operations:**
- `createBranch()`: Create new branch
- `changeBranch()`: Switch to branch
- `deleteBranch()`: Delete branch
- `getChangedFilesBetweenBranches()`: List changed files between branches
- `getFilesDiff()`: Get diffs for specific files between branches
- `mergeBranches()`: Merge one branch into another

**Utility:**
- `getFileNames()`: List files in directory

### RepositoryService (Interface)

Remote repository operations (currently GitHub provider):

**Methods:**
- `init()`: Initialize remote repository connection
- `scopedPush()`: Push changes for a specific scope/file
- `globalPush()`: Push all changes to remote

## API Routes

### Base URL: `/api/v1`

### Health Check
- `GET /health` - Health status
- `GET /api/v1/health` - Health status (router version)
- `POST /migrate` - Run database migrations

### Global Routes (`/api/v1/global`)

**Project Data (`/api/v1/global/data/project`):**
- (Refer to `global/project-router.ts` for specific endpoints)

### User Routes (`/api/v1/user`)

**Authentication (`/api/v1/user/auth`):**
- (Refer to `auth-router.ts` for specific endpoints)

**Project Data (`/api/v1/user/data/project`):**

- `POST /search` - Search all projects with filters, sorting, pagination
- `POST /search/mine` - Search user's projects (owned or contributed)
- `POST /new` - Create new project with default "main" branch
- `POST /update` - Update project details (name, description, privacy)
- `POST /history` - Get Git commit history for a project (branch-aware)
- `POST /delete` - Delete project and all associated branches/files
- `POST /diff` - Get commit diff for a specific file
- `POST /branches` - List all branches for a project
- `POST /branch/delete` - Delete a branch (prevents default branch deletion)
- `POST /branch/new` - Create new branch for a project
- `POST /branches/diff` - Get changed files and diffs between two branches
- `POST /branches/merge` - Merge one branch into another

**Chapter Data (`/api/v1/user/data/chapter`):**

- `POST /search` - Search chapters within a project (branch-aware)
- `POST /get` - Get chapter content by ID (branch-aware)
- `POST /new` - Create new chapter with initial content (branch-aware)
- `POST /update` - Update chapter name
- `POST /save` - Save chapter content with commit message (branch-aware)
- `POST /delete` - Delete chapter (removes DB record and file)
- `POST /bulk-delete` - Delete multiple chapters

**Repository Operations (`/api/v1/user/data/repo`):**

**Local (`/api/v1/user/data/repo/local`):**
- `POST /init` - Initialize local Git repository

**Remote (`/api/v1/user/data/repo/remote`):**
- (Refer to `remote-router.ts` for specific endpoints)

## Key Design Patterns

### 1. Plugin Architecture

Fastify plugins are used to encapsulate:
- Database initialization (sqlite-plugin)
- Service registration (services-plugin)
- Configuration (config-plugin)

This allows for clean separation of concerns and easy testing.

### 2. Service Layer Pattern

Business logic is abstracted into services:
- Routes handle HTTP concerns (validation, response formatting)
- Services handle business logic and data access
- This enables service reuse across multiple routes

### 3. Interface-Based Design

Services are defined as interfaces (VandcService, RepositoryService) with provider implementations:
- Allows swapping implementations (e.g., Git → Mercurial)
- Enables easier testing with mock providers
- Currently implements Git provider for VandcService and GitHub provider for RepositoryService

### 4. Branch-Aware Operations

Most data operations accept optional `branchId` or `branch` parameters:
- If provided, switches Git branch before operation
- Enables working with different versions/branches of content
- Critical for collaborative editing features

### 5. Project Creation Flow

Creating a project involves multiple coordinated steps:
1. Create project folder in workspace
2. Initialize Git repository
3. Create initial commit (README.md)
4. Create project record in database
5. Create default "main" branch record
6. Create actual Git branch (named by branch ID)
7. Switch to new branch
8. Update project with default branch reference

This ensures Git and database state remain consistent.

### 6. Error Handling

All routes use try-catch blocks with:
- Specific error codes from shared `Errors` object
- Consistent response format via `sendError()` / `sendSuccess()`
- Graceful degradation (e.g., file deletion failures don't prevent DB updates)

### 7. CAR (Common API Response)

All responses follow a standard format with `sendSuccess()` and `sendError()` helpers:
- Success: `{ success: true, data: {...} }`
- Error: `{ success: false, error: { code, message } }`

## Data Flow

### Project Creation Flow

```
Client → POST /api/v1/user/data/project/new
  ↓
Create folder in workspace
  ↓
Initialize Git repository
  ↓
Create initial commit (README.md)
  ↓
Create project record in DB
  ↓
Create branch record ("main")
  ↓
Create Git branch (by branch ID)
  ↓
Switch to branch
  ↓
Update project with default branch
  ↓
Return project ID to client
```

### Chapter Save Flow

```
Client → POST /api/v1/user/data/chapter/save
  ↓
Switch to specified branch (if branchId provided)
  ↓
Stage file changes
  ↓
Commit with message
  ↓
Return success
```

### Branch Merge Flow

```
Client → POST /api/v1/user/data/project/branches/merge
  ↓
Perform Git merge
  ↓
Commit merge result
  ↓
Return success
```

## Configuration

### Environment Variables

Required:
- `PORT`: Server port number
- `USER_RENAISSANCE_TMP_WS_DIR_PATH`: Workspace directory path
- `USER_RENAISSANCE_PROFILE_PATH`: User profile file path
- `RENAISSANCE_INSTALL_PATH`: Installation directory
- `RENAISSANCE_RUNTIME_PATH`: Runtime directory
- `RENAISSANCE_GIT_PATH`: Git executable path (optional, defaults to "git")
- `RENAISSANCE_SQLITE_PATH`: SQLite path (optional)

### Build Options

- Development: `npm run dev` - Uses tsx watch mode
- Type check: `npm run build` - TypeScript compilation check
- Production bundle: `npm run build:bundle` - Creates bundled executable with esbuild

## Security Considerations

### Current Implementation
- CORS enabled for all origins (appropriate for local desktop app)
- No authentication middleware present (relies on Electron security)
- File operations limited to configured workspace path
- No input sanitization beyond Zod validation

### Recommendations
- Add authentication middleware for user-specific routes
- Validate file paths to prevent directory traversal
- Implement rate limiting for API endpoints
- Add request logging for audit trail
- Consider adding HTTPS support if deployed remotely

## Deployment

### Local Desktop Application
The server is designed to run locally on the user's machine:
- Starts on dynamic port configured by Electron
- Binds to `127.0.0.1` only (localhost)
- Persists data in OS-specific data directory
- No external dependencies on cloud services

### Remote Deployment Considerations
From `remote-service/architecture.md`:
- Originally designed for Render deployment with ephemeral storage
- Manual cleanup of CGS-local on shutdown
- Potential race conditions with multiple instances
- Mutex-based approach using PostgreSQL considered for queue management
- Currently not needed as the service is local-only

## Future Enhancements

### Planned Features
1. **Authentication**: Add proper auth middleware for user routes
2. **Remote Synchronization**: Implement RepositoryService operations for GitHub backup
3. **Job Queue**: Consider BullMQ + Redis for async operations if scaling needed
4. **WebSockets**: Add real-time notifications for collaborative editing
5. **Search Optimization**: Add full-text search capabilities to chapters
6. **Atomic Operations**: Improve branch switching with transactional file operations
7. **Conflict Resolution**: Implement merge conflict detection and resolution UI hooks

### Performance Optimizations
1. Database indexing on frequently queried fields
2. Caching layer for Git operations
3. Lazy loading of chapter content
4. Streaming responses for large files
5. Connection pooling if moving to PostgreSQL

## Related Documentation

- [Database Schema Design](./database/local-schema-design.md)
- [Remote Service Architecture](./remote-service/architecture.md)
- [Abbreviations](./abbreviations.md)
- [Data Ownership Boundary](./data-ownership-boundary.md)
- [API Documentation](./api/README.md)
