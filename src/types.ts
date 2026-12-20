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
  user_id: number | null;
  order_id?: number | null;
  rating: number;
  comment: string;
  status: 'pending' | 'approved' | 'rejected';
  is_verified_buyer?: number;
  created_at: string;
  updated_at: string;
  reviewer_name: string;
  customer_name?: string;
  customer_email?: string | null;
  book_title?: string;
  book_slug?: string;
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
  checkout_ref?: string | null;
  user_id?: number;
  book_id: number;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  amount: number;
  original_amount?: number | null;
  discount_amount?: number;
  coupon_code?: string | null;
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
  pendingReviews?: number;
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
  seoHomeTitle: string;
  seoHomeDescription: string;
  seoBooksTitle: string;
  seoBooksDescription: string;
  seoFaqTitle: string;
  seoFaqDescription: string;
  seoTermsTitle: string;
  seoTermsDescription: string;
  seoPrivacyTitle: string;
  seoPrivacyDescription: string;
  seoKeywords: string;
  seoDefaultOgImage: string;
  marqueeEnabled: boolean;
  marqueeText: string;
  marqueeSpeed: 'slow' | 'normal' | 'fast';
  marqueeLink: string;
  marqueeBgColor: string;
  marqueeTextColor: string;
  popupEnabled: boolean;
  popupTitle: string;
  popupBody: string;
  popupImageUrl: string;
  popupCouponCode: string;
  popupCtaText: string;
  popupCtaLink: string;
  popupDismissText: string;
  popupDelaySeconds: number;
  popupFrequency: 'once_per_session' | 'once_per_day' | 'always';
  popupBgColor: string;
  popupTextColor: string;
  popupAccentColor: string;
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
export type SnippetScope = 'all' | 'home' | 'books' | 'book' | 'checkout' | 'faq';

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

export interface Coupon {
  id: number;
  code: string;
  description: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_purchase_amount: number;
  max_discount_amount: number | null;
  eligible_book_ids: number[];
  expires_at: string | null;
  usage_limit: number | null;
  per_user_limit: number | null;
  is_active: boolean;
  used_count: number;
  total_discount_given?: number;
  created_at: string;
  updated_at: string;
}

export interface AppliedCouponSummary {
  couponId: number;
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  originalTotal: number;
  discountAmount: number;
  finalTotal: number;
  eligibleBookIds: number[];
  message: string;
}

export type ReportDatePreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | 'this_month'
  | 'last_month'
  | 'all'
  | 'custom';

export interface AdminReportsResponse {
  range: {
    preset: ReportDatePreset;
    from: string | null;
    to: string | null;
    label: string;
  };
  summary: {
    totalSales: number;
    totalOrders: number;
    totalRevenue: number;
    grossRevenue: number;
    totalCustomers: number;
    newCustomers: number;
    totalBooks: number;
    totalCouponsCreated: number;
    totalCouponsUsed: number;
    totalDiscountsGiven: number;
    successfulPayments: number;
    failedPayments: number;
    pendingPayments: number;
    cancelledPayments: number;
    totalImpressions: number;
    uniqueImpressions: number;
    totalClicks: number;
    overallCtr: number;
  };
  salesBreakdown: {
    daily: Array<{ period: string; sales: number; orders: number; revenue: number; discounts: number }>;
    weekly: Array<{ period: string; sales: number; orders: number; revenue: number; discounts: number }>;
    monthly: Array<{ period: string; sales: number; orders: number; revenue: number; discounts: number }>;
    yearly: Array<{ period: string; sales: number; orders: number; revenue: number; discounts: number }>;
  };
  bookReports: Array<{
    bookId: number;
    title: string;
    slug: string;
    category: string;
    price: number;
    published: boolean;
    impressions: number;
    uniqueImpressions: number;
    dailyImpressions: number;
    monthlyImpressions: number;
    clicks: number;
    uniqueClicks: number;
    dailyClicks: number;
    monthlyClicks: number;
    ctr: number;
    purchases: number;
    revenue: number;
    discounts: number;
  }>;
  trackingTimeline: Array<{
    date: string;
    impressions: number;
    clicks: number;
  }>;
  customerReports: Array<{
    id: number;
    name: string;
    email: string;
    phone: string;
    status: 'active' | 'disabled';
    created_at: string;
    isNew: boolean;
    paidOrders: number;
    totalOrders: number;
    totalSpent: number;
  }>;
  paymentReports: Array<{
    id: number;
    orderRef: string;
    checkoutRef: string;
    customerName: string;
    customerEmail: string;
    bookTitle: string;
    amount: number;
    originalAmount: number;
    discountAmount: number;
    couponCode: string | null;
    gateway: string;
    gatewayPaymentId: string | null;
    status: 'pending' | 'paid' | 'failed' | 'cancelled';
    failureReason: string | null;
    createdAt: string;
    paidAt: string | null;
  }>;
  couponReports: Array<{
    id: number;
    code: string;
    discountType: 'percentage' | 'fixed';
    discountValue: number;
    isActive: boolean;
    expiresAt: string | null;
    usageLimit: number | null;
    perUserLimit: number | null;
    usedInPeriod: number;
    totalUsedAllTime: number;
    discountGivenInPeriod: number;
    mostUsedRank?: number;
  }>;
}
