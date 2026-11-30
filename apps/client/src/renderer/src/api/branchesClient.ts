import { z } from 'zod';
import { BranchSchema, type BranchObject } from '@renaissance/shared';
import { request } from './client';

export interface CreateBranchParams {
  projectId: string;
  name: string;
  fromBranch?: string;
}

export interface DiffBranchesParams {
  projectId: string;
  base: string;
  target: string;
}

export interface MergeBranchesParams {
  projectId: string;
  source: string;
  target: string;
  message?: string;
}

export const branchesClient = {
  async list(projectId: string): Promise<BranchObject[]> {
    const query = new URLSearchParams({ projectId });
    const rawData = await request<unknown>(`/api/v1/branches?${query.toString()}`, {
      method: 'GET'
    });
    return z.array(BranchSchema).parse(rawData);
  },

  async create(body: CreateBranchParams): Promise<BranchObject> {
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

  async diff(body: DiffBranchesParams): Promise<{ changedFiles: string[]; diffs: any[] }> {
    return request<{ changedFiles: string[]; diffs: any[] }>('/api/v1/branches/diff', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  },

  async merge(body: MergeBranchesParams): Promise<{ success: boolean; message: string }> {
    return request<{ success: boolean; message: string }>('/api/v1/branches/merge', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  }
};
