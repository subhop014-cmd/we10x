import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import Razorpay from 'razorpay';
import { createServer as createViteServer } from 'vite';
import { db, type BookRow, type CouponRow, type UserRow } from './src/server/db.ts';
import {
  evaluateCouponForBooks,
  isValidCouponCodeFormat,
  normalizeCouponCode,
  recordCouponUsageOnVerifiedPayment,
  serializeCouponRow,
  serializeEligibleBookIds,
} from './src/server/coupons.ts';
import { buildReportsCsv, buildReportsPdfBuffer, generateAdminReports } from './src/server/reports.ts';
import {
  clearSessionCookie,
  createDownloadToken,
  createOrderAccessToken,
  createSandboxChallenge,
  createSessionToken,
  extractAuthToken,
  hashPassword,
  isValidEmail,
  parseCookies,
  resolveSafeChildPath,
  sanitizeSlug,
  setSessionCookie,
  verifyDownloadToken,
  verifyMutationOrigin,
  verifyOrderAccessToken,
  verifyPassword,
  verifyRazorpaySignature,
  verifySandboxChallenge,
  verifySessionToken,
} from './src/server/security.ts';
import { COVERS_DIR, PDFS_DIR, buildSampleChapterPdf, ensureSeededStorageAndAssets } from './src/server/seedAssets.ts';
import { getSiteSettings, saveSiteSettings } from './src/server/siteSettings.ts';
import {
  createCodeSnippet,
  deleteCodeSnippet,
  getCodeSnippets,
  getGoogleKitConfig,
  getMetaConfigAdmin,
  getPublicIntegrations,
  getSmtpConfigPublic,
  saveGoogleKitConfig,
  saveMetaConfig,
  saveSmtpConfig,
  sendMetaCapiEvent,
  sendOrderConfirmationEmail,
  sendWelcomeEmail,
  testMetaCapiConnection,
  testSmtpSettings,
  updateCodeSnippet,
} from './src/server/integrations.ts';
import { buildRobotsTxt, buildSitemapXml, injectSeoIntoHtml } from './src/server/seo.ts';

dotenv.config();

// Seed storage/covers & storage/pdfs for existing catalog entries if missing
ensureSeededStorageAndAssets();

interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'admin';
  status: 'active' | 'disabled';
}

interface AuthedRequest extends Request {
  authUser?: AuthUser;
}

const IS_PROD = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || (IS_PROD ? 3002 : 3000);

function getEnvAdminConfig(): { email: string; password: string } | null {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (email && password && password.length >= 6) {
    return { email, password };
  }
  return null;
}

function getGatewayMode(): { mode: 'razorpay' | 'sandbox'; razorpayKeyId: string | null } {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (keyId && keySecret) {
    return { mode: 'razorpay', razorpayKeyId: keyId };
  }
  return { mode: 'sandbox', razorpayKeyId: null };
}

function getRazorpayClient(): { client: Razorpay; keyId: string; keySecret: string } | null {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keyId || !keySecret) return null;
  return {
    client: new Razorpay({ key_id: keyId, key_secret: keySecret }),
    keyId,
    keySecret,
  };
}

function attachUser(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = extractAuthToken(req);
  const payload = verifySessionToken(token);
  if (payload) {
    const row = db
      .prepare('SELECT id, name, email, phone, role, status FROM users WHERE id = ?')
      .get(payload.uid) as unknown as AuthUser | undefined;
    if (row && row.status === 'active') {
      req.authUser = row;
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
}

function detectImageExtension(buffer: Buffer, originalName: string): '.jpg' | '.png' | '.webp' | '.svg' | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return '.jpg';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return '.png';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }
  const headText = buffer.subarray(0, 512).toString('utf8').trimStart();
  const ext = path.extname(originalName).toLowerCase();
  if (ext === '.svg' && (headText.startsWith('<svg') || (headText.startsWith('<?xml') && headText.includes('<svg')))) {
    // Strip <script> tags if any in SVG uploads
    return '.svg';
  }
  return null;
}

