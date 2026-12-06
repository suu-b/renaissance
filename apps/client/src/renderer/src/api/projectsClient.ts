import { z } from 'zod';
import {
  CommitDiffResponseSchema,
  ProjectSchema,
  type CommitDiffResponseObject,
  type ProjectObject,
  type CreateProjectRequestObject,
  type UpdateProjectRequestObject,
  type SearchProjectRequestObject,
  type GitCommit
} from '@renaissance/shared';
import { request } from './client';

export const ListProjectsResponseDataSchema = z.object({
  projects: z.array(ProjectSchema),
  total: z.number(),
  limit: z.number(),
  offset: z.number()
});

export type ListProjectsResponseData = z.infer<typeof ListProjectsResponseDataSchema>;

export interface ListProjectsParams {
  workspaceId?: string;
  limit?: number;
  offset?: number;
  sort?: string;
}

export interface ProjectHistoryParams {
  branch?: string;
  branchId?: string;
  limit?: number;
}

export const projectsClient = {
  async list(params?: ListProjectsParams): Promise<ListProjectsResponseData> {
    const query = new URLSearchParams();
    if (params?.workspaceId) query.set('workspaceId', params.workspaceId);
    if (params?.limit !== undefined) query.set('limit', String(params.limit));
    if (params?.offset !== undefined) query.set('offset', String(params.offset));
    if (params?.sort) query.set('sort', params.sort);

    const qs = query.toString();
    const endpoint = `/api/v1/projects${qs ? `?${qs}` : ''}`;
    const rawData = await request<unknown>(endpoint, { method: 'GET' });
    return ListProjectsResponseDataSchema.parse(rawData);
  },

  async search(body: SearchProjectRequestObject): Promise<ListProjectsResponseData> {
    const rawData = await request<unknown>('/api/v1/projects/search', {
      method: 'POST',
      body: JSON.stringify(body)
    });
    return ListProjectsResponseDataSchema.parse(rawData);
  },

  async getById(id: string): Promise<ProjectObject> {
    const rawData = await request<unknown>(`/api/v1/projects/${encodeURIComponent(id)}`, {
      method: 'GET'
    });
    return ProjectSchema.parse(rawData);
  },

  async create(body: CreateProjectRequestObject): Promise<ProjectObject> {
    const rawData = await request<unknown>('/api/v1/projects', {
      method: 'POST',
      body: JSON.stringify(body)
    });
    return ProjectSchema.parse(rawData);
  },

  async update(id: string, body: UpdateProjectRequestObject): Promise<ProjectObject> {
    const rawData = await request<unknown>(`/api/v1/projects/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body)
    });
    return ProjectSchema.parse(rawData);
  },

  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    return request<{ id: string; deleted: boolean }>(`/api/v1/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  },

  async getHistory(id: string, params?: ProjectHistoryParams): Promise<GitCommit[]> {
    const query = new URLSearchParams();
    if (params?.branch) query.set('branch', params.branch);
    if (params?.branchId) query.set('branchId', params.branchId);
    if (params?.limit !== undefined) query.set('limit', String(params.limit));

    const qs = query.toString();
    const endpoint = `/api/v1/projects/${encodeURIComponent(id)}/history${qs ? `?${qs}` : ''}`;
    return request<GitCommit[]>(endpoint, { method: 'GET' });
  },

  async getCommitDiff(id: string, commitHash: string): Promise<CommitDiffResponseObject> {
    const query = new URLSearchParams({ commitHash });
    const rawData = await request<unknown>(
      `/api/v1/projects/${encodeURIComponent(id)}/diff?${query.toString()}`,
      { method: 'GET' }
    );
    return CommitDiffResponseSchema.parse(rawData);
  }
};
