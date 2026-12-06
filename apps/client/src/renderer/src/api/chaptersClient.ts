import { z } from 'zod';
import {
  ChapterSchema,
  type ChapterObject,
  type CreateChapterRequestObject,
  type UpdateChapterRequestObject,
  type SaveChapterRequest
} from '@renaissance/shared';
import { request } from './client';

export interface ChapterContentResponse {
  id: string;
  project: string;
  name: string;
  content: any[];
}

export const chaptersClient = {
  async list(projectId: string, branchId?: string): Promise<ChapterObject[]> {
    const query = new URLSearchParams({ projectId });
    if (branchId) query.set('branchId', branchId);
    const rawData = await request<unknown>(`/api/v1/chapters?${query.toString()}`, {
      method: 'GET'
    });
    return z.array(ChapterSchema).parse(rawData);
  },

  async getById(id: string, branchId?: string): Promise<ChapterObject> {
    const query = new URLSearchParams();
    if (branchId) query.set('branchId', branchId);
    const qs = query.toString();
    const rawData = await request<unknown>(
      `/api/v1/chapters/${encodeURIComponent(id)}${qs ? `?${qs}` : ''}`,
      {
        method: 'GET'
      }
    );
    return ChapterSchema.parse(rawData);
  },

  async create(body: CreateChapterRequestObject): Promise<ChapterObject> {
    const rawData = await request<unknown>('/api/v1/chapters', {
      method: 'POST',
      body: JSON.stringify(body)
    });
    return ChapterSchema.parse(rawData);
  },

  async update(id: string, body: UpdateChapterRequestObject): Promise<ChapterObject> {
    const rawData = await request<unknown>(`/api/v1/chapters/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body)
    });
    return ChapterSchema.parse(rawData);
  },

  async delete(id: string, branchId?: string): Promise<{ id: string; deleted: boolean }> {
    const query = new URLSearchParams();
    if (branchId) query.set('branchId', branchId);
    const qs = query.toString();
    return request<{ id: string; deleted: boolean }>(
      `/api/v1/chapters/${encodeURIComponent(id)}${qs ? `?${qs}` : ''}`,
      {
        method: 'DELETE'
      }
    );
  },

  async getContent(id: string, branch?: string): Promise<ChapterContentResponse> {
    const query = new URLSearchParams();
    if (branch) query.set('branch', branch);
    const qs = query.toString();
    return request<ChapterContentResponse>(
      `/api/v1/chapters/${encodeURIComponent(id)}/content${qs ? `?${qs}` : ''}`,
      {
        method: 'GET'
      }
    );
  },

  async saveContent(
    id: string,
    body: SaveChapterRequest
  ): Promise<{ id: string; saved: boolean; message: string }> {
    return request<{ id: string; saved: boolean; message: string }>(
      `/api/v1/chapters/${encodeURIComponent(id)}/content`,
      {
        method: 'PUT',
        body: JSON.stringify(body)
      }
    );
  },

  async getDiff(id: string, commitHash?: string): Promise<{ diff: any }> {
    const query = new URLSearchParams();
    if (commitHash) query.set('commitHash', commitHash);
    const qs = query.toString();
    return request<{ diff: any }>(
      `/api/v1/chapters/${encodeURIComponent(id)}/diff${qs ? `?${qs}` : ''}`,
      {
        method: 'GET'
      }
    );
  },

  async bulkDelete(ids: string[], branchId?: string): Promise<{ deletedCount: number }> {
    return request<{ deletedCount: number }>('/api/v1/chapters/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ ids, ...(branchId ? { branchId } : {}) })
    });
  }
};
