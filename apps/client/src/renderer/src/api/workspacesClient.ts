import { z } from 'zod';
import {
  WorkspaceSchema,
  type CreateWorkspaceRequestObject,
  type WorkspaceObject
} from '@renaissance/shared';
import { request } from './client';

export const ListWorkspacesResponseDataSchema = z.object({
  workspaces: z.array(WorkspaceSchema)
});

export type ListWorkspacesResponseData = z.infer<typeof ListWorkspacesResponseDataSchema>;

export const CreatedWorkspaceSchema = WorkspaceSchema.extend({
  path: z.string().optional()
});

export type CreatedWorkspace = z.infer<typeof CreatedWorkspaceSchema>;

export const workspacesClient = {
  async list(userId?: string): Promise<WorkspaceObject[]> {
    const query = new URLSearchParams();
    if (userId) query.set('user_id', userId);

    const qs = query.toString();
    const endpoint = `/api/v1/workspaces${qs ? `?${qs}` : ''}`;
    const rawData = await request<unknown>(endpoint, { method: 'GET' });
    const parsed = ListWorkspacesResponseDataSchema.parse(rawData);
    return parsed.workspaces;
  },

  async create(body: CreateWorkspaceRequestObject): Promise<CreatedWorkspace> {
    const rawData = await request<unknown>('/api/v1/workspaces', {
      method: 'POST',
      body: JSON.stringify(body)
    });
    return CreatedWorkspaceSchema.parse(rawData);
  },

  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    return request<{ id: string; deleted: boolean }>(
      `/api/v1/workspaces/${encodeURIComponent(id)}`,
      {
        method: 'DELETE'
      }
    );
  }
};
