export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'admin';
  status: 'active' | 'disabled';
}

export interface Book {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  highlights?: string;
  meta_title?: string;
  meta_description?: string;
  category: string;
  original_price: number;
  discounted_price: number;
  page_count: number;
  cover_path: string;
  has_pdf?: number;
  pdf_filename?: string | null;
  pdf_original_name?: string | null;
  pdf_size_bytes?: number;
  published?: number;
  is_bestseller?: number;
  is_combo?: number;
  avg_rating?: number;
  review_count?: number;
  sales_count?: number;
  created_at: string;
  updated_at?: string;
}

export interface Review {
  id: number;
  book_id: number;
  user_id: number;
  rating: number;
  comment: string;
  status: 'approved' | 'hidden';
  created_at: string;
  updated_at: string;
  reviewer_name?: string;
  customer_name?: string;
  customer_email?: string;
  book_title?: string;
}

export interface PurchasedBook {
  order_ref: string;
  amount: number;
  paid_at: string;
  download_count: number;
  last_downloaded_at: string | null;
  book_id: number;
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  page_count: number;
  cover_path: string;
  has_pdf: number;
  review_id: number | null;
  review_rating: number | null;
  review_comment: string | null;
  review_status: string | null;
}

export interface OrderRecord {
  id: number;
  order_ref: string;
  user_id?: number;
  book_id: number;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  amount: number;
  currency: string;
  gateway: string;
  gateway_order_id?: string | null;
  gateway_payment_id: string | null;
  status: 'pending' | 'paid' | 'failed' | 'cancelled';
  failure_reason: string | null;
  download_count: number;
  last_downloaded_at?: string | null;
  created_at: string;
  paid_at: string | null;
  book_title: string;
  book_slug?: string;
  cover_path?: string;
}

export interface AdminCustomer {
  id: number;
  name: string;
  email: string;
  phone: string;
  status: 'active' | 'disabled';
  created_at: string;
  paid_orders: number;
  total_spent: number;
}

export interface AdminDashboardStats {
  totalBooks: number;
  publishedBooks: number;
  totalCustomers: number;
  totalOrders: number;
  paidOrders: number;
  totalRevenue: number;
}

export interface SitePrinciple {
  title: string;
  description: string;
}

export interface SiteFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface SiteSettings {
  brandName: string;
  supportEmail: string;
  heroKicker: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroPrimaryCta: string;
  heroTrustItems: string[];
  catalogKicker: string;
  catalogHeading: string;
  catalogSubtitle: string;
  comboKicker: string;
  comboSubtitle: string;
  principles: SitePrinciple[];
  faqHeading: string;
  faqSubtitle: string;
  faqs: SiteFaqItem[];
  footerTagline: string;
  footerDisclaimer: string;
  termsTitle: string;
  termsContent: string;
  privacyTitle: string;
  privacyContent: string;
  refundTitle: string;
  refundContent: string;
  seoHomeTitle: string;
  seoHomeDescription: string;
  seoBooksTitle: string;
  seoBooksDescription: string;
  seoComboTitle: string;
  seoComboDescription: string;
  seoFaqTitle: string;
  seoFaqDescription: string;
  seoTermsTitle: string;
  seoTermsDescription: string;
  seoPrivacyTitle: string;
  seoPrivacyDescription: string;
  seoRefundTitle: string;
  seoRefundDescription: string;
  seoKeywords: string;
  seoDefaultOgImage: string;
}

export interface SmtpConfigPublic {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  hasPassword: boolean;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  sendOrderConfirmation: boolean;
  sendWelcomeEmail: boolean;
}

export interface GoogleKitConfig {
  enabled: boolean;
  ga4MeasurementId: string;
  gtmContainerId: string;
  searchConsoleVerification: string;
  googleAdsId: string;
  adsensePublisherId: string;
}

export type SnippetLocation = 'head' | 'body_start' | 'body_end';
export type SnippetType = 'html' | 'script' | 'css';
export type SnippetScope = 'all' | 'home' | 'books' | 'combo' | 'book' | 'checkout' | 'faq';

export interface CodeSnippet {
  id: string;
  name: string;
  location: SnippetLocation;
  type: SnippetType;
  scope: SnippetScope;
  code: string;
  enabled: boolean;
  updatedAt: string;
}

export interface MetaPixelPublicConfig {
  enabled: boolean;
  pixelId: string;
  capiEnabled: boolean;
}

export interface MetaPixelAdminConfig extends MetaPixelPublicConfig {
  hasAccessToken: boolean;
  envTokenConfigured: boolean;
  testEventCode: string;
}

export interface PublicIntegrations {
  googleKit: GoogleKitConfig;
  metaPixel: MetaPixelPublicConfig;
  snippets: CodeSnippet[];
}


