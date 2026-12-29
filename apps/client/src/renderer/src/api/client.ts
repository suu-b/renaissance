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
  const carResult = CARObjectSchema.safeParse(rawJson);

  if (!carResult.success) {
    const fallbackMessage =
      typeof rawJson === 'object' &&
      rawJson !== null &&
      'message' in rawJson &&
      typeof (rawJson as { message?: unknown }).message === 'string'
        ? (rawJson as { message: string }).message
        : `Request failed (${response.status})`;
    throw new Error(fallbackMessage);
  }

  const car = carResult.data;
  if (!car.success) {
    throw new Error(car.error.message);
  }

  return car.data as T;
}
