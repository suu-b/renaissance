import { UserSchema, type UserObject } from '@renaissance/shared';
import { request } from './client';

export const userClient = {
  async updateDisplayName(displayName: string): Promise<UserObject> {
    const rawData = await request<unknown>('/api/v1/user', {
      method: 'PATCH',
      body: JSON.stringify({ displayName })
    });
    return UserSchema.parse(rawData);
  }
};
