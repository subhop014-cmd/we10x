import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import nodemailer from 'nodemailer';
import { db } from './db.ts';
import type {
  CodeSnippet,
  GoogleKitConfig,
  MetaPixelAdminConfig,
  MetaPixelPublicConfig,
  PublicIntegrations,
  SmtpConfigPublic,
  SnippetLocation,
  SnippetScope,
  SnippetType,
} from '../types.ts';

const SMTP_KEY = 'smtp_settings_v1';
const SMTP_CIPHER_ROW_KEY = 'smtp_cipher_key_v1';
const GOOGLE_KIT_KEY = 'google_kit_v1';
const META_PIXEL_KEY = 'meta_pixel_v1';
const CODE_SNIPPETS_KEY = 'code_snippets_v1';

interface StoredSmtpConfig {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  passwordEnc: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  sendOrderConfirmation: boolean;
  sendWelcomeEmail: boolean;
}

const DEFAULT_SMTP: StoredSmtpConfig = {
  enabled: false,
  host: 'smtp.hostinger.com',
  port: 465,
  secure: true,
  username: 'support@we10x.tech',
  passwordEnc: '',
  fromName: 'WE10X Digital Bookstore',
  fromEmail: 'support@we10x.tech',
  replyTo: 'support@we10x.tech',
  sendOrderConfirmation: true,
  sendWelcomeEmail: false,
};

export const DEFAULT_GOOGLE_KIT: GoogleKitConfig = {
  enabled: true,
  ga4MeasurementId: '',
  gtmContainerId: '',
  searchConsoleVerification: '',
  googleAdsId: '',
  adsensePublisherId: '',
};

function readSettingJson<T>(key: string): T | null {
  const row = db
    .prepare('SELECT value_json FROM site_settings WHERE key = ?')
    .get(key) as { value_json: string } | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.value_json) as T;
  } catch {
    return null;
  }
}

function writeSettingJson(key: string, value: unknown): void {
  db.prepare(
    `
    INSERT INTO site_settings (key, value_json, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')
  `
  ).run(key, JSON.stringify(value));
}