const uploadCover = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const uploadPdf = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));
  app.use(attachUser);

  // Prevent stale browser/proxy caching on dynamic API responses + origin check for mutations
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/covers/')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      if (!verifyMutationOrigin(req)) {
        res.status(403).json({ error: 'Request origin verification failed.' });
        return;
      }
    }
    next();
  });

  // ---------------------------------------------------------------------------
  // 1. PUBLIC BOOK COVERS (strictly confined to storage/covers)
  // ---------------------------------------------------------------------------
  app.get('/api/covers/:filename', (req: Request, res: Response) => {
    const safePath = resolveSafeChildPath(COVERS_DIR, String(req.params.filename || ''));
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Cover not found.' });
      return;
    }
    const ext = path.extname(safePath).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.svg': 'image/svg+xml',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
    };
    res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(safePath);
  });

  // ---------------------------------------------------------------------------
  // 2. HEALTH, ROBOTS.TXT, SITEMAP.XML & PUBLIC STOREFRONT CATALOG
  // ---------------------------------------------------------------------------
  app.get('/api/health', (_req: Request, res: Response) => {
    try {
      db.prepare('SELECT 1 AS ok').get();
      res.json({ status: 'ok', database: 'connected' });
    } catch {
      res.status(500).json({ status: 'error', database: 'unavailable' });
    }
  });

  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buildRobotsTxt(origin));
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.send(buildSitemapXml(origin));
  });

  app.get('/api/site-settings', (_req: Request, res: Response) => {
    res.json({ settings: getSiteSettings() });
  });

  function getClientIp(req: Request): string {
    const xff = req.headers['x-forwarded-for'];
    const raw = Array.isArray(xff) ? xff[0] : typeof xff === 'string' ? xff.split(',')[0] : req.ip || '';
    return String(raw || '').trim().replace(/^::ffff:/, '');
  }

  function getMetaBrowserContext(req: Request): { fbp?: string; fbc?: string; clientIp?: string; userAgent?: string } {
    const cookies = parseCookies(req);
    const fbp = String(req.body?.fbp || cookies._fbp || '').trim() || undefined;
    const fbc = String(req.body?.fbc || cookies._fbc || '').trim() || undefined;
    const clientIp = getClientIp(req) || undefined;
    const userAgent = String(req.headers['user-agent'] || '').trim() || undefined;
    return { fbp, fbc, clientIp, userAgent };
  }

  app.get('/api/integrations', (_req: Request, res: Response) => {
    res.json({ integrations: getPublicIntegrations() });
  });

  app.post('/api/meta/event', (req: AuthedRequest, res: Response) => {
    const eventName = String(req.body?.eventName || '').trim();
    if (!['PageView', 'ViewContent', 'InitiateCheckout'].includes(eventName)) {
      res.status(400).json({ error: 'Unsupported Meta event name.' });
      return;
    }

    const eventId = String(req.body?.eventId || '').trim().slice(0, 100);
    if (!eventId) {
      res.status(400).json({ error: 'eventId is required.' });
      return;
    }

    const ctx = getMetaBrowserContext(req);
    const rawIds = Array.isArray(req.body?.contentIds)
      ? req.body.contentIds.map((v: unknown) => String(v).trim()).filter(Boolean).slice(0, 20)
      : undefined;
    const rawValue = req.body?.value !== undefined ? Number(req.body.value) : undefined;

    void sendMetaCapiEvent({
      eventName: eventName as 'PageView' | 'ViewContent' | 'InitiateCheckout',
      eventId,
      eventSourceUrl: String(req.body?.eventSourceUrl || '').trim() || undefined,
      clientIp: ctx.clientIp,
      userAgent: ctx.userAgent,
      fbp: ctx.fbp,
      fbc: ctx.fbc,
      userId: req.authUser?.id,
      email: req.authUser?.email,
      phone: req.authUser?.phone,
      fullName: req.authUser?.name,
      value: rawValue !== undefined && Number.isFinite(rawValue) ? rawValue : undefined,
      currency: String(req.body?.currency || 'INR').trim().toUpperCase() || 'INR',
      contentIds: rawIds,
      contentName: String(req.body?.contentName || '').trim() || undefined,
      numItems: req.body?.numItems !== undefined ? Number(req.body.numItems) : undefined,
    });

    res.json({ ok: true });
  });

  app.get('/api/books', (_req: Request, res: Response) => {
    const rows = db
      .prepare(
        `
        SELECT
          b.id, b.slug, b.title, b.subtitle, b.description, b.highlights,
          b.meta_title, b.meta_description, b.category,
          b.original_price, b.discounted_price, b.page_count, b.cover_path,
          b.is_bestseller, 0 AS is_combo, b.updated_at,
          CASE WHEN b.pdf_filename IS NOT NULL AND b.pdf_filename != '' THEN 1 ELSE 0 END AS has_pdf,
          b.created_at,
          COALESCE(ROUND(AVG(CASE WHEN r.status = 'approved' THEN r.rating END), 1), 0) AS avg_rating,
          COUNT(CASE WHEN r.status = 'approved' THEN r.id END) AS review_count
        FROM books b
        LEFT JOIN reviews r ON r.book_id = b.id
        WHERE b.published = 1 AND b.is_combo = 0
        GROUP BY b.id
        ORDER BY b.is_bestseller DESC, b.id ASC
      `
      )
      .all();

    res.json({ books: rows });
  });

  app.get('/api/reviews', (_req: Request, res: Response) => {
    const reviews = db
      .prepare(
        `
        SELECT
          r.id, r.book_id, r.user_id, r.order_id, r.rating, r.comment, r.status,
          r.is_verified_buyer, r.created_at, r.updated_at,
          COALESCE(NULLIF(TRIM(r.reviewer_name), ''), u.name, 'Reader') AS reviewer_name,
          b.title AS book_title, b.slug AS book_slug
        FROM reviews r
        JOIN books b ON b.id = r.book_id
        LEFT JOIN users u ON u.id = r.user_id
        WHERE r.status = 'approved' AND b.published = 1 AND b.is_combo = 0
        ORDER BY r.created_at DESC, r.id DESC
        LIMIT 24
      `
      )
      .all();

    res.json({ reviews });
  });

  app.get('/api/books/:slug', (req: AuthedRequest, res: Response) => {
    const slug = String(req.params.slug || '').trim();
    const book = db
      .prepare(
        `
        SELECT
          b.id, b.slug, b.title, b.subtitle, b.description, b.highlights,
          b.meta_title, b.meta_description, b.category,
          b.original_price, b.discounted_price, b.page_count, b.cover_path,
          b.is_bestseller, 0 AS is_combo, b.updated_at,
          CASE WHEN b.pdf_filename IS NOT NULL AND b.pdf_filename != '' THEN 1 ELSE 0 END AS has_pdf,
          b.created_at,
          COALESCE(ROUND(AVG(CASE WHEN r.status = 'approved' THEN r.rating END), 1), 0) AS avg_rating,
          COUNT(CASE WHEN r.status = 'approved' THEN r.id END) AS review_count
        FROM books b
        LEFT JOIN reviews r ON r.book_id = b.id
        WHERE b.slug = ? AND b.published = 1 AND b.is_combo = 0
        GROUP BY b.id
      `
      )
      .get(slug) as Record<string, unknown> | undefined;

    if (!book) {
      res.status(404).json({ error: 'Book not found.' });
      return;
    }

    const reviews = db
      .prepare(
        `
        SELECT
          r.id, r.book_id, r.user_id, r.order_id, r.rating, r.comment, r.status,
          r.is_verified_buyer, r.created_at, r.updated_at,
          COALESCE(NULLIF(TRIM(r.reviewer_name), ''), u.name, 'Reader') AS reviewer_name
        FROM reviews r
        LEFT JOIN users u ON u.id = r.user_id
        WHERE r.book_id = ? AND r.status = 'approved'
        ORDER BY r.created_at DESC, r.id DESC
      `
      )
      .all(book.id as number);

    let purchasedOrderRef: string | null = null;
    let userReview: Record<string, unknown> | null = null;
    if (req.authUser) {
      const paidOrder = db
        .prepare(
          `SELECT order_ref FROM orders WHERE user_id = ? AND book_id = ? AND status = 'paid' ORDER BY id DESC LIMIT 1`
        )
        .get(req.authUser.id, book.id as number) as { order_ref: string } | undefined;
      if (paidOrder) {
        purchasedOrderRef = paidOrder.order_ref;
      }
      const existingReview = db
        .prepare(
          `SELECT id, book_id, user_id, order_id, rating, comment, status, is_verified_buyer, created_at, updated_at,
                  COALESCE(NULLIF(TRIM(reviewer_name), ''), ?) AS reviewer_name
           FROM reviews WHERE book_id = ? AND user_id = ?`
        )
        .get(req.authUser.name, book.id as number, req.authUser.id) as Record<string, unknown> | undefined;
      if (existingReview) {
        userReview = existingReview;
      }
    }

    res.json({
      book,
      reviews,
      purchasedOrderRef,
      userReview,
    });
  });

  app.get('/api/books/:slug/sample', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim();
    const book = db
      .prepare(
        `
        SELECT slug, title, subtitle, category, description, page_count
        FROM books
        WHERE slug = ? AND published = 1
        LIMIT 1
      `
      )
      .get(slug) as
      | {
          slug: string;
          title: string;
          subtitle: string;
          category: string;
          description: string;
          page_count: number;
        }
      | undefined;

    if (!book) {
      res.status(404).json({ error: 'Sample chapter not found.' });
      return;
    }

    const pdfBuffer = buildSampleChapterPdf(book);
    const safeFilename = (book.slug.replace(/[^a-z0-9-_]/gi, '') || 'we10x-book') + '-free-sample.pdf';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(pdfBuffer);
  });

  app.post('/api/leads/sample-chapter', (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const requestedSlug = String(req.body?.bookSlug || 'ai-tools-for-excel').trim();

    if (!isValidEmail(email) || email.length > 160) {
      res.status(400).json({ error: 'Please enter a valid email address to unlock your free sample chapter.' });
      return;
    }

    const book = db
      .prepare('SELECT slug, title FROM books WHERE slug = ? AND published = 1 LIMIT 1')
      .get(requestedSlug) as { slug: string; title: string } | undefined;

    const targetBook =
      book ||
      (db.prepare('SELECT slug, title FROM books WHERE published = 1 ORDER BY is_combo ASC, id ASC LIMIT 1').get() as
        | { slug: string; title: string }
        | undefined);

    if (!targetBook) {
      res.status(404).json({ error: 'Sample chapter is currently unavailable.' });
      return;
    }

    db.prepare('INSERT INTO sample_leads (email, book_slug) VALUES (?, ?)').run(email, targetBook.slug);

    const safeFilename =
      (targetBook.slug.replace(/[^a-z0-9-_]/gi, '') || 'we10x-book') + '-free-sample.pdf';

    res.status(201).json({
      ok: true,
      bookTitle: targetBook.title,
      filename: safeFilename,
      downloadUrl: `/api/books/${encodeURIComponent(targetBook.slug)}/sample`,
    });
  });

  // ---------------------------------------------------------------------------
  // 3. CUSTOMER AUTH & PROFILE
  // ---------------------------------------------------------------------------
  app.get('/api/auth/me', (req: AuthedRequest, res: Response) => {
    res.json({ user: req.authUser || null });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const password = String(req.body?.password || '');

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Please enter your full name (2-80 characters).' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const info = db
      .prepare(`INSERT INTO users (name, email, phone, password_hash, role, status) VALUES (?, ?, ?, ?, 'customer', 'active')`)
      .run(name, email, phone, passwordHash);

    const userId = Number(info.lastInsertRowid);
    const user: AuthUser = { id: userId, name, email, phone, role: 'customer', status: 'active' };
    const token = createSessionToken(userId, 'customer');
    setSessionCookie(req, res, token);

    const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    void sendWelcomeEmail({
      toEmail: email,
      customerName: name,
      libraryUrl: `${origin}/library`,
    });

    res.status(201).json({ user, token });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const row = db
      .prepare('SELECT id, name, email, phone, password_hash, role, status FROM users WHERE email = ?')
      .get(email) as unknown as UserRow | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (row.status !== 'active') {
      res.status(403).json({ error: 'This account has been disabled. Contact support.' });
      return;
    }

    const user: AuthUser = {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      status: row.status,
    };
    const token = createSessionToken(row.id, row.role);
    setSessionCookie(req, res, token);
    res.json({ user, token });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.patch('/api/account/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const name = String(req.body?.name || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
      return;
    }

    if (newPassword) {
      if (newPassword.length < 6) {
        res.status(400).json({ error: 'New password must be at least 6 characters.' });
        return;
      }
      const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as { password_hash: string };
      if (!verifyPassword(currentPassword, row.password_hash)) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }
      const nextHash = hashPassword(newPassword);
      db.prepare('UPDATE users SET name = ?, phone = ?, password_hash = ? WHERE id = ?').run(
        name,
        phone,
        nextHash,
        user.id
      );
    } else {
      db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(name, phone, user.id);
    }

    const updated = db
      .prepare('SELECT id, name, email, phone, role, status FROM users WHERE id = ?')
      .get(user.id) as unknown as AuthUser;
    res.json({ user: updated });
  });

  // ---------------------------------------------------------------------------
  // 4. CUSTOMER LIBRARY, SECURE PDF DOWNLOAD & VERIFIED REVIEWS
  // ---------------------------------------------------------------------------
  app.get('/api/library', requireAuth, (req: AuthedRequest, res: Response) => {
    const userId = req.authUser!.id;

    const purchasedBooks = db
      .prepare(
        `
        SELECT
          o.order_ref, o.amount, o.paid_at, o.download_count, o.last_downloaded_at,
          b.id AS book_id, b.slug, b.title, b.subtitle, b.category, b.page_count, b.cover_path,
          CASE WHEN b.pdf_filename IS NOT NULL AND b.pdf_filename != '' THEN 1 ELSE 0 END AS has_pdf,
          r.id AS review_id, r.rating AS review_rating, r.comment AS review_comment, r.status AS review_status
        FROM orders o
        JOIN books b ON b.id = o.book_id
        LEFT JOIN reviews r ON r.book_id = b.id AND r.user_id = o.user_id
        WHERE o.user_id = ? AND o.status = 'paid'
        ORDER BY o.paid_at DESC, o.id DESC
      `
      )
      .all(userId);

    const orders = db
      .prepare(
        `
        SELECT
          o.id, o.order_ref, o.book_id, o.amount, o.currency, o.gateway, o.gateway_payment_id,
          o.status, o.failure_reason, o.download_count, o.created_at, o.paid_at,
          b.title AS book_title, b.slug AS book_slug, b.cover_path
        FROM orders o
        JOIN books b ON b.id = o.book_id
        WHERE o.user_id = ?
        ORDER BY o.id DESC
      `
      )
      .all(userId);

    res.json({ purchasedBooks, orders });
  });

  // Mint short-lived authenticated download URL (never exposes storage/pdfs directly)
  app.post('/api/library/download-token/:orderRef', requireAuth, (req: AuthedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const orderRef = String(req.params.orderRef || '').trim();

    const order = db
      .prepare(
        `
        SELECT o.order_ref, o.user_id, o.status, b.pdf_filename, b.pdf_original_name, b.slug
        FROM orders o
        JOIN books b ON b.id = o.book_id
        WHERE o.order_ref = ?
      `
      )
      .get(orderRef) as
      | {
          order_ref: string;
          user_id: number;
          status: string;
          pdf_filename: string | null;
          pdf_original_name: string | null;
          slug: string;
        }
      | undefined;

    if (!order || order.user_id !== userId) {
      res.status(403).json({ error: 'You do not have permission to download this file.' });
      return;
    }
    if (order.status !== 'paid') {
      res.status(403).json({ error: 'Payment has not been verified for this order.' });
      return;
    }
    if (!order.pdf_filename) {
      res.status(404).json({ error: 'PDF file has not been uploaded for this book yet.' });
      return;
    }
    const safePdfPath = resolveSafeChildPath(PDFS_DIR, order.pdf_filename);
    if (!safePdfPath || !fs.existsSync(safePdfPath)) {
      res.status(404).json({ error: 'PDF file is missing on the server.' });
      return;
    }

    const token = createDownloadToken(order.order_ref, userId);
    res.json({
      downloadUrl: `/api/library/download/${encodeURIComponent(order.order_ref)}?token=${encodeURIComponent(token)}`,
    });
  });

  app.get('/api/library/download/:orderRef', (req: AuthedRequest, res: Response) => {
    const orderRef = String(req.params.orderRef || '').trim();
    const tokenParam = typeof req.query.token === 'string' ? req.query.token : '';

    let authorizedUserId: number | null = null;
    if (tokenParam) {
      authorizedUserId = verifyDownloadToken(tokenParam, orderRef);
    } else if (req.authUser) {
      authorizedUserId = req.authUser.id;
    }

    if (!authorizedUserId) {
      res.status(401).json({ error: 'Authentication required to download purchased books.' });
      return;
    }

    const userRow = db
      .prepare('SELECT id, status FROM users WHERE id = ?')
      .get(authorizedUserId) as { id: number; status: string } | undefined;
    if (!userRow || userRow.status !== 'active') {
      res.status(403).json({ error: 'Account inactive.' });
      return;
    }

    const order = db
      .prepare(
        `
        SELECT o.id, o.order_ref, o.user_id, o.status, b.pdf_filename, b.pdf_original_name, b.slug
        FROM orders o
        JOIN books b ON b.id = o.book_id
        WHERE o.order_ref = ?
      `
      )
      .get(orderRef) as
      | {
          id: number;
          order_ref: string;
          user_id: number;
          status: string;
          pdf_filename: string | null;
          pdf_original_name: string | null;
          slug: string;
        }
      | undefined;

    if (!order || order.user_id !== authorizedUserId) {
      res.status(403).json({ error: 'Only the verified buyer can download this PDF.' });
      return;
    }
    if (order.status !== 'paid') {
      res.status(403).json({ error: 'Unpaid orders cannot download paid e-books.' });
      return;
    }
    if (!order.pdf_filename) {
      res.status(404).json({ error: 'PDF file unavailable.' });
      return;
    }

    const safePdfPath = resolveSafeChildPath(PDFS_DIR, order.pdf_filename);
    if (!safePdfPath || !fs.existsSync(safePdfPath)) {
      res.status(404).json({ error: 'PDF file missing on server.' });
      return;
    }

    db.prepare(`UPDATE orders SET download_count = download_count + 1, last_downloaded_at = datetime('now') WHERE id = ?`).run(
      order.id
    );

    const downloadFilename = (order.pdf_original_name || `${order.slug}.pdf`).replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadFilename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(safePdfPath);
  });

  // Customer Reviews (connected to book, requiring admin approval before publishing)
  app.post('/api/books/:id/reviews', (req: AuthedRequest, res: Response) => {
    const authUser = req.authUser || null;
    const bookId = Number(req.params.id);
    const rating = Number(req.body?.rating);
    const comment = String(req.body?.comment || '').trim();
    const reviewerName = String(req.body?.reviewerName || authUser?.name || '').trim().slice(0, 60);

    if (!Number.isInteger(bookId) || bookId <= 0) {
      res.status(400).json({ error: 'Invalid book ID.' });
      return;
    }
    const bookRow = db
      .prepare('SELECT id FROM books WHERE id = ? AND published = 1 AND is_combo = 0')
      .get(bookId) as { id: number } | undefined;
    if (!bookRow) {
      res.status(404).json({ error: 'Book not found.' });
      return;
    }
    if (reviewerName.length < 2) {
      res.status(400).json({ error: 'Please enter your name or display name (at least 2 characters).' });
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Please select a star rating between 1 and 5.' });
      return;
    }
    if (comment.length < 5 || comment.length > 1500) {
      res.status(400).json({ error: 'Review must be between 5 and 1500 characters.' });
      return;
    }

    let paidOrderId: number | null = null;
    let isVerifiedBuyer = 0;

    if (authUser) {
      const existing = db
        .prepare('SELECT id FROM reviews WHERE book_id = ? AND user_id = ?')
        .get(bookId, authUser.id);
      if (existing) {
        res.status(409).json({ error: 'You have already submitted a review for this book. You can edit it instead.' });
        return;
      }

      const paidOrder = db
        .prepare(`SELECT id FROM orders WHERE user_id = ? AND book_id = ? AND status = 'paid' ORDER BY id DESC LIMIT 1`)
        .get(authUser.id, bookId) as { id: number } | undefined;
      if (paidOrder) {
        paidOrderId = paidOrder.id;
        isVerifiedBuyer = 1;
      }
    }

    const info = db
      .prepare(
        `INSERT INTO reviews (book_id, user_id, order_id, reviewer_name, rating, comment, is_verified_buyer, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`
      )
      .run(bookId, authUser ? authUser.id : null, paidOrderId, reviewerName, rating, comment, isVerifiedBuyer);

    const created = db
      .prepare(
        `SELECT r.id, r.book_id, r.user_id, r.order_id, r.rating, r.comment, r.status, r.is_verified_buyer,
                r.created_at, r.updated_at, r.reviewer_name
         FROM reviews r WHERE r.id = ?`
      )
      .get(Number(info.lastInsertRowid));

    res.status(201).json({
      review: created,
      message: 'Thank you! Your review has been submitted and is awaiting admin approval.',
    });
  });

  app.patch('/api/reviews/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const reviewId = Number(req.params.id);
    const rating = Number(req.body?.rating);
    const comment = String(req.body?.comment || '').trim();
    const reviewerName = String(req.body?.reviewerName || req.authUser!.name || '').trim().slice(0, 60);

    if (reviewerName.length < 2) {
      res.status(400).json({ error: 'Display name must be at least 2 characters.' });
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5.' });
      return;
    }
    if (comment.length < 5 || comment.length > 1500) {
      res.status(400).json({ error: 'Review must be between 5 and 1500 characters.' });
      return;
    }

    const existing = db.prepare('SELECT id, user_id FROM reviews WHERE id = ?').get(reviewId) as
      | { id: number; user_id: number | null }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    if (existing.user_id !== userId) {
      res.status(403).json({ error: 'You can only edit your own review.' });
      return;
    }

    db.prepare(
      `UPDATE reviews SET reviewer_name = ?, rating = ?, comment = ?, status = 'pending', updated_at = datetime('now') WHERE id = ?`
    ).run(reviewerName, rating, comment, reviewId);
    const updated = db
      .prepare(
        `SELECT r.id, r.book_id, r.user_id, r.order_id, r.rating, r.comment, r.status, r.is_verified_buyer,
                r.created_at, r.updated_at, r.reviewer_name
         FROM reviews r WHERE r.id = ?`
      )
      .get(reviewId);
    res.json({
      review: updated,
      message: 'Your updated review has been submitted for admin approval.',
    });
  });

  app.delete('/api/reviews/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const reviewId = Number(req.params.id);

    const existing = db.prepare('SELECT id, user_id FROM reviews WHERE id = ?').get(reviewId) as
      | { id: number; user_id: number }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    if (existing.user_id !== userId) {
      res.status(403).json({ error: 'You can only delete your own review.' });
      return;
    }

    db.prepare('DELETE FROM reviews WHERE id = ?').run(reviewId);
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // 4B. BOOK IMPRESSION & CLICK TRACKING + COUPON VALIDATION
  // ---------------------------------------------------------------------------
  app.post('/api/analytics/track', (req: Request, res: Response) => {
    const visitorId = String(req.body?.visitorId || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64);
    const rawEvents = Array.isArray(req.body?.events) ? req.body.events.slice(0, 30) : [];

    if (visitorId.length < 6 || rawEvents.length === 0) {
      res.status(200).json({ ok: true, recorded: 0 });
      return;
    }

    const publishedIds = new Set<number>(
      (
        db
          .prepare('SELECT id FROM books WHERE published = 1 AND is_combo = 0')
          .all() as Array<{ id: number }>
      ).map((r) => Number(r.id))
    );

    const recentImprStmt = db.prepare(
      `
      SELECT id FROM book_events
      WHERE book_id = ? AND visitor_id = ? AND source = ? AND event_type = 'impression'
        AND created_at >= datetime('now', '-30 minutes')
      LIMIT 1
    `
    );
    const insertEventStmt = db.prepare(
      `INSERT INTO book_events (book_id, event_type, visitor_id, source) VALUES (?, ?, ?, ?)`
    );

    let recorded = 0;
    db.exec('BEGIN');
    try {
      for (const ev of rawEvents) {
        if (!ev || typeof ev !== 'object') continue;
        const bookId = Number((ev as { bookId?: unknown }).bookId);
        const eventType = String((ev as { eventType?: unknown }).eventType || '');
        const rawSource = String((ev as { source?: unknown }).source || 'home').trim();
        const source = ['home', 'love', 'books', 'book_detail', 'popular', 'cart'].includes(rawSource)
          ? rawSource
          : 'home';

        if (!Number.isInteger(bookId) || !publishedIds.has(bookId)) continue;
        if (eventType !== 'impression' && eventType !== 'click') continue;

        if (eventType === 'impression') {
          const dup = recentImprStmt.get(bookId, visitorId, source);
          if (dup) continue;
        }

        insertEventStmt.run(bookId, eventType, visitorId, source);
        recorded += 1;
      }
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
    }

    res.status(200).json({ ok: true, recorded });
  });

  app.post('/api/coupons/validate', (req: AuthedRequest, res: Response) => {
    const rawCode = String(req.body?.code || '').trim();
    const rawIds: unknown[] = Array.isArray(req.body?.bookIds) ? req.body.bookIds : [];
    const bookIds = Array.from(
      new Set(rawIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))
    );
    const customerEmail = String(req.body?.customerEmail || req.authUser?.email || '')
      .trim()
      .toLowerCase();

    if (bookIds.length === 0 || bookIds.length > 25) {
      res.status(400).json({ valid: false, error: 'Select at least one book to apply a coupon.' });
      return;
    }

    const placeholders = bookIds.map(() => '?').join(', ');
    const foundBooks = db
      .prepare(`SELECT * FROM books WHERE id IN (${placeholders}) AND published = 1 AND is_combo = 0`)
      .all(...bookIds) as unknown as BookRow[];

    if (foundBooks.length === 0) {
      res.status(404).json({ valid: false, error: 'Selected book(s) could not be found.' });
      return;
    }

    const result = evaluateCouponForBooks({
      rawCode,
      books: foundBooks,
      userId: req.authUser?.id ?? null,
      customerEmail,
    });

    if (!result.valid) {
      res.status(result.status).json({ valid: false, error: result.error });
      return;
    }

    res.json({
      valid: true,
      coupon: {
        couponId: result.couponId,
        code: result.code,
        description: result.description,
        discountType: result.discountType,
        discountValue: result.discountValue,
        originalTotal: result.originalTotal,
        discountAmount: result.discountAmount,
        finalTotal: result.finalTotal,
        eligibleBookIds: result.eligibleBookIds,
        message: result.message,
      },
    });
  });

  // ---------------------------------------------------------------------------
  // 5. CHECKOUT & SERVER-SIDE PAYMENT GATEWAY VERIFICATION
  // ---------------------------------------------------------------------------
  app.get('/api/checkout/config', (_req: Request, res: Response) => {
    const gw = getGatewayMode();
    res.json({
      gatewayMode: gw.mode,
      razorpayKeyId: gw.razorpayKeyId,
      currency: 'INR',
    });
  });

  app.post('/api/checkout/create-order', async (req: AuthedRequest, res: Response) => {
    const authedUser = req.authUser;
    const bookId = Number(req.body?.bookId);
    const customerName = String(req.body?.customerName || authedUser?.name || '').trim();
    const customerEmail = String(req.body?.customerEmail || authedUser?.email || '').trim().toLowerCase();
    const customerPhone = String(req.body?.customerPhone || authedUser?.phone || '').trim();
    const couponCodeInput = String(req.body?.couponCode || '').trim();

    if (!Number.isInteger(bookId) || bookId <= 0) {
      res.status(400).json({ error: 'Invalid book selected.' });
      return;
    }
    if (customerName.length < 2 || customerName.length > 100) {
      res.status(400).json({ error: 'Please enter your full name for the order receipt.' });
      return;
    }
    if (!isValidEmail(customerEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 8) {
      res.status(400).json({ error: 'Please enter a valid phone number for UPI / payment receipt.' });
      return;
    }

    const book = db
      .prepare('SELECT * FROM books WHERE id = ? AND published = 1 AND is_combo = 0')
      .get(bookId) as unknown as BookRow | undefined;
    if (!book) {
      res.status(404).json({ error: 'This e-book is currently unavailable.' });
      return;
    }
    if (!book.pdf_filename) {
      res.status(400).json({ error: 'Digital file is not ready for this title yet.' });
      return;
    }

    // Resolve or provision customer row so guest 3-field checkout works without blocking behind a login wall
    let orderUserId: number;
    let isNewGuest = false;

    if (authedUser) {
      orderUserId = authedUser.id;
      const alreadyPaid = db
        .prepare(`SELECT order_ref FROM orders WHERE user_id = ? AND book_id = ? AND status = 'paid' LIMIT 1`)
        .get(orderUserId, book.id) as { order_ref: string } | undefined;

      if (alreadyPaid) {
        res.status(409).json({
          error: 'You already own this book. Open My Purchases to download the PDF.',
          alreadyOwned: true,
          orderRef: alreadyPaid.order_ref,
        });
        return;
      }
    } else {
      const existingAccount = db
        .prepare('SELECT id, status FROM users WHERE email = ?')
        .get(customerEmail) as { id: number; status: string } | undefined;

      if (existingAccount) {
        if (existingAccount.status !== 'active') {
          res.status(403).json({ error: 'This account is currently disabled. Contact support.' });
          return;
        }
        orderUserId = existingAccount.id;
      } else {
        const guestPassHash = hashPassword(crypto.randomBytes(24).toString('hex'));
        const info = db
          .prepare(
            `INSERT INTO users (name, email, phone, password_hash, role, status) VALUES (?, ?, ?, ?, 'customer', 'active')`
          )
          .run(customerName, customerEmail, customerPhone, guestPassHash);
        orderUserId = Number(info.lastInsertRowid);
        isNewGuest = true;
      }
    }

    let originalAmount = Number(book.discounted_price);
    let discountAmount = 0;
    let amount = originalAmount;
    let appliedCouponId: number | null = null;
    let appliedCouponCode: string | null = null;

    if (couponCodeInput) {
      const couponEval = evaluateCouponForBooks({
        rawCode: couponCodeInput,
        books: [book],
        userId: orderUserId,
        customerEmail,
      });
      if (!couponEval.valid) {
        res.status(couponEval.status).json({ error: couponEval.error, couponError: true });
        return;
      }
      originalAmount = couponEval.originalTotal;
      discountAmount = couponEval.discountAmount;
      amount = couponEval.finalTotal;
      appliedCouponId = couponEval.couponId;
      appliedCouponCode = couponEval.code;
    }

    const amountPaise = Math.round(Number(amount) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      res.status(400).json({ error: 'Minimum order amount is ₹1 (100 paise).' });
      return;
    }

    const orderRef =
      'WE10X-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
    const gw = getGatewayMode();
    const rzp = getRazorpayClient();

    let gatewayOrderId = '';
    let challengeToken: string | null = null;

    if (gw.mode === 'razorpay' && rzp) {
      try {
        const rzpOrder = await rzp.client.orders.create({
          amount: amountPaise,
          currency: 'INR',
          receipt: orderRef,
          notes: {
            book_id: String(book.id),
            user_id: String(orderUserId),
            ...(appliedCouponCode ? { coupon_code: appliedCouponCode } : {}),
          },
        });
        if (!rzpOrder?.id) {
          res.status(500).json({ error: 'Payment gateway could not initialize order.' });
          return;
        }
        gatewayOrderId = rzpOrder.id;
      } catch (err) {
        const rzpErr = err as { statusCode?: number; error?: { description?: string } };
        if (rzpErr?.statusCode === 401) {
          res.status(401).json({
            error: rzpErr.error?.description || 'Razorpay authentication failed. Check API credentials.',
          });
          return;
        }
        res.status(500).json({
          error: rzpErr?.error?.description || 'Unable to create Razorpay order. Please try again.',
        });
        return;
      }
    } else {
      gatewayOrderId = 'gw_ord_' + crypto.randomBytes(8).toString('hex');
      challengeToken = createSandboxChallenge(orderRef, gatewayOrderId, amount, orderUserId);
    }

    db.prepare(
      `
      INSERT INTO orders (
        order_ref, checkout_ref, user_id, book_id, customer_name, customer_email, customer_phone,
        amount, original_amount, discount_amount, coupon_id, coupon_code,
        currency, gateway, gateway_order_id, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'INR', ?, ?, 'pending')
    `
    ).run(
      orderRef,
      orderRef,
      orderUserId,
      book.id,
      customerName,
      customerEmail,
      customerPhone,
      amount,
      originalAmount,
      discountAmount,
      appliedCouponId,
      appliedCouponCode,
      gw.mode,
      gatewayOrderId
    );

    const orderAccessToken = createOrderAccessToken(orderRef, orderUserId, isNewGuest);
    const metaEventId = `ic_${orderRef}`;
    const metaCtx = getMetaBrowserContext(req);
    const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    void sendMetaCapiEvent({
      eventName: 'InitiateCheckout',
      eventId: metaEventId,
      eventSourceUrl: `${origin}/checkout/${encodeURIComponent(book.slug)}`,
      clientIp: metaCtx.clientIp,
      userAgent: metaCtx.userAgent,
      fbp: metaCtx.fbp,
      fbc: metaCtx.fbc,
      userId: orderUserId,
      email: customerEmail,
      phone: customerPhone,
      fullName: customerName,
      value: amount,
      currency: 'INR',
      contentIds: [String(book.id)],
      contentName: book.title,
      numItems: 1,
    });

    res.status(201).json({
      checkoutRef: orderRef,
      orderRef,
      orderAccessToken,
      gatewayMode: gw.mode,
      razorpayKeyId: gw.razorpayKeyId,
      gatewayOrderId,
      amount,
      originalAmount,
      discountAmount,
      couponCode: appliedCouponCode,
      amountPaise: amount * 100,
      currency: 'INR',
      challengeToken,
      metaEventId,
      book: {
        id: book.id,
        title: book.title,
        slug: book.slug,
      },
      prefill: {
        name: customerName,
        email: customerEmail,
        contact: customerPhone,
      },
    });
  });

  app.post('/api/checkout/create-cart-order', async (req: AuthedRequest, res: Response) => {
    const authedUser = req.authUser;
    const rawIds: unknown[] = Array.isArray(req.body?.bookIds) ? req.body.bookIds : [];
    const bookIds: number[] = Array.from(
      new Set(
        rawIds
          .map((id) => Number(id))
          .filter((id) => Number.isInteger(id) && id > 0)
      )
    );

    const customerName = String(req.body?.customerName || authedUser?.name || '').trim();
    const customerEmail = String(req.body?.customerEmail || authedUser?.email || '').trim().toLowerCase();
    const customerPhone = String(req.body?.customerPhone || authedUser?.phone || '').trim();

    if (bookIds.length === 0 || bookIds.length > 20) {
      res.status(400).json({ error: 'Please select between 1 and 20 books in your cart.' });
      return;
    }
    if (customerName.length < 2 || customerName.length > 100) {
      res.status(400).json({ error: 'Please enter your full name for the order receipt.' });
      return;
    }
    if (!isValidEmail(customerEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 8) {
      res.status(400).json({ error: 'Please enter a valid phone number for UPI / payment receipt.' });
      return;
    }

    const placeholders = bookIds.map(() => '?').join(', ');
    const foundBooks = db
      .prepare(
        `SELECT * FROM books WHERE id IN (${placeholders}) AND published = 1 AND is_combo = 0`
      )
      .all(...bookIds) as unknown as BookRow[];

    const byId = new Map<number, BookRow>(foundBooks.map((b) => [b.id, b]));
    const booksOrdered: BookRow[] = [];
    for (const id of bookIds) {
      const b = byId.get(id);
      if (!b) {
        res.status(404).json({ error: 'One or more books in your cart are currently unavailable.' });
        return;
      }
      if (!b.pdf_filename) {
        res.status(400).json({ error: `Digital file is not ready for "${b.title}" yet.` });
        return;
      }
      booksOrdered.push(b);
    }

    let orderUserId: number;
    let isNewGuest = false;

    if (authedUser) {
      orderUserId = authedUser.id;
      const ownedRows = db
        .prepare(
          `SELECT book_id, order_ref FROM orders WHERE user_id = ? AND book_id IN (${placeholders}) AND status = 'paid'`
        )
        .all(orderUserId, ...bookIds) as Array<{ book_id: number; order_ref: string }>;

      if (ownedRows.length > 0) {
        const ownedBook = byId.get(ownedRows[0].book_id);
        res.status(409).json({
          error: `You already own "${ownedBook?.title || 'one of these books'}". Remove it from your cart and open My Purchases to download.`,
          alreadyOwned: true,
          ownedBookId: ownedRows[0].book_id,
          orderRef: ownedRows[0].order_ref,
        });
        return;
      }
    } else {
      const existingAccount = db
        .prepare('SELECT id, status FROM users WHERE email = ?')
        .get(customerEmail) as { id: number; status: string } | undefined;

      if (existingAccount) {
        if (existingAccount.status !== 'active') {
          res.status(403).json({ error: 'This account is currently disabled. Contact support.' });
          return;
        }
        orderUserId = existingAccount.id;
      } else {
        const guestPassHash = hashPassword(crypto.randomBytes(24).toString('hex'));
        const info = db
          .prepare(
            `INSERT INTO users (name, email, phone, password_hash, role, status) VALUES (?, ?, ?, ?, 'customer', 'active')`
          )
          .run(customerName, customerEmail, customerPhone, guestPassHash);
        orderUserId = Number(info.lastInsertRowid);
        isNewGuest = true;
      }
    }

    const couponCodeInput = String(req.body?.couponCode || '').trim();
    const totalGross = booksOrdered.reduce((sum, b) => sum + Number(b.discounted_price), 0);

    let totalAmount = totalGross;
    let totalDiscount = 0;
    let appliedCouponId: number | null = null;
    let appliedCouponCode: string | null = null;
    const allocByBookId = new Map<
      number,
      { originalAmount: number; discountAmount: number; finalAmount: number }
    >();

    for (const b of booksOrdered) {
      allocByBookId.set(b.id, {
        originalAmount: Number(b.discounted_price),
        discountAmount: 0,
        finalAmount: Number(b.discounted_price),
      });
    }

    if (couponCodeInput) {
      const couponEval = evaluateCouponForBooks({
        rawCode: couponCodeInput,
        books: booksOrdered,
        userId: orderUserId,
        customerEmail,
      });
      if (!couponEval.valid) {
        res.status(couponEval.status).json({ error: couponEval.error, couponError: true });
        return;
      }
      totalDiscount = couponEval.discountAmount;
      totalAmount = couponEval.finalTotal;
      appliedCouponId = couponEval.couponId;
      appliedCouponCode = couponEval.code;
      for (const a of couponEval.allocations) {
        allocByBookId.set(a.bookId, a);
      }
    }

    const amountPaise = Math.round(totalAmount * 100);
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      res.status(400).json({ error: 'Minimum order amount is ₹1 (100 paise).' });
      return;
    }

    const checkoutRef =
      'WE10XC-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
    const gw = getGatewayMode();
    const rzp = getRazorpayClient();

    let gatewayOrderId = '';
    let challengeToken: string | null = null;

    if (gw.mode === 'razorpay' && rzp) {
      try {
        const rzpOrder = await rzp.client.orders.create({
          amount: amountPaise,
          currency: 'INR',
          receipt: checkoutRef,
          notes: {
            book_ids: booksOrdered.map((b) => b.id).join(','),
            user_id: String(orderUserId),
            ...(appliedCouponCode ? { coupon_code: appliedCouponCode } : {}),
          },
        });
        if (!rzpOrder?.id) {
          res.status(500).json({ error: 'Payment gateway could not initialize order.' });
          return;
        }
        gatewayOrderId = rzpOrder.id;
      } catch (err) {
        const rzpErr = err as { statusCode?: number; error?: { description?: string } };
        if (rzpErr?.statusCode === 401) {
          res.status(401).json({
            error: rzpErr.error?.description || 'Razorpay authentication failed. Check API credentials.',
          });
          return;
        }
        res.status(500).json({
          error: rzpErr?.error?.description || 'Unable to create Razorpay order. Please try again.',
        });
        return;
      }
    } else {
      gatewayOrderId = 'gw_ord_' + crypto.randomBytes(8).toString('hex');
      challengeToken = createSandboxChallenge(checkoutRef, gatewayOrderId, totalAmount, orderUserId);
    }

    const insertOrderStmt = db.prepare(
      `
      INSERT INTO orders (
        order_ref, checkout_ref, user_id, book_id, customer_name, customer_email, customer_phone,
        amount, original_amount, discount_amount, coupon_id, coupon_code,
        currency, gateway, gateway_order_id, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'INR', ?, ?, 'pending')
    `
    );

    db.exec('BEGIN');
    try {
      booksOrdered.forEach((b, idx) => {
        const itemRef = booksOrdered.length === 1 ? checkoutRef : `${checkoutRef}-${idx + 1}`;
        const alloc = allocByBookId.get(b.id)!;
        insertOrderStmt.run(
          itemRef,
          checkoutRef,
          orderUserId,
          b.id,
          customerName,
          customerEmail,
          customerPhone,
          alloc.finalAmount,
          alloc.originalAmount,
          alloc.discountAmount,
          appliedCouponId,
          appliedCouponCode,
          gw.mode,
          gatewayOrderId
        );
      });
      db.exec('COMMIT');
    } catch (txErr) {
      db.exec('ROLLBACK');
      throw txErr;
    }

    const orderAccessToken = createOrderAccessToken(checkoutRef, orderUserId, isNewGuest);
    const metaEventId = `ic_${checkoutRef}`;
    const metaCtx = getMetaBrowserContext(req);
    const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    void sendMetaCapiEvent({
      eventName: 'InitiateCheckout',
      eventId: metaEventId,
      eventSourceUrl: `${origin}/checkout/cart`,
      clientIp: metaCtx.clientIp,
      userAgent: metaCtx.userAgent,
      fbp: metaCtx.fbp,
      fbc: metaCtx.fbc,
      userId: orderUserId,
      email: customerEmail,
      phone: customerPhone,
      fullName: customerName,
      value: totalAmount,
      currency: 'INR',
      contentIds: booksOrdered.map((b) => String(b.id)),
      contentName: booksOrdered.map((b) => b.title).join(', '),
      numItems: booksOrdered.length,
    });

    res.status(201).json({
      checkoutRef,
      orderRef: checkoutRef,
      orderAccessToken,
      gatewayMode: gw.mode,
      razorpayKeyId: gw.razorpayKeyId,
      gatewayOrderId,
      amount: totalAmount,
      originalAmount: totalGross,
      discountAmount: totalDiscount,
      couponCode: appliedCouponCode,
      amountPaise: totalAmount * 100,
      currency: 'INR',
      challengeToken,
      metaEventId,
      book: {
        id: booksOrdered[0].id,
        title:
          booksOrdered.length === 1
            ? booksOrdered[0].title
            : `${booksOrdered.length} WE10X Digital Books`,
        slug: booksOrdered[0].slug,
      },
      books: booksOrdered.map((b) => ({
        id: b.id,
        title: b.title,
        slug: b.slug,
        discounted_price: allocByBookId.get(b.id)!.finalAmount,
      })),
      prefill: {
        name: customerName,
        email: customerEmail,
        contact: customerPhone,
      },
    });
  });

  app.post('/api/checkout/verify-payment', async (req: AuthedRequest, res: Response) => {
    const checkoutOrOrderRef = String(req.body?.checkoutRef || req.body?.orderRef || '').trim();
    const orderAccessToken = String(req.body?.orderAccessToken || '').trim();
    const gatewayOrderId = String(req.body?.gatewayOrderId || '').trim();
    const gatewayPaymentId = String(req.body?.gatewayPaymentId || '').trim();
    const gatewaySignature = String(req.body?.gatewaySignature || '').trim();
    const challengeToken = String(req.body?.challengeToken || '').trim();

    if (!checkoutOrOrderRef || !gatewayOrderId || !gatewayPaymentId) {
      res.status(400).json({ error: 'Missing required payment verification details.' });
      return;
    }

    const tokenGrant = verifyOrderAccessToken(orderAccessToken, checkoutOrOrderRef);
    const actorUserId = req.authUser?.id ?? tokenGrant?.userId ?? null;
    if (!actorUserId) {
      res.status(401).json({ error: 'Checkout session expired. Please refresh and try again.' });
      return;
    }

    const orders = db
      .prepare(
        `
        SELECT o.*, b.title AS book_title, b.slug AS book_slug
        FROM orders o
        JOIN books b ON b.id = o.book_id
        WHERE (o.checkout_ref = ? OR o.order_ref = ?) AND o.user_id = ?
        ORDER BY o.id ASC
      `
      )
      .all(checkoutOrOrderRef, checkoutOrOrderRef, actorUserId) as Array<Record<string, unknown>>;

    if (orders.length === 0) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const buildPurchasedItems = () =>
      orders.map((row) => {
        const rowRef = String(row.order_ref);
        const dlToken = createDownloadToken(rowRef, actorUserId, 24 * 60 * 60 * 1000);
        return {
          bookId: Number(row.book_id),
          title: String(row.book_title || 'WE10X Digital Edition'),
          slug: String(row.book_slug || ''),
          orderRef: rowRef,
          amount: Number(row.amount || 0),
          downloadUrl: `/api/library/download/${encodeURIComponent(rowRef)}?token=${encodeURIComponent(dlToken)}`,
        };
      });

    if (orders.every((o) => o.status === 'paid')) {
      const purchasedItems = buildPurchasedItems();
      res.json({
        ok: true,
        alreadyPaid: true,
        orderRef: checkoutOrOrderRef,
        checkoutRef: checkoutOrOrderRef,
        downloadUrl: purchasedItems[0]?.downloadUrl,
        purchasedItems,
      });
      return;
    }

    if (orders.some((o) => o.gateway_order_id !== gatewayOrderId)) {
      res.status(400).json({ error: 'Gateway order ID mismatch.' });
      return;
    }

    // Prevent payment ID reuse across different gateway orders
    const duplicatePayment = db
      .prepare(`SELECT id FROM orders WHERE gateway_payment_id = ? AND COALESCE(gateway_order_id, '') != ? LIMIT 1`)
      .get(gatewayPaymentId, gatewayOrderId);
    if (duplicatePayment) {
      res.status(409).json({ error: 'Duplicate payment reference detected.' });
      return;
    }

    const totalAmount = orders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
    const gatewayName = String(orders[0].gateway || 'razorpay');
    const rzp = getRazorpayClient();

    if (gatewayName === 'razorpay') {
      if (!gatewaySignature) {
        res.status(400).json({ error: 'Missing required payment signature.' });
        return;
      }
      if (!rzp) {
        res.status(500).json({ error: 'Razorpay secret is not configured on the server.' });
        return;
      }
      const sigOk = verifyRazorpaySignature(gatewayOrderId, gatewayPaymentId, gatewaySignature, rzp.keySecret);
      if (!sigOk) {
        db.prepare(
          `UPDATE orders SET status = 'failed', failure_reason = ? WHERE (checkout_ref = ? OR order_ref = ?) AND user_id = ? AND status != 'paid'`
        ).run('Signature verification failed', checkoutOrOrderRef, checkoutOrOrderRef, actorUserId);
        res.status(400).json({ error: 'Payment verification failed. Your order was not marked as paid.' });
        return;
      }

      // Cross-check live Razorpay payment status server-side
      try {
        const payData = await rzp.client.payments.fetch(gatewayPaymentId);
        const validStatus = payData.status === 'captured' || payData.status === 'authorized';
        if (!validStatus || payData.order_id !== gatewayOrderId || Number(payData.amount) !== totalAmount * 100) {
          db.prepare(
            `UPDATE orders SET status = 'failed', failure_reason = ? WHERE (checkout_ref = ? OR order_ref = ?) AND user_id = ? AND status != 'paid'`
          ).run(
            `Gateway status unconfirmed (${payData.status || 'unknown'})`,
            checkoutOrOrderRef,
            checkoutOrOrderRef,
            actorUserId
          );
          res.status(400).json({ error: 'Payment was not confirmed as captured by the payment gateway.' });
          return;
        }
      } catch (err) {
        const rzpErr = err as { statusCode?: number; error?: { description?: string } };
        if (rzpErr?.statusCode === 401) {
          res.status(401).json({ error: 'Razorpay authentication failed while confirming payment.' });
          return;
        }
        res.status(500).json({ error: 'Could not verify payment status with gateway.' });
        return;
      }
    } else {
      // Server-signed Sandbox Gateway verification
      const validChallenge = verifySandboxChallenge(
        checkoutOrOrderRef,
        gatewayOrderId,
        totalAmount,
        actorUserId,
        challengeToken
      );
      if (!validChallenge || !gatewayPaymentId.startsWith('pay_sbx_')) {
        db.prepare(
          `UPDATE orders SET status = 'failed', failure_reason = ? WHERE (checkout_ref = ? OR order_ref = ?) AND user_id = ? AND status != 'paid'`
        ).run('Invalid gateway verification token', checkoutOrOrderRef, checkoutOrOrderRef, actorUserId);
        res.status(400).json({ error: 'Payment verification failed.' });
        return;
      }
    }

    db.exec('BEGIN');
    try {
      db.prepare(
        `UPDATE orders SET status = 'paid', gateway_payment_id = ?, failure_reason = NULL, paid_at = datetime('now') WHERE (checkout_ref = ? OR order_ref = ?) AND user_id = ?`
      ).run(gatewayPaymentId, checkoutOrOrderRef, checkoutOrOrderRef, actorUserId);

      const couponIdVal = orders[0].coupon_id ? Number(orders[0].coupon_id) : null;
      const totalCouponDiscount = orders.reduce((sum, o) => sum + Number(o.discount_amount || 0), 0);
      if (couponIdVal && totalCouponDiscount > 0) {
        recordCouponUsageOnVerifiedPayment({
          couponId: couponIdVal,
          checkoutRef: String(orders[0].checkout_ref || checkoutOrOrderRef),
          userId: actorUserId,
          customerEmail: String(orders[0].customer_email || ''),
          discountAmount: totalCouponDiscount,
        });
      }
      db.exec('COMMIT');
    } catch (txErr) {
      db.exec('ROLLBACK');
      throw txErr;
    }

    const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const purchasedItems = buildPurchasedItems();
    const firstOrder = orders[0];
    const customerEmail = String(firstOrder.customer_email || '');
    const customerName = String(firstOrder.customer_name || 'Customer');
    const customerPhone = String(firstOrder.customer_phone || '');
    const bookSummaryTitle = purchasedItems.map((item) => item.title).join(', ');
    const primaryDownloadUrl = purchasedItems[0]?.downloadUrl || '/library';

    void sendOrderConfirmationEmail({
      toEmail: customerEmail,
      customerName,
      orderRef: checkoutOrOrderRef,
      bookTitle: bookSummaryTitle,
      amount: totalAmount,
      libraryUrl: `${origin}/library`,
      downloadUrl: `${origin}${primaryDownloadUrl}`,
    });

    const purchaseEventId = `pur_${checkoutOrOrderRef}`;
    const metaCtx = getMetaBrowserContext(req);
    void sendMetaCapiEvent({
      eventName: 'Purchase',
      eventId: purchaseEventId,
      eventSourceUrl:
        purchasedItems.length === 1 && purchasedItems[0].slug
          ? `${origin}/checkout/${encodeURIComponent(purchasedItems[0].slug)}`
          : `${origin}/checkout/cart`,
      clientIp: metaCtx.clientIp,
      userAgent: metaCtx.userAgent,
      fbp: metaCtx.fbp,
      fbc: metaCtx.fbc,
      userId: actorUserId,
      email: customerEmail,
      phone: customerPhone,
      fullName: customerName,
      value: totalAmount,
      currency: 'INR',
      contentIds: purchasedItems.map((item) => String(item.bookId)),
      contentName: bookSummaryTitle,
      numItems: purchasedItems.length,
      orderId: checkoutOrOrderRef,
    });

    // Only auto-sign-in newly created guest accounts after payment has been genuinely verified
    let provisionedUser: AuthUser | undefined;
    let provisionedSessionToken: string | undefined;
    if (!req.authUser && tokenGrant?.isNewGuest) {
      const guestRow = db
        .prepare('SELECT id, name, email, phone, role, status FROM users WHERE id = ?')
        .get(actorUserId) as unknown as AuthUser | undefined;
      if (guestRow && guestRow.role === 'customer' && guestRow.status === 'active') {
        provisionedUser = guestRow;
        provisionedSessionToken = createSessionToken(guestRow.id, 'customer');
        setSessionCookie(req, res, provisionedSessionToken);
      }
    }

    res.json({
      ok: true,
      orderRef: checkoutOrOrderRef,
      checkoutRef: checkoutOrOrderRef,
      totalAmount,
      downloadUrl: primaryDownloadUrl,
      purchasedItems,
      customerEmail,
      user: provisionedUser,
      token: provisionedSessionToken,
      metaPurchase: {
        eventId: purchaseEventId,
        value: totalAmount,
        currency: 'INR',
        contentId: purchasedItems[0] ? String(purchasedItems[0].bookId) : '',
        contentIds: purchasedItems.map((item) => String(item.bookId)),
        contentName: bookSummaryTitle,
        numItems: purchasedItems.length,
      },
    });
  });

  app.post('/api/checkout/mark-status', (req: AuthedRequest, res: Response) => {
    const checkoutOrOrderRef = String(req.body?.checkoutRef || req.body?.orderRef || '').trim();
    const orderAccessToken = String(req.body?.orderAccessToken || '').trim();
    const nextStatus = String(req.body?.status || '').trim();
    const reason = String(req.body?.reason || '').trim().slice(0, 240);

    // Strictly forbid marking 'paid' from this endpoint!
    if (!['failed', 'cancelled'].includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid status transition.' });
      return;
    }

    const tokenGrant = verifyOrderAccessToken(orderAccessToken, checkoutOrOrderRef);
    const actorUserId = req.authUser?.id ?? tokenGrant?.userId ?? null;
    if (!actorUserId) {
      res.status(401).json({ error: 'Checkout authorization required.' });
      return;
    }

    const orders = db
      .prepare('SELECT id, status FROM orders WHERE (checkout_ref = ? OR order_ref = ?) AND user_id = ?')
      .all(checkoutOrOrderRef, checkoutOrOrderRef, actorUserId) as Array<{ id: number; status: string }>;

    if (orders.length === 0) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (orders.some((o) => o.status === 'paid')) {
      res.status(409).json({ error: 'Paid orders cannot be modified.' });
      return;
    }

    db.prepare(
      'UPDATE orders SET status = ?, failure_reason = ? WHERE (checkout_ref = ? OR order_ref = ?) AND user_id = ?'
    ).run(
      nextStatus,
      reason || (nextStatus === 'cancelled' ? 'Cancelled by customer' : 'Payment declined'),
      checkoutOrOrderRef,
      checkoutOrOrderRef,
      actorUserId
    );

    res.json({ ok: true, status: nextStatus });
  });

  // ---------------------------------------------------------------------------
  // 6. ADMIN AUTH & COMPLETE ADMIN DASHBOARD API
  // ---------------------------------------------------------------------------
  app.get('/api/admin/status', (req: AuthedRequest, res: Response) => {
    const envAdmin = getEnvAdminConfig();
    const adminRow = db.prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`).get();
    const needsSetup = !envAdmin && !adminRow;
    const isAuthedAdmin = Boolean(req.authUser && req.authUser.role === 'admin');
    res.json({
      needsSetup,
      envConfigured: Boolean(envAdmin),
      authenticated: isAuthedAdmin,
      admin: isAuthedAdmin ? req.authUser : null,
    });
  });

  // One-time first-run admin claim when ADMIN_PASSWORD is not configured in env
  app.post('/api/admin/setup', (req: Request, res: Response) => {
    if (getEnvAdminConfig()) {
      res.status(403).json({ error: 'Admin credentials are managed via environment variables.' });
      return;
    }
    const existingAdmin = db.prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`).get();
    if (existingAdmin) {
      res.status(409).json({ error: 'Admin account is already configured. Please sign in.' });
      return;
    }

    const name = String(req.body?.name || 'Store Administrator').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid administrator email.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
    let adminId: number;
    if (existingUser) {
      db.prepare(`UPDATE users SET name = ?, password_hash = ?, role = 'admin', status = 'active' WHERE id = ?`).run(
        name,
        passwordHash,
        existingUser.id
      );
      adminId = existingUser.id;
    } else {
      const info = db
        .prepare(`INSERT INTO users (name, email, password_hash, role, status) VALUES (?, ?, ?, 'admin', 'active')`)
        .run(name, email, passwordHash);
      adminId = Number(info.lastInsertRowid);
    }

    const admin = db
      .prepare('SELECT id, name, email, phone, role, status FROM users WHERE id = ?')
      .get(adminId) as unknown as AuthUser;
    const token = createSessionToken(admin.id, 'admin');
    setSessionCookie(req, res, token);
    res.status(201).json({ admin, token });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const envAdmin = getEnvAdminConfig();
    if (envAdmin) {
      const emailMatch = email === envAdmin.email;
      const passBufA = Buffer.from(password);
      const passBufB = Buffer.from(envAdmin.password);
      const passMatch = passBufA.length === passBufB.length && crypto.timingSafeEqual(passBufA, passBufB);

      if (emailMatch && passMatch) {
        let adminRow = db
          .prepare('SELECT id, name, email, phone, role, status FROM users WHERE email = ?')
          .get(envAdmin.email) as unknown as AuthUser | undefined;
        if (!adminRow) {
          const info = db
            .prepare(`INSERT INTO users (name, email, password_hash, role, status) VALUES (?, ?, ?, 'admin', 'active')`)
            .run('Administrator', envAdmin.email, hashPassword(envAdmin.password));
          adminRow = db
            .prepare('SELECT id, name, email, phone, role, status FROM users WHERE id = ?')
            .get(Number(info.lastInsertRowid)) as unknown as AuthUser;
        } else if (adminRow.role !== 'admin') {
          db.prepare(`UPDATE users SET role = 'admin', status = 'active' WHERE id = ?`).run(adminRow.id);
          adminRow.role = 'admin';
        }
        const token = createSessionToken(adminRow.id, 'admin');
        setSessionCookie(req, res, token);
        res.json({ admin: adminRow, token });
        return;
      }
    }

    const row = db
      .prepare(`SELECT id, name, email, phone, password_hash, role, status FROM users WHERE email = ? AND role = 'admin'`)
      .get(email) as unknown as UserRow | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }
    if (row.status !== 'active') {
      res.status(403).json({ error: 'Administrator account is disabled.' });
      return;
    }

    const admin: AuthUser = {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      status: row.status,
    };
    const token = createSessionToken(admin.id, 'admin');
    setSessionCookie(req, res, token);
    res.json({ admin, token });
  });

  // Protected Admin Operations
  app.get('/api/admin/dashboard', requireAdmin, (_req: Request, res: Response) => {
    const bookStats = db
      .prepare(
        `SELECT COUNT(*) AS totalBooks, COALESCE(SUM(CASE WHEN published = 1 THEN 1 ELSE 0 END), 0) AS publishedBooks
         FROM books WHERE is_combo = 0`
      )
      .get() as { totalBooks: number; publishedBooks: number };
    const customerStats = db
      .prepare(`SELECT COUNT(*) AS totalCustomers FROM users WHERE role = 'customer'`)
      .get() as { totalCustomers: number };
    const orderStats = db
      .prepare(
        `
        SELECT
          COUNT(*) AS totalOrders,
          COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) AS paidOrders,
          COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) AS totalRevenue
        FROM orders
      `
      )
      .get() as { totalOrders: number; paidOrders: number; totalRevenue: number };

    const pendingReviewStats = db
      .prepare(`SELECT COUNT(*) AS pendingReviews FROM reviews WHERE status = 'pending'`)
      .get() as { pendingReviews: number };

    const recentOrders = db
      .prepare(
        `
        SELECT o.order_ref, o.customer_name, o.customer_email, o.amount, o.status, o.created_at, o.paid_at, b.title AS book_title
        FROM orders o
        JOIN books b ON b.id = o.book_id
        ORDER BY o.id DESC
        LIMIT 8
      `
      )
      .all();

    const recentReviews = db
      .prepare(
        `
        SELECT r.id, r.rating, r.comment, r.status, r.is_verified_buyer, r.created_at,
               COALESCE(NULLIF(TRIM(r.reviewer_name), ''), u.name, 'Reader') AS customer_name,
               b.title AS book_title
        FROM reviews r
        LEFT JOIN users u ON u.id = r.user_id
        JOIN books b ON b.id = r.book_id
        ORDER BY r.id DESC
        LIMIT 6
      `
      )
      .all();

    res.json({
      stats: {
        totalBooks: bookStats.totalBooks,
        publishedBooks: bookStats.publishedBooks,
        totalCustomers: customerStats.totalCustomers,
        totalOrders: orderStats.totalOrders,
        paidOrders: orderStats.paidOrders,
        totalRevenue: orderStats.totalRevenue,
        pendingReviews: pendingReviewStats.pendingReviews,
      },
      recentOrders,
      recentReviews,
    });
  });

  // Admin Books CRUD & Uploads
  app.get('/api/admin/books', requireAdmin, (_req: Request, res: Response) => {
    const books = db
      .prepare(
        `
        SELECT b.*,
          COALESCE(ROUND(AVG(CASE WHEN r.status = 'approved' THEN r.rating END), 1), 0) AS avg_rating,
          COUNT(CASE WHEN r.status = 'approved' THEN r.id END) AS review_count,
          (SELECT COUNT(*) FROM orders o WHERE o.book_id = b.id AND o.status = 'paid') AS sales_count
        FROM books b
        LEFT JOIN reviews r ON r.book_id = b.id
        WHERE b.is_combo = 0
        GROUP BY b.id
        ORDER BY b.id DESC
      `
      )
      .all();
    res.json({ books });
  });

  app.post('/api/admin/books', requireAdmin, (req: Request, res: Response) => {
    const title = String(req.body?.title || '').trim();
    const subtitle = String(req.body?.subtitle || '').trim();
    const description = String(req.body?.description || '').trim();
    const highlights = String(req.body?.highlights || '').trim().slice(0, 2000);
    const metaTitle = String(req.body?.meta_title || '').trim().slice(0, 120);
    const metaDescription = String(req.body?.meta_description || '').trim().slice(0, 320);
    const category = String(req.body?.category || '').trim();
    const originalPrice = Math.round(Number(req.body?.original_price));
    const discountedPrice = Math.round(Number(req.body?.discounted_price));
    const pageCount = Math.round(Number(req.body?.page_count || 100));
    const published = req.body?.published ? 1 : 0;
    const isBestseller = req.body?.is_bestseller ? 1 : 0;
    const isCombo = 0;
    let slug = sanitizeSlug(String(req.body?.slug || title));

    if (title.length < 3) {
      res.status(400).json({ error: 'Book title must be at least 3 characters.' });
      return;
    }
    if (description.length < 10) {
      res.status(400).json({ error: 'Book description must be at least 10 characters.' });
      return;
    }
    if (!category) {
      res.status(400).json({ error: 'Book category is required.' });
      return;
    }
    if (!Number.isFinite(discountedPrice) || discountedPrice < 1) {
      res.status(400).json({ error: 'Discounted price must be at least ₹1.' });
      return;
    }
    if (!Number.isFinite(originalPrice) || originalPrice < discountedPrice) {
      res.status(400).json({ error: 'Original price must be greater than or equal to discounted price.' });
      return;
    }
    if (!slug) {
      slug = 'book-' + Date.now();
    }
    const existingSlug = db.prepare('SELECT id FROM books WHERE slug = ?').get(slug);
    if (existingSlug) {
      slug = `${slug}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const info = db
      .prepare(
        `
        INSERT INTO books (
          slug, title, subtitle, description, highlights, meta_title, meta_description, category,
          original_price, discounted_price, page_count, published, is_bestseller, is_combo
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        slug,
        title,
        subtitle,
        description,
        highlights,
        metaTitle,
        metaDescription,
        category,
        originalPrice,
        discountedPrice,
        Math.max(1, pageCount || 100),
        published,
        isBestseller,
        isCombo
      );

    const created = db.prepare('SELECT * FROM books WHERE id = ?').get(Number(info.lastInsertRowid));
    res.status(201).json({ book: created });
  });

  app.put('/api/admin/books/:id', requireAdmin, (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM books WHERE id = ?').get(id) as unknown as BookRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Book not found.' });
      return;
    }

    const title = String(req.body?.title || '').trim();
    const subtitle = String(req.body?.subtitle || '').trim();
    const description = String(req.body?.description || '').trim();
    const highlights =
      req.body?.highlights !== undefined ? String(req.body.highlights).trim().slice(0, 2000) : existing.highlights || '';
    const metaTitle =
      req.body?.meta_title !== undefined ? String(req.body.meta_title).trim().slice(0, 120) : existing.meta_title || '';
    const metaDescription =
      req.body?.meta_description !== undefined
        ? String(req.body.meta_description).trim().slice(0, 320)
        : existing.meta_description || '';
    const category = String(req.body?.category || '').trim();
    const originalPrice = Math.round(Number(req.body?.original_price));
    const discountedPrice = Math.round(Number(req.body?.discounted_price));
    const pageCount = Math.round(Number(req.body?.page_count || existing.page_count));
    const published = req.body?.published !== undefined ? (req.body.published ? 1 : 0) : existing.published;
    const isBestseller =
      req.body?.is_bestseller !== undefined ? (req.body.is_bestseller ? 1 : 0) : existing.is_bestseller;
    const isCombo = 0;
    const rawSlug = String(req.body?.slug || existing.slug);
    const slug = sanitizeSlug(rawSlug) || existing.slug;

    if (title.length < 3 || description.length < 10 || !category) {
      res.status(400).json({ error: 'Title, description, and category are required.' });
      return;
    }
    if (!Number.isFinite(discountedPrice) || discountedPrice < 1 || !Number.isFinite(originalPrice) || originalPrice < discountedPrice) {
      res.status(400).json({ error: 'Original price must be greater than or equal to discounted price (min ₹1).' });
      return;
    }

    const slugConflict = db.prepare('SELECT id FROM books WHERE slug = ? AND id != ?').get(slug, id);
    if (slugConflict) {
      res.status(409).json({ error: 'Another book already uses this slug.' });
      return;
    }

    db.prepare(
      `
      UPDATE books
      SET slug = ?, title = ?, subtitle = ?, description = ?, highlights = ?,
          meta_title = ?, meta_description = ?, category = ?,
          original_price = ?, discounted_price = ?, page_count = ?, published = ?,
          is_bestseller = ?, is_combo = ?, updated_at = datetime('now')
      WHERE id = ?
    `
    ).run(
      slug,
      title,
      subtitle,
      description,
      highlights,
      metaTitle,
      metaDescription,
      category,
      originalPrice,
      discountedPrice,
      Math.max(1, pageCount || existing.page_count),
      published,
      isBestseller,
      isCombo,
      id
    );

    const updated = db.prepare('SELECT * FROM books WHERE id = ?').get(id);
    res.json({ book: updated });
  });

  app.patch('/api/admin/books/:id/publish', requireAdmin, (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const published = req.body?.published ? 1 : 0;
    const existing = db.prepare('SELECT id FROM books WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Book not found.' });
      return;
    }
    db.prepare(`UPDATE books SET published = ?, updated_at = datetime('now') WHERE id = ?`).run(published, id);
    res.json({ ok: true, published: Boolean(published) });
  });

  app.patch('/api/admin/books/:id/bestseller', requireAdmin, (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const isBestseller = req.body?.is_bestseller ? 1 : 0;
    const existing = db.prepare('SELECT id FROM books WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Book not found.' });
      return;
    }
    db.prepare(`UPDATE books SET is_bestseller = ?, updated_at = datetime('now') WHERE id = ?`).run(isBestseller, id);
    res.json({ ok: true, is_bestseller: Boolean(isBestseller) });
  });

  app.delete('/api/admin/books/:id', requireAdmin, (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM books WHERE id = ?').get(id) as unknown as BookRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Book not found.' });
      return;
    }

    db.prepare('DELETE FROM books WHERE id = ?').run(id);

    // Clean up files on disk
    if (existing.cover_path && existing.cover_path.startsWith('/api/covers/')) {
      const safeCover = resolveSafeChildPath(COVERS_DIR, path.basename(existing.cover_path));
      if (safeCover && fs.existsSync(safeCover)) {
        try { fs.unlinkSync(safeCover); } catch { /* ignore */ }
      }
    }
    if (existing.pdf_filename) {
      const safePdf = resolveSafeChildPath(PDFS_DIR, existing.pdf_filename);
      if (safePdf && fs.existsSync(safePdf)) {
        try { fs.unlinkSync(safePdf); } catch { /* ignore */ }
      }
    }

    res.json({ ok: true });
  });

  app.post('/api/admin/books/:id/cover', requireAdmin, (req: Request, res: Response) => {
    uploadCover.single('cover')(req, res, (err: unknown) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Cover upload failed.' });
        return;
      }
      const id = Number(req.params.id);
      const book = db.prepare('SELECT * FROM books WHERE id = ?').get(id) as unknown as BookRow | undefined;
      if (!book) {
        res.status(404).json({ error: 'Book not found.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No cover image file uploaded.' });
        return;
      }

      const ext = detectImageExtension(req.file.buffer, req.file.originalname);
      if (!ext) {
        res.status(400).json({ error: 'Invalid image format. Upload JPG, PNG, WebP, or SVG.' });
        return;
      }

      let fileBuffer = req.file.buffer;
      if (ext === '.svg') {
        const cleanedSvg = fileBuffer
          .toString('utf8')
          .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
          .replace(/\son\w+="[^"]*"/gi, '');
        fileBuffer = Buffer.from(cleanedSvg, 'utf8');
      }

      const filename = `cover-${id}-${crypto.randomUUID()}${ext}`;
      const targetPath = resolveSafeChildPath(COVERS_DIR, filename);
      if (!targetPath) {
        res.status(400).json({ error: 'Invalid filename.' });
        return;
      }
      fs.mkdirSync(COVERS_DIR, { recursive: true });
      fs.writeFileSync(targetPath, fileBuffer);

      // Remove old cover if stored in storage/covers
      if (book.cover_path && book.cover_path.startsWith('/api/covers/')) {
        const oldPath = resolveSafeChildPath(COVERS_DIR, path.basename(book.cover_path));
        if (oldPath && oldPath !== targetPath && fs.existsSync(oldPath)) {
          try { fs.unlinkSync(oldPath); } catch { /* ignore */ }
        }
      }

      const coverPath = `/api/covers/${filename}`;
      db.prepare(`UPDATE books SET cover_path = ?, updated_at = datetime('now') WHERE id = ?`).run(coverPath, id);
      res.json({ cover_path: coverPath });
    });
  });

  app.post('/api/admin/books/:id/pdf', requireAdmin, (req: Request, res: Response) => {
    uploadPdf.single('pdf')(req, res, (err: unknown) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'PDF upload failed.' });
        return;
      }
      const id = Number(req.params.id);
      const book = db.prepare('SELECT * FROM books WHERE id = ?').get(id) as unknown as BookRow | undefined;
      if (!book) {
        res.status(404).json({ error: 'Book not found.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No PDF file uploaded.' });
        return;
      }
      if (req.file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
        res.status(400).json({ error: 'Invalid file: please upload a valid PDF document.' });
        return;
      }

      const filename = `book-${id}-${crypto.randomUUID()}.pdf`;
      const targetPath = resolveSafeChildPath(PDFS_DIR, filename);
      if (!targetPath) {
        res.status(400).json({ error: 'Invalid filename.' });
        return;
      }

      fs.mkdirSync(PDFS_DIR, { recursive: true });
      fs.writeFileSync(targetPath, req.file.buffer);

      // Remove old PDF safely
      if (book.pdf_filename) {
        const oldPath = resolveSafeChildPath(PDFS_DIR, book.pdf_filename);
        if (oldPath && oldPath !== targetPath && fs.existsSync(oldPath)) {
          try { fs.unlinkSync(oldPath); } catch { /* ignore */ }
        }
      }

      db.prepare(
        `UPDATE books SET pdf_filename = ?, pdf_original_name = ?, pdf_size_bytes = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(filename, req.file.originalname, req.file.size, id);

      res.json({
        pdf_original_name: req.file.originalname,
        pdf_size_bytes: req.file.size,
      });
    });
  });

  // Admin Orders
  app.get('/api/admin/orders', requireAdmin, (req: Request, res: Response) => {
    const status = String(req.query.status || 'all').trim();
    const whereClause = ['pending', 'paid', 'failed', 'cancelled'].includes(status) ? 'WHERE o.status = ?' : '';
    const sql = `
      SELECT o.*, b.title AS book_title, b.slug AS book_slug
      FROM orders o
      JOIN books b ON b.id = o.book_id
      ${whereClause}
      ORDER BY o.id DESC
    `;
    const orders = whereClause ? db.prepare(sql).all(status) : db.prepare(sql).all();
    res.json({ orders });
  });

  // Admin Customers
  app.get('/api/admin/customers', requireAdmin, (_req: Request, res: Response) => {
    const customers = db
      .prepare(
        `
        SELECT
          u.id, u.name, u.email, u.phone, u.status, u.created_at,
          COUNT(CASE WHEN o.status = 'paid' THEN 1 END) AS paid_orders,
          COALESCE(SUM(CASE WHEN o.status = 'paid' THEN o.amount ELSE 0 END), 0) AS total_spent
        FROM users u
        LEFT JOIN orders o ON o.user_id = u.id
        WHERE u.role = 'customer'
        GROUP BY u.id
        ORDER BY u.id DESC
      `
      )
      .all();
    res.json({ customers });
  });

  app.get('/api/admin/customers/:id/orders', requireAdmin, (req: Request, res: Response) => {
    const customerId = Number(req.params.id);
    const customer = db
      .prepare(`SELECT id, name, email, phone, status, created_at FROM users WHERE id = ? AND role = 'customer'`)
      .get(customerId);
    if (!customer) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    const orders = db
      .prepare(
        `
        SELECT o.order_ref, o.amount, o.status, o.download_count, o.created_at, o.paid_at, b.title AS book_title
        FROM orders o
        JOIN books b ON b.id = o.book_id
        WHERE o.user_id = ?
        ORDER BY o.id DESC
      `
      )
      .all(customerId);
    res.json({ customer, orders });
  });

  app.patch('/api/admin/customers/:id/status', requireAdmin, (req: Request, res: Response) => {
    const customerId = Number(req.params.id);
    const status = String(req.body?.status || '').trim();
    if (!['active', 'disabled'].includes(status)) {
      res.status(400).json({ error: 'Invalid customer status.' });
      return;
    }
    const existing = db
      .prepare(`SELECT id FROM users WHERE id = ? AND role = 'customer'`)
      .get(customerId);
    if (!existing) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, customerId);
    res.json({ ok: true, status });
  });

  // Admin Feedback Moderation (Pending -> Approved / Rejected)
  app.get('/api/admin/reviews', requireAdmin, (_req: Request, res: Response) => {
    const reviews = db
      .prepare(
        `
        SELECT r.*,
               COALESCE(NULLIF(TRIM(r.reviewer_name), ''), u.name, 'Reader') AS reviewer_name,
               COALESCE(NULLIF(TRIM(r.reviewer_name), ''), u.name, 'Reader') AS customer_name,
               u.email AS customer_email,
               b.title AS book_title,
               b.slug AS book_slug
        FROM reviews r
        LEFT JOIN users u ON u.id = r.user_id
        JOIN books b ON b.id = r.book_id
        ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.id DESC
      `
      )
      .all();
    res.json({ reviews });
  });

  app.patch('/api/admin/reviews/:id/status', requireAdmin, (req: Request, res: Response) => {
    const reviewId = Number(req.params.id);
    const rawStatus = String(req.body?.status || '').trim();
    const status = rawStatus === 'hidden' ? 'rejected' : rawStatus;
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid review status.' });
      return;
    }
    const existing = db.prepare('SELECT id FROM reviews WHERE id = ?').get(reviewId);
    if (!existing) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    db.prepare(`UPDATE reviews SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(status, reviewId);
    res.json({ ok: true, status });
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, (req: Request, res: Response) => {
    const reviewId = Number(req.params.id);
    db.prepare('DELETE FROM reviews WHERE id = ?').run(reviewId);
    res.json({ ok: true });
  });

  // Admin Edit Customer Details (name, phone, status)
  app.patch('/api/admin/customers/:id', requireAdmin, (req: Request, res: Response) => {
    const customerId = Number(req.params.id);
    const existing = db
      .prepare(`SELECT id, name, phone, status FROM users WHERE id = ? AND role = 'customer'`)
      .get(customerId) as { id: number; name: string; phone: string; status: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    const name = String(req.body?.name ?? existing.name).trim();
    const phone = String(req.body?.phone ?? existing.phone).trim().slice(0, 30);
    const status = String(req.body?.status ?? existing.status).trim();
    if (name.length < 2) {
      res.status(400).json({ error: 'Customer name must be at least 2 characters.' });
      return;
    }
    if (!['active', 'disabled'].includes(status)) {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    db.prepare('UPDATE users SET name = ?, phone = ?, status = ? WHERE id = ?').run(name, phone, status, customerId);
    const updated = db
      .prepare(`SELECT id, name, email, phone, status, created_at FROM users WHERE id = ?`)
      .get(customerId);
    res.json({ customer: updated });
  });

  // Admin Site Content & Settings CMS
  app.get('/api/admin/settings', requireAdmin, (_req: Request, res: Response) => {
    res.json({ settings: getSiteSettings() });
  });

  app.put('/api/admin/settings', requireAdmin, (req: Request, res: Response) => {
    const updated = saveSiteSettings(req.body || {});
    res.json({ settings: updated });
  });

  // Admin Account Profile & Password Update
  app.patch('/api/admin/account', requireAdmin, (req: AuthedRequest, res: Response) => {
    const adminId = req.authUser!.id;
    const currentRow = db
      .prepare(`SELECT id, name, email, password_hash FROM users WHERE id = ? AND role = 'admin'`)
      .get(adminId) as { id: number; name: string; email: string; password_hash: string } | undefined;
    if (!currentRow) {
      res.status(404).json({ error: 'Administrator record not found.' });
      return;
    }

    const name = String(req.body?.name ?? currentRow.name).trim();
    const email = String(req.body?.email ?? currentRow.email).trim().toLowerCase();
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (name.length < 2) {
      res.status(400).json({ error: 'Admin name must be at least 2 characters.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid admin email.' });
      return;
    }
    const emailConflict = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(email, adminId);
    if (emailConflict) {
      res.status(409).json({ error: 'Another account already uses this email.' });
      return;
    }

    if (newPassword) {
      if (newPassword.length < 8) {
        res.status(400).json({ error: 'New admin password must be at least 8 characters.' });
        return;
      }
      if (!verifyPassword(currentPassword, currentRow.password_hash)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      db.prepare('UPDATE users SET name = ?, email = ?, password_hash = ? WHERE id = ?').run(
        name,
        email,
        hashPassword(newPassword),
        adminId
      );
    } else {
      db.prepare('UPDATE users SET name = ?, email = ? WHERE id = ?').run(name, email, adminId);
    }

    const updated = db
      .prepare('SELECT id, name, email, phone, role, status FROM users WHERE id = ?')
      .get(adminId) as unknown as AuthUser;
    res.json({ admin: updated });
  });

  // ---------------------------------------------------------------------------
  // ADMIN SMTP SETUP, GOOGLE SITE KIT & CODE SNIPPETS
  // ---------------------------------------------------------------------------
  app.get('/api/admin/integrations/smtp', requireAdmin, (_req: Request, res: Response) => {
    res.json({ smtp: getSmtpConfigPublic() });
  });

  app.put('/api/admin/integrations/smtp', requireAdmin, (req: Request, res: Response) => {
    try {
      const updated = saveSmtpConfig(req.body || {});
      res.json({ smtp: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid SMTP configuration.' });
    }
  });

  app.post('/api/admin/integrations/smtp/test', requireAdmin, async (req: Request, res: Response) => {
    try {
      const toEmail = String(req.body?.toEmail || '').trim();
      const result = await testSmtpSettings(toEmail || undefined);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'SMTP connection test failed.' });
    }
  });

  app.get('/api/admin/integrations/google', requireAdmin, (_req: Request, res: Response) => {
    res.json({ googleKit: getGoogleKitConfig() });
  });

  app.put('/api/admin/integrations/google', requireAdmin, (req: Request, res: Response) => {
    try {
      const updated = saveGoogleKitConfig(req.body || {});
      res.json({ googleKit: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid Google Site Kit settings.' });
    }
  });

  app.get('/api/admin/integrations/meta', requireAdmin, (_req: Request, res: Response) => {
    res.json({ metaPixel: getMetaConfigAdmin() });
  });

  app.put('/api/admin/integrations/meta', requireAdmin, (req: Request, res: Response) => {
    try {
      const updated = saveMetaConfig(req.body || {});
      res.json({ metaPixel: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid Meta Pixel & CAPI settings.' });
    }
  });

  app.post('/api/admin/integrations/meta/test', requireAdmin, async (req: Request, res: Response) => {
    try {
      const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
      const testEventCode = typeof req.body?.testEventCode === 'string' ? req.body.testEventCode.trim() : undefined;
      const result = await testMetaCapiConnection({
        origin,
        clientIp: getClientIp(req) || undefined,
        userAgent: String(req.headers['user-agent'] || '').trim() || undefined,
        testEventCode,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Meta Conversions API test failed.' });
    }
  });

  app.get('/api/admin/snippets', requireAdmin, (_req: Request, res: Response) => {
    res.json({ snippets: getCodeSnippets() });
  });

  app.post('/api/admin/snippets', requireAdmin, (req: Request, res: Response) => {
    try {
      const snippet = createCodeSnippet(req.body || {});
      res.status(201).json({ snippet });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Could not create code snippet.' });
    }
  });

  app.put('/api/admin/snippets/:id', requireAdmin, (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '').trim();
      const snippet = updateCodeSnippet(id, req.body || {});
      res.json({ snippet });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update code snippet.';
      res.status(msg.includes('not found') ? 404 : 400).json({ error: msg });
    }
  });

  app.delete('/api/admin/snippets/:id', requireAdmin, (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    const deleted = deleteCodeSnippet(id);
    if (!deleted) {
      res.status(404).json({ error: 'Code snippet not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // ADMIN COUPON MANAGEMENT CRUD
  // ---------------------------------------------------------------------------
  app.get('/api/admin/coupons', requireAdmin, (_req: Request, res: Response) => {
    const rows = db
      .prepare(
        `
        SELECT c.*,
               COALESCE((SELECT COUNT(*) FROM coupon_usages cu WHERE cu.coupon_id = c.id), 0) AS actual_used_count,
               COALESCE((SELECT SUM(cu.discount_amount) FROM coupon_usages cu WHERE cu.coupon_id = c.id), 0) AS total_discount_given
        FROM coupons c
        ORDER BY c.id DESC
      `
      )
      .all() as unknown as Array<CouponRow & { actual_used_count: number; total_discount_given: number }>;

    const coupons = rows.map((row) =>
      serializeCouponRow(
        { ...row, used_count: Number(row.actual_used_count ?? row.used_count ?? 0) },
        Number(row.total_discount_given || 0)
      )
    );
    res.json({ coupons });
  });

  app.post('/api/admin/coupons', requireAdmin, (req: Request, res: Response) => {
    const code = normalizeCouponCode(String(req.body?.code || ''));
    const description = String(req.body?.description || '').trim().slice(0, 240);
    const discountType = String(req.body?.discount_type || '').trim();
    const discountValue = Math.round(Number(req.body?.discount_value));
    const minPurchase = Math.max(0, Math.round(Number(req.body?.min_purchase_amount || 0)));
    const maxDiscountRaw = req.body?.max_discount_amount;
    const maxDiscount =
      maxDiscountRaw === null || maxDiscountRaw === undefined || maxDiscountRaw === ''
        ? null
        : Math.round(Number(maxDiscountRaw));
    const expiresAtRaw = String(req.body?.expires_at || '').trim();
    const expiresAt = expiresAtRaw ? expiresAtRaw : null;
    const usageLimitRaw = req.body?.usage_limit;
    const usageLimit =
      usageLimitRaw === null || usageLimitRaw === undefined || usageLimitRaw === ''
        ? null
        : Math.round(Number(usageLimitRaw));
    const perUserLimitRaw = req.body?.per_user_limit;
    const perUserLimit =
      perUserLimitRaw === null || perUserLimitRaw === undefined || perUserLimitRaw === ''
        ? null
        : Math.round(Number(perUserLimitRaw));
    const isActive = req.body?.is_active === false || req.body?.is_active === 0 ? 0 : 1;
    const eligibleBookIds = serializeEligibleBookIds(
      Array.isArray(req.body?.eligible_book_ids) ? req.body.eligible_book_ids : []
    );

    if (!isValidCouponCodeFormat(code)) {
      res.status(400).json({
        error: 'Coupon code must be 3–32 characters using letters, numbers, hyphens, or underscores.',
      });
      return;
    }
    if (discountType !== 'percentage' && discountType !== 'fixed') {
      res.status(400).json({ error: 'Discount type must be percentage or fixed.' });
      return;
    }
    if (!Number.isFinite(discountValue) || discountValue < 1) {
      res.status(400).json({ error: 'Discount value must be at least 1.' });
      return;
    }
    if (discountType === 'percentage' && discountValue > 100) {
      res.status(400).json({ error: 'Percentage discount cannot exceed 100%.' });
      return;
    }
    if (maxDiscount !== null && (!Number.isFinite(maxDiscount) || maxDiscount < 1)) {
      res.status(400).json({ error: 'Maximum discount limit must be at least ₹1 or left blank.' });
      return;
    }
    if (usageLimit !== null && (!Number.isFinite(usageLimit) || usageLimit < 1)) {
      res.status(400).json({ error: 'Total usage limit must be at least 1 or left blank.' });
      return;
    }
    if (perUserLimit !== null && (!Number.isFinite(perUserLimit) || perUserLimit < 1)) {
      res.status(400).json({ error: 'Per-customer limit must be at least 1 or left blank.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM coupons WHERE UPPER(code) = ?').get(code);
    if (existing) {
      res.status(409).json({ error: `Coupon code "${code}" already exists.` });
      return;
    }

    const info = db
      .prepare(
        `
        INSERT INTO coupons (
          code, description, discount_type, discount_value, min_purchase_amount,
          max_discount_amount, eligible_book_ids, expires_at, usage_limit, per_user_limit, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        code,
        description,
        discountType,
        discountValue,
        minPurchase,
        maxDiscount,
        eligibleBookIds,
        expiresAt,
        usageLimit,
        perUserLimit,
        isActive
      );

    const created = db
      .prepare('SELECT * FROM coupons WHERE id = ?')
      .get(Number(info.lastInsertRowid)) as unknown as CouponRow;
    res.status(201).json({ coupon: serializeCouponRow(created, 0) });
  });

  app.put('/api/admin/coupons/:id', requireAdmin, (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM coupons WHERE id = ?').get(id) as unknown as CouponRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }

    const code = normalizeCouponCode(String(req.body?.code ?? existing.code));
    const description = String(req.body?.description ?? existing.description).trim().slice(0, 240);
    const discountType = String(req.body?.discount_type ?? existing.discount_type).trim();
    const discountValue = Math.round(Number(req.body?.discount_value ?? existing.discount_value));
    const minPurchase = Math.max(
      0,
      Math.round(Number(req.body?.min_purchase_amount ?? existing.min_purchase_amount))
    );
    const maxDiscountRaw = req.body?.max_discount_amount;
    const maxDiscount =
      maxDiscountRaw === null || maxDiscountRaw === ''
        ? null
        : maxDiscountRaw === undefined
        ? existing.max_discount_amount
        : Math.round(Number(maxDiscountRaw));
    const expiresAtRaw =
      req.body?.expires_at === undefined ? existing.expires_at : String(req.body?.expires_at || '').trim();
    const expiresAt = expiresAtRaw ? expiresAtRaw : null;
    const usageLimitRaw = req.body?.usage_limit;
    const usageLimit =
      usageLimitRaw === null || usageLimitRaw === ''
        ? null
        : usageLimitRaw === undefined
        ? existing.usage_limit
        : Math.round(Number(usageLimitRaw));
    const perUserLimitRaw = req.body?.per_user_limit;
    const perUserLimit =
      perUserLimitRaw === null || perUserLimitRaw === ''
        ? null
        : perUserLimitRaw === undefined
        ? existing.per_user_limit
        : Math.round(Number(perUserLimitRaw));
    const isActive =
      req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active;
    const eligibleBookIds =
      req.body?.eligible_book_ids !== undefined
        ? serializeEligibleBookIds(req.body.eligible_book_ids)
        : existing.eligible_book_ids;

    if (!isValidCouponCodeFormat(code)) {
      res.status(400).json({
        error: 'Coupon code must be 3–32 characters using letters, numbers, hyphens, or underscores.',
      });
      return;
    }
    if (discountType !== 'percentage' && discountType !== 'fixed') {
      res.status(400).json({ error: 'Discount type must be percentage or fixed.' });
      return;
    }
    if (!Number.isFinite(discountValue) || discountValue < 1) {
      res.status(400).json({ error: 'Discount value must be at least 1.' });
      return;
    }
    if (discountType === 'percentage' && discountValue > 100) {
      res.status(400).json({ error: 'Percentage discount cannot exceed 100%.' });
      return;
    }
    if (maxDiscount !== null && (!Number.isFinite(maxDiscount) || maxDiscount < 1)) {
      res.status(400).json({ error: 'Maximum discount limit must be at least ₹1 or left blank.' });
      return;
    }
    if (usageLimit !== null && (!Number.isFinite(usageLimit) || usageLimit < 1)) {
      res.status(400).json({ error: 'Total usage limit must be at least 1 or left blank.' });
      return;
    }
    if (perUserLimit !== null && (!Number.isFinite(perUserLimit) || perUserLimit < 1)) {
      res.status(400).json({ error: 'Per-customer limit must be at least 1 or left blank.' });
      return;
    }

    const codeConflict = db.prepare('SELECT id FROM coupons WHERE UPPER(code) = ? AND id != ?').get(code, id);
    if (codeConflict) {
      res.status(409).json({ error: `Another coupon already uses code "${code}".` });
      return;
    }

    db.prepare(
      `
      UPDATE coupons
      SET code = ?, description = ?, discount_type = ?, discount_value = ?,
          min_purchase_amount = ?, max_discount_amount = ?, eligible_book_ids = ?,
          expires_at = ?, usage_limit = ?, per_user_limit = ?, is_active = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `
    ).run(
      code,
      description,
      discountType,
      discountValue,
      minPurchase,
      maxDiscount,
      eligibleBookIds,
      expiresAt,
      usageLimit,
      perUserLimit,
      isActive,
      id
    );

    const updated = db.prepare('SELECT * FROM coupons WHERE id = ?').get(id) as unknown as CouponRow;
    res.json({ coupon: serializeCouponRow(updated) });
  });

  app.patch('/api/admin/coupons/:id/active', requireAdmin, (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM coupons WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    const isActive = req.body?.is_active ? 1 : 0;
    db.prepare(`UPDATE coupons SET is_active = ?, updated_at = datetime('now') WHERE id = ?`).run(isActive, id);
    res.json({ ok: true, is_active: Boolean(isActive) });
  });

  app.delete('/api/admin/coupons/:id', requireAdmin, (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM coupons WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    db.prepare('DELETE FROM coupons WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // ADMIN REPORTS, TRACKING ANALYTICS & EXPORTS (EXCEL CSV & PDF)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/reports', requireAdmin, (req: Request, res: Response) => {
    const reports = generateAdminReports({
      preset: String(req.query.preset || '30d'),
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    res.json(reports);
  });

  app.get('/api/admin/reports/export.csv', requireAdmin, (req: Request, res: Response) => {
    const preset = String(req.query.preset || '30d');
    const reports = generateAdminReports({
      preset,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    const csv = buildReportsCsv(reports);
    const safePreset = preset.replace(/[^a-z0-9_-]/gi, '');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="we10x-report-${safePreset}.csv"`);
    res.send(csv);
  });

  app.get('/api/admin/reports/export.pdf', requireAdmin, (req: Request, res: Response) => {
    const preset = String(req.query.preset || '30d');
    const reports = generateAdminReports({
      preset,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    const pdfBuffer = buildReportsPdfBuffer(reports);
    const safePreset = preset.replace(/[^a-z0-9_-]/gi, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="we10x-report-${safePreset}.pdf"`);
    res.send(pdfBuffer);
  });

  // API 404 fallback
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // ---------------------------------------------------------------------------
  // VITE MIDDLEWARE (DEV) OR STATIC BUILD (PROD)
  // ---------------------------------------------------------------------------
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req: Request, res: Response) => {
      if (!fs.existsSync(indexPath)) {
        res.status(404).send('Build not found.');
        return;
      }
      const baseHtml = fs.readFileSync(indexPath, 'utf8');
      const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
      const html = injectSeoIntoHtml(baseHtml, req.path, origin);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WE10X Digital Bookstore listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
