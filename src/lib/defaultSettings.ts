import type { SiteSettings } from '../types.ts';

export const FALLBACK_SITE_SETTINGS: SiteSettings = {
  brandName: 'WE10X',
  supportEmail: 'support@we10x.tech',
  heroKicker: 'WE10X Digital Bookstore',
  heroHeadline: 'Learn More. Grow Faster. Achieve More.',
  heroSubheadline:
    'Discover easy-to-read digital books that help you learn new skills, grow your knowledge, and build your future.',
  heroPrimaryCta: 'Explore Books',
  heroTrustItems: [
    'Easy-to-read books',
    'Affordable prices',
    'Instant digital access after successful payment',
    'Learn anytime, anywhere',
  ],
  catalogKicker: 'Digital Bookstore',
  catalogHeading: 'Explore All Books',
  catalogSubtitle:
    'Simple, practical digital books built to help you learn real skills on your phone or laptop.',
  principles: [
    {
      title: 'Easy-to-read books',
      description: 'Written in simple, clear English so you can understand and apply every lesson.',
    },
    {
      title: 'Affordable prices',
      description: 'Pay once at simple, budget-friendly prices with no subscriptions.',
    },
    {
      title: 'Instant digital access after successful payment',
      description: 'Download your PDF right after checkout and find it anytime in My Purchases.',
    },
    {
      title: 'Learn anytime, anywhere',
      description: 'Open on any Android phone, iPhone, tablet, or laptop, even without internet.',
    },
  ],
  faqHeading: 'Frequently Asked Questions',
  faqSubtitle: 'Simple answers about our books, payment, and instant PDF downloads.',
  faqs: [
    {
      id: 'faq-1',
      question: 'What is WE10X?',
      answer:
        'WE10X is a digital bookstore. We offer easy-to-read PDF books on practical AI and career skills.',
    },
    {
      id: 'faq-2',
      question: 'What types of books are available?',
      answer:
        'We publish practical PDF guides on AI for Excel, presentations, interviews, LinkedIn growth, and everyday work skills.',
    },
    {
      id: 'faq-3',
      question: 'How can I purchase a book?',
      answer:
        'Choose any book and click Buy Now, or add multiple books to your cart and proceed to checkout. Enter your name, email, and phone number to pay.',
    },
    {
      id: 'faq-4',
      question: 'How can I make payment?',
      answer:
        'You can pay safely using UPI (Google Pay, PhonePe, Paytm, BHIM), debit or credit cards, wallets, or Netbanking.',
    },
    {
      id: 'faq-5',
      question: 'When will I receive my book?',
      answer:
        'You get instant digital access right after successful payment. There is no waiting or shipping.',
    },
    {
      id: 'faq-6',
      question: 'How can I download my purchased book?',
      answer:
        'A Download PDF button appears on your screen right after payment. We also email you a backup link.',
    },
    {
      id: 'faq-7',
      question: 'Can I read books on my mobile phone?',
      answer:
        'Yes. Every book is a clean PDF file that opens easily on any Android phone, iPhone, tablet, or laptop.',
    },
    {
      id: 'faq-8',
      question: 'Where can I find my purchased books?',
      answer:
        'Sign in with your checkout email and open My Purchases from the menu. All your paid books stay saved there.',
    },
    {
      id: 'faq-9',
      question: 'How can I contact customer support?',
      answer:
        'Email support@we10x.tech with your order reference or email address. Our team will help you quickly.',
    },
  ],
  footerTagline:
    'Easy-to-read digital books designed to help you learn new skills, work smarter, and build your future.',
  footerDisclaimer: 'Digital PDF books for personal learning.',
  termsTitle: 'Terms and Conditions',
  termsContent:
    'All digital e-books purchased on WE10X are licensed for your personal learning and everyday work use.\n\nSharing, uploading publicly, or reselling the PDF files is not allowed. Each purchase gives you ongoing download access in your WE10X My Purchases library.',
  privacyTitle: 'Privacy Policy',
  privacyContent:
    'We only collect the details needed to deliver your digital books and support your account: your name, email address, phone number, order history, and submitted book reviews.\n\nWe never sell your personal information. Payments are handled securely through Razorpay.',
  seoHomeTitle: 'WE10X — Learn More. Grow Faster. Achieve More.',
  seoHomeDescription:
    'Discover easy-to-read digital books that help you learn new skills, grow your knowledge, and build your future. Instant digital access after payment.',
  seoBooksTitle: 'All Books — WE10X Digital Bookstore',
  seoBooksDescription:
    'Explore all WE10X digital PDF books at affordable prices with instant download access.',
  seoFaqTitle: 'Common Questions & Support — WE10X',
  seoFaqDescription:
    'Clear answers about WE10X PDF formats, instant delivery after payment, payment options, and customer support.',
  seoTermsTitle: 'Terms and Conditions — WE10X',
  seoTermsDescription:
    'Read the WE10X digital book license terms for personal learning and My Purchases access.',
  seoPrivacyTitle: 'Privacy Policy — WE10X',
  seoPrivacyDescription:
    'Learn how WE10X handles your order details and protects your personal information.',
  seoKeywords:
    'WE10X, digital books India, practical AI PDF books, Excel AI guide, career PDF books',
  seoDefaultOgImage: '/api/covers/cover_excel_ai.svg',
  marqueeEnabled: true,
  marqueeText:
    'Instant PDF download after payment · AI & Productivity Guides · New Love & Relationships Collection now live',
  marqueeSpeed: 'normal',
  marqueeLink: '',
  marqueeBgColor: '#0F1E36',
  marqueeTextColor: '#FFFFFF',
  popupEnabled: true,
  popupTitle: 'New: Love & Relationships Guides',
  popupBody:
    'Build real confidence with easy-to-read PDF books on starting conversations, flirting naturally, first dates, and lasting relationships. Instant download after payment.',
  popupImageUrl: '',
  popupCouponCode: '',
  popupCtaText: 'Explore Love Books',
  popupCtaLink: '/love',
  popupDismissText: 'Maybe later',
  popupDelaySeconds: 2,
  popupFrequency: 'once_per_session',
  popupBgColor: '#FFFFFF',
  popupTextColor: '#0F1E36',
  popupAccentColor: '#C84B17',
};
