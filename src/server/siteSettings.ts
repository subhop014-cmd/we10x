import { db } from './db.ts';
import type { SiteSettings } from '../types.ts';
import { FALLBACK_SITE_SETTINGS } from '../lib/defaultSettings.ts';

export const DEFAULT_SITE_SETTINGS: SiteSettings = FALLBACK_SITE_SETTINGS;

const SETTINGS_KEY = 'storefront_content_v1';

function stripRefundFaqs(faqs: SiteSettings['faqs']): SiteSettings['faqs'] {
  return faqs.filter((f) => {
    const text = `${f.question} ${f.answer}`.toLowerCase();
    return !text.includes('refund') && !text.includes('money-back') && !text.includes('combo');
  });
}

export function getSiteSettings(): SiteSettings {
  const row = db
    .prepare('SELECT value_json FROM site_settings WHERE key = ?')
    .get(SETTINGS_KEY) as { value_json: string } | undefined;

  if (!row) {
    return DEFAULT_SITE_SETTINGS;
  }

  try {
    const parsed = JSON.parse(row.value_json) as Partial<SiteSettings>;
    const merged: SiteSettings = {
      ...DEFAULT_SITE_SETTINGS,
      brandName: String(parsed.brandName ?? DEFAULT_SITE_SETTINGS.brandName),
      supportEmail: String(parsed.supportEmail ?? DEFAULT_SITE_SETTINGS.supportEmail),
      heroKicker: String(parsed.heroKicker ?? DEFAULT_SITE_SETTINGS.heroKicker),
      heroHeadline: String(parsed.heroHeadline ?? DEFAULT_SITE_SETTINGS.heroHeadline),
      heroSubheadline: String(parsed.heroSubheadline ?? DEFAULT_SITE_SETTINGS.heroSubheadline),
      heroPrimaryCta: String(parsed.heroPrimaryCta ?? DEFAULT_SITE_SETTINGS.heroPrimaryCta),
      heroTrustItems:
        Array.isArray(parsed.heroTrustItems) && parsed.heroTrustItems.length > 0
          ? parsed.heroTrustItems
              .map((s) => String(s || '').trim())
              .filter((s) => s && !/refund|money-back|combo/i.test(s))
          : DEFAULT_SITE_SETTINGS.heroTrustItems,
      catalogKicker: String(parsed.catalogKicker ?? DEFAULT_SITE_SETTINGS.catalogKicker),
      catalogHeading: String(parsed.catalogHeading ?? DEFAULT_SITE_SETTINGS.catalogHeading),
      catalogSubtitle: String(parsed.catalogSubtitle ?? DEFAULT_SITE_SETTINGS.catalogSubtitle),
      principles:
        Array.isArray(parsed.principles) && parsed.principles.length > 0
          ? parsed.principles.map((p) => ({
              title: String(p?.title || '').trim(),
              description: String(p?.description || '').trim(),
            }))
          : DEFAULT_SITE_SETTINGS.principles,
      faqHeading: String(parsed.faqHeading ?? DEFAULT_SITE_SETTINGS.faqHeading),
      faqSubtitle: String(parsed.faqSubtitle ?? DEFAULT_SITE_SETTINGS.faqSubtitle),
      faqs: Array.isArray(parsed.faqs)
        ? stripRefundFaqs(
            parsed.faqs
              .map((f, idx) => ({
                id: String(f?.id || `faq-${idx + 1}`),
                question: String(f?.question || '').trim(),
                answer: String(f?.answer || '').trim(),
              }))
              .filter((f) => f.question && f.answer)
          )
        : DEFAULT_SITE_SETTINGS.faqs,
      footerTagline: String(parsed.footerTagline ?? DEFAULT_SITE_SETTINGS.footerTagline),
      footerDisclaimer: String(parsed.footerDisclaimer ?? DEFAULT_SITE_SETTINGS.footerDisclaimer),
      termsTitle: String(parsed.termsTitle ?? DEFAULT_SITE_SETTINGS.termsTitle),
      termsContent: String(parsed.termsContent ?? DEFAULT_SITE_SETTINGS.termsContent),
      privacyTitle: String(parsed.privacyTitle ?? DEFAULT_SITE_SETTINGS.privacyTitle),
      privacyContent: String(parsed.privacyContent ?? DEFAULT_SITE_SETTINGS.privacyContent),
      seoHomeTitle: String(parsed.seoHomeTitle ?? DEFAULT_SITE_SETTINGS.seoHomeTitle),
      seoHomeDescription: String(parsed.seoHomeDescription ?? DEFAULT_SITE_SETTINGS.seoHomeDescription),
      seoBooksTitle: String(parsed.seoBooksTitle ?? DEFAULT_SITE_SETTINGS.seoBooksTitle),
      seoBooksDescription: String(parsed.seoBooksDescription ?? DEFAULT_SITE_SETTINGS.seoBooksDescription),
      seoFaqTitle: String(parsed.seoFaqTitle ?? DEFAULT_SITE_SETTINGS.seoFaqTitle),
      seoFaqDescription: String(parsed.seoFaqDescription ?? DEFAULT_SITE_SETTINGS.seoFaqDescription),
      seoTermsTitle: String(parsed.seoTermsTitle ?? DEFAULT_SITE_SETTINGS.seoTermsTitle),
      seoTermsDescription: String(parsed.seoTermsDescription ?? DEFAULT_SITE_SETTINGS.seoTermsDescription),
      seoPrivacyTitle: String(parsed.seoPrivacyTitle ?? DEFAULT_SITE_SETTINGS.seoPrivacyTitle),
      seoPrivacyDescription: String(parsed.seoPrivacyDescription ?? DEFAULT_SITE_SETTINGS.seoPrivacyDescription),
      seoKeywords: String(parsed.seoKeywords ?? DEFAULT_SITE_SETTINGS.seoKeywords),
      seoDefaultOgImage: String(parsed.seoDefaultOgImage ?? DEFAULT_SITE_SETTINGS.seoDefaultOgImage),
      marqueeEnabled:
        typeof parsed.marqueeEnabled === 'boolean'
          ? parsed.marqueeEnabled
          : DEFAULT_SITE_SETTINGS.marqueeEnabled,
      marqueeText: String(parsed.marqueeText ?? DEFAULT_SITE_SETTINGS.marqueeText),
      marqueeSpeed:
        parsed.marqueeSpeed === 'slow' || parsed.marqueeSpeed === 'fast' || parsed.marqueeSpeed === 'normal'
          ? parsed.marqueeSpeed
          : DEFAULT_SITE_SETTINGS.marqueeSpeed,
      marqueeLink: sanitizeMarqueeLink(parsed.marqueeLink ?? DEFAULT_SITE_SETTINGS.marqueeLink),
      marqueeBgColor: sanitizeHexColor(parsed.marqueeBgColor, DEFAULT_SITE_SETTINGS.marqueeBgColor),
      marqueeTextColor: sanitizeHexColor(parsed.marqueeTextColor, DEFAULT_SITE_SETTINGS.marqueeTextColor),
      popupEnabled:
        typeof parsed.popupEnabled === 'boolean'
          ? parsed.popupEnabled
          : DEFAULT_SITE_SETTINGS.popupEnabled,
      popupTitle: String(parsed.popupTitle ?? DEFAULT_SITE_SETTINGS.popupTitle).slice(0, 120),
      popupBody: String(parsed.popupBody ?? DEFAULT_SITE_SETTINGS.popupBody).slice(0, 500),
      popupImageUrl: sanitizeSafeUrl(parsed.popupImageUrl ?? DEFAULT_SITE_SETTINGS.popupImageUrl),
      popupCouponCode: String(parsed.popupCouponCode ?? DEFAULT_SITE_SETTINGS.popupCouponCode)
        .trim()
        .toUpperCase()
        .slice(0, 40),
      popupCtaText: String(parsed.popupCtaText ?? DEFAULT_SITE_SETTINGS.popupCtaText).slice(0, 50),
      popupCtaLink: sanitizeSafeUrl(parsed.popupCtaLink ?? DEFAULT_SITE_SETTINGS.popupCtaLink),
      popupDismissText: String(parsed.popupDismissText ?? DEFAULT_SITE_SETTINGS.popupDismissText).slice(0, 40),
      popupDelaySeconds: sanitizeDelaySeconds(
        parsed.popupDelaySeconds,
        DEFAULT_SITE_SETTINGS.popupDelaySeconds
      ),
      popupFrequency:
        parsed.popupFrequency === 'once_per_session' ||
        parsed.popupFrequency === 'once_per_day' ||
        parsed.popupFrequency === 'always'
          ? parsed.popupFrequency
          : DEFAULT_SITE_SETTINGS.popupFrequency,
      popupBgColor: sanitizeHexColor(parsed.popupBgColor, DEFAULT_SITE_SETTINGS.popupBgColor),
      popupTextColor: sanitizeHexColor(parsed.popupTextColor, DEFAULT_SITE_SETTINGS.popupTextColor),
      popupAccentColor: sanitizeHexColor(parsed.popupAccentColor, DEFAULT_SITE_SETTINGS.popupAccentColor),
    };
    return merged;
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

function sanitizeHexColor(value: unknown, fallback: string): string {
  const raw = String(value ?? '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toUpperCase() : fallback;
}

function sanitizeSafeUrl(value: unknown): string {
  const raw = String(value ?? '').trim().slice(0, 300);
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return raw;
  } catch {
    // Reject invalid/unsafe protocols (e.g. javascript:, data:)
  }
  return '';
}

function sanitizeMarqueeLink(value: unknown): string {
  return sanitizeSafeUrl(value).slice(0, 240);
}

function sanitizeDelaySeconds(value: unknown, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(30, Math.round(num)));
}

export function saveSiteSettings(input: Partial<SiteSettings>): SiteSettings {
  const current = getSiteSettings();
  const next: SiteSettings = {
    brandName: String(input.brandName ?? current.brandName).trim().slice(0, 80) || 'WE10X',
    supportEmail: String(input.supportEmail ?? current.supportEmail).trim().slice(0, 120) || 'support@we10x.tech',
    heroKicker: String(input.heroKicker ?? current.heroKicker).trim().slice(0, 140),
    heroHeadline: String(input.heroHeadline ?? current.heroHeadline).trim().slice(0, 180),
    heroSubheadline: String(input.heroSubheadline ?? current.heroSubheadline).trim().slice(0, 500),
    heroPrimaryCta: String(input.heroPrimaryCta ?? current.heroPrimaryCta).trim().slice(0, 60) || 'Explore Books',
    heroTrustItems: Array.isArray(input.heroTrustItems)
      ? input.heroTrustItems.map((s) => String(s || '').trim().slice(0, 80)).filter(Boolean).slice(0, 5)
      : current.heroTrustItems,
    catalogKicker: String(input.catalogKicker ?? current.catalogKicker).trim().slice(0, 80),
    catalogHeading: String(input.catalogHeading ?? current.catalogHeading).trim().slice(0, 140),
    catalogSubtitle: String(input.catalogSubtitle ?? current.catalogSubtitle).trim().slice(0, 400),
    principles: Array.isArray(input.principles)
      ? input.principles
          .map((p) => ({
            title: String(p?.title || '').trim().slice(0, 100),
            description: String(p?.description || '').trim().slice(0, 320),
          }))
          .filter((p) => p.title)
          .slice(0, 6)
      : current.principles,
    faqHeading: String(input.faqHeading ?? current.faqHeading).trim().slice(0, 140),
    faqSubtitle: String(input.faqSubtitle ?? current.faqSubtitle).trim().slice(0, 320),
    faqs: Array.isArray(input.faqs)
      ? input.faqs
          .map((f, idx) => ({
            id: String(f?.id || `faq-${Date.now()}-${idx}`),
            question: String(f?.question || '').trim().slice(0, 240),
            answer: String(f?.answer || '').trim().slice(0, 1200),
          }))
          .filter((f) => f.question && f.answer)
          .slice(0, 30)
      : current.faqs,
    footerTagline: String(input.footerTagline ?? current.footerTagline).trim().slice(0, 320),
    footerDisclaimer: String(input.footerDisclaimer ?? current.footerDisclaimer).trim().slice(0, 320),
    termsTitle: String(input.termsTitle ?? current.termsTitle).trim().slice(0, 100) || 'Terms and Conditions',
    termsContent: String(input.termsContent ?? current.termsContent).trim().slice(0, 8000),
    privacyTitle: String(input.privacyTitle ?? current.privacyTitle).trim().slice(0, 100) || 'Privacy Policy',
    privacyContent: String(input.privacyContent ?? current.privacyContent).trim().slice(0, 8000),
    seoHomeTitle: String(input.seoHomeTitle ?? current.seoHomeTitle).trim().slice(0, 120) || DEFAULT_SITE_SETTINGS.seoHomeTitle,
    seoHomeDescription: String(input.seoHomeDescription ?? current.seoHomeDescription).trim().slice(0, 320),
    seoBooksTitle: String(input.seoBooksTitle ?? current.seoBooksTitle).trim().slice(0, 120) || DEFAULT_SITE_SETTINGS.seoBooksTitle,
    seoBooksDescription: String(input.seoBooksDescription ?? current.seoBooksDescription).trim().slice(0, 320),
    seoFaqTitle: String(input.seoFaqTitle ?? current.seoFaqTitle).trim().slice(0, 120) || DEFAULT_SITE_SETTINGS.seoFaqTitle,
    seoFaqDescription: String(input.seoFaqDescription ?? current.seoFaqDescription).trim().slice(0, 320),
    seoTermsTitle: String(input.seoTermsTitle ?? current.seoTermsTitle).trim().slice(0, 120) || DEFAULT_SITE_SETTINGS.seoTermsTitle,
    seoTermsDescription: String(input.seoTermsDescription ?? current.seoTermsDescription).trim().slice(0, 320),
    seoPrivacyTitle: String(input.seoPrivacyTitle ?? current.seoPrivacyTitle).trim().slice(0, 120) || DEFAULT_SITE_SETTINGS.seoPrivacyTitle,
    seoPrivacyDescription: String(input.seoPrivacyDescription ?? current.seoPrivacyDescription).trim().slice(0, 320),
    seoKeywords: String(input.seoKeywords ?? current.seoKeywords).trim().slice(0, 400),
    seoDefaultOgImage: String(input.seoDefaultOgImage ?? current.seoDefaultOgImage).trim().slice(0, 300),
    marqueeEnabled:
      typeof input.marqueeEnabled === 'boolean' ? input.marqueeEnabled : current.marqueeEnabled,
    marqueeText: String(input.marqueeText ?? current.marqueeText).trim().slice(0, 300),
    marqueeSpeed:
      input.marqueeSpeed === 'slow' || input.marqueeSpeed === 'fast' || input.marqueeSpeed === 'normal'
        ? input.marqueeSpeed
        : current.marqueeSpeed,
    marqueeLink: sanitizeMarqueeLink(
      input.marqueeLink !== undefined ? input.marqueeLink : current.marqueeLink
    ),
    marqueeBgColor: sanitizeHexColor(
      input.marqueeBgColor !== undefined ? input.marqueeBgColor : current.marqueeBgColor,
      current.marqueeBgColor
    ),
    marqueeTextColor: sanitizeHexColor(
      input.marqueeTextColor !== undefined ? input.marqueeTextColor : current.marqueeTextColor,
      current.marqueeTextColor
    ),
    popupEnabled:
      typeof input.popupEnabled === 'boolean' ? input.popupEnabled : current.popupEnabled,
    popupTitle: String(input.popupTitle ?? current.popupTitle).trim().slice(0, 120),
    popupBody: String(input.popupBody ?? current.popupBody).trim().slice(0, 500),
    popupImageUrl: sanitizeSafeUrl(
      input.popupImageUrl !== undefined ? input.popupImageUrl : current.popupImageUrl
    ),
    popupCouponCode: String(
      input.popupCouponCode !== undefined ? input.popupCouponCode : current.popupCouponCode
    )
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 40),
    popupCtaText: String(input.popupCtaText ?? current.popupCtaText).trim().slice(0, 50),
    popupCtaLink: sanitizeSafeUrl(
      input.popupCtaLink !== undefined ? input.popupCtaLink : current.popupCtaLink
    ),
    popupDismissText:
      String(input.popupDismissText ?? current.popupDismissText).trim().slice(0, 40) ||
      'Maybe later',
    popupDelaySeconds: sanitizeDelaySeconds(
      input.popupDelaySeconds !== undefined ? input.popupDelaySeconds : current.popupDelaySeconds,
      current.popupDelaySeconds
    ),
    popupFrequency:
      input.popupFrequency === 'once_per_session' ||
      input.popupFrequency === 'once_per_day' ||
      input.popupFrequency === 'always'
        ? input.popupFrequency
        : current.popupFrequency,
    popupBgColor: sanitizeHexColor(
      input.popupBgColor !== undefined ? input.popupBgColor : current.popupBgColor,
      current.popupBgColor
    ),
    popupTextColor: sanitizeHexColor(
      input.popupTextColor !== undefined ? input.popupTextColor : current.popupTextColor,
      current.popupTextColor
    ),
    popupAccentColor: sanitizeHexColor(
      input.popupAccentColor !== undefined ? input.popupAccentColor : current.popupAccentColor,
      current.popupAccentColor
    ),
  };

  db.prepare(
    `
    INSERT INTO site_settings (key, value_json, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')
  `
  ).run(SETTINGS_KEY, JSON.stringify(next));

  return next;
}
