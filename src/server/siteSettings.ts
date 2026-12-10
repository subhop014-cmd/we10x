import { db } from './db.ts';
import type { SiteSettings } from '../types.ts';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  brandName: 'WE10X',
  supportEmail: 'support@we10x.tech',
  heroKicker: '5-Book AI & Career PDF Bundle · India Edition',
  heroHeadline: "Save 10+ hours a week at work using AI, even if you're a beginner",
  heroSubheadline:
    'Five practical PDF guides on Excel, presentations, LinkedIn growth, interviews, and research—built for Indian professionals and students in simple English.',
  heroPrimaryCta: 'Buy Now',
  heroTrustItems: ['Instant PDF download', 'UPI, cards & wallets accepted', '7-day money-back guarantee'],
  catalogKicker: 'Library Catalog',
  catalogHeading: 'Choose a guide for this week',
  catalogSubtitle:
    'Every digital edition includes plain-English workflows and copy-paste prompts ready for Indian workplaces.',
  comboKicker: 'Complete 5-Book Collection',
  comboSubtitle:
    'Own five bestselling WE10X digital guides in a single searchable PDF bundle at one calm one-time price.',
  principles: [
    {
      title: 'Read at your own pace',
      description:
        'Focused 10-minute chapters you can read offline on your phone or laptop without sitting through long video courses.',
    },
    {
      title: 'Copy-paste prompts included',
      description:
        'Practical templates designed for real Indian workplace deliverables—spreadsheets, decks, memos, and interviews.',
    },
    {
      title: 'Yours in My Library',
      description:
        'Pay once with no monthly subscription. Download your verified PDFs anytime from your WE10X account.',
    },
  ],
  faqHeading: 'Frequently Asked Questions',
  faqSubtitle: 'Clear answers about PDF formats, payments, instant delivery, and the 5-Book Combo.',
  faqs: [
    {
      id: 'faq-1',
      question: 'What format are the WE10X e-books delivered in?',
      answer:
        'Every book—and the 5-Book AI Combo—is delivered as a clean, searchable PDF designed for comfortable reading without squinting on small screens.',
    },
    {
      id: 'faq-2',
      question: 'How does delivery work after I pay?',
      answer:
        'Immediately after your payment is verified, you are shown a confirmation screen with a direct Download PDF button—plus permanent access inside My Library and an email confirmation.',
    },
    {
      id: 'faq-3',
      question: 'Which devices are supported?',
      answer:
        'Your PDFs work offline on any Android phone, iPhone, iPad, Windows laptop, Mac, or e-reader that opens standard PDF files—no special app required.',
    },
    {
      id: 'faq-4',
      question: 'What is your refund policy?',
      answer:
        'You are covered by a straightforward 7-day money-back guarantee. If you run into any download issue or feel the guides are not practical for your work, email support@we10x.tech within 7 days with your Order Reference.',
    },
    {
      id: 'faq-5',
      question: 'What payment options are accepted?',
      answer:
        'All major Indian payment methods are supported via Razorpay: UPI (GPay, PhonePe, Paytm, BHIM), debit/credit cards (Visa, Mastercard, RuPay), wallets, and Netbanking.',
    },
    {
      id: 'faq-6',
      question: 'What language are the books written in?',
      answer:
        'Every edition is written in clear, simple English tailored for Indian professionals and students—with zero coding jargon or confusing technical terms.',
    },
    {
      id: 'faq-7',
      question: 'How do I get help if I face a payment or download issue?',
      answer:
        'Reach our support team anytime by emailing support@we10x.tech or messaging our WhatsApp support desk from the footer. Please include your Order Reference or purchase email for quick help.',
    },
  ],
  footerTagline:
    'Calm, practical AI and career digital editions written for working professionals, freelancers, and students across India.',
  footerDisclaimer: 'Digital PDF editions for personal study and workplace productivity.',
  termsTitle: 'Terms of Use',
  termsContent:
    'All digital e-books purchased on WE10X are licensed strictly for individual personal study and workplace application.\n\nRedistribution, public hosting, or commercial resale of downloaded PDF files is prohibited. Each purchase grants permanent access inside your personal WE10X My Library account.',
  privacyTitle: 'Privacy Policy',
  privacyContent:
    'We collect only the information needed to fulfill your digital book orders and protect your library: your name, email address, optional phone number, order records, and verified reviews.\n\nWe never sell your personal details to third parties. Payment verification is processed securely through our configured payment gateway.',
  refundTitle: 'Refund Policy',
  refundContent:
    'Because digital PDFs are delivered immediately upon verified payment, please review each book description carefully before ordering.\n\nIf you experience any technical download issue or the guide does not match your needs, write to support@we10x.tech within 7 days of purchase with your Order Reference and our team will assist you promptly.',
  seoHomeTitle: 'WE10X — Practical AI & Career PDF E-Books in India',
  seoHomeDescription:
    'Practical step-by-step PDF e-books and the 5-Book AI Combo on Excel, presentations, LinkedIn growth, interviews, and research for Indian professionals.',
  seoBooksTitle: 'All Digital AI & Career E-Books — WE10X Bookstore',
  seoBooksDescription:
    'Browse all WE10X PDF guides covering Excel formulas, executive slides, LinkedIn outreach, interview prep, and AI research with instant download.',
  seoComboTitle: '5-Book Complete AI Combo (₹449) — WE10X Collection',
  seoComboDescription:
    'Get five bestselling WE10X practical AI PDF guides in one bundle for ₹449—instant private library access and lifetime downloads.',
  seoFaqTitle: 'FAQ & Customer Support — WE10X Digital Bookstore',
  seoFaqDescription:
    'Find clear answers about WE10X PDF formats, instant payment delivery, re-downloads in My Library, and the 5-Book AI Combo.',
  seoTermsTitle: 'Terms of Use — WE10X Digital Bookstore',
  seoTermsDescription:
    'Read the WE10X digital edition license terms for personal study, workplace application, and permanent My Library access.',
  seoPrivacyTitle: 'Privacy Policy — WE10X Digital Bookstore',
  seoPrivacyDescription:
    'Learn how WE10X protects your account details, order records, verified reviews, and private PDF downloads.',
  seoRefundTitle: 'Refund Policy — WE10X Digital Bookstore',
  seoRefundDescription:
    'Review the WE10X 7-day support and refund policy for digital PDF editions and payment inquiries.',
  seoKeywords:
    'AI e-books India, ChatGPT for Excel PDF, AI career guides, WE10X 5-book combo, AI productivity books',
  seoDefaultOgImage: '/og-we10x-combo.jpg',
};

