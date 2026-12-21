import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DEFAULT_DB_PATH = path.resolve(process.cwd(), 'data', 'we10x.db');
export const DB_PATH = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : DEFAULT_DB_PATH;
const DATA_DIR = path.dirname(DB_PATH);
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL,
    highlights TEXT NOT NULL DEFAULT '',
    meta_title TEXT NOT NULL DEFAULT '',
    meta_description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL,
    original_price INTEGER NOT NULL CHECK (original_price >= 0),
    discounted_price INTEGER NOT NULL CHECK (discounted_price >= 1),
    page_count INTEGER NOT NULL DEFAULT 100,
    cover_path TEXT NOT NULL DEFAULT '',
    pdf_filename TEXT DEFAULT NULL,
    pdf_original_name TEXT DEFAULT NULL,
    pdf_size_bytes INTEGER NOT NULL DEFAULT 0,
    published INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0, 1)),
    is_bestseller INTEGER NOT NULL DEFAULT 0 CHECK (is_bestseller IN (0, 1)),
    is_combo INTEGER NOT NULL DEFAULT 0 CHECK (is_combo IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_ref TEXT NOT NULL UNIQUE,
    checkout_ref TEXT DEFAULT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL DEFAULT '',
    amount INTEGER NOT NULL CHECK (amount >= 1),
    currency TEXT NOT NULL DEFAULT 'INR',
    gateway TEXT NOT NULL DEFAULT 'razorpay',
    gateway_order_id TEXT DEFAULT NULL,
    gateway_payment_id TEXT DEFAULT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'cancelled')),
    failure_reason TEXT DEFAULT NULL,
    download_count INTEGER NOT NULL DEFAULT 0,
    last_downloaded_at TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    paid_at TEXT DEFAULT NULL
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    user_id INTEGER DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
    order_id INTEGER DEFAULT NULL REFERENCES orders(id) ON DELETE SET NULL,
    reviewer_name TEXT NOT NULL DEFAULT '',
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL,
    is_verified_buyer INTEGER NOT NULL DEFAULT 0 CHECK (is_verified_buyer IN (0, 1)),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_book_user
    ON reviews(book_id, user_id)
    WHERE user_id IS NOT NULL;

  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sample_leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL,
    book_slug TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS coupons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
    discount_value INTEGER NOT NULL CHECK (discount_value >= 1),
    min_purchase_amount INTEGER NOT NULL DEFAULT 0 CHECK (min_purchase_amount >= 0),
    max_discount_amount INTEGER DEFAULT NULL CHECK (max_discount_amount IS NULL OR max_discount_amount >= 1),
    eligible_book_ids TEXT NOT NULL DEFAULT '',
    expires_at TEXT DEFAULT NULL,
    usage_limit INTEGER DEFAULT NULL CHECK (usage_limit IS NULL OR usage_limit >= 1),
    per_user_limit INTEGER DEFAULT NULL CHECK (per_user_limit IS NULL OR per_user_limit >= 1),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    used_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS coupon_usages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    coupon_id INTEGER NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
    checkout_ref TEXT NOT NULL UNIQUE,
    user_id INTEGER DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
    customer_email TEXT NOT NULL,
    discount_amount INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS book_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL CHECK (event_type IN ('impression', 'click')),
    visitor_id TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'home',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Safe migration for existing SQLite reviews schema (supports pending/approved/rejected + optional user_id + reviewer_name)
