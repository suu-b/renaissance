import { z } from "zod";

export const NoteColorSchema = z.enum(["butter", "sky", "sage", "blush"]);

export type NoteColor = z.infer<typeof NoteColorSchema>;

export const NoteSchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string().min(1),
  color: NoteColorSchema,
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export type NoteObject = z.infer<typeof NoteSchema>;

export const CreateNoteRequestSchema = z.object({
  workspaceId: z.string().min(1),
  title: z.string().trim().default(""),
  content: z.string().trim().min(1),
  color: NoteColorSchema.default("butter"),
});

export type CreateNoteRequestObject = z.input<typeof CreateNoteRequestSchema>;
