import { CARObjectSchema } from '@renaissance/shared';
import { config } from '../config';

export async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  if (!config.serverUrl) {
    throw new Error('Server URL is not configured');
  }

  const response = await fetch(`${config.serverUrl}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  });

  const rawJson = await response.json();
  const car = CARObjectSchema.parse(rawJson);

  if (!car.success) {
    throw new Error(car.error.message);
  }

  return car.data as T;
}
