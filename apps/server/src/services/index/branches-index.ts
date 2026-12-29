import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { BranchObject } from "@renaissance/shared";
import { mapRowToBranch } from "./mappers.js";
import {
  BranchRow,
  CreateBranchInput,
  CreateBranchInputSchema,
} from "./models.js";
import { QueryLoader } from "./query_loader.js";

export class BranchesIndex {
  constructor(
    private readonly db: DatabaseSync,
    private readonly queryLoader: QueryLoader,
  ) {}

  public getBranchById(id: string): BranchObject | null {
    const sql = this.queryLoader.load("branches/get_branch_by_id.sql");
    const row = this.db.prepare(sql).get(id) as BranchRow | undefined;
    return row ? mapRowToBranch(row) : null;
  }

  public getBranchWithProjectId(
    id: string,
  ): { branch: BranchObject; projectId: string } | null {
    const sql = this.queryLoader.load("branches/get_branch_by_id.sql");
    const row = this.db.prepare(sql).get(id) as BranchRow | undefined;
    if (!row) return null;
    return {
      branch: mapRowToBranch(row),
      projectId: row.project_id,
    };
  }

  public getBranchesByProjectId(projectId: string): BranchObject[] {
    const sql = this.queryLoader.load("branches/get_branches_by_project_id.sql");
    const rows = this.db
      .prepare(sql)
      .all(projectId) as unknown as BranchRow[];
    return rows.map(mapRowToBranch);
  }

  public getBranchByName(projectId: string, name: string): BranchObject | null {
    const sql = this.queryLoader.load("branches/get_branch_by_name.sql");
    const row = this.db.prepare(sql).get(projectId, name) as BranchRow | undefined;
    return row ? mapRowToBranch(row) : null;
  }

  public createBranch(input: CreateBranchInput): BranchObject {
    const parsed = CreateBranchInputSchema.parse(input);
    const id = parsed.id ?? randomUUID();
    const now = new Date().toISOString();

    const sql = this.queryLoader.load("branches/create_branch.sql");
    this.db.prepare(sql).run(id, parsed.projectId, parsed.name, now, now);
    return this.getBranchById(id)!;
  }

  public touchBranch(id: string): void {
    const sql = this.queryLoader.load("branches/touch_branch.sql");
    this.db.prepare(sql).run(new Date().toISOString(), id);
  }

  public deleteBranchById(id: string): boolean {
    const sql = this.queryLoader.load("branches/delete_branch_by_id.sql");
    const result = this.db.prepare(sql).run(id);
    return Number(result.changes) > 0;
  }
}
