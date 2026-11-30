import { z } from "zod";
import { UserSchema, SortObjectSchema, FilterObjectSchema } from "./common.js";

export const ProjectSchema = z.object({
    id: z.string(),
    workspaceId: z.string().optional(),
    name: z.string().min(1),
    description: z.string(),
    isPrivate: z.boolean().default(true),
    updatedAt: z.coerce.date(),
    createdAt: z.coerce.date(),
    owner: UserSchema.optional(),
    contributors: z.array(UserSchema).default([]),
    defaultBranch: z.string().nullable()
});

export type ProjectObject = z.infer<typeof ProjectSchema>;

export const SearchProjectRequestSchema = z.object({
    workspaceId: z.string().optional(),
    includePrivate: z.boolean().default(true),
    limit: z.number().int().min(1).max(100).default(25),
    offset: z.number().int().min(0).default(0),
    sort: SortObjectSchema.optional(),
    filters: z.array(FilterObjectSchema).default([]),
    fields: z.array(z.string()).default([])
});

export type SearchProjectRequestObject = z.infer<typeof SearchProjectRequestSchema>;

export const GlobalSearchProjectRequestSchema = SearchProjectRequestSchema.extend({
    includeUserProjects: z.boolean().default(false)
});

export type GlobalSearchProjectRequestObject = z.infer<typeof GlobalSearchProjectRequestSchema>;

export const CreateProjectRequestSchema = z.object({
    workspaceId: z.string().optional(),
    name: z.string().min(1),
    description: z.string().default(""),
    isPrivate: z.boolean().default(true)
});

export type CreateProjectRequestObject = z.infer<typeof CreateProjectRequestSchema>;

export const PublishProjectRequestSchema = z.object({
    id: z.uuid(),
    patchContent: z.string(),
});

export type PublishProjectRequestObject = z.infer<typeof PublishProjectRequestSchema>;

export const ProjectHistorySchema = z.object({
    projectId: z.string(),
    limit: z.number(),
    branchId: z.string().optional()
});
export type ProjectHistoryObject = z.infer<typeof ProjectHistorySchema>;

export const UpdateProjectRequestSchema = z.object({
    id: z.string().optional(),
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    isPrivate: z.boolean().optional()
});

export type UpdateProjectRequestObject = z.infer<typeof UpdateProjectRequestSchema>;

export const DeleteProjectRequestSchema = z.object({
    id: z.string().optional()
});

export type DeleteProjectRequestObject = z.infer<typeof DeleteProjectRequestSchema>;

export const GetCommitDiffRequestSchema = z.object({
    project: z.string(),
    filePath: z.string().min(1),
    hash: z.string().min(1),
    branch: z.union([z.string(), z.array(z.string())]).optional()
});

export type GetCommitDiffRequestObject = z.infer<typeof GetCommitDiffRequestSchema>;

export const GetBranchesRequestSchema = z.object({
    projectId: z.string()
});

export type GetBranchesRequestObject = z.infer<typeof GetBranchesRequestSchema>;

export const CreateBranchRequestSchema = z.object({
    projectId: z.string().optional(),
    name: z.string().optional(),
    branchName: z.string().optional(),
    fromBranch: z.string().optional()
});

export type CreateBranchRequestObject = z.infer<typeof CreateBranchRequestSchema>;

export const DeleteBranchRequestSchema = z.object({
    branchId: z.string().optional()
});

export type DeleteBranchRequestObject = z.infer<typeof DeleteBranchRequestSchema>;

export const BranchSchema = z.object({
    id: z.string(),
    name: z.string().optional(),
    branchName: z.string(),
    projectId: z.string(),
    createdAt: z.coerce.date(),
    updatedAt: z.coerce.date()
});

export type BranchObject = z.infer<typeof BranchSchema>;

export const GetBranchDiffRequestSchema = z.object({
    projectId: z.string(),
    sourceBranch: z.string().optional(),
    targetBranch: z.string().optional(),
    base: z.string().optional(),
    target: z.string().optional()
});

export type GetBranchDiffRequestObject = z.infer<typeof GetBranchDiffRequestSchema>;

export const FileDiffSchema = z.object({
    filePath: z.string(),
    diff: z.string()
});

export type FileDiffObject = z.infer<typeof FileDiffSchema>;

export const GetBranchDiffResponseSchema = z.object({
    changedFiles: z.array(z.string()),
    diffs: z.array(FileDiffSchema).optional()
});

export type GetBranchDiffResponseObject = z.infer<typeof GetBranchDiffResponseSchema>;

export const MergeBranchRequestSchema = z.object({
    projectId: z.string(),
    mainBranchId: z.string().optional(),
    mergeBranchId: z.string().optional(),
    mainBranchName: z.string().optional(),
    mergeBranchName: z.string().optional(),
    source: z.string().optional(),
    target: z.string().optional(),
    message: z.string().optional()
});

export type MergeBranchRequestObject = z.infer<typeof MergeBranchRequestSchema>;

export const MergeBranchResponseSchema = z.object({
    success: z.boolean(),
    message: z.string()
});

export type MergeBranchResponseObject = z.infer<typeof MergeBranchResponseSchema>;