import { z } from "zod";

export const ListBranchesQuerySchema = z.object({
  projectId: z.string(),
});

export type ListBranchesQueryObject = z.infer<typeof ListBranchesQuerySchema>;

export const BranchParamsSchema = z.object({
  id: z.string(),
});

export type BranchParamsObject = z.infer<typeof BranchParamsSchema>;
