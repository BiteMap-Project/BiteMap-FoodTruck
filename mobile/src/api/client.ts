import type { ZodType } from 'zod';

import { apiOrigin, type ApiSettings } from './config.ts';

type Failure = 'configuration' | 'cancelled' | 'timeout' | 'network' | 'http' | 'invalid-response';

export class ApiError extends Error {
  readonly kind: Failure;
  readonly status?: number;
  readonly retryAt?: number;

  constructor(kind: Failure, status?: number, retryAt?: number) {
    super(kind);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.retryAt = retryAt;
  }
}

function retryTime(header: string | null) {
  if (!header) return undefined;
  const at = /^\d+$/.test(header) ? Date.now() + Number(header) * 1000 : Date.parse(header);
  return Number.isFinite(at) && at > Date.now() ? at : undefined;
}

export function createPublicApi(settings: ApiSettings, timeoutMs = 10_000) {
  const origin = apiOrigin(settings);

  async function get<T>(path: `/api/${string}`, schema: ZodType<T>,
    query: Record<string, string>, signal: AbortSignal): Promise<T> {
    if (!origin || !/^\/api\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(path)) {
      throw new ApiError('configuration');
    }
    if (signal.aborted) throw new ApiError('cancelled');
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal.addEventListener('abort', cancel);
    const timer = setTimeout(cancel, timeoutMs);
    try {
      const params = new URLSearchParams(query).toString();
      const response = await fetch(origin + path + (params ? '?' + params : ''), {
        headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
        credentials: 'omit',
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new ApiError('http', response.status, retryTime(response.headers.get('Retry-After')));
      }
      // Only endpoints with a nullable response schema may return no content.
      if (response.status === 204) {
        const empty = schema.safeParse(null);
        if (empty.success) return empty.data;
        throw new ApiError('invalid-response');
      }
      if (!/^application\/json\b/i.test(response.headers.get('Content-Type') ?? '')) {
        throw new ApiError('invalid-response');
      }
      const body: unknown = await response.json();
      if (controller.signal.aborted) throw new ApiError('cancelled');
      const result = schema.safeParse(body);
      if (!result.success) throw new ApiError('invalid-response');
      return result.data;
    } catch (error) {
      if (signal.aborted) throw new ApiError('cancelled');
      if (controller.signal.aborted) throw new ApiError('timeout');
      if (error instanceof ApiError) throw error;
      throw new ApiError(error instanceof SyntaxError ? 'invalid-response' : 'network');
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
    }
  }

  return { get, origin };
}

export type PublicApi = ReturnType<typeof createPublicApi>;
