import { z } from "zod";

export const ListBranchesQuerySchema = z.object({
    projectId: z.string()
});

export type ListBranchesQueryObject = z.infer<typeof ListBranchesQuerySchema>;

export const BranchParamsSchema = z.object({
    id: z.string()
});

export type BranchParamsObject = z.infer<typeof BranchParamsSchema>;

export const CreateBranchBodySchema = z.object({
    projectId: z.string(),
    name: z.string().min(1),
    fromBranch: z.string().optional()
});

export type CreateBranchBodyObject = z.infer<typeof CreateBranchBodySchema>;

export const DiffBranchesBodySchema = z.object({
    projectId: z.string(),
    base: z.string().min(1),
    target: z.string().min(1)
});

export type DiffBranchesBodyObject = z.infer<typeof DiffBranchesBodySchema>;

export const MergeBranchesBodySchema = z.object({
    projectId: z.string(),
    source: z.string().min(1),
    target: z.string().min(1),
    message: z.string().optional()
});

export type MergeBranchesBodyObject = z.infer<typeof MergeBranchesBodySchema>;
