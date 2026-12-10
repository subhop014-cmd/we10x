declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    clarity?: (...args: unknown[]) => void;
  }
}

export interface CroAnalyticsParams {
  bookSlug: string;
  bookTitle?: string;
  price?: number;
  location?: string;
}

export function trackBuyClick({ bookSlug, bookTitle, price, location }: CroAnalyticsParams): void {
  if (typeof window === 'undefined') return;

  if (typeof window.gtag === 'function') {
    window.gtag('event', 'buy_click', {
      event_category: 'ecommerce',
      event_label: bookTitle || bookSlug,
      item_id: bookSlug,
      value: typeof price === 'number' ? price : undefined,
      currency: 'INR',
      cta_location: location || 'landing_page',
    });
  }

  if (typeof window.clarity === 'function') {
    window.clarity('set', 'last_buy_book', bookSlug);
    window.clarity('event', 'buy_click');
  }
}

export function trackCheckoutStarted({ bookSlug, bookTitle, price }: CroAnalyticsParams): void {
  if (typeof window === 'undefined') return;

  if (typeof window.gtag === 'function') {
    window.gtag('event', 'checkout_started', {
      event_category: 'ecommerce',
      event_label: bookTitle || bookSlug,
      item_id: bookSlug,
      value: typeof price === 'number' ? price : undefined,
      currency: 'INR',
    });
    window.gtag('event', 'begin_checkout', {
      currency: 'INR',
      value: typeof price === 'number' ? price : undefined,
      items: [
        {
          item_id: bookSlug,
          item_name: bookTitle || bookSlug,
          price: typeof price === 'number' ? price : undefined,
          quantity: 1,
        },
      ],
    });
  }

  if (typeof window.clarity === 'function') {
    window.clarity('set', 'checkout_book', bookSlug);
    window.clarity('event', 'checkout_started');
  }
}

export function trackSampleChapterLead(bookSlug: string): void {
  if (typeof window === 'undefined') return;

  if (typeof window.gtag === 'function') {
    window.gtag('event', 'sample_chapter_download', {
      event_category: 'engagement',
      item_id: bookSlug,
    });
  }

  if (typeof window.clarity === 'function') {
    window.clarity('event', 'sample_chapter_download');
  }
}
