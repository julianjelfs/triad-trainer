/** Thin typed wrapper over the FastAPI backend. Vite proxies /api in dev. */
import type { TeacherEvent } from './teacher/types';
import type { Settings } from './types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Away from the house and off the tailnet, the Pi's address can hang rather
 * than fail. Give up after this long and let the app carry on without it.
 */
const TIMEOUT_MS = 4000;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS),
    ...init
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new ApiError(response.status, detail || response.statusText);
  }

  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

export type Api = typeof api;

export const api = {
  getSettings: () => request<Settings>('/settings'),

  saveSettings: (settings: Settings) =>
    request<Settings>('/settings', { method: 'PUT', body: JSON.stringify(settings) }),

  /** Sends events the Pi may not have. Ones it already holds are ignored. */
  pushEvents: (events: TeacherEvent[]) =>
    request<{ stored: number }>('/events', { method: 'POST', body: JSON.stringify({ events }) }),

  /** Events the Pi took in after position `after` in its own order. */
  pullEvents: (after: number) =>
    request<{ events: TeacherEvent[]; last: number }>(`/events?after=${after}`),

  /** An exit-test take. The Pi refuses one that no exit test names. */
  uploadTake: async (id: string, take: Blob) => {
    const response = await fetch(`/api/recordings/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'audio/wav' },
      body: take,
      signal: AbortSignal.timeout(60_000)
    });
    if (!response.ok) throw new ApiError(response.status, await response.text());
  }
};

/** Where a take the Pi holds can be played from. */
export function takeUrl(id: string): string {
  return `/api/recordings/${encodeURIComponent(id)}`;
}
