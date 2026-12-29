import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_QUERIES_DIR =
  typeof __dirname !== "undefined"
    ? path.resolve(__dirname, "./db/queries")
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../db/queries");

/**
 * Loads and caches SQL query files from disk.
 */
export class QueryLoader {
  private readonly cache = new Map<string, string>();
  private readonly queriesDir: string;

  constructor(queriesDir: string = DEFAULT_QUERIES_DIR) {
    this.queriesDir = path.resolve(queriesDir);
  }

  /**
   * Loads a SQL query by relative path inside the queries directory (or absolute path),
   * returning the cached query text on subsequent calls.
   */
  public load(queryName: string): string {
    const cached = this.cache.get(queryName);
    if (cached !== undefined) {
      return cached;
    }

    const filePath = this.resolveQueryPath(queryName);
    const query = fs.readFileSync(filePath, "utf-8").trim();

    this.cache.set(queryName, query);
    return query;
  }

  public clearCache(): void {
    this.cache.clear();
  }

  private resolveQueryPath(queryName: string): string {
    const candidate = path.isAbsolute(queryName)
      ? path.resolve(queryName)
      : path.resolve(this.queriesDir, queryName);

    if (!path.isAbsolute(queryName)) {
      const relative = path.relative(this.queriesDir, candidate);
      if (relative.startsWith("..") || path.isAbsolute(relative)) {
        throw new Error(`Invalid query path outside queries directory: ${queryName}`);
      }
    }

    if (fs.existsSync(candidate)) {
      return candidate;
    }

    if (!candidate.endsWith(".sql")) {
      const withExtension = `${candidate}.sql`;
      if (fs.existsSync(withExtension)) {
        return withExtension;
      }
    }

    throw new Error(`SQL query file not found: ${candidate}`);
  }
}
