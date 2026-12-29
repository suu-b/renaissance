import fs from 'node:fs';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import os from 'node:os';

import extract from 'extract-zip';
import { BrowserWindow, ipcMain } from 'electron';
import { RENAISSANCE_LOGS_PATH } from './config';
import { openServerLogFd } from './logger';

// TODOS:
// - windows 64 bit and x64 for linux support

export class Startup {
  private mainWindow: BrowserWindow;

  private installPath: string;
  private runtimePath: string;
  private userPath: string;
  private userProfilePath: string;

  private gitVersion: string;
  private sqliteVersion: string;

  private isPackaged: boolean;

  constructor(
    installPath: string,
    runtimePath: string,
    userPath: string,
    userProfilePath: string,
    gitVersion: string,
    sqliteVersion: string,
    isPackaged: boolean,
    mainWindow: BrowserWindow
  ) {
    this.installPath = installPath;
    this.runtimePath = runtimePath;
    this.userPath = userPath;
    this.userProfilePath = userProfilePath;
    this.gitVersion = gitVersion;
    this.sqliteVersion = sqliteVersion;
    this.isPackaged = isPackaged;
    this.mainWindow = mainWindow;
  }

  async main(): Promise<{
    user: { id: string; name?: string };
    workspace: { id: string; name: string; path: string };
    serverPort: number;
  }> {
    try {
      console.log('Beginning startup...');
      console.log('Beginning Application-level initialization...');

      console.log('Ensuring install and runtime directory...');
      this.ensureInstallAndRuntimePaths();

      console.log('Ensuring Sqlite...');
      const sqlitePath: string = await this.ensureSqlite();

      console.log('Ensuring Git...');
      const gitPath: string = await this.ensureGit();

      console.log('Ensuring Backend runs...');
      const serverPort: number = await this.ensureBackendRuns({ gitPath, sqlitePath });

      console.log('Ensuring Base Tables...');
      await this.ensureBaseTables(serverPort);

      console.log('Ensuring user entry...');
      const user = await this.ensureUserEntry(serverPort);

      console.log('Beginning User-level initialization...');
      console.log('Ensuring Workspaces...');
      const workspace = await this.ensureWorkspace(serverPort, user.id);
      console.log(`Workspace ready: ${workspace.name} (${workspace.id})`);

      console.log('Ensuring Git Initialized in Workspace...');
      // await this.ensureGitInitialized(gitPath, workspace.path);
      console.log('Startup completed successfully!');

      return {
        user,
        workspace: {
          id: workspace.id,
          name: workspace.name,
          path: workspace.path
        },
        serverPort
      };
    } catch (error) {
      console.error('Failed to do the startup:', error);
      throw error;
    }
  }

  private ensureInstallAndRuntimePaths() {
    this.ensureDirectory(this.installPath);
    this.ensureDirectory(this.runtimePath);
  }

  private ensureDirectory(path: string) {
    if (fs.existsSync(path)) {
      if (!fs.statSync(path).isDirectory()) {
        throw new Error(`Path exists but is not a directory: ${path}`);
      }
      console.log('Already exists:', path);
      return;
    }
    fs.mkdirSync(path, { recursive: true });
    console.log('Created. Was missing:', path);
  }

