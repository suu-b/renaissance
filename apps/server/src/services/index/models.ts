import { z } from "zod";
import { BRANCH_NAME_ERROR_MESSAGE, isValidBranchName } from "@renaissance/shared";

// ---------------------------------------------------------------------------
// Internal Operation & Input Schemas
// ---------------------------------------------------------------------------

export const WorkspaceHierarchySchema = z.object({
  workspaceId: z.string(),
  workspaceName: z.string(),
  projectId: z.string().nullable(),
  projectName: z.string().nullable(),
  branchId: z.string().nullable(),
  branchName: z.string().nullable(),
  chapterId: z.string().nullable(),
  chapterName: z.string().nullable(),
});

export type WorkspaceHierarchy = z.infer<typeof WorkspaceHierarchySchema>;

export const CreateUserInputSchema = z.object({
  id: z.string().min(1).optional(),
  displayName: z.string().min(1),
});

export type CreateUserInput = z.infer<typeof CreateUserInputSchema>;

export const UpdateUserDisplayNameInputSchema = z.object({
  displayName: z.string().min(1),
});

export type UpdateUserDisplayNameInput = z.infer<
  typeof UpdateUserDisplayNameInputSchema
>;

export const CreateWorkspaceInputSchema = z.object({
  id: z.string().min(1).optional(),
  userId: z.string().min(1),
  name: z.string().min(1),
});

export type CreateWorkspaceInput = z.infer<typeof CreateWorkspaceInputSchema>;

export const UpdateWorkspaceNameInputSchema = z.object({
  name: z.string().min(1),
});

export type UpdateWorkspaceNameInput = z.infer<
  typeof UpdateWorkspaceNameInputSchema
>;

export const CreateProjectInputSchema = z.object({
  id: z.string().min(1).optional(),
  workspaceId: z.string().min(1),
  name: z.string().trim().min(2),
  description: z.string().trim().min(10),
  defaultBranch: z.string().nullable().default(null),
});

export type CreateProjectInput = z.input<typeof CreateProjectInputSchema>;

export const UpdateProjectInputSchema = z
  .object({
    name: z.string().trim().min(2).optional(),
    description: z.string().trim().min(10).optional(),
    defaultBranch: z.string().nullable().optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.description !== undefined ||
      data.defaultBranch !== undefined,
    { message: "At least one project field must be provided for update" },
  );

export type UpdateProjectInput = z.infer<typeof UpdateProjectInputSchema>;

export const CreateChapterInputSchema = z.object({
  id: z.string().min(1).optional(),
  branchId: z.string().min(1),
  projectId: z.string().min(1),
  name: z.string().min(1),
});

export type CreateChapterInput = z.infer<typeof CreateChapterInputSchema>;

export const UpdateChapterNameInputSchema = z.object({
  name: z.string().min(1),
});

export type UpdateChapterNameInput = z.infer<
  typeof UpdateChapterNameInputSchema
>;

export const CreateBranchInputSchema = z.object({
  id: z.string().min(1).optional(),
  projectId: z.string().min(1),
  name: z
    .string()
    .trim()
    .min(1, "Branch name is required.")
    .refine(isValidBranchName, { message: BRANCH_NAME_ERROR_MESSAGE }),
});

export type CreateBranchInput = z.infer<typeof CreateBranchInputSchema>;

export const CreateNoteInputSchema = z.object({
  id: z.string().min(1).optional(),
  userId: z.string().min(1),
  workspaceId: z.string().min(1),
  title: z.string().default(""),
  content: z.string().min(1),
  color: z.enum(["butter", "sky", "sage", "blush"]).default("butter"),
});

export type CreateNoteInput = z.input<typeof CreateNoteInputSchema>;

// ---------------------------------------------------------------------------
// Raw SQLite Row Types
// ---------------------------------------------------------------------------

export interface UserRow {
  id: string;
  display_name: string;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceRow {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface ProjectWithUserRow {
  id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  default_branch: string | null;
  created_at: string;
  updated_at: string;
  user_id: string;
  user_display_name: string;
  user_created_at: string;
  user_updated_at: string;
}

export interface ChapterRow {
  id: string;
  branch_id: string;
  project_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface BranchRow {
  id: string;
  project_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface NoteRow {
  id: string;
  user_id: string;
  workspace_id: string;
  title: string;
  content: string;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceHierarchyRow {
  workspace_id: string;
  workspace_name: string;
  project_id: string | null;
  project_name: string | null;
  branch_id: string | null;
  branch_name: string | null;
  chapter_id: string | null;
  chapter_name: string | null;
}
