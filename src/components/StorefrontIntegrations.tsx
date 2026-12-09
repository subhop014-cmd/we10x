import { useEffect } from 'react';
import { trackMetaEvent } from '../lib/metaPixel.ts';
import type { CodeSnippet, PublicIntegrations, SnippetScope } from '../types.ts';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

interface StorefrontIntegrationsProps {
  integrations: PublicIntegrations | null;
  routeScope: SnippetScope | 'other';
  currentPath: string;
}

const GOOGLE_ATTR = 'data-we10x-google-kit';
const META_ATTR = 'data-we10x-meta-pixel';
const SNIPPET_ATTR = 'data-we10x-snippet-node';

function isSafeUrl(val: string): boolean {
  const trimmed = val.trim().toLowerCase();
  if (!trimmed) return true;
  if (trimmed.startsWith('javascript:') || trimmed.startsWith('vbscript:') || trimmed.startsWith('data:text/html')) {
    return false;
  }
  return true;
}

function mountNodeAtLocation(node: Node, location: CodeSnippet['location']): void {
  if (location === 'head') {
    document.head.appendChild(node);
  } else if (location === 'body_start') {
    document.body.insertBefore(node, document.body.firstChild);
  } else {
    document.body.appendChild(node);
  }
}

function mountHtmlSnippet(snippet: CodeSnippet): void {
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<!doctype html><html><head></head><body>${snippet.code}</body></html>`, 'text/html');
  const nodes = [...Array.from(doc.head.childNodes), ...Array.from(doc.body.childNodes)];

  for (const rawNode of nodes) {
    if (rawNode.nodeType === Node.ELEMENT_NODE) {
      const el = rawNode as Element;
      const tag = el.tagName.toLowerCase();

      if (tag === 'script') {
        const src = el.getAttribute('src') || '';
        if (src && !isSafeUrl(src)) continue;
        const script = document.createElement('script');
        for (const attr of Array.from(el.attributes)) {
          if (attr.name.toLowerCase().startsWith('on')) continue;
          if ((attr.name.toLowerCase() === 'src' || attr.name.toLowerCase() === 'href') && !isSafeUrl(attr.value)) {
            continue;
          }
          script.setAttribute(attr.name, attr.value);
        }
        if (el.textContent) {
          script.textContent = el.textContent;
        }
        script.setAttribute(SNIPPET_ATTR, snippet.id);
        mountNodeAtLocation(script, snippet.location);
      } else {
        const clone = document.importNode(el, true) as Element;
        const allEls = [clone, ...Array.from(clone.querySelectorAll('*'))];
        for (const item of allEls) {
          for (const attr of Array.from(item.attributes)) {
            const name = attr.name.toLowerCase();
            if ((name === 'href' || name === 'src' || name === 'action') && !isSafeUrl(attr.value)) {
              item.removeAttribute(attr.name);
            }
          }
        }
        clone.setAttribute(SNIPPET_ATTR, snippet.id);
        mountNodeAtLocation(clone, snippet.location);
      }
    }
  }
}

export function StorefrontIntegrations({
  integrations,
  routeScope,
  currentPath,
}: StorefrontIntegrationsProps) {
  const googleKit = integrations?.googleKit;
  const metaPixel = integrations?.metaPixel;
  const snippets = integrations?.snippets || [];

  // 1. Mount / update Google Site Kit tags (GA4, GTM, Search Console, Google Ads, AdSense)
  useEffect(() => {
    document.querySelectorAll(`[${GOOGLE_ATTR}]`).forEach((el) => el.remove());

    if (!googleKit || !googleKit.enabled) {
      return;
    }

    if (googleKit.searchConsoleVerification) {
      const meta = document.createElement('meta');
      meta.name = 'google-site-verification';
      meta.content = googleKit.searchConsoleVerification;
      meta.setAttribute(GOOGLE_ATTR, 'search-console');
      document.head.appendChild(meta);
    }

    const primaryGtagId = googleKit.ga4MeasurementId || googleKit.googleAdsId;
    if (primaryGtagId) {
      const gtagSrc = document.createElement('script');
      gtagSrc.async = true;
      gtagSrc.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(primaryGtagId)}`;
      gtagSrc.setAttribute(GOOGLE_ATTR, 'gtag-lib');
      document.head.appendChild(gtagSrc);

      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag(...args: unknown[]) {
        window.dataLayer!.push(args);
      };
      window.gtag('js', new Date());

      if (googleKit.ga4MeasurementId) {
        window.gtag('config', googleKit.ga4MeasurementId, { send_page_view: false });
      }
      if (googleKit.googleAdsId) {
        window.gtag('config', googleKit.googleAdsId);
      }
    }

    if (googleKit.gtmContainerId) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      const gtmScript = document.createElement('script');
      gtmScript.async = true;
      gtmScript.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(googleKit.gtmContainerId)}`;
      gtmScript.setAttribute(GOOGLE_ATTR, 'gtm-lib');
      document.head.appendChild(gtmScript);
    }

    if (googleKit.adsensePublisherId) {
      const adsScript = document.createElement('script');
      adsScript.async = true;
      adsScript.crossOrigin = 'anonymous';
      adsScript.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        googleKit.adsensePublisherId
      )}`;
      adsScript.setAttribute(GOOGLE_ATTR, 'adsense-lib');
      document.head.appendChild(adsScript);
    }

    return () => {
      document.querySelectorAll(`[${GOOGLE_ATTR}]`).forEach((el) => el.remove());
    };
  }, [
    googleKit?.enabled,
    googleKit?.ga4MeasurementId,
    googleKit?.gtmContainerId,
    googleKit?.searchConsoleVerification,
    googleKit?.googleAdsId,
    googleKit?.adsensePublisherId,
  ]);

  // 2. Mount / initialize Meta Pixel (fbevents.js + fbq init) on storefront routes
  useEffect(() => {
    document.querySelectorAll(`[${META_ATTR}]`).forEach((el) => el.remove());

    if (!metaPixel?.enabled || !/^\d{5,30}$/.test(metaPixel.pixelId || '')) {
      return;
    }

    if (!window.fbq) {
      const fbqFn = function (...args: unknown[]) {
        if (fbqFn.callMethod) {
          fbqFn.callMethod(...args);
        } else {
          fbqFn.queue!.push(args);
        }
      } as NonNullable<Window['fbq']>;
      fbqFn.push = fbqFn;
      fbqFn.loaded = true;
      fbqFn.version = '2.0';
      fbqFn.queue = [];
      window.fbq = fbqFn;
      if (!window._fbq) {
        window._fbq = fbqFn;
      }

      const fbevents = document.createElement('script');
      fbevents.async = true;
      fbevents.src = 'https://connect.facebook.net/en_US/fbevents.js';
      fbevents.setAttribute(META_ATTR, 'fbevents-lib');
      document.head.appendChild(fbevents);
    }

    window.fbq('init', metaPixel.pixelId);

    const noscript = document.createElement('noscript');
    noscript.setAttribute(META_ATTR, 'noscript-pixel');
    const img = document.createElement('img');
    img.height = 1;
    img.width = 1;
    img.style.display = 'none';
    img.alt = '';
    img.src = `https://www.facebook.com/tr?id=${encodeURIComponent(metaPixel.pixelId)}&ev=PageView&noscript=1`;
    noscript.appendChild(img);
    document.body.appendChild(noscript);

    return () => {
      document.querySelectorAll(`[${META_ATTR}]`).forEach((el) => el.remove());
    };
  }, [metaPixel?.enabled, metaPixel?.pixelId]);

  // 3. Track SPA route page views in GA4 and Meta Pixel + Conversions API (deduplicated)
  useEffect(() => {
    if (googleKit?.enabled && googleKit.ga4MeasurementId && typeof window.gtag === 'function') {
      window.gtag('event', 'page_view', {
        page_path: currentPath,
        page_title: document.title,
      });
    }

    if (metaPixel?.enabled && metaPixel.pixelId) {
      trackMetaEvent({ eventName: 'PageView' });
    }
  }, [
    googleKit?.enabled,
    googleKit?.ga4MeasurementId,
    metaPixel?.enabled,
    metaPixel?.pixelId,
    currentPath,
  ]);

  // 4. Mount active Custom Code Snippets scoped to the current storefront route
  const snippetsKey = JSON.stringify(
    snippets.map((s) => `${s.id}:${s.updatedAt}:${s.location}:${s.type}:${s.scope}:${s.enabled}`)
  );

  useEffect(() => {
    document.querySelectorAll(`[${SNIPPET_ATTR}]`).forEach((el) => el.remove());

    const activeForRoute = snippets.filter(
      (s) => s.enabled && (s.scope === 'all' || s.scope === routeScope)
    );

    for (const snippet of activeForRoute) {
      if (snippet.type === 'css') {
        const styleEl = document.createElement('style');
        styleEl.textContent = snippet.code;
        styleEl.setAttribute(SNIPPET_ATTR, snippet.id);
        document.head.appendChild(styleEl);
      } else if (snippet.type === 'script') {
        const scriptEl = document.createElement('script');
        scriptEl.textContent = snippet.code;
        scriptEl.setAttribute(SNIPPET_ATTR, snippet.id);
        mountNodeAtLocation(scriptEl, snippet.location);
      } else {
        mountHtmlSnippet(snippet);
      }
    }

    return () => {
      document.querySelectorAll(`[${SNIPPET_ATTR}]`).forEach((el) => el.remove());
    };
  }, [snippetsKey, routeScope]);

  return null;
}
