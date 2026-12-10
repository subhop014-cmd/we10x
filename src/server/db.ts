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
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL DEFAULT '',
    amount INTEGER NOT NULL CHECK (amount >= 1),
    currency TEXT NOT NULL DEFAULT 'INR',
    gateway TEXT NOT NULL DEFAULT 'razorpay',
    gateway_order_id TEXT DEFAULT NULL,
    gateway_payment_id TEXT DEFAULT NULL UNIQUE,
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
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('approved', 'hidden')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(book_id, user_id)
  );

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
`);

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
