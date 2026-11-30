import { z } from "zod";

export const CreateUserSchema = z.object({
    id: z.string().optional(),
    name: z.string().optional(),
    displayName: z.string().optional(),
    is_guest: z.boolean().optional()
});

export type CreateUserObject = z.infer<typeof CreateUserSchema>;

export const UpdateUserSchema = z.object({
    displayName: z.string().min(1)
});

export type UpdateUserObject = z.infer<typeof UpdateUserSchema>;

export const UserParamsSchema = z.object({
    id: z.string()
});

export type UserParamsObject = z.infer<typeof UserParamsSchema>;
