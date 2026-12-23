// Optional backend base URL override. Never required: the frontend runs
// standalone on static hosts such as GitHub Pages with no API URL configured.
const RAW_API_BASE =
  typeof import.meta.env.VITE_API_BASE_URL === 'string'
    ? import.meta.env.VITE_API_BASE_URL.trim().replace(/\/+$/, '')
    : '';

let backendMarkedUnavailable = false;

export function isStaticFrontendOnly(): boolean {
  if (typeof window === 'undefined') return false;
  if (RAW_API_BASE) return false;
  if (backendMarkedUnavailable) return true;
  return window.location.hostname.endsWith('.github.io');
}

export function markBackendUnavailable(): void {
  if (!RAW_API_BASE) {
    backendMarkedUnavailable = true;
  }
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return RAW_API_BASE ? `${RAW_API_BASE}${normalized}` : normalized;
}

export function buildWsUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (RAW_API_BASE) {
    try {
      const parsed = new URL(RAW_API_BASE);
      const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${wsProto}//${parsed.host}${parsed.pathname.replace(/\/+$/, '')}${normalized}`;
    } catch {
      // Fall back to current origin if custom base URL is malformed
    }
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${normalized}`;
}

export async function readJsonSafe<T>(res: Response): Promise<{
  data: T | null;
  unavailable?: boolean;
  errorMessage?: string;
}> {
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      const data = (await res.json()) as T;
      return {data};
    } catch {
      return {data: null, errorMessage: 'Received an unreadable response from the server.'};
    }
  }

  // Non-JSON responses (e.g. HTML 404 page from a static host) mean no API backend is attached.
  if (res.status === 404 || res.status === 405 || contentType.includes('text/html')) {
    markBackendUnavailable();
    return {
      data: null,
      unavailable: true,
      errorMessage: 'Online AI features are currently unavailable in standalone mode.',
    };
  }

  return {
    data: null,
    unavailable: true,
    errorMessage: 'Online AI features are temporarily unavailable.',
  };
}
