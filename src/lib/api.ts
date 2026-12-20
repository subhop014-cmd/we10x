// In-memory session token (never stored in localStorage/sessionStorage)
let memoryAuthToken: string | null = null;

export function setMemoryAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getMemoryAuthToken(): string | null {
  return memoryAuthToken;
}

const CATALOG_CHANNEL_NAME = 'we10x_catalog_sync';
const CATALOG_STORAGE_KEY = 'we10x_catalog_updated_at';

export function broadcastCatalogChange(): void {
  const ts = String(Date.now());
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CATALOG_CHANNEL_NAME);
      ch.postMessage({ type: 'catalog-updated', ts });
      ch.close();
    }
  } catch {
    // Ignore if unavailable
  }
  try {
    window.localStorage.setItem(CATALOG_STORAGE_KEY, ts);
  } catch {
    // Ignore storage access errors in restricted iframes
  }
}

export function subscribeCatalogChanges(onChange: () => void): () => void {
  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(CATALOG_CHANNEL_NAME);
      ch.onmessage = (event) => {
        if (event.data?.type === 'catalog-updated') {
          onChange();
        }
      };
    }
  } catch {
    ch = null;
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === CATALOG_STORAGE_KEY) {
      onChange();
    }
  };
  const onFocus = () => {
    onChange();
  };
  const onVisibility = () => {
    if (document.visibilityState === 'visible') {
      onChange();
    }
  };

  window.addEventListener('storage', onStorage);
  window.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    if (ch) {
      try {
        ch.close();
      } catch {
        // ignore
      }
    }
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (memoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      data?: Record<string, unknown>;
    };
    err.status = res.status;
    err.data = data || undefined;
    throw err;
  }

  return data as T;
}
