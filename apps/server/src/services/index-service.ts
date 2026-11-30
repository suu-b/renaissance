import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "crypto";
import {
    ProjectObject,
    UserObject,
    ChapterObject,
    WorkspaceObject,
    BranchObject
} from "@renaissance/shared";

export interface CreateWorkspaceParams {
    id?: string;
    userId: string;
    name: string;
}

export interface CreateProjectParams {
    id?: string;
    workspaceId: string;
    name: string;
    description?: string;
    defaultBranch?: string | null;
}

export interface CreateChapterParams {
    id?: string;
    projectId: string;
    name: string;
}

export interface CreateBranchParams {
    id?: string;
    projectId: string;
    name: string;
}

export interface SearchProjectsParams {
    workspaceId?: string;
    includePrivate?: boolean;
    ownerId?: string;
    contributorIds?: string[];
}

export class IndexService {
    constructor(private db: DatabaseSync) {}

    // ----------------------------------------------------
    // User Operations
    // ----------------------------------------------------
    getUserById(id: string): UserObject | null {
        const stmt = this.db.prepare("SELECT * FROM users WHERE id = ?");
        const row = stmt.get(id) as any;
        if (!row) return null;
        return {
            id: row.id,
            username: row.display_name,
            displayName: row.display_name,
            avatarUrl: "",
            email: "",
            createdAt: new Date(row.created_at)
        };
    }

    getAllUsers(): UserObject[] {
        const stmt = this.db.prepare("SELECT * FROM users ORDER BY created_at ASC");
        const rows = stmt.all() as any[];
        return rows.map(row => ({
            id: row.id,
            username: row.display_name,
            displayName: row.display_name,
            avatarUrl: "",
            email: "",
            createdAt: new Date(row.created_at)
        }));
    }

    ensureUser(user: { id: string; displayName: string }): UserObject {
        const existing = this.getUserById(user.id);
        if (existing) return existing;

        const now = new Date().toISOString();
        const stmt = this.db.prepare("INSERT INTO users (id, display_name, created_at) VALUES (?, ?, ?)");
        stmt.run(user.id, user.displayName, now);

        return {
            id: user.id,
            username: user.displayName,
            displayName: user.displayName,
            avatarUrl: "",
            email: "",
            createdAt: new Date(now)
        };
    }

    updateUser(id: string, displayName: string): boolean {
        const stmt = this.db.prepare("UPDATE users SET display_name = ? WHERE id = ?");
        const result = stmt.run(displayName, id);
        return result.changes > 0;
    }

    // ----------------------------------------------------
    // Workspace Operations
    // ----------------------------------------------------
    createWorkspace(params: CreateWorkspaceParams): string {
        const id = params.id || randomUUID();
        const now = new Date().toISOString();
        const stmt = this.db.prepare("INSERT INTO workspaces (id, user_id, name, created_at) VALUES (?, ?, ?, ?)");
        stmt.run(id, params.userId, params.name, now);
        return id;
    }

    getWorkspaceById(id: string): WorkspaceObject | null {
        const stmt = this.db.prepare("SELECT * FROM workspaces WHERE id = ?");
        const row = stmt.get(id) as any;
        if (!row) return null;
        return {
            id: row.id,
            userId: row.user_id,
            name: row.name,
            createdAt: new Date(row.created_at)
        };
    }

    getAllWorkspaces(userId?: string): WorkspaceObject[] {
        let query = "SELECT * FROM workspaces";
        const params: any[] = [];
        if (userId) {
            query += " WHERE user_id = ?";
            params.push(userId);
        }
        query += " ORDER BY created_at DESC";
        const stmt = this.db.prepare(query);
        const rows = stmt.all(...params) as any[];
        return rows.map(row => ({
            id: row.id,
            userId: row.user_id,
            name: row.name,
            createdAt: new Date(row.created_at)
        }));
    }

    updateWorkspace(id: string, name: string): boolean {
        const stmt = this.db.prepare("UPDATE workspaces SET name = ? WHERE id = ?");
        const result = stmt.run(name, id);
        return result.changes > 0;
    }

    deleteWorkspace(id: string): boolean {
        const stmt = this.db.prepare("DELETE FROM workspaces WHERE id = ?");
        const result = stmt.run(id);
        return result.changes > 0;
    }

    // ----------------------------------------------------
    // Project Operations
    // ----------------------------------------------------
    createProject(params: CreateProjectParams): string {
        const id = params.id || randomUUID();
        const now = new Date().toISOString();
        const defaultBranch = params.defaultBranch || null;
        const description = params.description || "";

        const stmt = this.db.prepare(`
            INSERT INTO projects (id, workspace_id, name, description, default_branch, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `);

        stmt.run(id, params.workspaceId, params.name, description, defaultBranch, now, now);
        return id;
    }

    getProjectById(id: string): ProjectObject | null {
        const stmt = this.db.prepare("SELECT * FROM projects WHERE id = ?");
        const row = stmt.get(id) as any;
        if (!row) return null;
        return this.mapRowToProject(row);
    }