  private async ensureSqlite(): Promise<string> {
    const execAsync = promisify(execFile);
    const isWindows = process.platform === 'win32';
    const sqliteDir = path.join(this.runtimePath, 'sqlite');
    const sqlitePath = path.join(sqliteDir, isWindows ? 'sqlite3.exe' : 'sqlite3');

    try {
      const { stdout } = await execAsync(sqlitePath, ['--version'], { timeout: 5000 });
      const currentVersion = stdout.trim().split(/\s+/)[0];
      if (currentVersion === this.sqliteVersion) {
        console.log('SQLite already installed:', currentVersion);
        return sqlitePath;
      }
      console.warn(`Wrong SQLite version. Expected ${this.sqliteVersion}, found ${currentVersion}`);
    } catch (error) {
      console.warn('SQLite not found or not executable:', error);
    }
    if (fs.existsSync(sqliteDir)) {
      fs.rmSync(sqliteDir, { recursive: true, force: true });
    }
    const [major, minor, patch] = this.sqliteVersion.split('.').map(Number);
    const versionCode = `${major}${minor.toString().padStart(2, '0')}${patch.toString().padStart(2, '0')}00`;
    const url = isWindows
      ? `https://www.sqlite.org/2025/sqlite-tools-win32-x86-${versionCode}.zip`
      : `https://www.sqlite.org/2025/sqlite-tools-linux-x64-${versionCode}.zip`;
    const archivePath = path.join(os.tmpdir(), `Renaissance-sqlite-${this.sqliteVersion}.zip`);
    const stagingDir = path.join(this.runtimePath, '.staging');
    console.log('Downloading SQLite from:', url);
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(60000)
      });
      if (!response.ok) {
        throw new Error(`Failed to download SQLite: ${response.status} ${response.statusText}`);
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      fs.writeFileSync(archivePath, buffer);
      console.log('Downloaded SQLite to:', archivePath);
      console.log('Extracting SQLite to staging:', stagingDir);
      if (fs.existsSync(stagingDir)) {
        fs.rmSync(stagingDir, { recursive: true, force: true });
      }
      fs.mkdirSync(stagingDir, { recursive: true });
      await extract(archivePath, { dir: stagingDir });
      console.log('SQLite extracted to staging successfully');
      console.log('Moving SQLite from staging to:', sqliteDir);

      if (!fs.existsSync(sqliteDir)) {
        fs.mkdirSync(sqliteDir, { recursive: true });
      }

      const binaryName = isWindows ? 'sqlite3.exe' : 'sqlite3';
      let foundBinaryPath: string | null = null;

      // Check root of staging or inside any nested folder (e.g. sqlite-tools-linux-x64-3500400/)
      if (fs.existsSync(path.join(stagingDir, binaryName))) {
        foundBinaryPath = path.join(stagingDir, binaryName);
      } else {
        const entries = fs.readdirSync(stagingDir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isDirectory()) {
            const nestedPath = path.join(stagingDir, entry.name, binaryName);
            if (fs.existsSync(nestedPath)) {
              foundBinaryPath = nestedPath;
              break;
            }
          }
        }
      }

      if (!foundBinaryPath) {
        throw new Error(`Could not find ${binaryName} inside extracted SQLite archive.`);
      }

      fs.copyFileSync(foundBinaryPath, sqlitePath);
      console.log('SQLite moved successfully');
    } catch (error) {
      console.error('SQLite download/extraction failed:', error);
      throw error;
    } finally {
      if (fs.existsSync(archivePath)) {
        fs.rmSync(archivePath, { force: true });
        console.log('Cleaned up archive');
      }
      if (fs.existsSync(stagingDir)) {
        fs.rmSync(stagingDir, { recursive: true, force: true });
        console.log('Cleaned up staging directory');
      }
    }
    if (!fs.existsSync(sqlitePath)) {
      throw new Error(`SQLite executable not found after extraction: ${sqlitePath}`);
    }
    if (!isWindows) {
      fs.chmodSync(sqlitePath, 0o755);
      console.log('Set executable permissions on:', sqlitePath);
    }
    try {
      const { stdout } = await execAsync(sqlitePath, ['--version'], {
        timeout: 5000
      });
      const installedVersion = stdout.trim().split(/\s+/)[0];
      if (installedVersion !== this.sqliteVersion) {
        throw new Error(
          `SQLite version mismatch. Expected ${this.sqliteVersion}, got ${installedVersion}`
        );
      }
      console.log('SQLite successfully installed:', installedVersion);
    } catch (error) {
      console.error('SQLite installation verification failed:', error);
      throw error;
    }
    return sqlitePath;
  }

  private async ensureGit(): Promise<string> {
    const execAsync = promisify(execFile);
    const isWindows = process.platform === 'win32';
    const gitDir = path.join(this.runtimePath, 'git');
    const gitPath = path.join(gitDir, isWindows ? 'cmd/git.exe' : 'bin/git');

    try {
      const { stdout } = await execAsync(gitPath, ['--version'], { timeout: 5000 });
      const currentVersion = stdout.trim().match(/(\d+\.\d+\.\d+)/)?.[1];
      if (currentVersion === this.gitVersion) {
        console.log('Git already installed:', currentVersion);
        return gitPath;
      }
      console.warn(`Wrong Git version. Expected ${this.gitVersion}, found ${currentVersion}`);
    } catch (error) {
      console.warn('Git not found or not executable:', error);
    }

    if (fs.existsSync(gitDir)) {
      fs.rmSync(gitDir, { recursive: true, force: true });
    }

    const url = isWindows
      ? `https://github.com/git-for-windows/git/releases/download/v${this.gitVersion}.windows.1/MinGit-${this.gitVersion}-64-bit.zip`
      : `https://github.com/baulk/git-minimal/releases/download/v${this.gitVersion}/git-minimal-musl-v${this.gitVersion}-linux-amd64.tar.xz`;
    const archivePath = path.join(
      os.tmpdir(),
      `Renaissance-git-${this.gitVersion}.${isWindows ? 'zip' : 'tar.xz'}`
    );
    const stagingDir = path.join(this.runtimePath, '.staging');
    console.log('Downloading Git from:', url);

    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(60000)
      });
      if (!response.ok) {
        throw new Error(`Failed to download Git: ${response.status} ${response.statusText}`);
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      fs.writeFileSync(archivePath, buffer);
      console.log('Downloaded Git to:', archivePath);
      console.log('Extracting Git to staging:', stagingDir);
      if (fs.existsSync(stagingDir)) {
        fs.rmSync(stagingDir, { recursive: true, force: true });
      }
      fs.mkdirSync(stagingDir, { recursive: true });
      if (isWindows) {
        await extract(archivePath, { dir: stagingDir });
      } else {
        await execAsync('tar', ['-xf', archivePath, '-C', stagingDir], {
          timeout: 120000
        });
      }
      console.log('Git extracted to staging successfully');
      console.log('Moving Git from staging to:', gitDir);
      if (isWindows) {
        fs.renameSync(stagingDir, gitDir);
      } else {
        fs.renameSync(
          path.join(stagingDir, `git-minimal-musl-v${this.gitVersion}-linux-amd64`),
          gitDir
        );
      }
      console.log('Git moved successfully');
    } catch (error) {
      console.error('Git download/extraction failed:', error);
      throw error;
    } finally {
      if (fs.existsSync(archivePath)) {
        fs.rmSync(archivePath, { force: true });
        console.log('Cleaned up archive');
      }
      if (fs.existsSync(stagingDir)) {
        fs.rmSync(stagingDir, { recursive: true, force: true });
        console.log('Cleaned up staging directory');
      }
    }

    if (!fs.existsSync(gitPath)) {
      throw new Error(`Git executable not found after extraction: ${gitPath}`);
    }
    if (!isWindows) {
      fs.chmodSync(gitPath, 0o755);
      console.log('Set executable permissions on:', gitPath);
    }

    try {
      const { stdout } = await execAsync(gitPath, ['--version'], { timeout: 5000 });
      const installedVersion = stdout.trim().match(/(\d+\.\d+\.\d+)/)?.[1];
      if (installedVersion !== this.gitVersion) {
        throw new Error(
          `Git version mismatch. Expected ${this.gitVersion}, got ${installedVersion}`
        );
      }
      console.log('Git successfully installed:', installedVersion);
    } catch (error) {
      console.error('Git installation verification failed:', error);
      throw error;
    }
    return gitPath;
  }

  private async ensureBackendRuns(paths: { gitPath: string; sqlitePath: string }) {
    const { default: getPort } = await import('get-port');
    const serverPort = await getPort();

    const backend: ChildProcess = this.runServer(serverPort, paths);
    const retries = 10;
    const waitTill = 500;

    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const response = await fetch(`http://127.0.0.1:${serverPort}/health`, {
          signal: AbortSignal.timeout(1000)
        });

        if (response.ok) {
          console.log('Backend is ready');
          return serverPort;
        }
      } catch {
        // Backend may still be starting.
      }
      await new Promise((resolve) => setTimeout(resolve, waitTill));
    }
    backend.kill();
    throw new Error('Backend not responding. Check backend logs.');
  }
  private runServer(
    serverPort: number,
    paths: { gitPath: string; sqlitePath: string }
  ): ChildProcess {
    console.log('Is Packaged:', this.isPackaged);
    let backend: ChildProcess;

    const serverEnv = {
      ...process.env,
      PORT: String(serverPort),
      USER_RENAISSANCE_DATA_PATH: path.join(this.userPath, 'data'),
      USER_RENAISSANCE_WORKSPACES_PATH: path.join(this.userPath, 'workspace'),
      USER_RENAISSANCE_PROFILE_PATH: this.userProfilePath,
      RENAISSANCE_INSTALL_PATH: this.installPath,
      RENAISSANCE_RUNTIME_PATH: this.runtimePath,
      RENAISSANCE_GIT_PATH: paths.gitPath,
      RENAISSANCE_SQLITE_PATH: paths.sqlitePath
    };

    if (!this.isPackaged) {
      backend = spawn('pnpm', ['--filter', '@renaissance/server', 'dev'], {
        env: serverEnv,
        stdio: 'inherit'
      });
    } else {
      const bundleJs = path.join(process.resourcesPath, 'server-bin', 'index.cjs');

      if (!fs.existsSync(bundleJs)) {
        console.error(`Server bundle not found at: ${bundleJs}`);
        console.error('Falling back to development mode');
        backend = spawn('pnpm', ['--filter', '@renaissance/server', 'dev'], {
          env: serverEnv,
          stdio: 'inherit'
        });
      } else {
        let serverLogFd: number | null = null;
        try {
          serverLogFd = openServerLogFd(RENAISSANCE_LOGS_PATH);
        } catch (error) {
          console.error('Failed to open server log file:', error);
        }

        backend = spawn(process.execPath, ['--no-warnings', bundleJs], {
          env: {
            ...serverEnv,
            ELECTRON_RUN_AS_NODE: '1',
            LOG_LEVEL: 'info'
          },
          stdio: serverLogFd !== null ? ['ignore', serverLogFd, serverLogFd] : 'ignore'
        });

        if (serverLogFd !== null) {
          try {
            fs.closeSync(serverLogFd);
          } catch {}
        }
      }
    }
    return backend;
  }

  private async ensureBaseTables(serverPort: number) {
    try {
      const response = await fetch(`http://127.0.0.1:${serverPort}/migrate`, {
        method: 'POST',
        signal: AbortSignal.timeout(5000)
      });

      if (response.ok) {
        console.log('Migrations ran successfully!');
        return;
      }
    } catch (error) {
      console.error('Failed to run migrations:', error);
      throw error;
    }
  }

  private saveCurrentUser(user: {
    id: string;
    displayName: string;
    createdAt?: string | Date;
    updatedAt?: string | Date;
  }): void {
    fs.mkdirSync(path.dirname(this.userProfilePath), { recursive: true });
    const now = new Date().toISOString();
    const profile = {
      id: user.id,
      displayName: user.displayName,
      createdAt: user.createdAt ?? now,
      updatedAt: user.updatedAt ?? user.createdAt ?? now
    };
    fs.writeFileSync(this.userProfilePath, JSON.stringify(profile, null, 2), 'utf-8');
    console.log('Saved current user profile to:', this.userProfilePath);
  }

  private async ensureUserEntry(serverPort: number): Promise<{ id: string; name: string }> {
    const res = await fetch(`http://127.0.0.1:${serverPort}/api/v1/user/all`);
    const { data: users } = await res.json();

    let activeUser: {
      id: string;
      displayName?: string;
      name?: string;
      username?: string;
      createdAt?: string;
      updatedAt?: string;
    };

    if (!users || users.length === 0) {
      const createRes = await fetch(`http://127.0.0.1:${serverPort}/api/v1/user`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Guest', is_guest: true })
      });
      const newUser = await createRes.json();
      activeUser = newUser.data;
    } else if (users.length === 1) {
      activeUser = users[0];
    } else {
      const selectedUserId = await this.promptRenderer<string>(
        'onboarding:select-user',
        users,
        'onboarding:user-selected'
      );
      const matchedUser = users.find((u: any) => u.id === selectedUserId);
      if (!matchedUser) {
        throw new Error(`Selected user '${selectedUserId}' not found`);
      }
      activeUser = matchedUser;
    }

    const displayName = activeUser.displayName || activeUser.name || activeUser.username || 'Guest';
    this.saveCurrentUser({
      id: activeUser.id,
      displayName,
      createdAt: activeUser.createdAt,
      updatedAt: activeUser.updatedAt
    });

    return {
      id: activeUser.id,
      name: displayName
    };
  }

  private async ensureWorkspace(
    serverPort: number,
    userId: string
  ): Promise<{ id: string; name: string; path: string }> {
    const reconcileRes = await fetch(
      `http://127.0.0.1:${serverPort}/api/v1/workspaces/reconcile?user_id=${userId}`
    );
    const reconcileBody = await reconcileRes.json();
    const workspaces = reconcileBody.data?.workspaces || [];
    console.log("Reconcile Body:", workspaces);

    const validWorkspaces = workspaces.filter(
      (w: { status: string; id: string | null; name: string; path: string }) =>
        (w.status === 'verified' || w.status === 'recreated') && w.id
    );
    console.log("valid workspaces:", validWorkspaces);
    if (validWorkspaces.length === 0) {
      const createRes = await fetch(`http://127.0.0.1:${serverPort}/api/v1/workspaces`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Personal' })
      });
      const newWorkspace = await createRes.json();
      console.log("newWorkspace", newWorkspace);
      return {
        id: newWorkspace.data.id,
        name: newWorkspace.data.name,
        path: newWorkspace.data.path
      };
    }
    if (validWorkspaces.length === 1) {
      return {
        id: validWorkspaces[0].id,
        name: validWorkspaces[0].name,
        path: validWorkspaces[0].path
      };
    }
    const selectedWorkspace = await this.promptRenderer<{ id: string; name: string; path: string }>(
      'onboarding:select-workspace',
      validWorkspaces,
      'onboarding:workspace-selected'
    );
    return selectedWorkspace;
  }

  /*
  private async ensureGitInitialized(gitPath: string, workspacePath: string): Promise<void> {
    const execAsync = promisify(execFile);
    let isGitRepo = false;
    try {
      const { stdout } = await execAsync(
        gitPath,
        ['-C', workspacePath, 'rev-parse', '--show-toplevel'],
        {
          timeout: 5000
        }
      );
      const gitRoot = path.resolve(stdout.trim());
      const expectedPath = path.resolve(workspacePath);

      if (gitRoot === expectedPath) {
        console.log(`Workspace is already a valid git repository: ${gitRoot}`);
        isGitRepo = true;
      } else {
        console.warn(`Git root mismatch. Expected: ${expectedPath}, found: ${gitRoot}`);
      }
    } catch {
      isGitRepo = false;
    }
    if (!isGitRepo) {
      console.log(`Initializing git repository in ${workspacePath}...`);
      await execAsync(gitPath, ['init', workspacePath], { timeout: 10000 });
      try {
        const { stdout } = await execAsync(
          gitPath,
          ['-C', workspacePath, 'rev-parse', '--show-toplevel'],
          {
            timeout: 5000
          }
        );
        const gitRoot = path.resolve(stdout.trim());
        const expectedPath = path.resolve(workspacePath);

        if (gitRoot !== expectedPath) {
          throw new Error(
            `Git initialization verification failed. Expected root ${expectedPath}, but got ${gitRoot}`
          );
        }
        console.log(`Git repository successfully initialized and verified at: ${gitRoot}`);
      } catch (error) {
        console.error('Failed to verify git repository initialization:', error);
        throw error;
      }
    }
  }
  */

  // This Helper helps us to communicate with render via IPC
  private async promptRenderer<TResponse>(
    channel: string,
    payload: unknown,
    responseChannel: string
  ): Promise<TResponse> {
    if (this.mainWindow.webContents.isLoading()) {
      await new Promise<void>((resolve) => {
        this.mainWindow.webContents.once('did-finish-load', () => resolve());
      });
    }

    return new Promise((resolve) => {
      ipcMain.once(responseChannel, (_event, response: TResponse) => {
        resolve(response);
      });
      this.mainWindow.webContents.send(channel, payload);
    });
  }
}
