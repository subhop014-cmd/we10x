import { useEffect, useRef } from 'react';

export type TrackingSource = 'home' | 'popular' | 'love' | 'books' | 'book_detail';

interface QueuedBookEvent {
  bookId: number;
  eventType: 'impression' | 'click';
  source: TrackingSource;
}

const VISITOR_STORAGE_KEY = 'we10x_vid';
let memoryVisitorId = '';

export function getVisitorId(): string {
  if (memoryVisitorId) return memoryVisitorId;
  if (typeof window === 'undefined') return 'srv_visitor';
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,64}$/.test(existing)) {
      memoryVisitorId = existing;
      return existing;
    }
    const generated =
      'v_' +
      Date.now().toString(36) +
      '_' +
      Math.random().toString(36).slice(2, 10);
    window.localStorage.setItem(VISITOR_STORAGE_KEY, generated);
    memoryVisitorId = generated;
    return generated;
  } catch {
    memoryVisitorId = 'v_' + Math.random().toString(36).slice(2, 12);
    return memoryVisitorId;
  }
}

const pendingQueue: QueuedBookEvent[] = [];
const sessionImpressionsSent = new Set<string>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let listenersBound = false;

export function flushTrackingEvents(useBeacon = false): void {
  if (typeof window === 'undefined' || pendingQueue.length === 0) return;
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }

  const batch = pendingQueue.splice(0, 25);
  const payload = JSON.stringify({
    visitorId: getVisitorId(),
    events: batch,
  });

  if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon('/api/analytics/track', blob);
      if (pendingQueue.length > 0) flushTrackingEvents(true);
      return;
    } catch {
      // Fallback to fetch
    }
  }

  void fetch('/api/analytics/track', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    keepalive: true,
    credentials: 'same-origin',
  }).catch(() => {});

  if (pendingQueue.length > 0) {
    flushTimer = setTimeout(() => flushTrackingEvents(false), 400);
  }
}

function bindLifecycleFlush() {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;
  window.addEventListener('pagehide', () => flushTrackingEvents(true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushTrackingEvents(true);
    }
  });
}

function enqueueEvent(ev: QueuedBookEvent, immediate = false) {
  if (typeof window === 'undefined' || !Number.isInteger(ev.bookId) || ev.bookId <= 0) return;
  bindLifecycleFlush();
  pendingQueue.push(ev);

  if (immediate || pendingQueue.length >= 12) {
    flushTrackingEvents(false);
    return;
  }
  if (!flushTimer) {
    flushTimer = setTimeout(() => flushTrackingEvents(false), 650);
  }
}

export function trackBookImpression(bookId: number, source: TrackingSource): void {
  const key = `${source}:${bookId}`;
  if (sessionImpressionsSent.has(key)) return;
  sessionImpressionsSent.add(key);
  enqueueEvent({ bookId, eventType: 'impression', source }, false);
}

export function trackBookClick(bookId: number, source: TrackingSource): void {
  enqueueEvent({ bookId, eventType: 'click', source }, true);
}

export function useBookImpressionRef(bookId: number, source: TrackingSource) {
  const elRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const node = elRef.current;
    if (!node || !bookId || typeof IntersectionObserver === 'undefined') {
      if (bookId) {
        trackBookImpression(bookId, source);
      }
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
            trackBookImpression(bookId, source);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: [0.35] }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [bookId, source]);

  return elRef;
}
