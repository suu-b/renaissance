import { z } from "zod";

export const ListChaptersQuerySchema = z.object({
    projectId: z.string()
});

export type ListChaptersQueryObject = z.infer<typeof ListChaptersQuerySchema>;

export const ChapterParamsSchema = z.object({
    id: z.string()
});

export type ChapterParamsObject = z.infer<typeof ChapterParamsSchema>;

export const ChapterContentQuerySchema = z.object({
    branch: z.string().optional()
});

export type ChapterContentQueryObject = z.infer<typeof ChapterContentQuerySchema>;

export const ChapterDiffQuerySchema = z.object({
    commitHash: z.string()
});

export type ChapterDiffQueryObject = z.infer<typeof ChapterDiffQuerySchema>;
