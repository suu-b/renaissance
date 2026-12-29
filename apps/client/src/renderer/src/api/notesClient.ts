import { z } from 'zod';
import {
  NoteSchema,
  type CreateNoteRequestObject,
  type NoteObject
} from '@renaissance/shared';
import { request } from './client';

export const ListNotesResponseDataSchema = z.object({
  notes: z.array(NoteSchema)
});

export type ListNotesResponseData = z.infer<typeof ListNotesResponseDataSchema>;

export const notesClient = {
  async list(workspaceId: string, userId?: string): Promise<NoteObject[]> {
    const query = new URLSearchParams({ workspaceId });
    if (userId) query.set('user_id', userId);

    const endpoint = `/api/v1/notes?${query.toString()}`;
    const rawData = await request<unknown>(endpoint, { method: 'GET' });
    const parsed = ListNotesResponseDataSchema.parse(rawData);
    return parsed.notes;
  },

  async create(body: CreateNoteRequestObject): Promise<NoteObject> {
    const rawData = await request<unknown>('/api/v1/notes', {
      method: 'POST',
      body: JSON.stringify(body)
    });
    return NoteSchema.parse(rawData);
  },

  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    return request<{ id: string; deleted: boolean }>(`/api/v1/notes/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  }
};
