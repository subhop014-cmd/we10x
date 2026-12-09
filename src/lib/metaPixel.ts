export type MetaStandardEventName = 'PageView' | 'ViewContent' | 'InitiateCheckout' | 'Purchase';

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[][];
      loaded?: boolean;
      version?: string;
      push?: (...args: unknown[]) => void;
    };
    _fbq?: unknown;
  }
}

export function createMetaEventId(prefix = 'evt'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getBrowserCookie(name: string): string {
  if (typeof document === 'undefined' || !document.cookie) return '';
  const target = `${name}=`;
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(target)) {
      return decodeURIComponent(trimmed.slice(target.length));
    }
  }
  return '';
}

export interface MetaEventPayload {
  eventName: MetaStandardEventName;
  eventId?: string;
  value?: number;
  currency?: string;
  contentIds?: string[];
  contentName?: string;
  numItems?: number;
  orderId?: string;
}

export function trackMetaBrowserOnly(payload: MetaEventPayload): void {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;

  const customData: Record<string, unknown> = {};
  if (typeof payload.value === 'number' && Number.isFinite(payload.value)) {
    customData.value = payload.value;
    customData.currency = payload.currency || 'INR';
  }
  if (payload.contentIds && payload.contentIds.length > 0) {
    customData.content_ids = payload.contentIds;
    customData.content_type = 'product';
  }
  if (payload.contentName) {
    customData.content_name = payload.contentName;
  }
  if (typeof payload.numItems === 'number') {
    customData.num_items = payload.numItems;
  }
  if (payload.orderId) {
    customData.order_id = payload.orderId;
  }

  const options = payload.eventId ? { eventID: payload.eventId } : undefined;
  window.fbq('track', payload.eventName, customData, options);
}

export function trackMetaEvent(payload: MetaEventPayload): string {
  const eventId = payload.eventId || createMetaEventId(payload.eventName.toLowerCase());
  trackMetaBrowserOnly({ ...payload, eventId });

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    const fbp = getBrowserCookie('_fbp');
    const fbc = getBrowserCookie('_fbc');
    void fetch('/api/meta/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      credentials: 'include',
      body: JSON.stringify({
        eventName: payload.eventName,
        eventId,
        eventSourceUrl: window.location.href,
        value: payload.value,
        currency: payload.currency || 'INR',
        contentIds: payload.contentIds,
        contentName: payload.contentName,
        numItems: payload.numItems,
        fbp: fbp || undefined,
        fbc: fbc || undefined,
      }),
    }).catch(() => {});
  }

  return eventId;
}
