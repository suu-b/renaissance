import { z } from "zod";

export const WorkspaceParamsSchema = z.object({
  id: z.string(),
});

export type WorkspaceParamsObject = z.infer<typeof WorkspaceParamsSchema>;

export const WorkspaceQuerySchema = z.object({
  user_id: z.string().optional(),
});

export type WorkspaceQueryObject = z.infer<typeof WorkspaceQuerySchema>;

export const WorkspaceReconcileQuerySchema = z.object({
  user_id: z.string().optional(),
});

export type WorkspaceReconcileQueryObject = z.infer<
  typeof WorkspaceReconcileQuerySchema
>;
