# Production Logging

## Index

1. [Overview & Why We Chose Zero-Dependency Logging](#1-overview--why-we-chose-zero-dependency-logging)
2. [Where Log Files Live](#2-where-log-files-live)
3. [How Each Process Is Logged](#3-how-each-process-is-logged)
   - [Main Process (`main.log`)](#31-main-process-mainlog)
   - [Local Fastify Server (`server.log`)](#32-local-fastify-server-serverlog)
   - [Renderer Process (`renderer.log`)](#33-renderer-process-rendererlog)
4. [Log Rotation & Disk Bounds](#4-log-rotation--disk-bounds)
5. [Development vs. Production Behavior](#5-development-vs-production-behavior)
6. [How to Read & Debug the Logs](#6-how-to-read--debug-the-logs)
7. [Implementation File Map](#7-implementation-file-map)
8. [Related Documentation](#8-related-documentation)

---

## 1. Overview & Why We Chose Zero-Dependency Logging

In development, you launch Renaissance from a terminal (`pnpm --filter client dev`), so every `console.log`, Fastify request log, and startup error scrolls right in front of you.

In **production**, however, users launch the packaged desktop app from a desktop icon or app menu — there is no terminal attached, and DevTools is turned off. Without file logging, any startup crash, Git failure, or React error silently disappears into the void.

We intentionally went with a **zero-dependency Node.js file logger** (`apps/client/src/main/logger.ts`) rather than adding a logging framework or Pino transport plugins. The reason is packaging simplicity: `apps/server` is bundled into a single standalone `bundle/index.cjs` file by `esbuild` with no `node_modules` directory shipped. Libraries that rely on worker threads or dynamic transport modules (like `pino-pretty` or `pino-roll`) often break in bundled Electron builds. Plain `node:fs` streams and file descriptors work reliably everywhere across Linux, Windows, and macOS.

---

## 2. Where Log Files Live

All production logs live in one predictable folder inside Electron's `userData` directory:

```text
<app.getPath('userData')>/renaissance/logs/
├── main.log       # Electron main process, startup reconciliation, uncaught errors
├── main.log.old   # Previous backup (created when main.log exceeds 5 MB)
├── server.log     # Local Fastify server stdout & stderr (Pino JSON + console output)
├── server.log.old # Previous backup (created when server.log exceeds 5 MB)
├── renderer.log   # Renderer warnings, errors, and unexpected crashes
└── renderer.log.old
```

On typical desktop OSes, that resolves to:
- **Linux**: `~/.config/@renaissance/client/renaissance/logs/`
- **Windows**: `%APPDATA%\@renaissance\client\renaissance\logs\`
- **macOS**: `~/Library/Application Support/@renaissance/client/renaissance/logs/`

The path constant is exported as `RENAISSANCE_LOGS_PATH` from [config.ts](../../apps/client/src/main/config.ts).

---

## 3. How Each Process Is Logged

Because Renaissance runs three separate processes (`main`, `server`, and `renderer`), each one gets its own clean file so noisy HTTP logs never drown out startup errors or UI crashes.

### 3.1 Main Process (`main.log`)

When `app.isPackaged` is `true`, [index.ts](../../apps/client/src/main/index.ts) immediately calls `initProductionLogging(RENAISSANCE_LOGS_PATH)` before creating windows or registering IPC handlers.

What it captures:
- All calls to `console.log`, `console.info`, `console.warn`, and `console.error` are formatted as timestamped lines (`[<ISO-8601>] [<LEVEL>] <message>`) via Node's `util.format()` (so `Error` stack traces and objects print cleanly) and appended to `main.log` while still forwarding to the original console.
- `process.on('uncaughtException')` — recorded as `[FATAL]`.
- `process.on('unhandledRejection')` — recorded as `[ERROR]`.
- A session header line on every launch (`--- Renaissance main started (pid <pid>) ---`) so you can easily tell where each run begins.

When the app quits (`app.on('before-quit')`), the write streams are closed cleanly via `prodLogger.close()`.

### 3.2 Local Fastify Server (`server.log`)

Instead of trying to configure file-writing transports inside the bundled server itself, the **parent process redirects the child process's stdout and stderr straight into `server.log`** at spawn time in [startup.ts](../../apps/client/src/main/startup.ts).

When launching the packaged `bundle/index.cjs`:
1. `openServerLogFd(RENAISSANCE_LOGS_PATH)` creates the `logs/` directory if needed, rotates `server.log` if it exceeds 5 MB, opens it in append mode (`'a'`), and writes a session marker (`--- Spawning packaged local server ---`).
2. `spawn(...)` passes `stdio: ['ignore', serverLogFd, serverLogFd]`, so *both* `stdout` (Fastify's structured Pino JSON logs) and `stderr` (fatal crashes, syntax/env errors before Fastify even initializes) land in `server.log`.
3. Immediately after `spawn()`, the main process closes its own copy of `serverLogFd`. The child server keeps writing through its inherited descriptor without leaking file descriptors in Electron's main process.
4. `LOG_LEVEL: 'info'` is passed in the spawned server's environment, and [app.ts](../../apps/server/src/app.ts) reads `process.env.LOG_LEVEL || 'debug'`. That keeps production logs informative without flooding `server.log` with verbose debug output.

Why stdout/stderr redirection is so reliable: even if the server crashes on line 1 (for example, a missing env var or SQLite initialization error), the full stack trace is still captured in `server.log`.

### 3.3 Renderer Process (`renderer.log`)

Rather than exposing a new IPC method on `window.api`, the main process listens directly to Electron's built-in `webContents` events when `prodLogger` is active:

- **`console-message`** — Captures `warning` and `error` messages logged inside the React app, including the source file and line number (`details.sourceId`, `details.lineNumber`). Ordinary `console.log` noise is intentionally skipped to keep `renderer.log` focused on real problems.
- **`render-process-gone`** — Logs a `[FATAL]` entry with the exit reason and exit code if the Chromium renderer crashes or is killed by the OS.

---

## 4. Log Rotation & Disk Bounds

Each log file is checked once at startup (or right before spawning the server) by `rotateLogIfNeeded(filePath)` in [logger.ts](../../apps/client/src/main/logger.ts):

- **Threshold**: `5 MB` (`5 * 1024 * 1024` bytes).
- **Behavior**: If the file is at or above 5 MB, any existing `<name>.log.old` is deleted and the current `<name>.log` is renamed to `<name>.log.old`. Then a fresh `<name>.log` is opened.
- **Worst-case disk usage**: ~10 MB per process (~30 MB total across `main`, `server`, and `renderer`).
- **Safety**: Rotation errors are caught and written to `stderr` instead of crashing app startup.

---

## 5. Development vs. Production Behavior

| Aspect | Development (`!app.isPackaged`) | Production (`app.isPackaged`) |
| --- | --- | --- |
| Main process logs | Printed to terminal only | Appended to `main.log` (and still forwarded to console) |
| Server process logs | `stdio: 'inherit'` in terminal | Redirected to `server.log` |
| Server `LOG_LEVEL` | `debug` (default) | `info` (set by `startup.ts`) |
| Renderer warnings/errors | Visible in DevTools console | Forwarded to `renderer.log` via `webContents` events |
| DevTools | Opened automatically | Disabled |

---

## 6. How to Read & Debug the Logs

- **`main.log` and `renderer.log`** are plain timestamped text:
  ```text
  [2026-12-29T11:15:02.412Z] [INFO] --- Renaissance main started (pid 18422) ---
  [2026-12-29T11:15:02.890Z] [INFO] Beginning startup...
  [2026-12-29T11:15:04.103Z] [ERROR] Failed to create branch ...
  ```
- **`server.log`** contains Fastify's structured **Pino JSON lines** (one JSON object per line) alongside any plain-text `console.error` output:
  ```json
  {"level":30,"time":1798542426548,"pid":65213,"reqId":"req-4y","res":{"statusCode":500},"msg":"request completed"}
  ```
  - Quick Pino level reference: `20` = debug, `30` = info, `40` = warn, `50` = error, `60` = fatal.
  - Because `server.log` is newline-delimited JSON, you can inspect or filter it easily with `jq`, `grep '"level":50' server.log`, or VS Code search.

---

## 7. Implementation File Map

| File | Responsibility |
| --- | --- |
| [apps/client/src/main/config.ts](../../apps/client/src/main/config.ts) | Exports `RENAISSANCE_LOGS_PATH` |
| [apps/client/src/main/logger.ts](../../apps/client/src/main/logger.ts) | Rotation helper, `initProductionLogging()`, `openServerLogFd()` |
| [apps/client/src/main/index.ts](../../apps/client/src/main/index.ts) | Boots `prodLogger` in packaged mode, listens to `console-message` & `render-process-gone`, closes on `before-quit` |
| [apps/client/src/main/startup.ts](../../apps/client/src/main/startup.ts) | Redirects packaged server stdout/stderr to `server.log` and sets `LOG_LEVEL=info` |
| [apps/server/src/app.ts](../../apps/server/src/app.ts) | Reads `process.env.LOG_LEVEL || "debug"` for Fastify's logger |

---

## 8. Related Documentation

- [User Onboarding & Startup](user-onboarding.md)
- [Frontend Design](frontend-design.md)
- [Local Server Design](local-server-design.md)
- [Packaging](packaging.md)
