import { z } from "zod";
import { UserSchema, SortObjectSchema, FilterObjectSchema } from "./common.js";

export const ProjectSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  description: z.string(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  user: UserSchema,
  defaultBranch: z.string().nullable(),
});

export type ProjectObject = z.infer<typeof ProjectSchema>;

export const SearchProjectRequestSchema = z.object({
  workspaceId: z.string().optional(),
  includePrivate: z.boolean().default(true),
  limit: z.number().int().min(1).max(100).default(25),
  offset: z.number().int().min(0).default(0),
  sort: SortObjectSchema.optional(),
  filters: z.array(FilterObjectSchema).default([]),
  fields: z.array(z.string()).default([]),
});

export type SearchProjectRequestObject = z.infer<
  typeof SearchProjectRequestSchema
>;

export const GlobalSearchProjectRequestSchema =
  SearchProjectRequestSchema.extend({
    includeUserProjects: z.boolean().default(false),
  });

export type GlobalSearchProjectRequestObject = z.infer<
  typeof GlobalSearchProjectRequestSchema
>;

export const CreateProjectRequestSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().trim().min(2),
  description: z.string().trim().min(10),
  isPrivate: z.boolean().default(true),
});

export type CreateProjectRequestObject = z.infer<
  typeof CreateProjectRequestSchema
>;

export const PublishProjectRequestSchema = z.object({
  id: z.uuid(),
  patchContent: z.string(),
});

export type PublishProjectRequestObject = z.infer<
  typeof PublishProjectRequestSchema
>;

export const UpdateProjectRequestSchema = z.object({
  name: z.string().trim().min(2).optional(),
  description: z.string().trim().min(10).optional(),
});

export type UpdateProjectRequestObject = z.infer<
  typeof UpdateProjectRequestSchema
>;

export const BranchSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export type BranchObject = z.infer<typeof BranchSchema>;

export const CreateBranchRequestSchema = z.object({
  projectId: z.string(),
  name: z.string().min(1),
  fromBranch: z.string().optional(),
});

export type CreateBranchRequestObject = z.infer<
  typeof CreateBranchRequestSchema
>;

export const GetBranchDiffRequestSchema = z.object({
  projectId: z.string(),
  base: z.string().min(1),
  target: z.string().min(1),
});

export type GetBranchDiffRequestObject = z.infer<
  typeof GetBranchDiffRequestSchema
>;

export const DiffFileStatusSchema = z.enum(["added", "modified", "deleted"]);

export type DiffFileStatus = z.infer<typeof DiffFileStatusSchema>;

export const FileDiffSchema = z.object({
  filePath: z.string(),
  diff: z.string(),
  status: DiffFileStatusSchema.optional(),
  beforeContent: z.array(z.any()).nullable().optional(),
  afterContent: z.array(z.any()).nullable().optional(),
  beforeText: z.string().nullable().optional(),
  afterText: z.string().nullable().optional(),
});

export type FileDiffObject = z.infer<typeof FileDiffSchema>;

export const GetBranchDiffResponseSchema = z.object({
  changedFiles: z.array(z.string()),
  diffs: z.array(FileDiffSchema).optional(),
});

export type GetBranchDiffResponseObject = z.infer<
  typeof GetBranchDiffResponseSchema
>;

export const CommitDiffResponseSchema = z.object({
  hash: z.string(),
  message: z.string(),
  date: z.string().optional(),
  files: z.array(FileDiffSchema),
  diff: z.string(),
});

export type CommitDiffResponseObject = z.infer<
  typeof CommitDiffResponseSchema
>;

export const MergeBranchRequestSchema = z.object({
  projectId: z.string(),
  source: z.string().min(1),
  target: z.string().min(1),
  message: z.string().optional(),
});

export type MergeBranchRequestObject = z.infer<typeof MergeBranchRequestSchema>;

export const MergeBranchResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});

export type MergeBranchResponseObject = z.infer<
  typeof MergeBranchResponseSchema
>;