const reviewsTableSql = db
  .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'reviews'`)
  .get() as { sql?: string } | undefined;

if (
  reviewsTableSql?.sql &&
  (!reviewsTableSql.sql.includes("'pending'") ||
    !reviewsTableSql.sql.includes('reviewer_name') ||
    reviewsTableSql.sql.includes('legacy_bak'))
) {
  const revCols = db.prepare('PRAGMA table_info(reviews)').all() as unknown as Array<{ name: string }>;
  const revColNames = new Set(revCols.map((c) => c.name));
  const reviewerNameExpr = revColNames.has('reviewer_name')
    ? `COALESCE(NULLIF(r.reviewer_name, ''), (SELECT u.name FROM users u WHERE u.id = r.user_id), 'Reader')`
    : `COALESCE((SELECT u.name FROM users u WHERE u.id = r.user_id), 'Reader')`;
  const verifiedExpr = revColNames.has('is_verified_buyer')
    ? `COALESCE(r.is_verified_buyer, CASE WHEN r.order_id IS NOT NULL THEN 1 ELSE 0 END)`
    : `CASE WHEN r.order_id IS NOT NULL THEN 1 ELSE 0 END`;

  db.exec(`
    PRAGMA foreign_keys = OFF;
    PRAGMA legacy_alter_table = ON;
    ALTER TABLE reviews RENAME TO reviews_legacy_bak;
    CREATE TABLE reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      user_id INTEGER DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
      order_id INTEGER DEFAULT NULL REFERENCES orders(id) ON DELETE SET NULL,
      reviewer_name TEXT NOT NULL DEFAULT '',
      rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
      comment TEXT NOT NULL,
      is_verified_buyer INTEGER NOT NULL DEFAULT 0 CHECK (is_verified_buyer IN (0, 1)),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO reviews (id, book_id, user_id, order_id, reviewer_name, rating, comment, is_verified_buyer, status, created_at, updated_at)
    SELECT
      r.id,
      r.book_id,
      r.user_id,
      r.order_id,
      ${reviewerNameExpr},
      r.rating,
      r.comment,
      ${verifiedExpr},
      CASE
        WHEN r.status = 'hidden' THEN 'rejected'
        WHEN r.status IN ('pending', 'approved', 'rejected') THEN r.status
        ELSE 'approved'
      END,
      r.created_at,
      r.updated_at
    FROM reviews_legacy_bak r;
    DROP TABLE reviews_legacy_bak;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_book_user
      ON reviews(book_id, user_id)
      WHERE user_id IS NOT NULL;
    PRAGMA legacy_alter_table = OFF;
    PRAGMA foreign_keys = ON;
  `);
}

// Safe additive migration for existing SQLite databases
const bookCols = db.prepare('PRAGMA table_info(books)').all() as unknown as Array<{ name: string }>;
const bookColNames = new Set(bookCols.map((c) => c.name));
if (!bookColNames.has('is_bestseller')) {
  db.exec(`ALTER TABLE books ADD COLUMN is_bestseller INTEGER NOT NULL DEFAULT 0 CHECK (is_bestseller IN (0, 1))`);
}
if (!bookColNames.has('is_combo')) {
  db.exec(`ALTER TABLE books ADD COLUMN is_combo INTEGER NOT NULL DEFAULT 0 CHECK (is_combo IN (0, 1))`);
}
if (!bookColNames.has('highlights')) {
  db.exec(`ALTER TABLE books ADD COLUMN highlights TEXT NOT NULL DEFAULT ''`);
}
if (!bookColNames.has('meta_title')) {
  db.exec(`ALTER TABLE books ADD COLUMN meta_title TEXT NOT NULL DEFAULT ''`);
}
if (!bookColNames.has('meta_description')) {
  db.exec(`ALTER TABLE books ADD COLUMN meta_description TEXT NOT NULL DEFAULT ''`);
}

// Safe migration for existing SQLite orders schema (adds checkout_ref + allows shared gateway_payment_id across cart items)
const ordersTableSql = db
  .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'`)
  .get() as { sql?: string } | undefined;