    getAllProjects(params?: SearchProjectsParams): ProjectObject[] {
        let query = "SELECT * FROM projects";
        const conditions: string[] = [];
        const values: any[] = [];

        if (params?.workspaceId) {
            conditions.push("workspace_id = ?");
            values.push(params.workspaceId);
        }

        if (conditions.length > 0) {
            query += " WHERE " + conditions.join(" AND ");
        }

        query += " ORDER BY updated_at DESC";

        const stmt = this.db.prepare(query);
        const rows = stmt.all(...values) as any[];
        return rows.map(row => this.mapRowToProject(row));
    }

    updateProject(id: string, updates: { name?: string; description?: string }): boolean {
        const now = new Date().toISOString();
        const fields: string[] = [];
        const values: any[] = [];

        if (updates.name !== undefined) {
            fields.push("name = ?");
            values.push(updates.name);
        }

        if (updates.description !== undefined) {
            fields.push("description = ?");
            values.push(updates.description);
        }

        if (fields.length === 0) return false;

        fields.push("updated_at = ?");
        values.push(now);
        values.push(id);

        const stmt = this.db.prepare(`UPDATE projects SET ${fields.join(", ")} WHERE id = ?`);
        const result = stmt.run(...values);
        return result.changes > 0;
    }

    updateProjectDefaultBranch(id: string, defaultBranch: string): boolean {
        const now = new Date().toISOString();
        const stmt = this.db.prepare("UPDATE projects SET default_branch = ?, updated_at = ? WHERE id = ?");
        const result = stmt.run(defaultBranch, now, id);
        return result.changes > 0;
    }

    deleteProject(id: string): boolean {
        const stmt = this.db.prepare("DELETE FROM projects WHERE id = ?");
        const result = stmt.run(id);
        return result.changes > 0;
    }

    private mapRowToProject(row: any): ProjectObject {
        return {
            id: row.id,
            workspaceId: row.workspace_id,
            name: row.name,
            description: row.description || "",
            isPrivate: true,
            createdAt: new Date(row.created_at),
            updatedAt: new Date(row.updated_at),
            contributors: [],
            defaultBranch: row.default_branch || null
        } as ProjectObject;
    }

    // ----------------------------------------------------
    // Chapter Operations
    // ----------------------------------------------------
    createChapter(params: CreateChapterParams): string {
        const id = params.id || randomUUID();
        const now = new Date().toISOString();

        const stmt = this.db.prepare(`
            INSERT INTO chapters (id, project_id, name, created_at)
            VALUES (?, ?, ?, ?)
        `);

        stmt.run(id, params.projectId, params.name, now);
        return id;
    }

    getChapterById(id: string): ChapterObject | null {
        const stmt = this.db.prepare("SELECT * FROM chapters WHERE id = ?");
        const row = stmt.get(id) as any;
        if (!row) return null;
        return this.mapRowToChapter(row);
    }

    getChaptersByProjectId(projectId: string): ChapterObject[] {
        const stmt = this.db.prepare("SELECT * FROM chapters WHERE project_id = ? ORDER BY created_at ASC");
        const rows = stmt.all(projectId) as any[];
        return rows.map(row => this.mapRowToChapter(row));
    }

    updateChapter(id: string, name: string): boolean {
        const stmt = this.db.prepare("UPDATE chapters SET name = ? WHERE id = ?");
        const result = stmt.run(name, id);
        return result.changes > 0;
    }

    deleteChapter(id: string): boolean {
        const stmt = this.db.prepare("DELETE FROM chapters WHERE id = ?");
        const result = stmt.run(id);
        return result.changes > 0;
    }

    private mapRowToChapter(row: any): ChapterObject {
        return {
            id: row.id,
            project: row.project_id,
            name: row.name,
            createdAt: new Date(row.created_at),
            updatedAt: new Date(row.created_at)
        };
    }

    // ----------------------------------------------------
    // Branch Operations
    // ----------------------------------------------------
    createBranch(params: CreateBranchParams): string {
        const id = params.id || randomUUID();
        const now = new Date().toISOString();

        const stmt = this.db.prepare(`
            INSERT INTO branches (id, project_id, name, created_at)
            VALUES (?, ?, ?, ?)
        `);

        stmt.run(id, params.projectId, params.name, now);
        return id;
    }

    getBranchById(id: string): BranchObject | null {
        const stmt = this.db.prepare("SELECT * FROM branches WHERE id = ?");
        const row = stmt.get(id) as any;
        if (!row) return null;
        return this.mapRowToBranch(row);
    }

    getBranchesByProjectId(projectId: string): BranchObject[] {
        const stmt = this.db.prepare("SELECT * FROM branches WHERE project_id = ? ORDER BY created_at ASC");
        const rows = stmt.all(projectId) as any[];
        return rows.map(row => this.mapRowToBranch(row));
    }

    getBranchByName(projectId: string, name: string): BranchObject | null {
        const stmt = this.db.prepare("SELECT * FROM branches WHERE project_id = ? AND name = ?");
        const row = stmt.get(projectId, name) as any;
        if (!row) return null;
        return this.mapRowToBranch(row);
    }

    deleteBranch(id: string): boolean {
        const stmt = this.db.prepare("DELETE FROM branches WHERE id = ?");
        const result = stmt.run(id);
        return result.changes > 0;
    }

    private mapRowToBranch(row: any): BranchObject {
        return {
            id: row.id,
            name: row.name,
            branchName: row.name,
            projectId: row.project_id,
            createdAt: new Date(row.created_at),
            updatedAt: new Date(row.created_at)
        };
    }
}
