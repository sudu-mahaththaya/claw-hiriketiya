import type { PublicEventResponse, PublicEventsResponse } from './types';

const STATIC_DEMO = import.meta.env.VITE_STATIC_DEMO === '1';
let demoSnapshot: Promise<{ events: PublicEventsResponse; bySlug: Record<string, PublicEventResponse> }> | null = null;

function loadDemoSnapshot() {
  if (!demoSnapshot) {
    demoSnapshot = fetch(`${import.meta.env.BASE_URL}demo-data.json`).then(async (res) => {
      if (!res.ok) throw new ApiError('The demo data could not load.', res.status);
      return res.json();
    });
  }
  return demoSnapshot;
}

/**
 * Custom error class for API failures.
 * Carries the HTTP status code for programmatic handling.
 */
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
};

/**
 * Generic API request helper.
 * Handles static demo mode (GitHub Pages) by serving from a cached snapshot,
 * and normal mode by fetching from the Express server.
 * Throws ApiError on non-OK responses or network failures.
 */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body } = options;

  /* GitHub Pages is static: public reads come from a snapshot; staff actions need the server. */
  if (STATIC_DEMO && path.startsWith('/api/')) {
    if (method === 'GET' && path === '/api/public/events') {
      return (await loadDemoSnapshot()).events as T;
    }
    const match = method === 'GET' ? /^\/api\/public\/events\/([^/]+)$/.exec(path) : null;
    if (match) {
      const slug = decodeURIComponent(match[1]);
      const event = (await loadDemoSnapshot()).bySlug[slug];
      if (event) return event as T;
      throw new ApiError('That night was not found.', 404);
    }
    throw new ApiError('This GitHub Pages build is a read-only demo. The staff desk needs the Node server.', 503);
  }

  const init: RequestInit = { method, credentials: 'same-origin', headers: {} };
  if (body instanceof FormData) {
    init.body = body;
  } else if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' };
    init.body = JSON.stringify(body);
  }
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(typeof json?.error === 'string' ? json.error : `Request failed (${res.status})`, res.status);
  }
  return json as T;
}

type TrackType = 'ticket_click' | 'whatsapp_click' | 'map_click' | 'vip_click' | 'calendar_click';

/** Record a click without slowing the visitor down. */
export function track(type: TrackType, placement: string, eventId?: number | null): void {
  try {
    const params = { placement, event_id: eventId ?? null };
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    if (typeof w.gtag === 'function') w.gtag('event', type, params);
    if (!STATIC_DEMO) {
      void fetch('/api/track', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type, placement, eventId: eventId ?? null, path: window.location.pathname }),
        keepalive: true,
      }).catch(() => undefined);
    }
  } catch {
    /* tracking must never block a link */
  }
}
