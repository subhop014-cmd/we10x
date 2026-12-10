import crypto from 'node:crypto';
import path from 'node:path';
import type { Request, Response } from 'express';

const SESSION_SECRET = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
  ? process.env.SESSION_SECRET
  : crypto.randomBytes(32).toString('hex');

const GATEWAY_CHALLENGE_SECRET = crypto.randomBytes(32).toString('hex');
const DOWNLOAD_TOKEN_SECRET = crypto.randomBytes(32).toString('hex');
const ORDER_ACCESS_SECRET = crypto.randomBytes(32).toString('hex');

export const SESSION_COOKIE_NAME = 'we10x_session';

export function createOrderAccessToken(
  orderRef: string,
  userId: number,
  isNewGuest: boolean,
  ttlMs = 2 * 60 * 60 * 1000
): string {
  const exp = Date.now() + ttlMs;
  const encoded = Buffer.from(
    JSON.stringify({ orderRef, uid: userId, isNewGuest: Boolean(isNewGuest), exp })
  ).toString('base64url');
  const sig = signHmac(encoded, ORDER_ACCESS_SECRET);
  return `${encoded}.${sig}`;
}

export function verifyOrderAccessToken(
  token: string | undefined,
  expectedOrderRef: string
): { userId: number; isNewGuest: boolean } | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  const expectedSig = signHmac(encoded, ORDER_ACCESS_SECRET);
  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      orderRef: string;
      uid: number;
      isNewGuest?: boolean;
      exp: number;
    };
    if (Date.now() > parsed.exp || parsed.orderRef !== expectedOrderRef || typeof parsed.uid !== 'number') {
      return null;
    }
    return { userId: parsed.uid, isNewGuest: Boolean(parsed.isNewGuest) };
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export interface SessionPayload {
  uid: number;
  role: 'customer' | 'admin';
  exp: number;
}

function signHmac(data: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(data).digest('base64url');
}

export function createSessionToken(userId: number, role: 'customer' | 'admin', ttlMs = 7 * 24 * 60 * 60 * 1000): string {
  const payload: SessionPayload = {
    uid: userId,
    role,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = signHmac(encoded, SESSION_SECRET);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  const expectedSig = signHmac(encoded, SESSION_SECRET);
  const bufA = Buffer.from(providedSig);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload || typeof payload.uid !== 'number' || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.cookie;
  if (!raw) return {};
  const result: Record<string, string> = {};
  for (const pair of raw.split(';')) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function extractAuthToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req);
  return cookies[SESSION_COOKIE_NAME];
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const maxAgeSec = 7 * 24 * 60 * 60;
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
  ];
  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
  ];
  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function verifyMutationOrigin(req: Request): boolean {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    return true;
  }
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (!origin || !host) return true;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host.split(',')[0].trim();
  } catch {
    return false;
  }
}

export function resolveSafeChildPath(baseDir: string, filename: string): string | null {
  const cleanName = path.basename(filename);
  if (!cleanName || cleanName !== filename) return null;
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, cleanName);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return resolvedTarget;
}

export function createSandboxChallenge(orderRef: string, gatewayOrderId: string, amount: number, userId: number): string {
  const payload = `${orderRef}|${gatewayOrderId}|${amount}|${userId}`;
  return signHmac(payload, GATEWAY_CHALLENGE_SECRET);
}

export function verifySandboxChallenge(
  orderRef: string,
  gatewayOrderId: string,
  amount: number,
  userId: number,
  providedSig: string
): boolean {
  if (!providedSig) return false;
  const expected = createSandboxChallenge(orderRef, gatewayOrderId, amount, userId);
  const a = Buffer.from(providedSig);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function verifyRazorpaySignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string,
  secret: string
): boolean {
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature || !secret) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
  const a = Buffer.from(razorpaySignature);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function createDownloadToken(orderRef: string, userId: number, ttlMs = 60 * 1000): string {
  const exp = Date.now() + ttlMs;
  const encoded = Buffer.from(JSON.stringify({ orderRef, uid: userId, exp })).toString('base64url');
  const sig = signHmac(encoded, DOWNLOAD_TOKEN_SECRET);
  return `${encoded}.${sig}`;
}

export function verifyDownloadToken(token: string, expectedOrderRef: string): number | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  const expectedSig = signHmac(encoded, DOWNLOAD_TOKEN_SECRET);
  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      orderRef: string;
      uid: number;
      exp: number;
    };
    if (Date.now() > parsed.exp) return null;
    if (parsed.orderRef !== expectedOrderRef) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
