// Core Node.js modules
// child_process spawns a process to run an external terminal command
// promisify converts callback based Node.js functions to promise based functions
// path is used to resolve the path to the repository
// fs is used for file system operations
import { execFile } from "child_process";
import { promisify } from "util";
import { promises as fs } from "fs";
import path from "path";

import {
  CommitDiffResponseObject,
  DiffFileStatus,
  FileDiffObject,
  GitCommit,
} from "@renaissance/shared";

// Project Modules
// vandc-service is the interface for the versioning and collaboration service
import { VandcService } from "../vandc-service.js";

const execFileAsync = promisify(execFile);

export class GitProvider implements VandcService {
  private repoPath: string;
  private gitPath: string;

  constructor(repoPath: string, gitPath: string) {
    this.repoPath = repoPath;
    this.gitPath = gitPath;
  }

  async init(repoPath?: string): Promise<void> {
    try {
      const cwd = repoPath || this.repoPath;
      await execFileAsync(this.gitPath, ["init"], { cwd });
    } catch (error) {
      console.error(`Failed to initialize git repository:`, error);
      throw error;
    }
  }

  async scopedSaved(
    scopePath: string,
    content: string,
    message: string,
    encoding?: BufferEncoding,
    repoPath?: string,
  ): Promise<void> {
    try {
      await fs.writeFile(scopePath, content, encoding);
      const cwd = repoPath || this.repoPath;
      await execFileAsync(this.gitPath, ["add", "--", scopePath], { cwd });

      // Handle the case where this might be the first commit or unchanged content
      try {
        await execFileAsync(this.gitPath, ["commit", "-m", message], { cwd });
      } catch (commitError) {
        const errorStr = String(commitError);
        const stdout =
          typeof commitError === "object" &&
          commitError !== null &&
          "stdout" in commitError
            ? String((commitError as { stdout?: unknown }).stdout ?? "")
            : "";
        const combined = `${errorStr}\n${stdout}`;

        if (combined.includes("nothing to commit")) {
          // File was written and already matches HEAD — nothing new to commit.
          return;
        }

        if (combined.includes("does not have any commits yet")) {
          await execFileAsync(
            this.gitPath,
            ["commit", "--allow-empty", "-m", "Initial commit"],
            { cwd },
          );
          await execFileAsync(this.gitPath, ["commit", "-m", message], { cwd });
        } else {
          throw commitError;
        }
      }
    } catch (error) {
      console.error(`Failed to save scope changes at ${scopePath}:`, error);
      throw error;
    }
  }

  async globalSaved(): Promise<void> {
    if (!this.repoPath) {
      throw new Error(
        "Repository path has not been initialized. Call init(repoPath) first.",
      );
    }
    try {
      await execFileAsync(this.gitPath, ["add", "."], { cwd: this.repoPath });
    } catch (error) {
      console.error(
        `Failed to save global changes at ${this.repoPath}:`,
        error,
      );
      throw error;
    }
  }

  async createFolder(folderPath: string, repoPath?: string): Promise<void> {
    try {
      await fs.mkdir(folderPath, { recursive: true });

      const cwd = repoPath || this.repoPath;

      // Only perform git operations if this is a git repository
      try {
        // Check if .git directory exists
        const gitDir = path.join(cwd, ".git");
        await fs.access(gitDir);

        // Add .gitkeep file to ensure the folder is tracked by git
        const gitkeepPath = path.join(folderPath, ".gitkeep");
        await fs.writeFile(
          gitkeepPath,
          "# This file ensures the folder is tracked by git\n",
        );

        await execFileAsync(this.gitPath, ["add", "--", gitkeepPath], { cwd });

        // Handle the case where this might be the first commit
        try {
          await execFileAsync(
            this.gitPath,
            ["commit", "-m", `Add ${path.basename(folderPath)} folder`],
            { cwd },
          );
        } catch (commitError) {
          // If commit fails due to no commits, try with --allow-empty
          const errorStr = String(commitError);
          if (errorStr.includes("does not have any commits yet")) {
            await execFileAsync(
              this.gitPath,
              [
                "commit",
                "--allow-empty",
                "-m",
                `Add ${path.basename(folderPath)} folder`,
              ],
              { cwd },
            );
          } else {
            throw commitError;
          }
        }
      } catch (gitError) {
        // If git operations fail (e.g., not a git repo yet), just continue
        console.log(
          `Skipping git operations for folder creation (git repo may not be initialized yet)`,
        );
      }
    } catch (error) {
      console.error(`Failed to create folder at ${folderPath}:`, error);
      throw error;
    }
  }

