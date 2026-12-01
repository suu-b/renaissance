import { z } from 'zod';
import {
  BranchSchema,
  type BranchObject,
  type CreateBranchRequestObject,
  type GetBranchDiffRequestObject,
  type GetBranchDiffResponseObject,
  type MergeBranchRequestObject,
  type MergeBranchResponseObject
} from '@renaissance/shared';
import { request } from './client';

export const branchesClient = {
  async list(projectId: string): Promise<BranchObject[]> {
    const query = new URLSearchParams({ projectId });
    const rawData = await request<unknown>(`/api/v1/branches?${query.toString()}`, {
      method: 'GET'
    });
    return z.array(BranchSchema).parse(rawData);
  },

  async create(body: CreateBranchRequestObject): Promise<BranchObject> {
    const rawData = await request<unknown>('/api/v1/branches', {
      method: 'POST',
      body: JSON.stringify(body)
    });
    return BranchSchema.parse(rawData);
  },

  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    return request<{ id: string; deleted: boolean }>(`/api/v1/branches/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  },

  async diff(body: GetBranchDiffRequestObject): Promise<GetBranchDiffResponseObject> {
    return request<GetBranchDiffResponseObject>('/api/v1/branches/diff', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  },

  async merge(body: MergeBranchRequestObject): Promise<MergeBranchResponseObject> {
    return request<MergeBranchResponseObject>('/api/v1/branches/merge', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  }
};
