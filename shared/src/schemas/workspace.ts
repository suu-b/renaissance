import { z } from "zod";

export const WorkspaceSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export type WorkspaceObject = z.infer<typeof WorkspaceSchema>;

export const CreateWorkspaceRequestSchema = z.object({
  name: z.string().min(1),
});

export type CreateWorkspaceRequestObject = z.infer<
  typeof CreateWorkspaceRequestSchema
>;

export const UpdateWorkspaceRequestSchema = z.object({
  name: z.string().min(1),
});

export type UpdateWorkspaceRequestObject = z.infer<
  typeof UpdateWorkspaceRequestSchema
>;

export const ReconcileWorkspacesRequestSchema = z.object({
  user_id: z.string().optional(),
});

export type ReconcileWorkspacesRequestObject = z.infer<
  typeof ReconcileWorkspacesRequestSchema
>;

export const ReconciledWorkspaceItemSchema = z.object({
  id: z.string().nullable(),
  name: z.string(),
  path: z.string(),
  status: z.enum(["verified", "recreated", "orphan"]),
  userId: z.string().nullable(),
});

export type ReconciledWorkspaceItemObject = z.infer<
  typeof ReconciledWorkspaceItemSchema
>;

export const ReconcileWorkspacesResponseSchema = z.object({
  workspaces: z.array(ReconciledWorkspaceItemSchema),
});

export type ReconcileWorkspacesResponseObject = z.infer<
  typeof ReconcileWorkspacesResponseSchema
>;