const SETTINGS_KEY = 'storefront_content_v1';

export function getSiteSettings(): SiteSettings {
  const row = db
    .prepare('SELECT value_json FROM site_settings WHERE key = ?')
    .get(SETTINGS_KEY) as { value_json: string } | undefined;

  if (!row) {
    return DEFAULT_SITE_SETTINGS;
  }

  try {
    const parsed = JSON.parse(row.value_json) as Partial<SiteSettings>;
    return {
      ...DEFAULT_SITE_SETTINGS,
      ...parsed,
      heroTrustItems:
        Array.isArray(parsed.heroTrustItems) && parsed.heroTrustItems.length > 0
          ? parsed.heroTrustItems.map((s) => String(s || '').trim()).filter(Boolean)
          : DEFAULT_SITE_SETTINGS.heroTrustItems,
      principles:
        Array.isArray(parsed.principles) && parsed.principles.length > 0
          ? parsed.principles.map((p) => ({
              title: String(p?.title || '').trim(),
              description: String(p?.description || '').trim(),
            }))
          : DEFAULT_SITE_SETTINGS.principles,
      faqs: Array.isArray(parsed.faqs)
        ? parsed.faqs
            .map((f, idx) => ({
              id: String(f?.id || `faq-${idx + 1}`),
              question: String(f?.question || '').trim(),
              answer: String(f?.answer || '').trim(),
            }))
            .filter((f) => f.question && f.answer)
        : DEFAULT_SITE_SETTINGS.faqs,
    };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export function saveSiteSettings(input: Partial<SiteSettings>): SiteSettings {
  const current = getSiteSettings();
  const next: SiteSettings = {
    brandName: String(input.brandName ?? current.brandName).trim().slice(0, 80) || 'WE10X',
    supportEmail: String(input.supportEmail ?? current.supportEmail).trim().slice(0, 120) || 'support@we10x.tech',
    heroKicker: String(input.heroKicker ?? current.heroKicker).trim().slice(0, 140),
    heroHeadline: String(input.heroHeadline ?? current.heroHeadline).trim().slice(0, 180),
    heroSubheadline: String(input.heroSubheadline ?? current.heroSubheadline).trim().slice(0, 500),
    heroPrimaryCta: String(input.heroPrimaryCta ?? current.heroPrimaryCta).trim().slice(0, 60) || 'Browse E-Books',
    heroTrustItems: Array.isArray(input.heroTrustItems)
      ? input.heroTrustItems.map((s) => String(s || '').trim().slice(0, 80)).filter(Boolean).slice(0, 5)
      : current.heroTrustItems,
    catalogKicker: String(input.catalogKicker ?? current.catalogKicker).trim().slice(0, 80),
    catalogHeading: String(input.catalogHeading ?? current.catalogHeading).trim().slice(0, 140),
    catalogSubtitle: String(input.catalogSubtitle ?? current.catalogSubtitle).trim().slice(0, 400),
    comboKicker: String(input.comboKicker ?? current.comboKicker).trim().slice(0, 100),
    comboSubtitle: String(input.comboSubtitle ?? current.comboSubtitle).trim().slice(0, 400),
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
    termsTitle: String(input.termsTitle ?? current.termsTitle).trim().slice(0, 100) || 'Terms of Use',
    termsContent: String(input.termsContent ?? current.termsContent).trim().slice(0, 8000),
    privacyTitle: String(input.privacyTitle ?? current.privacyTitle).trim().slice(0, 100) || 'Privacy Policy',
    privacyContent: String(input.privacyContent ?? current.privacyContent).trim().slice(0, 8000),
    refundTitle: String(input.refundTitle ?? current.refundTitle).trim().slice(0, 100) || 'Refund Policy',
    refundContent: String(input.refundContent ?? current.refundContent).trim().slice(0, 8000),
    seoHomeTitle: String(input.seoHomeTitle ?? current.seoHomeTitle).trim().slice(0, 120) || DEFAULT_SITE_SETTINGS.seoHomeTitle,
    seoHomeDescription: String(input.seoHomeDescription ?? current.seoHomeDescription).trim().slice(0, 320),
    seoBooksTitle: String(input.seoBooksTitle ?? current.seoBooksTitle).trim().slice(0, 120) || DEFAULT_SITE_SETTINGS.seoBooksTitle,
    seoBooksDescription: String(input.seoBooksDescription ?? current.seoBooksDescription).trim().slice(0, 320),
    seoComboTitle: String(input.seoComboTitle ?? current.seoComboTitle).trim().slice(0, 120) || DEFAULT_SITE_SETTINGS.seoComboTitle,
    seoComboDescription: String(input.seoComboDescription ?? current.seoComboDescription).trim().slice(0, 320),
    seoFaqTitle: String(input.seoFaqTitle ?? current.seoFaqTitle).trim().slice(0, 120) || DEFAULT_SITE_SETTINGS.seoFaqTitle,
    seoFaqDescription: String(input.seoFaqDescription ?? current.seoFaqDescription).trim().slice(0, 320),
    seoTermsTitle: String(input.seoTermsTitle ?? current.seoTermsTitle).trim().slice(0, 120) || DEFAULT_SITE_SETTINGS.seoTermsTitle,
    seoTermsDescription: String(input.seoTermsDescription ?? current.seoTermsDescription).trim().slice(0, 320),
    seoPrivacyTitle: String(input.seoPrivacyTitle ?? current.seoPrivacyTitle).trim().slice(0, 120) || DEFAULT_SITE_SETTINGS.seoPrivacyTitle,
    seoPrivacyDescription: String(input.seoPrivacyDescription ?? current.seoPrivacyDescription).trim().slice(0, 320),
    seoRefundTitle: String(input.seoRefundTitle ?? current.seoRefundTitle).trim().slice(0, 120) || DEFAULT_SITE_SETTINGS.seoRefundTitle,
    seoRefundDescription: String(input.seoRefundDescription ?? current.seoRefundDescription).trim().slice(0, 320),
    seoKeywords: String(input.seoKeywords ?? current.seoKeywords).trim().slice(0, 400),
    seoDefaultOgImage: String(input.seoDefaultOgImage ?? current.seoDefaultOgImage).trim().slice(0, 300),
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
