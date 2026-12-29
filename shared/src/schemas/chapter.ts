import { z } from "zod";

export const ChapterSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export type ChapterObject = z.infer<typeof ChapterSchema>;

export const CreateChapterRequestSchema = z.object({
  projectId: z.string().min(1),
  name: z.string().min(1),
  content: z.any().optional(),
  branchId: z.string().optional(),
});

export type CreateChapterRequestObject = z.infer<
  typeof CreateChapterRequestSchema
>;

export const UpdateChapterRequestSchema = z.object({
  name: z.string().min(1),
  branchId: z.string().optional(),
});

export type UpdateChapterRequestObject = z.infer<
  typeof UpdateChapterRequestSchema
>;

export const ChapterContentSchema = z.object({
  id: z.string(),
  project: z.string(),
  name: z.string(),
  content: z.array(
    z.object({
      type: z.string(),
      children: z.array(
        z.object({
          text: z.string(),
        }),
      ),
    }),
  ),
});

export type ChapterContentObject = z.infer<typeof ChapterContentSchema>;

export const SlateElementSchema = z
  .object({
    type: z.string(),
    children: z.array(z.unknown()),
  })
  .passthrough();

export const SaveChapterRequestSchema = z.object({
  content: z.union([z.string(), z.array(SlateElementSchema)]),
  message: z.string().default("Update chapter"),
  branchId: z.string().optional(),
  branch: z.string().optional(),
});

export type SaveChapterRequest = z.infer<typeof SaveChapterRequestSchema>;

export const BulkDeleteChapterRequestSchema = z.object({
  ids: z.array(z.string()).min(1),
  branchId: z.string().optional(),
});

export type BulkDeleteChapterRequestObject = z.infer<
  typeof BulkDeleteChapterRequestSchema
>;