  async createFile(
    filePath: string,
    content: string,
    encoding?: BufferEncoding,
    repoPath?: string,
  ): Promise<void> {
    try {
      const dir = path.dirname(filePath);
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(filePath, content, encoding);
      const cwd = repoPath || this.repoPath;

      // Only perform git operations if this is a git repository
      try {
        // Check if .git directory exists
        const gitDir = path.join(cwd, ".git");
        await fs.access(gitDir);

        await execFileAsync(this.gitPath, ["add", "--", filePath], { cwd });

        // Commit the file with a descriptive message
        const fileName = path.basename(filePath);
        try {
          await execFileAsync(
            this.gitPath,
            ["commit", "-m", `Add ${fileName}`],
            { cwd },
          );
        } catch (commitError) {
          // If commit fails due to no commits, try with --allow-empty
          const errorStr = String(commitError);
          if (errorStr.includes("does not have any commits yet")) {
            await execFileAsync(
              this.gitPath,
              ["commit", "--allow-empty", "-m", `Add ${fileName}`],
              { cwd },
            );
          } else {
            throw commitError;
          }
        }
      } catch (gitError) {
        // If git operations fail (e.g., not a git repo yet), just continue
        console.log(
          `Skipping git operations for file creation (git repo may not be initialized yet)`,
        );
      }
    } catch (error) {
      console.error(`Failed to create file at ${filePath}:`, error);
      throw error;
    }
  }

  async deleteFile(filePath: string, repoPath?: string): Promise<void> {
    try {
      const cwd = repoPath || this.repoPath;

      // Only perform git operations if this is a git repository
      try {
        // Check if .git directory exists
        const gitDir = path.join(cwd, ".git");
        await fs.access(gitDir);

        // Stage the deletion in git
        await execFileAsync(this.gitPath, ["rm", "--", filePath], { cwd });

        // Commit the deletion with a descriptive message
        const fileName = path.basename(filePath);
        try {
          await execFileAsync(
            this.gitPath,
            ["commit", "-m", `Delete ${fileName}`],
            { cwd },
          );
        } catch (commitError) {
          // If commit fails due to no commits, try with --allow-empty
          const errorStr = String(commitError);
          if (errorStr.includes("does not have any commits yet")) {
            await execFileAsync(
              this.gitPath,
              ["commit", "--allow-empty", "-m", `Delete ${fileName}`],
              { cwd },
            );
          } else {
            throw commitError;
          }
        }
      } catch (gitError) {
        // If git operations fail (e.g., not a git repo yet), just delete the file directly
        console.log(
          `Skipping git operations for file deletion (git repo may not be initialized yet)`,
        );
        try {
          await fs.unlink(filePath);
        } catch (unlinkError) {
          console.error(`Failed to delete file directly: ${unlinkError}`);
          throw unlinkError;
        }
      }
    } catch (error) {
      console.error(`Failed to delete file at ${filePath}:`, error);
      throw error;
    }
  }

