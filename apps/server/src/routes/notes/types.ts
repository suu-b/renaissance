import { z } from "zod";

export const NoteParamsSchema = z.object({
  id: z.string(),
});

export type NoteParamsObject = z.infer<typeof NoteParamsSchema>;

export const NoteQuerySchema = z.object({
  workspaceId: z.string().min(1),
  user_id: z.string().optional(),
});

export type NoteQueryObject = z.infer<typeof NoteQuerySchema>;