// -----------------------------------------------------------------------------
// ENCRYPTION FOR STORED SMTP PASSWORD (AES-256-GCM)
// -----------------------------------------------------------------------------
function getEncryptionKey(): Buffer {
  const envSecret = (process.env.SMTP_ENCRYPTION_KEY || '').trim();
  if (envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  const existing = db
    .prepare('SELECT value_json FROM site_settings WHERE key = ?')
    .get(SMTP_CIPHER_ROW_KEY) as { value_json: string } | undefined;
  if (existing && /^[a-f0-9]{64}$/i.test(existing.value_json)) {
    return Buffer.from(existing.value_json, 'hex');
  }
  const generatedHex = crypto.randomBytes(32).toString('hex');
  db.prepare(
    `
    INSERT INTO site_settings (key, value_json, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')
  `
  ).run(SMTP_CIPHER_ROW_KEY, generatedHex);
  return Buffer.from(generatedHex, 'hex');
}

function encryptSecret(plain: string): string {
  if (!plain) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptSecret(encoded: string): string {
  if (!encoded) return '';
  const parts = encoded.split(':');
  if (parts.length !== 3) return '';
  try {
    const key = getEncryptionKey();
    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const ciphertext = Buffer.from(parts[2], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

// -----------------------------------------------------------------------------
// SSRF GUARD FOR OUTBOUND SMTP HOSTNAMES
// -----------------------------------------------------------------------------
function isPrivateIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    const octets = ip.split('.').map(Number);
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n))) return true;
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80') ||
      lower.startsWith('::ffff:127.') ||
      lower.startsWith('::ffff:10.') ||
      lower.startsWith('::ffff:192.168.') ||
      lower.startsWith('::ffff:169.254.')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

export function validateSmtpHostFormat(rawHost: string): { ok: boolean; host: string; error?: string } {
  const host = String(rawHost || '').trim().toLowerCase();
  if (!host) {
    return { ok: false, host: '', error: 'SMTP host is required (e.g. smtp.hostinger.com).' };
  }
  if (host.length > 253 || /[\s/\\:@?#]/.test(host)) {
    return { ok: false, host: '', error: 'Please enter a valid SMTP hostname without protocol or paths.' };
  }
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    return { ok: false, host: '', error: 'Local or internal hostnames are not permitted for SMTP.' };
  }
  if (net.isIP(host) && isPrivateIp(host)) {
    return { ok: false, host: '', error: 'Private or loopback IP addresses are not permitted for SMTP.' };
  }
  return { ok: true, host };
}

async function assertPublicSmtpHost(host: string): Promise<void> {
  const fmt = validateSmtpHostFormat(host);
  if (!fmt.ok) {
    throw new Error(fmt.error || 'Invalid SMTP host.');
  }
  if (net.isIP(fmt.host)) {
    if (isPrivateIp(fmt.host)) {
      throw new Error('Private or loopback IP addresses are not permitted for SMTP.');
    }
    return;
  }
  const records = await dns.lookup(fmt.host, { all: true });
  if (!records.length) {
    throw new Error(`Could not resolve SMTP hostname "${fmt.host}".`);
  }
  for (const rec of records) {
    if (isPrivateIp(rec.address)) {
      throw new Error('SMTP host resolves to a restricted private or loopback network address.');
    }
  }
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// -----------------------------------------------------------------------------
// SMTP SETTINGS & MAILER
// -----------------------------------------------------------------------------
function getStoredSmtpConfig(): StoredSmtpConfig {
  const parsed = readSettingJson<Partial<StoredSmtpConfig>>(SMTP_KEY);
  if (!parsed) return { ...DEFAULT_SMTP };
  return {
    ...DEFAULT_SMTP,
    ...parsed,
    port: Number(parsed.port) > 0 && Number(parsed.port) <= 65535 ? Number(parsed.port) : DEFAULT_SMTP.port,
    enabled: Boolean(parsed.enabled),
    secure: Boolean(parsed.secure),
    sendOrderConfirmation: parsed.sendOrderConfirmation !== false,
    sendWelcomeEmail: Boolean(parsed.sendWelcomeEmail),
    passwordEnc: typeof parsed.passwordEnc === 'string' ? parsed.passwordEnc : '',
  };
}

export function getSmtpConfigPublic(): SmtpConfigPublic {
  const stored = getStoredSmtpConfig();
  return {
    enabled: stored.enabled,
    host: stored.host,
    port: stored.port,
    secure: stored.secure,
    username: stored.username,
    hasPassword: Boolean(stored.passwordEnc),
    fromName: stored.fromName,
    fromEmail: stored.fromEmail,
    replyTo: stored.replyTo,
    sendOrderConfirmation: stored.sendOrderConfirmation,
    sendWelcomeEmail: stored.sendWelcomeEmail,
  };
}

export function saveSmtpConfig(input: {
  enabled?: boolean;
  host?: string;
  port?: number;
  secure?: boolean;
  username?: string;
  password?: string;
  clearPassword?: boolean;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
  sendOrderConfirmation?: boolean;
  sendWelcomeEmail?: boolean;
}): SmtpConfigPublic {
  const current = getStoredSmtpConfig();
  const hostInput = String(input.host ?? current.host).trim().toLowerCase();
  if (hostInput) {
    const check = validateSmtpHostFormat(hostInput);
    if (!check.ok) {
      throw new Error(check.error || 'Invalid SMTP host.');
    }
  }
  const portNum = Math.round(Number(input.port ?? current.port));
  if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
    throw new Error('SMTP port must be a valid number between 1 and 65535.');
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const fromEmail = String(input.fromEmail ?? current.fromEmail).trim().toLowerCase();
  if (fromEmail && !emailRegex.test(fromEmail)) {
    throw new Error('Please enter a valid "From Email" address.');
  }
  const replyTo = String(input.replyTo ?? current.replyTo).trim().toLowerCase();
  if (replyTo && !emailRegex.test(replyTo)) {
    throw new Error('Please enter a valid "Reply-To Email" address.');
  }

  let nextPasswordEnc = current.passwordEnc;
  if (input.clearPassword) {
    nextPasswordEnc = '';
  } else if (typeof input.password === 'string' && input.password.length > 0) {
    nextPasswordEnc = encryptSecret(input.password);
  }

  const next: StoredSmtpConfig = {
    enabled: input.enabled !== undefined ? Boolean(input.enabled) : current.enabled,
    host: hostInput,
    port: portNum,
    secure: input.secure !== undefined ? Boolean(input.secure) : current.secure,
    username: String(input.username ?? current.username).trim().slice(0, 160),
    passwordEnc: nextPasswordEnc,
    fromName: String(input.fromName ?? current.fromName).trim().slice(0, 120) || 'WE10X Digital Bookstore',
    fromEmail: fromEmail || current.fromEmail,
    replyTo: replyTo || fromEmail || current.replyTo,
    sendOrderConfirmation:
      input.sendOrderConfirmation !== undefined
        ? Boolean(input.sendOrderConfirmation)
        : current.sendOrderConfirmation,
    sendWelcomeEmail:
      input.sendWelcomeEmail !== undefined ? Boolean(input.sendWelcomeEmail) : current.sendWelcomeEmail,
  };

  writeSettingJson(SMTP_KEY, next);
  return getSmtpConfigPublic();
}

async function createVerifiedTransporter(cfg: StoredSmtpConfig) {
  await assertPublicSmtpHost(cfg.host);
  const password = decryptSecret(cfg.passwordEnc);
  if (!cfg.username || !password) {
    throw new Error('SMTP username and password must be configured before sending mail.');
  }
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.username,
      pass: password,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

export async function testSmtpSettings(toEmail?: string): Promise<{ verified: boolean; sentTo?: string; message: string }> {
  const cfg = getStoredSmtpConfig();
  const transporter = await createVerifiedTransporter(cfg);
  await transporter.verify();

  const target = String(toEmail || '').trim().toLowerCase();
  if (!target) {
    return {
      verified: true,
      message: `SMTP connection verified with ${cfg.host}:${cfg.port}.`,
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
    throw new Error('Please enter a valid recipient email address for the test email.');
  }

  await transporter.sendMail({
    from: `"${cfg.fromName}" <${cfg.fromEmail || cfg.username}>`,
    replyTo: cfg.replyTo || cfg.fromEmail || cfg.username,
    to: target,
    subject: `${cfg.fromName} — SMTP Test Email`,
    text: `Hello,\n\nYour SMTP configuration (${cfg.host}:${cfg.port}) is connected and ready to deliver order confirmations and notifications.\n\n— ${cfg.fromName}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#0F1E36;line-height:1.6;">
        <h2 style="margin:0 0 12px;">SMTP Connection Successful</h2>
        <p>Your mail server (<strong>${escapeHtml(cfg.host)}:${cfg.port}</strong>) is verified and ready to deliver customer order receipts from <strong>${escapeHtml(cfg.fromName)}</strong>.</p>
        <p style="color:#526071;font-size:13px;">Sent via WE10X Admin SMTP Setup.</p>
      </div>
    `,
  });

  return {
    verified: true,
    sentTo: target,
    message: `Test email sent successfully to ${target}.`,
  };
}

export async function sendOrderConfirmationEmail(params: {
  toEmail: string;
  customerName: string;
  orderRef: string;
  bookTitle: string;
  amount: number;
  libraryUrl: string;
  downloadUrl?: string;
}): Promise<void> {
  const cfg = getStoredSmtpConfig();
  if (!cfg.enabled || !cfg.sendOrderConfirmation) return;
  const directDownload = params.downloadUrl || params.libraryUrl;
  try {
    const transporter = await createVerifiedTransporter(cfg);
    await transporter.sendMail({
      from: `"${cfg.fromName}" <${cfg.fromEmail || cfg.username}>`,
      replyTo: cfg.replyTo || cfg.fromEmail || cfg.username,
      to: params.toEmail,
      subject: `Your WE10X e-book is ready: ${params.bookTitle} (${params.orderRef})`,
      text: `Hi ${params.customerName},\n\nThank you for your purchase!\n\nOrder Reference: ${params.orderRef}\nEdition: ${params.bookTitle}\nAmount Paid: INR ${params.amount}\n\nDirect Download Link (valid 24 hours):\n${directDownload}\n\nPermanent My Library Access:\n${params.libraryUrl}\n\n— ${cfg.fromName}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;color:#0F1E36;line-height:1.65;">
          <h2 style="margin:0 0 10px;">Thank you for your order, ${escapeHtml(params.customerName)}</h2>
          <p>Your payment has been verified. Click the button below to download your PDF right now, or visit <strong>My Library</strong> anytime.</p>
          <div style="background:#F8F8F6;border:1px solid #E5E7EB;border-radius:10px;padding:16px;margin:18px 0;">
            <p style="margin:0 0 6px;"><strong>Edition:</strong> ${escapeHtml(params.bookTitle)}</p>
            <p style="margin:0 0 6px;"><strong>Order Reference:</strong> ${escapeHtml(params.orderRef)}</p>
            <p style="margin:0;"><strong>Amount Paid:</strong> ₹${params.amount}</p>
          </div>
          <p style="margin:0 0 12px;">
            <a href="${escapeHtml(directDownload)}" style="display:inline-block;background:#C84B17;color:#FFFFFF;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;">Download Your PDF Now</a>
          </p>
          <p style="font-size:13px;color:#526071;">
            Or open <a href="${escapeHtml(params.libraryUrl)}" style="color:#0052CC;font-weight:600;">My Library</a> for anytime access. Direct download link stays active for 24 hours.
          </p>
          <p style="color:#526071;font-size:12px;margin-top:24px;">Need help? Reply directly to this email.</p>
        </div>
      `,
    });
  } catch (err) {
    console.error('[SMTP] Failed to send order confirmation email:', err instanceof Error ? err.message : err);
  }
}

export async function sendWelcomeEmail(params: {
  toEmail: string;
  customerName: string;
  libraryUrl: string;
}): Promise<void> {
  const cfg = getStoredSmtpConfig();
  if (!cfg.enabled || !cfg.sendWelcomeEmail) return;
  try {
    const transporter = await createVerifiedTransporter(cfg);
    await transporter.sendMail({
      from: `"${cfg.fromName}" <${cfg.fromEmail || cfg.username}>`,
      replyTo: cfg.replyTo || cfg.fromEmail || cfg.username,
      to: params.toEmail,
      subject: `Welcome to ${cfg.fromName}`,
      text: `Hi ${params.customerName},\n\nWelcome to ${cfg.fromName}! You can access your purchased digital editions anytime at ${params.libraryUrl}.\n\n— ${cfg.fromName}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#0F1E36;line-height:1.65;">
          <h2 style="margin:0 0 10px;">Welcome, ${escapeHtml(params.customerName)}</h2>
          <p>Your account is ready. Any digital editions you purchase will stay permanently accessible in your library.</p>
          <p><a href="${escapeHtml(params.libraryUrl)}" style="display:inline-block;background:#0F1E36;color:#FFFFFF;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;">Visit My Library</a></p>
        </div>
      `,
    });
  } catch (err) {
    console.error('[SMTP] Failed to send welcome email:', err instanceof Error ? err.message : err);
  }
}

// -----------------------------------------------------------------------------
// GOOGLE SITE KIT SETTINGS
// -----------------------------------------------------------------------------
function normalizeSearchConsoleToken(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  // Allow user to paste either raw content token or full <meta name="google-site-verification" content="..." /> tag
  const metaMatch = trimmed.match(/content\s*=\s*["']([^"']+)["']/i);
  const candidate = (metaMatch ? metaMatch[1] : trimmed).trim();
  if (!/^[a-zA-Z0-9._-]{10,120}$/.test(candidate)) {
    throw new Error('Google Search Console verification token contains invalid characters.');
  }
  return candidate;
}

export function getGoogleKitConfig(): GoogleKitConfig {
  const parsed = readSettingJson<Partial<GoogleKitConfig>>(GOOGLE_KIT_KEY);
  if (!parsed) return { ...DEFAULT_GOOGLE_KIT };
  return {
    enabled: parsed.enabled !== false,
    ga4MeasurementId: String(parsed.ga4MeasurementId || ''),
    gtmContainerId: String(parsed.gtmContainerId || ''),
    searchConsoleVerification: String(parsed.searchConsoleVerification || ''),
    googleAdsId: String(parsed.googleAdsId || ''),
    adsensePublisherId: String(parsed.adsensePublisherId || ''),
  };
}

export function saveGoogleKitConfig(input: Partial<GoogleKitConfig>): GoogleKitConfig {
  const current = getGoogleKitConfig();

  const ga4 = String(input.ga4MeasurementId ?? current.ga4MeasurementId).trim().toUpperCase();
  if (ga4 && !/^G-[A-Z0-9]{4,20}$/.test(ga4)) {
    throw new Error('GA4 Measurement ID must follow the format G-XXXXXXXXXX.');
  }

  const gtm = String(input.gtmContainerId ?? current.gtmContainerId).trim().toUpperCase();
  if (gtm && !/^GTM-[A-Z0-9]{4,20}$/.test(gtm)) {
    throw new Error('Google Tag Manager ID must follow the format GTM-XXXXXXX.');
  }

  const gads = String(input.googleAdsId ?? current.googleAdsId).trim().toUpperCase();
  if (gads && !/^AW-[0-9]{6,15}$/.test(gads)) {
    throw new Error('Google Ads ID must follow the format AW-123456789.');
  }

  const adsense = String(input.adsensePublisherId ?? current.adsensePublisherId).trim().toLowerCase();
  if (adsense && !/^ca-pub-[0-9]{10,20}$/.test(adsense)) {
    throw new Error('Google AdSense Publisher ID must follow the format ca-pub-XXXXXXXXXXXXXXXX.');
  }

  const scToken =
    input.searchConsoleVerification !== undefined
      ? normalizeSearchConsoleToken(input.searchConsoleVerification)
      : current.searchConsoleVerification;

  const next: GoogleKitConfig = {
    enabled: input.enabled !== undefined ? Boolean(input.enabled) : current.enabled,
    ga4MeasurementId: ga4,
    gtmContainerId: gtm,
    searchConsoleVerification: scToken,
    googleAdsId: gads,
    adsensePublisherId: adsense,
  };

  writeSettingJson(GOOGLE_KIT_KEY, next);
  return next;
}

// -----------------------------------------------------------------------------
// CUSTOM CODE SNIPPETS MANAGER
// -----------------------------------------------------------------------------
const VALID_LOCATIONS = new Set<SnippetLocation>(['head', 'body_start', 'body_end']);
const VALID_TYPES = new Set<SnippetType>(['html', 'script', 'css']);
const VALID_SCOPES = new Set<SnippetScope>(['all', 'home', 'books', 'combo', 'book', 'checkout', 'faq']);

export function getCodeSnippets(): CodeSnippet[] {
  const parsed = readSettingJson<CodeSnippet[]>(CODE_SNIPPETS_KEY);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string');
}

function validateSnippetInput(input: Partial<CodeSnippet>, existing?: CodeSnippet): CodeSnippet {
  const name = String(input.name ?? existing?.name ?? '').trim().slice(0, 100);
  if (name.length < 2) {
    throw new Error('Snippet name must be at least 2 characters.');
  }

  const location = (input.location ?? existing?.location ?? 'head') as SnippetLocation;
  if (!VALID_LOCATIONS.has(location)) {
    throw new Error('Invalid snippet placement location.');
  }

  const type = (input.type ?? existing?.type ?? 'html') as SnippetType;
  if (!VALID_TYPES.has(type)) {
    throw new Error('Invalid snippet code type.');
  }

  const scope = (input.scope ?? existing?.scope ?? 'all') as SnippetScope;
  if (!VALID_SCOPES.has(scope)) {
    throw new Error('Invalid snippet page scope.');
  }

  const code = String(input.code ?? existing?.code ?? '').trim();
  if (!code) {
    throw new Error('Snippet code cannot be empty.');
  }
  if (code.length > 20000) {
    throw new Error('Snippet code exceeds the 20,000 character limit.');
  }

  return {
    id: existing?.id || `snp_${crypto.randomBytes(6).toString('hex')}`,
    name,
    location,
    type,
    scope,
    code,
    enabled: input.enabled !== undefined ? Boolean(input.enabled) : existing ? existing.enabled : true,
    updatedAt: new Date().toISOString(),
  };
}

export function createCodeSnippet(input: Partial<CodeSnippet>): CodeSnippet {
  const list = getCodeSnippets();
  if (list.length >= 30) {
    throw new Error('Maximum of 30 code snippets reached. Delete an unused snippet first.');
  }
  const created = validateSnippetInput(input);
  list.unshift(created);
  writeSettingJson(CODE_SNIPPETS_KEY, list);
  return created;
}

export function updateCodeSnippet(id: string, input: Partial<CodeSnippet>): CodeSnippet {
  const list = getCodeSnippets();
  const idx = list.findIndex((s) => s.id === id);
  if (idx === -1) {
    throw new Error('Code snippet not found.');
  }
  const updated = validateSnippetInput(input, list[idx]);
  list[idx] = updated;
  writeSettingJson(CODE_SNIPPETS_KEY, list);
  return updated;
}

export function deleteCodeSnippet(id: string): boolean {
  const list = getCodeSnippets();
  const next = list.filter((s) => s.id !== id);
  if (next.length === list.length) {
    return false;
  }
  writeSettingJson(CODE_SNIPPETS_KEY, next);
  return true;
}

// -----------------------------------------------------------------------------
// META PIXEL & CONVERSIONS API (CAPI)
// -----------------------------------------------------------------------------
interface StoredMetaConfig {
  enabled: boolean;
  pixelId: string;
  capiEnabled: boolean;
  accessTokenEnc: string;
  testEventCode: string;
}

const DEFAULT_META_PIXEL: StoredMetaConfig = {
  enabled: true,
  pixelId: '2706604473123808',
  capiEnabled: true,
  accessTokenEnc: '',
  testEventCode: '',
};

function getStoredMetaConfig(): StoredMetaConfig {
  const parsed = readSettingJson<Partial<StoredMetaConfig>>(META_PIXEL_KEY);
  if (!parsed) return { ...DEFAULT_META_PIXEL };
  return {
    enabled: parsed.enabled !== false,
    pixelId: String(parsed.pixelId ?? DEFAULT_META_PIXEL.pixelId).trim(),
    capiEnabled: parsed.capiEnabled !== false,
    accessTokenEnc: typeof parsed.accessTokenEnc === 'string' ? parsed.accessTokenEnc : '',
    testEventCode: String(parsed.testEventCode || '').trim(),
  };
}

function getEffectiveMetaAccessToken(stored: StoredMetaConfig): string {
  const decrypted = decryptSecret(stored.accessTokenEnc).trim();
  if (decrypted) return decrypted;
  return (process.env.META_CAPI_ACCESS_TOKEN || '').trim();
}

export function getMetaConfigPublic(): MetaPixelPublicConfig {
  const stored = getStoredMetaConfig();
  return {
    enabled: stored.enabled,
    pixelId: stored.pixelId,
    capiEnabled: stored.capiEnabled && Boolean(getEffectiveMetaAccessToken(stored)),
  };
}

export function getMetaConfigAdmin(): MetaPixelAdminConfig {
  const stored = getStoredMetaConfig();
  const envTokenConfigured = Boolean((process.env.META_CAPI_ACCESS_TOKEN || '').trim());
  return {
    enabled: stored.enabled,
    pixelId: stored.pixelId,
    capiEnabled: stored.capiEnabled,
    hasAccessToken: Boolean(stored.accessTokenEnc) || envTokenConfigured,
    envTokenConfigured,
    testEventCode: stored.testEventCode,
  };
}

export function saveMetaConfig(input: {
  enabled?: boolean;
  pixelId?: string;
  capiEnabled?: boolean;
  accessToken?: string;
  clearAccessToken?: boolean;
  testEventCode?: string;
}): MetaPixelAdminConfig {
  const current = getStoredMetaConfig();
  const pixelId = String(input.pixelId ?? current.pixelId).trim();
  if (pixelId && !/^\d{5,30}$/.test(pixelId)) {
    throw new Error('Meta Pixel ID must be a numeric ID (5 to 30 digits).');
  }

  const testEventCode = String(input.testEventCode ?? current.testEventCode).trim().slice(0, 64);
  if (testEventCode && !/^[a-zA-Z0-9_-]{3,64}$/.test(testEventCode)) {
    throw new Error('Test Event Code may only contain letters, numbers, hyphens, and underscores.');
  }

  let nextTokenEnc = current.accessTokenEnc;
  if (input.clearAccessToken) {
    nextTokenEnc = '';
  } else if (typeof input.accessToken === 'string' && input.accessToken.trim().length > 0) {
    nextTokenEnc = encryptSecret(input.accessToken.trim());
  }

  const next: StoredMetaConfig = {
    enabled: input.enabled !== undefined ? Boolean(input.enabled) : current.enabled,
    pixelId,
    capiEnabled: input.capiEnabled !== undefined ? Boolean(input.capiEnabled) : current.capiEnabled,
    accessTokenEnc: nextTokenEnc,
    testEventCode,
  };

  writeSettingJson(META_PIXEL_KEY, next);
  return getMetaConfigAdmin();
}

function sha256Hex(normalized: string): string {
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

function normalizePhoneForMeta(rawPhone: string): string {
  const digits = String(rawPhone || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `91${digits}`;
  }
  return digits;
}

export interface SendMetaCapiParams {
  eventName: 'PageView' | 'ViewContent' | 'InitiateCheckout' | 'Purchase';
  eventId: string;
  eventSourceUrl?: string;
  clientIp?: string;
  userAgent?: string;
  fbp?: string;
  fbc?: string;
  userId?: number;
  email?: string;
  phone?: string;
  fullName?: string;
  value?: number;
  currency?: string;
  contentIds?: string[];
  contentName?: string;
  numItems?: number;
  orderId?: string;
  overrideTestEventCode?: string;
}

export async function sendMetaCapiEvent(
  params: SendMetaCapiParams
): Promise<{ sent: boolean; eventsReceived?: number; fbtraceId?: string; error?: string }> {
  const cfg = getStoredMetaConfig();
  if (!cfg.enabled || !cfg.capiEnabled) {
    return { sent: false, error: 'Meta Pixel or Conversions API is paused.' };
  }
  if (!cfg.pixelId || !/^\d{5,30}$/.test(cfg.pixelId)) {
    return { sent: false, error: 'Valid numeric Meta Pixel ID is not configured.' };
  }

  const accessToken = getEffectiveMetaAccessToken(cfg);
  if (!accessToken) {
    return { sent: false, error: 'Meta Conversions API Access Token is not configured.' };
  }

  const userData: Record<string, unknown> = {
    country: [sha256Hex('in')],
  };

  const cleanEmail = String(params.email || '').trim().toLowerCase();
  if (cleanEmail) {
    userData.em = [sha256Hex(cleanEmail)];
  }
  const cleanPhone = normalizePhoneForMeta(params.phone || '');
  if (cleanPhone) {
    userData.ph = [sha256Hex(cleanPhone)];
  }
  const cleanName = String(params.fullName || '').trim().toLowerCase();
  if (cleanName) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts[0]) userData.fn = [sha256Hex(parts[0])];
    if (parts.length > 1) userData.ln = [sha256Hex(parts.slice(1).join(' '))];
  }
  if (params.userId && Number.isInteger(params.userId)) {
    userData.external_id = [sha256Hex(String(params.userId))];
  }
  if (params.clientIp) {
    userData.client_ip_address = params.clientIp;
  }
  if (params.userAgent) {
    userData.client_user_agent = params.userAgent;
  }
  if (params.fbp) {
    userData.fbp = params.fbp;
  }
  if (params.fbc) {
    userData.fbc = params.fbc;
  }

  const customData: Record<string, unknown> = {};
  if (typeof params.value === 'number' && Number.isFinite(params.value)) {
    customData.value = params.value;
    customData.currency = params.currency || 'INR';
  }
  if (params.contentIds && params.contentIds.length > 0) {
    customData.content_ids = params.contentIds.slice(0, 20);
    customData.content_type = 'product';
  }
  if (params.contentName) {
    customData.content_name = String(params.contentName).slice(0, 200);
  }
  if (typeof params.numItems === 'number' && Number.isFinite(params.numItems)) {
    customData.num_items = params.numItems;
  }
  if (params.orderId) {
    customData.order_id = String(params.orderId).slice(0, 100);
  }

  const eventPayload: Record<string, unknown> = {
    event_name: params.eventName,
    event_time: Math.floor(Date.now() / 1000),
    event_id: params.eventId,
    action_source: 'website',
    user_data: userData,
  };
  if (params.eventSourceUrl && /^https?:\/\//i.test(params.eventSourceUrl)) {
    eventPayload.event_source_url = params.eventSourceUrl.slice(0, 500);
  }
  if (Object.keys(customData).length > 0) {
    eventPayload.custom_data = customData;
  }

  const testCode = (params.overrideTestEventCode ?? cfg.testEventCode).trim();
  const bodyPayload: Record<string, unknown> = {
    data: [eventPayload],
    access_token: accessToken,
    ...(testCode ? { test_event_code: testCode } : {}),
  };

  try {
    const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.pixelId)}/events`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyPayload),
    });
    const data = (await res.json()) as {
      events_received?: number;
      fbtrace_id?: string;
      error?: { message?: string; error_user_msg?: string };
    };
    if (!res.ok) {
      const msg = data.error?.error_user_msg || data.error?.message || `Meta Graph API error (${res.status}).`;
      return { sent: false, error: msg };
    }
    return {
      sent: true,
      eventsReceived: data.events_received ?? 1,
      fbtraceId: data.fbtrace_id,
    };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : 'Unable to reach Meta Conversions API.',
    };
  }
}

export async function testMetaCapiConnection(params: {
  origin: string;
  clientIp?: string;
  userAgent?: string;
  testEventCode?: string;
}): Promise<{ ok: boolean; eventsReceived: number; fbtraceId?: string; message: string }> {
  const cfg = getStoredMetaConfig();
  if (!cfg.pixelId || !/^\d{5,30}$/.test(cfg.pixelId)) {
    throw new Error('Enter and save a valid Meta Pixel ID before testing.');
  }
  if (!getEffectiveMetaAccessToken(cfg)) {
    throw new Error('Paste and save your Meta Conversions API Access Token before sending a test event.');
  }
  const eventId = `test_${crypto.randomBytes(6).toString('hex')}`;
  const result = await sendMetaCapiEvent({
    eventName: 'PageView',
    eventId,
    eventSourceUrl: `${params.origin}/`,
    clientIp: params.clientIp,
    userAgent: params.userAgent,
    overrideTestEventCode: params.testEventCode,
  });

  if (!result.sent) {
    throw new Error(result.error || 'Meta Conversions API test failed.');
  }

  return {
    ok: true,
    eventsReceived: result.eventsReceived ?? 1,
    fbtraceId: result.fbtraceId,
    message: `Meta Conversions API connected! Received ${result.eventsReceived ?? 1} test event${
      params.testEventCode || cfg.testEventCode ? ` (Test Code: ${params.testEventCode || cfg.testEventCode})` : ''
    }.`,
  };
}

export function getPublicIntegrations(): PublicIntegrations {
  const googleKit = getGoogleKitConfig();
  const metaPixel = getMetaConfigPublic();
  const snippets = getCodeSnippets().filter((s) => s.enabled);
  return {
    googleKit,
    metaPixel,
    snippets,
  };
}

