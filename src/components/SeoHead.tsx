import { useEffect } from 'react';
import type { Book, SiteSettings } from '../types.ts';

export type SeoRoute =
  | { name: 'home' }
  | { name: 'books' }
  | { name: 'combo' }
  | { name: 'faq' }
  | { name: 'policy'; kind: 'terms' | 'privacy' | 'refund' }
  | { name: 'book'; slug: string }
  | { name: 'checkout'; slug: string }
  | { name: 'library' }
  | { name: 'admin' };

interface SeoHeadProps {
  route: SeoRoute;
  settings: SiteSettings;
  books: Book[];
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let el = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function toAbsoluteUrl(origin: string, value: string): string {
  const trimmed = String(value || '').trim();
  if (!trimmed) return origin;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${origin}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export function SeoHead({ route, settings, books }: SeoHeadProps) {
  useEffect(() => {
    const origin = window.location.origin;
    const siteName = settings.brandName || 'WE10X';
    const defaultOgImage = toAbsoluteUrl(
      origin,
      settings.seoDefaultOgImage || '/api/covers/cover_combo_5_books.svg'
    );

    let title = settings.seoHomeTitle;
    let description = settings.seoHomeDescription;
    let keywords = settings.seoKeywords || '';
    let ogType: 'website' | 'product' = 'website';
    let ogImage = defaultOgImage;
    let robots = 'index, follow';
    let canonicalPath = '/';
    const jsonLd: Record<string, unknown>[] = [];

    if (route.name === 'books') {
      title = settings.seoBooksTitle;
      description = settings.seoBooksDescription;
      canonicalPath = '/books';
      jsonLd.push({
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: title,
        description,
        url: `${origin}/books`,
      });
    } else if (route.name === 'combo') {
      title = settings.seoComboTitle;
      description = settings.seoComboDescription;
      canonicalPath = '/combo';
      ogType = 'product';
      const combo = books.find((b) => Boolean(b.is_combo));
      if (combo) {
        if (combo.cover_path) ogImage = toAbsoluteUrl(origin, combo.cover_path);
        jsonLd.push({
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: combo.title,
          description: description || combo.description,
          image: ogImage,
          url: `${origin}/combo`,
          offers: {
            '@type': 'Offer',
            price: String(combo.discounted_price),
            priceCurrency: 'INR',
            availability: 'https://schema.org/InStock',
            url: `${origin}/combo`,
          },
        });
      }
    } else if (route.name === 'faq') {
      title = settings.seoFaqTitle;
      description = settings.seoFaqDescription;
      canonicalPath = '/faq';
      if (settings.faqs.length > 0) {
        jsonLd.push({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: settings.faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: f.answer,
            },
          })),
        });
      }
    } else if (route.name === 'policy') {
      canonicalPath = `/${route.kind}`;
      keywords = '';
      if (route.kind === 'terms') {
        title = settings.seoTermsTitle;
        description = settings.seoTermsDescription;
      } else if (route.kind === 'privacy') {
        title = settings.seoPrivacyTitle;
        description = settings.seoPrivacyDescription;
      } else {
        title = settings.seoRefundTitle;
        description = settings.seoRefundDescription;
      }
    } else if (route.name === 'book') {
      canonicalPath = `/book/${encodeURIComponent(route.slug)}`;
      ogType = 'product';
      const book = books.find((b) => b.slug === route.slug);
      if (book) {
        title = book.meta_title?.trim() || `${book.title} — ${siteName}`;
        description =
          book.meta_description?.trim() ||
          (book.subtitle || book.description).replace(/\s+/g, ' ').slice(0, 160);
        keywords = `${book.title}, ${book.category}${settings.seoKeywords ? `, ${settings.seoKeywords}` : ''}`;
        if (book.cover_path) ogImage = toAbsoluteUrl(origin, book.cover_path);

        const bookSchema: Record<string, unknown> = {
          '@context': 'https://schema.org',
          '@type': 'Book',
          name: book.title,
          description,
          bookFormat: 'https://schema.org/EBook',
          numberOfPages: book.page_count,
          image: ogImage,
          url: `${origin}${canonicalPath}`,
          publisher: { '@type': 'Organization', name: siteName },
          offers: {
            '@type': 'Offer',
            price: String(book.discounted_price),
            priceCurrency: 'INR',
            availability: 'https://schema.org/InStock',
            url: `${origin}${canonicalPath}`,
          },
        };
        if (Number(book.review_count || 0) > 0 && Number(book.avg_rating || 0) > 0) {
          bookSchema.aggregateRating = {
            '@type': 'AggregateRating',
            ratingValue: String(book.avg_rating),
            reviewCount: String(book.review_count),
            bestRating: '5',
            worstRating: '1',
          };
        }
        jsonLd.push(bookSchema);
      }
    } else if (route.name === 'checkout') {
      title = `Secure Checkout — ${siteName}`;
      description = `Complete your verified digital book purchase on ${siteName}.`;
      canonicalPath = `/checkout/${encodeURIComponent(route.slug)}`;
      robots = 'noindex, nofollow';
      keywords = '';
    } else if (route.name === 'library') {
      title = `My Library — ${siteName}`;
      description = `Access and download your purchased PDF e-books on ${siteName}.`;
      canonicalPath = '/library';
      robots = 'noindex, nofollow';
      keywords = '';
    } else if (route.name === 'admin') {
      title = `Admin Workspace — ${siteName}`;
      description = `Administrator panel for ${siteName}.`;
      canonicalPath = '/admin';
      robots = 'noindex, nofollow';
      keywords = '';
    } else {
      // Home
      jsonLd.push(
        {
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: siteName,
          url: origin,
          email: settings.supportEmail,
          logo: toAbsoluteUrl(origin, '/assets/aistudio/we10x-logo-transparent.png'),
        },
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: siteName,
          url: origin,
          description,
        }
      );
      const combo = books.find((b) => Boolean(b.is_combo));
      if (combo) {
        jsonLd.push({
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: combo.title,
          description: description || combo.description,
          image: defaultOgImage,
          brand: { '@type': 'Brand', name: siteName },
          offers: {
            '@type': 'Offer',
            price: String(combo.discounted_price),
            priceCurrency: 'INR',
            availability: 'https://schema.org/InStock',
            url: `${origin}/`,
          },
        });
      }
    }

    const canonicalUrl = `${origin}${canonicalPath}`;
    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'keywords', keywords);
    upsertMeta('name', 'robots', robots);
    upsertCanonical(canonicalUrl);
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:site_name', siteName);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', ogImage);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', ogImage);

    // Replace client-managed JSON-LD scripts cleanly
    document.head.querySelectorAll('script[data-we10x-jsonld]').forEach((el) => el.remove());
    for (const schema of jsonLd) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-we10x-jsonld', '1');
      script.textContent = JSON.stringify(schema);
      document.head.appendChild(script);
    }
  }, [route, settings, books]);

  return null;
}