  async deleteFolder(folderPath: string, repoPath?: string): Promise<void> {
    try {
      const cwd = repoPath || this.repoPath;

      // Only perform git operations if this is a git repository
      try {
        // Check if .git directory exists
        const gitDir = path.join(cwd, ".git");
        await fs.access(gitDir);

        // Stage the folder deletion in git (including .gitkeep file)
        const gitkeepPath = path.join(folderPath, ".gitkeep");
        try {
          await execFileAsync(this.gitPath, ["rm", "-r", "--", folderPath], {
            cwd,
          });
        } catch (rmError) {
          // If folder removal fails, try removing just the .gitkeep file
          try {
            await execFileAsync(this.gitPath, ["rm", "--", gitkeepPath], {
              cwd,
            });
          } catch (gitkeepError) {
            console.log(
              `Could not remove folder or .gitkeep from git, proceeding with direct deletion`,
            );
          }
        }

        // Commit the deletion with a descriptive message
        const folderName = path.basename(folderPath);
        try {
          await execFileAsync(
            this.gitPath,
            ["commit", "-m", `Delete ${folderName} folder`],
            { cwd },
          );
        } catch (commitError) {
          // If commit fails due to no commits, try with --allow-empty
          const errorStr = String(commitError);
          if (errorStr.includes("does not have any commits yet")) {
            await execFileAsync(
              this.gitPath,
              ["commit", "--allow-empty", "-m", `Delete ${folderName} folder`],
              { cwd },
            );
          } else {
            throw commitError;
          }
        }

        // Delete the actual folder from filesystem
        await fs.rm(folderPath, { recursive: true, force: true });
      } catch (gitError) {
        // If git operations fail (e.g., not a git repo yet), just delete the folder directly
        console.log(
          `Skipping git operations for folder deletion (git repo may not be initialized yet)`,
        );
        await fs.rm(folderPath, { recursive: true, force: true });
      }
    } catch (error) {
      console.error(`Failed to delete folder at ${folderPath}:`, error);
      throw error;
    }
  }

