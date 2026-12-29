import {
  BranchObject,
  BranchSchema,
  ChapterObject,
  ChapterSchema,
  NoteObject,
  NoteSchema,
  ProjectObject,
  ProjectSchema,
  UserObject,
  UserSchema,
  WorkspaceObject,
  WorkspaceSchema,
} from "@renaissance/shared";
import {
  BranchRow,
  ChapterRow,
  NoteRow,
  ProjectWithUserRow,
  UserRow,
  WorkspaceHierarchy,
  WorkspaceHierarchyRow,
  WorkspaceHierarchySchema,
  WorkspaceRow,
} from "./models.js";

export function mapRowToUser(row: UserRow): UserObject {
  return UserSchema.parse({
    id: row.id,
    displayName: row.display_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

export function mapRowToWorkspace(row: WorkspaceRow): WorkspaceObject {
  return WorkspaceSchema.parse({
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

export function mapRowToProject(row: ProjectWithUserRow): ProjectObject {
  return ProjectSchema.parse({
    id: row.id,
    name: row.name,
    description: row.description ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    defaultBranch: row.default_branch ?? null,
    user: {
      id: row.user_id,
      displayName: row.user_display_name,
      createdAt: row.user_created_at,
      updatedAt: row.user_updated_at,
    },
  });
}

export function mapRowToChapter(row: ChapterRow): ChapterObject {
  return ChapterSchema.parse({
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

export function mapRowToBranch(row: BranchRow): BranchObject {
  return BranchSchema.parse({
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

export function mapRowToNote(row: NoteRow): NoteObject {
  return NoteSchema.parse({
    id: row.id,
    title: row.title,
    content: row.content,
    color: row.color,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

export function mapRowToWorkspaceHierarchy(
  row: WorkspaceHierarchyRow,
): WorkspaceHierarchy {
  return WorkspaceHierarchySchema.parse({
    workspaceId: row.workspace_id,
    workspaceName: row.workspace_name,
    projectId: row.project_id ?? null,
    projectName: row.project_name ?? null,
    branchId: row.branch_id ?? null,
    branchName: row.branch_name ?? null,
    chapterId: row.chapter_id ?? null,
    chapterName: row.chapter_name ?? null,
  });
}
