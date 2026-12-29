import { CARObjectSchema } from '@renaissance/shared';
import { config, initializeServerUrl } from '../config';

export async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const baseUrl = config.serverUrl ?? (await initializeServerUrl());
  if (!baseUrl) {
    throw new Error('Server URL is not configured');
  }

  const headers: HeadersInit = {
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers
  };

  const response = await fetch(`${baseUrl}${endpoint}`, {
    ...options,
    headers
  });

  const rawJson = await response.json();
  const car = CARObjectSchema.parse(rawJson);

  if (!car.success) {
    throw new Error(car.error.message);
  }

  return car.data as T;
}