if (
  ordersTableSql?.sql &&
  (!ordersTableSql.sql.includes('checkout_ref') ||
    ordersTableSql.sql.includes('legacy_bak') ||
    /gateway_payment_id\s+TEXT\s+DEFAULT\s+NULL\s+UNIQUE/i.test(ordersTableSql.sql))
) {
  const hasCheckoutRef = ordersTableSql.sql.includes('checkout_ref');
  db.exec(`
    PRAGMA foreign_keys = OFF;
    PRAGMA legacy_alter_table = ON;
    ALTER TABLE orders RENAME TO orders_legacy_bak;
    CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_ref TEXT NOT NULL UNIQUE,
      checkout_ref TEXT DEFAULT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      amount INTEGER NOT NULL CHECK (amount >= 1),
      currency TEXT NOT NULL DEFAULT 'INR',
      gateway TEXT NOT NULL DEFAULT 'razorpay',
      gateway_order_id TEXT DEFAULT NULL,
      gateway_payment_id TEXT DEFAULT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'cancelled')),
      failure_reason TEXT DEFAULT NULL,
      download_count INTEGER NOT NULL DEFAULT 0,
      last_downloaded_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      paid_at TEXT DEFAULT NULL
    );
    INSERT INTO orders (
      id, order_ref, checkout_ref, user_id, book_id, customer_name, customer_email, customer_phone,
      amount, currency, gateway, gateway_order_id, gateway_payment_id, status, failure_reason,
      download_count, last_downloaded_at, created_at, paid_at
    )
    SELECT
      o.id,
      o.order_ref,
      ${hasCheckoutRef ? 'COALESCE(o.checkout_ref, o.order_ref)' : 'o.order_ref'},
      o.user_id,
      o.book_id,
      o.customer_name,
      o.customer_email,
      o.customer_phone,
      o.amount,
      o.currency,
      o.gateway,
      o.gateway_order_id,
      o.gateway_payment_id,
      o.status,
      o.failure_reason,
      o.download_count,
      o.last_downloaded_at,
      o.created_at,
      o.paid_at
    FROM orders_legacy_bak o;
    DROP TABLE orders_legacy_bak;
    PRAGMA legacy_alter_table = OFF;
    PRAGMA foreign_keys = ON;
  `);
}

// Safe additive coupon tracking columns on orders (added before creating coupon index)
const orderCols = db.prepare('PRAGMA table_info(orders)').all() as unknown as Array<{ name: string }>;
const orderColNames = new Set(orderCols.map((c) => c.name));
if (!orderColNames.has('original_amount')) {
  db.exec(`ALTER TABLE orders ADD COLUMN original_amount INTEGER DEFAULT NULL`);
}
if (!orderColNames.has('discount_amount')) {
  db.exec(`ALTER TABLE orders ADD COLUMN discount_amount INTEGER NOT NULL DEFAULT 0`);
}
if (!orderColNames.has('coupon_id')) {
  db.exec(`ALTER TABLE orders ADD COLUMN coupon_id INTEGER DEFAULT NULL`);
}
if (!orderColNames.has('coupon_code')) {
  db.exec(`ALTER TABLE orders ADD COLUMN coupon_code TEXT DEFAULT NULL`);
}

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_orders_checkout_ref ON orders(checkout_ref);
  CREATE INDEX IF NOT EXISTS idx_orders_gateway_payment_id ON orders(gateway_payment_id);
  CREATE INDEX IF NOT EXISTS idx_orders_coupon_id ON orders(coupon_id);
  CREATE INDEX IF NOT EXISTS idx_orders_status_dates ON orders(status, paid_at, created_at);
  CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code);
  CREATE INDEX IF NOT EXISTS idx_coupon_usages_coupon_user ON coupon_usages(coupon_id, user_id);
  CREATE INDEX IF NOT EXISTS idx_coupon_usages_coupon_email ON coupon_usages(coupon_id, customer_email);
  CREATE INDEX IF NOT EXISTS idx_book_events_created_type_book ON book_events(created_at, event_type, book_id);
  CREATE INDEX IF NOT EXISTS idx_book_events_book_type_visitor ON book_events(book_id, event_type, visitor_id);
`);

export interface UserRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  password_hash: string;
  role: 'customer' | 'admin';
  status: 'active' | 'disabled';
  created_at: string;
}

export interface BookRow {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: string;
  meta_title: string;
  meta_description: string;
  category: string;
  original_price: number;
  discounted_price: number;
  page_count: number;
  cover_path: string;
  pdf_filename: string | null;
  pdf_original_name: string | null;
  pdf_size_bytes: number;
  published: number;
  is_bestseller: number;
  is_combo: number;
  created_at: string;
  updated_at: string;
}

export interface CouponRow {
  id: number;
  code: string;
  description: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_purchase_amount: number;
  max_discount_amount: number | null;
  eligible_book_ids: string;
  expires_at: string | null;
  usage_limit: number | null;
  per_user_limit: number | null;
  is_active: number;
  used_count: number;
  created_at: string;
  updated_at: string;
}

