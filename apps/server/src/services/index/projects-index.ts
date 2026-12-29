import { randomUUID } from "node:crypto";
import { DatabaseSync, SQLInputValue } from "node:sqlite";
import { ProjectObject } from "@renaissance/shared";
import { mapRowToProject } from "./mappers.js";
import {
  CreateProjectInput,
  CreateProjectInputSchema,
  ProjectWithUserRow,
  UpdateProjectInput,
  UpdateProjectInputSchema,
} from "./models.js";
import { QueryLoader } from "./query_loader.js";

export class ProjectsIndex {
  constructor(
    private readonly db: DatabaseSync,
    private readonly queryLoader: QueryLoader,
  ) { }

  public getAllProjects(): ProjectObject[] {
    const sql = this.queryLoader.load("projects/get_all_projects.sql");
    const rows = this.db.prepare(sql).all() as unknown as ProjectWithUserRow[];
    return rows.map(mapRowToProject);
  }

  public getProjectsByWorkspace(workspaceId: string): ProjectObject[] {
    const sql = this.queryLoader.load("projects/get_projects_by_workspace.sql");
    const rows = this.db
      .prepare(sql)
      .all(workspaceId) as unknown as ProjectWithUserRow[];
    return rows.map(mapRowToProject);
  }

  public getProjectsByWorkspaceAndUser(
    workspaceId: string,
    userId: string,
  ): ProjectObject[] {
    const sql = this.queryLoader.load(
      "projects/get_projects_by_workspace_and_user.sql",
    );
    const rows = this.db
      .prepare(sql)
      .all(workspaceId, userId) as unknown as ProjectWithUserRow[];
    return rows.map(mapRowToProject);
  }

  public createProject(input: CreateProjectInput): ProjectObject {
    const parsed = CreateProjectInputSchema.parse(input);
    const id = parsed.id ?? randomUUID();
    const now = new Date().toISOString();

    const sql = this.queryLoader.load("projects/create_project.sql");
    this.db
      .prepare(sql)
      .run(
        id,
        parsed.workspaceId,
        parsed.name,
        parsed.description,
        parsed.defaultBranch,
        now,
        now,
      );

    return this.getProjectById(id)!;
  }

  public getProjectById(id: string): ProjectObject | null {
    const sql = this.queryLoader.load("projects/get_project_by_id.sql");
    const row = this.db.prepare(sql).get(id) as ProjectWithUserRow | undefined;
    return row ? mapRowToProject(row) : null;
  }

  public getWorkspaceIdByProjectId(id: string): string | null {
    const sql = this.queryLoader.load("projects/get_project_by_id.sql");
    const row = this.db.prepare(sql).get(id) as ProjectWithUserRow | undefined;
    return row ? row.workspace_id : null;
  }

  public updateProjectById(
    id: string,
    updates: UpdateProjectInput,
  ): ProjectObject | null {
    const parsed = UpdateProjectInputSchema.parse(updates);
    const fields: string[] = [];
    const values: SQLInputValue[] = [];

    if (parsed.name !== undefined) {
      fields.push("name = ?");
      values.push(parsed.name);
    }

    if (parsed.description !== undefined) {
      fields.push("description = ?");
      values.push(parsed.description);
    }

    if (parsed.defaultBranch !== undefined) {
      fields.push("default_branch = ?");
      values.push(parsed.defaultBranch);
    }

    fields.push("updated_at = ?");
    values.push(new Date().toISOString());
    values.push(id);

    const template = this.queryLoader.load("projects/update_project_by_id.sql");
    const sql = template.replace("{{fields}}", fields.join(", "));
    const result = this.db.prepare(sql).run(...values);

    if (Number(result.changes) === 0) {
      return null;
    }

    return this.getProjectById(id);
  }

  public touchProject(id: string): void {
    const sql = this.queryLoader.load("projects/touch_project.sql");
    this.db.prepare(sql).run(new Date().toISOString(), id);
  }

  public deleteProjectById(id: string): boolean {
    const sql = this.queryLoader.load("projects/delete_project_by_id.sql");
    const result = this.db.prepare(sql).run(id);
    return Number(result.changes) > 0;
  }
}
