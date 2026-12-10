import { db } from './db.ts';
import { getGoogleKitConfig } from './integrations.ts';
import { getSiteSettings } from './siteSettings.ts';

function escapeHtmlAttr(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function absoluteUrl(origin: string, maybeRelative: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const trimmed = String(maybeRelative || '').trim();
  if (!trimmed) return cleanOrigin;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${cleanOrigin}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export function buildRobotsTxt(origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    'Disallow: /checkout/',
    'Disallow: /library',
    '',
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const nowIso = new Date().toISOString().split('T')[0];

  const staticRoutes: Array<{ path: string; changefreq: string; priority: string }> = [
    { path: '/', changefreq: 'weekly', priority: '1.0' },
    { path: '/books', changefreq: 'weekly', priority: '0.9' },
    { path: '/combo', changefreq: 'weekly', priority: '0.9' },
    { path: '/faq', changefreq: 'monthly', priority: '0.7' },
    { path: '/terms', changefreq: 'yearly', priority: '0.3' },
    { path: '/privacy', changefreq: 'yearly', priority: '0.3' },
    { path: '/refund', changefreq: 'yearly', priority: '0.3' },
  ];

  const publishedBooks = db
    .prepare(`SELECT slug, updated_at, created_at FROM books WHERE published = 1 ORDER BY is_combo DESC, id ASC`)
    .all() as unknown as Array<{ slug: string; updated_at: string; created_at: string }>;

  const urls: string[] = [];

  for (const r of staticRoutes) {
    urls.push(
      `  <url>\n    <loc>${escapeXml(`${cleanOrigin}${r.path}`)}</loc>\n    <lastmod>${nowIso}</lastmod>\n    <changefreq>${r.changefreq}</changefreq>\n    <priority>${r.priority}</priority>\n  </url>`
    );
  }

  for (const b of publishedBooks) {
    const rawDate = (b.updated_at || b.created_at || nowIso).slice(0, 10);
    const loc = `${cleanOrigin}/book/${encodeURIComponent(b.slug)}`;
    urls.push(
      `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${escapeXml(rawDate)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join(
    '\n'
  )}\n</urlset>\n`;
}

interface ResolvedSeo {
  title: string;
  description: string;
  keywords: string;
  canonicalUrl: string;
  ogType: 'website' | 'product';
  ogImage: string;
  siteName: string;
  robots: string;
  jsonLd: Record<string, unknown>[];
}

export function resolveSeoForPath(pathname: string, origin: string): ResolvedSeo {
  const settings = getSiteSettings();
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanPath = pathname.split('?')[0] || '/';
  const siteName = settings.brandName || 'WE10X';
  const defaultOgImage = absoluteUrl(
    cleanOrigin,
    settings.seoDefaultOgImage || '/og-we10x-combo.jpg'
  );

  // Non-indexable private routes
  if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) {
    return {
      title: `Admin Workspace — ${siteName}`,
      description: `Administrator panel for ${siteName}.`,
      keywords: '',
      canonicalUrl: `${cleanOrigin}/admin`,
      ogType: 'website',
      ogImage: defaultOgImage,
      siteName,
      robots: 'noindex, nofollow',
      jsonLd: [],
    };
  }

  if (cleanPath === '/library' || cleanPath.startsWith('/checkout/')) {
    return {
      title: cleanPath === '/library' ? `My Library — ${siteName}` : `Secure Checkout — ${siteName}`,
      description: `Access your verified digital editions and purchases on ${siteName}.`,
      keywords: '',
      canonicalUrl: `${cleanOrigin}${cleanPath}`,
      ogType: 'website',
      ogImage: defaultOgImage,
      siteName,
      robots: 'noindex, nofollow',
      jsonLd: [],
    };
  }

  // Individual Book Page (/book/:slug)
  if (cleanPath.startsWith('/book/')) {
    const slug = decodeURIComponent(cleanPath.slice('/book/'.length));
    const book = db
      .prepare(
        `
        SELECT
          b.id, b.slug, b.title, b.subtitle, b.description, b.meta_title, b.meta_description,
          b.category, b.original_price, b.discounted_price, b.page_count, b.cover_path,
          COALESCE(ROUND(AVG(CASE WHEN r.status = 'approved' THEN r.rating END), 1), 0) AS avg_rating,
          COUNT(CASE WHEN r.status = 'approved' THEN r.id END) AS review_count
        FROM books b
        LEFT JOIN reviews r ON r.book_id = b.id
        WHERE b.slug = ? AND b.published = 1
        GROUP BY b.id
      `
      )
      .get(slug) as
      | {
          slug: string;
          title: string;
          subtitle: string;
          description: string;
          meta_title: string;
          meta_description: string;
          category: string;
          original_price: number;
          discounted_price: number;
          page_count: number;
          cover_path: string;
          avg_rating: number;
          review_count: number;
        }
      | undefined;

    if (book) {
      const title = book.meta_title?.trim() || `${book.title} — ${siteName}`;
      const description =
        book.meta_description?.trim() ||
        (book.subtitle || book.description).replace(/\s+/g, ' ').slice(0, 160);
      const canonicalUrl = `${cleanOrigin}/book/${encodeURIComponent(book.slug)}`;
      const ogImage = book.cover_path ? absoluteUrl(cleanOrigin, book.cover_path) : defaultOgImage;

      const productSchema: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'Book',
        name: book.title,
        description,
        bookFormat: 'https://schema.org/EBook',
        numberOfPages: book.page_count,
        image: ogImage,
        url: canonicalUrl,
        publisher: {
          '@type': 'Organization',
          name: siteName,
        },
        offers: {
          '@type': 'Offer',
          price: String(book.discounted_price),
          priceCurrency: 'INR',
          availability: 'https://schema.org/InStock',
          url: canonicalUrl,
        },
      };

      if (Number(book.review_count) > 0 && Number(book.avg_rating) > 0) {
        productSchema.aggregateRating = {
          '@type': 'AggregateRating',
          ratingValue: String(book.avg_rating),
          reviewCount: String(book.review_count),
          bestRating: '5',
          worstRating: '1',
        };
      }

      return {
        title,
        description,
        keywords: `${book.title}, ${book.category}, ${settings.seoKeywords}`,
        canonicalUrl,
        ogType: 'product',
        ogImage,
        siteName,
        robots: 'index, follow',
        jsonLd: [productSchema],
      };
    }
  }

  // Dedicated Combo Page (/combo)
  if (cleanPath === '/combo') {
    const combo = db
      .prepare(`SELECT title, description, discounted_price, cover_path, page_count FROM books WHERE is_combo = 1 AND published = 1 LIMIT 1`)
      .get() as
      | { title: string; description: string; discounted_price: number; cover_path: string; page_count: number }
      | undefined;
    const canonicalUrl = `${cleanOrigin}/combo`;
    const ogImage = combo?.cover_path ? absoluteUrl(cleanOrigin, combo.cover_path) : defaultOgImage;
    const jsonLd: Record<string, unknown>[] = [];
    if (combo) {
      jsonLd.push({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: combo.title,
        description: settings.seoComboDescription || combo.description,
        image: ogImage,
        url: canonicalUrl,
        offers: {
          '@type': 'Offer',
          price: String(combo.discounted_price),
          priceCurrency: 'INR',
          availability: 'https://schema.org/InStock',
          url: canonicalUrl,
        },
      });
    }
    return {
      title: settings.seoComboTitle,
      description: settings.seoComboDescription,
      keywords: settings.seoKeywords,
      canonicalUrl,
      ogType: 'product',
      ogImage,
      siteName,
      robots: 'index, follow',
      jsonLd,
    };
  }

  // Books Catalog (/books)
  if (cleanPath === '/books') {
    return {
      title: settings.seoBooksTitle,
      description: settings.seoBooksDescription,
      keywords: settings.seoKeywords,
      canonicalUrl: `${cleanOrigin}/books`,
      ogType: 'website',
      ogImage: defaultOgImage,
      siteName,
      robots: 'index, follow',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: settings.seoBooksTitle,
          description: settings.seoBooksDescription,
          url: `${cleanOrigin}/books`,
        },
      ],
    };
  }

  // FAQ Page (/faq) with FAQPage Schema.org structured data
  if (cleanPath === '/faq') {
    const faqSchema =
      settings.faqs.length > 0
        ? [
            {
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
            },
          ]
        : [];
    return {
      title: settings.seoFaqTitle,
      description: settings.seoFaqDescription,
      keywords: settings.seoKeywords,
      canonicalUrl: `${cleanOrigin}/faq`,
      ogType: 'website',
      ogImage: defaultOgImage,
      siteName,
      robots: 'index, follow',
      jsonLd: faqSchema,
    };
  }

  // Policy Pages
  if (cleanPath === '/terms') {
    return {
      title: settings.seoTermsTitle,
      description: settings.seoTermsDescription,
      keywords: '',
      canonicalUrl: `${cleanOrigin}/terms`,
      ogType: 'website',
      ogImage: defaultOgImage,
      siteName,
      robots: 'index, follow',
      jsonLd: [],
    };
  }
  if (cleanPath === '/privacy') {
    return {
      title: settings.seoPrivacyTitle,
      description: settings.seoPrivacyDescription,
      keywords: '',
      canonicalUrl: `${cleanOrigin}/privacy`,
      ogType: 'website',
      ogImage: defaultOgImage,
      siteName,
      robots: 'index, follow',
      jsonLd: [],
    };
  }
  if (cleanPath === '/refund') {
    return {
      title: settings.seoRefundTitle,
      description: settings.seoRefundDescription,
      keywords: '',
      canonicalUrl: `${cleanOrigin}/refund`,
      ogType: 'website',
      ogImage: defaultOgImage,
      siteName,
      robots: 'index, follow',
      jsonLd: [],
    };
  }

  // Home Page (/)
  const homeCombo = db
    .prepare(
      `SELECT title, description, discounted_price, cover_path FROM books WHERE is_combo = 1 AND published = 1 LIMIT 1`
    )
    .get() as
    | { title: string; description: string; discounted_price: number; cover_path: string }
    | undefined;

  const homeJsonLd: Record<string, unknown>[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: siteName,
      url: cleanOrigin,
      email: settings.supportEmail,
      logo: absoluteUrl(cleanOrigin, '/assets/aistudio/we10x-logo-transparent.png'),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: siteName,
      url: cleanOrigin,
      description: settings.seoHomeDescription,
    },
  ];

  if (homeCombo) {
    homeJsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: homeCombo.title,
      description: settings.seoHomeDescription || homeCombo.description,
      image: defaultOgImage,
      brand: {
        '@type': 'Brand',
        name: siteName,
      },
      offers: {
        '@type': 'Offer',
        price: String(homeCombo.discounted_price),
        priceCurrency: 'INR',
        availability: 'https://schema.org/InStock',
        url: `${cleanOrigin}/`,
      },
    });
  }

  return {
    title: settings.seoHomeTitle,
    description: settings.seoHomeDescription,
    keywords: settings.seoKeywords,
    canonicalUrl: `${cleanOrigin}/`,
    ogType: 'website',
    ogImage: defaultOgImage,
    siteName,
    robots: 'index, follow',
    jsonLd: homeJsonLd,
  };
}

