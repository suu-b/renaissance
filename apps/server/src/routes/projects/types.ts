import { z } from "zod";

export const ProjectParamsSchema = z.object({
  id: z.string(),
});

export type ProjectParamsObject = z.infer<typeof ProjectParamsSchema>;

export const ListProjectsQuerySchema = z.object({
  workspaceId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.string().optional(),
});

export type ListProjectsQueryObject = z.infer<typeof ListProjectsQuerySchema>;

export const ProjectHistoryQuerySchema = z.object({
  branch: z.string().optional(),
  branchId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ProjectHistoryQueryObject = z.infer<
  typeof ProjectHistoryQuerySchema
>;

export const ProjectDiffQuerySchema = z.object({
  commitHash: z.string().min(1),
});

export type ProjectDiffQueryObject = z.infer<typeof ProjectDiffQuerySchema>;
