import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { WorkspaceObject } from "@renaissance/shared";
import { mapRowToWorkspace, mapRowToWorkspaceHierarchy } from "./mappers.js";
import {
  CreateWorkspaceInput,
  CreateWorkspaceInputSchema,
  UpdateWorkspaceNameInputSchema,
  WorkspaceHierarchy,
  WorkspaceHierarchyRow,
  WorkspaceRow,
} from "./models.js";
import { QueryLoader } from "./query_loader.js";

export class WorkspacesIndex {
  constructor(
    private readonly db: DatabaseSync,
    private readonly queryLoader: QueryLoader,
  ) { }

  public getAllWorkspaces(): WorkspaceObject[] {
    const sql = this.queryLoader.load("workspaces/get_all_workspaces.sql");
    const rows = this.db.prepare(sql).all() as unknown as WorkspaceRow[];
    return rows.map(mapRowToWorkspace);
  }

  public getWorkspacesByUserId(userId: string): WorkspaceObject[] {
    const sql = this.queryLoader.load("workspaces/get_workspaces_by_user_id.sql");
    const rows = this.db.prepare(sql).all(userId) as unknown as WorkspaceRow[];
    return rows.map(mapRowToWorkspace);
  }

  public getWorkspaceById(id: string): WorkspaceObject | null {
    const sql = this.queryLoader.load("workspaces/get_workspace_by_id.sql");
    const row = this.db.prepare(sql).get(id) as WorkspaceRow | undefined;
    return row ? mapRowToWorkspace(row) : null;
  }

  public createWorkspace(input: CreateWorkspaceInput): WorkspaceObject {
    const parsed = CreateWorkspaceInputSchema.parse(input);
    const id = parsed.id ?? randomUUID();
    const now = new Date().toISOString();

    const sql = this.queryLoader.load("workspaces/insert_workspace.sql");
    this.db.prepare(sql).run(id, parsed.userId, parsed.name, now, now);
    return this.getWorkspaceById(id)!;
  }

  public updateWorkspaceNameById(
    id: string,
    name: string,
  ): WorkspaceObject | null {
    const parsed = UpdateWorkspaceNameInputSchema.parse({ name });
    const sql = this.queryLoader.load("workspaces/update_workspace_name_by_id.sql");
    const result = this.db
      .prepare(sql)
      .run(parsed.name, new Date().toISOString(), id);
    if (Number(result.changes) === 0) {
      return null;
    }
    return this.getWorkspaceById(id);
  }

  public deleteWorkspaceById(id: string): boolean {
    const sql = this.queryLoader.load("workspaces/delete_workspace_by_id.sql");
    const result = this.db.prepare(sql).run(id);
    return Number(result.changes) > 0;
  }

  public getWorkspaceHierarchy(workspaceId: string): WorkspaceHierarchy[] {
    const sql = this.queryLoader.load("workspaces/get_workspace_hierarchy.sql");
    const rows = this.db
      .prepare(sql)
      .all(workspaceId) as unknown as WorkspaceHierarchyRow[];
    return rows.map(mapRowToWorkspaceHierarchy);
  }
}
