declare const __API_BASE_URL__: string;
export const API_BASE_URL = __API_BASE_URL__;

export class ApiError extends Error {
  constructor(message: string, public status = 0, public code = 'network_error',
              public retryAfter: string | null = null, public fields: Record<string, string[]> | null = null) { super(message); }
}

export async function apiRequest<T>(path: string, options: {
  token?: string; method?: string; body?: unknown; signal?: AbortSignal;
} = {}): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  options.signal?.addEventListener('abort', abort, { once: true });
  if (options.signal?.aborted) controller.abort();
  const timer = setTimeout(abort, 12_000);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || 'GET', credentials: 'omit', cache: 'no-store',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Token ${options.token}` } : {}),
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });
    const json = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      throw new ApiError(json?.error?.message || 'The request could not be completed. Try again.',
        response.status, json?.error?.code || 'request_error', response.headers.get('Retry-After'), json?.error?.fields || null);
    }
    if (response.status === 204) return undefined as T;
    if (!json || !Object.hasOwn(json, 'data')) throw new ApiError('The server returned an unexpected response. Try again.', response.status, 'invalid_response');
    return json.data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('Unable to reach the server. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abort);
  }
}