export function injectSeoIntoHtml(baseHtml: string, pathname: string, origin: string): string {
  const seo = resolveSeoForPath(pathname, origin);
  const gkit = getGoogleKitConfig();

  // Strip static default title/meta tags before injecting route-specific SEO tags
  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name="description"[^>]*>/gi, '')
    .replace(/<meta\s+property="og:[^"]+"[^>]*>/gi, '')
    .replace(/<meta\s+name="twitter:[^"]+"[^>]*>/gi, '');

  const headTags: string[] = [
    `<title>${escapeHtmlAttr(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta name="robots" content="${escapeHtmlAttr(seo.robots)}" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(seo.canonicalUrl)}" />`,
    `<meta property="og:type" content="${escapeHtmlAttr(seo.ogType)}" />`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(seo.siteName)}" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(seo.title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(seo.canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(seo.ogImage)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(seo.ogImage)}" />`,
  ];

  if (seo.keywords) {
    headTags.push(`<meta name="keywords" content="${escapeHtmlAttr(seo.keywords)}" />`);
  }

  if (gkit.enabled && gkit.searchConsoleVerification) {
    headTags.push(
      `<meta name="google-site-verification" content="${escapeHtmlAttr(gkit.searchConsoleVerification)}" />`
    );
  }

  for (const schema of seo.jsonLd) {
    headTags.push(`<script type="application/ld+json">${safeJsonLd(schema)}</script>`);
  }

  return html.replace('</head>', `    ${headTags.join('\n    ')}\n  </head>`);
}