  async getScopedHistory(
    filePath: string,
    limit: number = 30,
  ): Promise<GitCommit[]> {
    try {
      let cwd = this.repoPath;
      let relativePath: string | null = null;

      try {
        const stat = await fs.stat(filePath);
        if (stat.isDirectory()) {
          cwd = filePath;
        } else {
          cwd = path.dirname(filePath);
          relativePath = path.basename(filePath);
        }
      } catch {
        cwd = path.extname(filePath) ? path.dirname(filePath) : filePath;
        relativePath = path.basename(filePath);
      }

      const args = ["log", "--format=%H|%s", "-n", limit.toString()];

      if (relativePath) {
        args.push("--", relativePath);
      }

      const { stdout } = await execFileAsync(this.gitPath, args, { cwd });

      return stdout
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const [hash, ...messageParts] = line.split("|");

          return {
            hash,
            message: messageParts.join("|"),
          };
        });
    } catch (error) {
      console.error(`Failed to get git history for path ${filePath}:`, error);
      throw error;
    }
  }

  async getCommitDiff(filePath: string, hash: string): Promise<string> {
    try {
      let cwd = this.repoPath;
      try {
        const stat = await fs.stat(filePath);
        cwd = stat.isDirectory() ? filePath : path.dirname(filePath);
      } catch {
        cwd = path.extname(filePath) ? path.dirname(filePath) : filePath;
      }

      const { stdout } = await execFileAsync(this.gitPath, ["show", hash], {
        cwd,
      });

      return stdout;
    } catch (error) {
      console.error(
        `Failed to get commit diff for ${filePath} at ${hash}:`,
        error,
      );
      throw error;
    }
  }

  private async readBlobAtRef(
    ref: string,
    filePath: string,
    cwd: string,
  ): Promise<string | null> {
    try {
      const { stdout } = await execFileAsync(
        this.gitPath,
        ["show", `${ref}:${filePath}`],
        { cwd },
      );
      return stdout;
    } catch {
      return null;
    }
  }

  private parseBlobForDiff(
    raw: string | null,
    filePath: string,
  ): { content: unknown[] | null; text: string | null } {
    if (raw === null) {
      return { content: null, text: null };
    }
    if (filePath.endsWith(".json")) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return { content: parsed, text: null };
        }
      } catch {
        // Fall back to raw text if file is not a Slate array
      }
    }
    return { content: null, text: raw };
  }

  private mapGitStatus(code: string): DiffFileStatus {
    if (code.startsWith("A")) return "added";
    if (code.startsWith("D")) return "deleted";
    return "modified";
  }

  async getStructuredCommitDiff(
    repoPath: string,
    hash: string,
  ): Promise<CommitDiffResponseObject> {
    const cwd = repoPath || this.repoPath;
    const [metaOut, rawDiff] = await Promise.all([
      execFileAsync(
        this.gitPath,
        ["show", "-s", "--format=%s%x1f%aI", hash],
        { cwd },
      ),
      this.getCommitDiff(cwd, hash),
    ]);

    const [rawMessage = "", rawDate] = metaOut.stdout.trim().split("\x1f");
    const message = rawMessage.trim() || `Milestone ${hash.slice(0, 7)}`;

    let hasParent = false;
    try {
      await execFileAsync(this.gitPath, ["rev-parse", "--verify", `${hash}^`], {
        cwd,
      });
      hasParent = true;
    } catch {
      hasParent = false;
    }

    const { stdout: treeOut } = await execFileAsync(
      this.gitPath,
      [
        "-c",
        "core.quotePath=false",
        "diff-tree",
        "--no-commit-id",
        "--no-renames",
        "--name-status",
        "-r",
        "--root",
        hash,
      ],
      { cwd },
    );

    const files: FileDiffObject[] = [];
    for (const line of treeOut.trim().split("\n").filter(Boolean)) {
      const match = /^([AMDRC]\d*)\t(.+)$/.exec(line);
      if (!match) continue;
      const [, statusCode, filePath] = match;
      const status = this.mapGitStatus(statusCode);

      const [beforeRaw, afterRaw, fileDiffOut] = await Promise.all([
        hasParent && status !== "added"
          ? this.readBlobAtRef(`${hash}^`, filePath, cwd)
          : Promise.resolve(null),
        status !== "deleted"
          ? this.readBlobAtRef(hash, filePath, cwd)
          : Promise.resolve(null),
        hasParent
          ? execFileAsync(
              this.gitPath,
              ["diff", "--no-renames", `${hash}^`, hash, "--", filePath],
              { cwd },
            )
              .then((res) => res.stdout)
              .catch(() => rawDiff)
          : Promise.resolve(rawDiff),
      ]);

      const beforeParsed = this.parseBlobForDiff(beforeRaw, filePath);
      const afterParsed = this.parseBlobForDiff(afterRaw, filePath);

      files.push({
        filePath,
        status,
        diff: fileDiffOut,
        beforeContent: beforeParsed.content,
        afterContent: afterParsed.content,
        beforeText: beforeParsed.text,
        afterText: afterParsed.text,
      });
    }

    return {
      hash,
      message,
      date: rawDate?.trim() || undefined,
      files,
      diff: rawDiff,
    };
  }

  async createBranch(branchName: string, repoPath?: string): Promise<void> {
    try {
      const cwd = repoPath || this.repoPath;
      await execFileAsync(this.gitPath, ["branch", branchName], { cwd });
    } catch (error) {
      console.error(`Failed to create branch ${branchName}:`, error);
      throw error;
    }
  }

  async changeBranch(branchName: string, repoPath?: string): Promise<void> {
    try {
      const cwd = repoPath || this.repoPath;
      try {
        const { stdout } = await execFileAsync(
          this.gitPath,
          ["rev-parse", "--abbrev-ref", "HEAD"],
          { cwd },
        );
        if (stdout.trim() === branchName) {
          return;
        }
      } catch {
        // If rev-parse fails, proceed to checkout
      }
      await execFileAsync(this.gitPath, ["checkout", branchName], { cwd });
    } catch (error) {
      console.error(`Failed to change to branch ${branchName}:`, error);
      throw error;
    }
  }

  async deleteBranch(branchName: string, repoPath?: string): Promise<void> {
    try {
      const cwd = repoPath || this.repoPath;
      await execFileAsync(this.gitPath, ["branch", "-D", branchName], { cwd });
    } catch (error) {
      console.error(`Failed to delete branch ${branchName}:`, error);
      throw error;
    }
  }

  async getFileNames(folderPath: string): Promise<string[]> {
    try {
      const entries = await fs.readdir(folderPath, { withFileTypes: true });
      const fileNames = entries
        .filter((entry) => entry.isFile())
        .map((entry) => entry.name);
      return fileNames;
    } catch (error) {
      console.error(`Failed to read file names from ${folderPath}:`, error);
      throw error;
    }
  }

  async getChangedFilesBetweenBranches(
    sourceBranch: string,
    targetBranch: string,
    repoPath?: string,
  ): Promise<string[]> {
    try {
      const cwd = repoPath || this.repoPath;
      const { stdout } = await execFileAsync(
        this.gitPath,
        [
          "diff",
          "--no-renames",
          `${targetBranch}...${sourceBranch}`,
          "--name-only",
        ],
        { cwd },
      );

      return stdout.trim().split("\n").filter(Boolean);
    } catch (error) {
      console.error(
        `Failed to get changed files between ${targetBranch} and ${sourceBranch}:`,
        error,
      );
      throw error;
    }
  }

  async getFilesDiff(
    sourceBranch: string,
    targetBranch: string,
    filePaths: string[],
    repoPath?: string,
  ): Promise<FileDiffObject[]> {
    try {
      const cwd = repoPath || this.repoPath;
      const diffs: FileDiffObject[] = [];

      let mergeBase = targetBranch;
      try {
        const { stdout: baseOut } = await execFileAsync(
          this.gitPath,
          ["merge-base", targetBranch, sourceBranch],
          { cwd },
        );
        if (baseOut.trim()) {
          mergeBase = baseOut.trim();
        }
      } catch {
        // Fallback to targetBranch ref
      }

      const statusMap = new Map<string, DiffFileStatus>();
      try {
        const { stdout: statusOut } = await execFileAsync(
          this.gitPath,
          [
            "-c",
            "core.quotePath=false",
            "diff",
            "--no-renames",
            "--name-status",
            `${targetBranch}...${sourceBranch}`,
          ],
          { cwd },
        );
        for (const line of statusOut.trim().split("\n").filter(Boolean)) {
          const match = /^([AMDRC]\d*)\t(.+)$/.exec(line);
          if (match) {
            statusMap.set(match[2], this.mapGitStatus(match[1]));
          }
        }
      } catch {
        // Fallback to modified
      }

      for (const filePath of filePaths) {
        const status = statusMap.get(filePath) ?? "modified";
        try {
          const [diffResult, beforeRaw, afterRaw] = await Promise.all([
            execFileAsync(
              this.gitPath,
              [
                "diff",
                "--no-renames",
                `${targetBranch}...${sourceBranch}`,
                "--",
                filePath,
              ],
              { cwd },
            ),
            status !== "added"
              ? this.readBlobAtRef(mergeBase, filePath, cwd)
              : Promise.resolve(null),
            status !== "deleted"
              ? this.readBlobAtRef(sourceBranch, filePath, cwd)
              : Promise.resolve(null),
          ]);

          const beforeParsed = this.parseBlobForDiff(beforeRaw, filePath);
          const afterParsed = this.parseBlobForDiff(afterRaw, filePath);

          diffs.push({
            filePath,
            status,
            diff: diffResult.stdout,
            beforeContent: beforeParsed.content,
            afterContent: afterParsed.content,
            beforeText: beforeParsed.text,
            afterText: afterParsed.text,
          });
        } catch (error) {
          console.error(`Failed to get diff for file ${filePath}:`, error);
          diffs.push({
            filePath,
            status,
            diff: "",
          });
        }
      }

      return diffs;
    } catch (error) {
      console.error(
        `Failed to get files diff between ${targetBranch} and ${sourceBranch}:`,
        error,
      );
      throw error;
    }
  }

  async mergeBranches(
    mainBranchId: string,
    mergeBranchId: string,
    mainBranchName?: string,
    mergeBranchName?: string,
    message?: string,
    repoPath?: string,
  ): Promise<void> {
    try {
      const cwd = repoPath || this.repoPath;

      // Switch to main branch
      await execFileAsync(this.gitPath, ["switch", mainBranchId], { cwd });

      // Generate default message if not provided
      const mergeMessage =
        message ||
        `merge ${mainBranchName || mainBranchId} ${mergeBranchName || mergeBranchId}`;

      // Merge the other branch with -X theirs strategy and custom message
      await execFileAsync(
        this.gitPath,
        ["merge", "-X", "theirs", "-m", mergeMessage, mergeBranchId],
        { cwd },
      );
    } catch (error) {
      console.error(
        `Failed to merge branch ${mergeBranchId} into ${mainBranchId}:`,
        error,
      );
      throw error;
    }
  }
}
