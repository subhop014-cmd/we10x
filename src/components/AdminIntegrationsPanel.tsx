import { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Code2,
  Edit3,
  Mail,
  Plus,
  Save,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type {
  CodeSnippet,
  GoogleKitConfig,
  MetaPixelAdminConfig,
  SmtpConfigPublic,
  SnippetLocation,
  SnippetScope,
  SnippetType,
} from '../types.ts';

interface AdminIntegrationsPanelProps {
  onNotice: (type: 'ok' | 'err', text: string) => void;
  onIntegrationsUpdated: () => void;
}

type IntegrationSubTab = 'smtp' | 'google' | 'meta' | 'snippets';

const DEFAULT_SMTP_STATE: SmtpConfigPublic = {
  enabled: false,
  host: 'smtp.hostinger.com',
  port: 465,
  secure: true,
  username: 'support@we10x.tech',
  hasPassword: false,
  fromName: 'WE10X Digital Bookstore',
  fromEmail: 'support@we10x.tech',
  replyTo: 'support@we10x.tech',
  sendOrderConfirmation: true,
  sendWelcomeEmail: false,
};

const DEFAULT_GOOGLE_STATE: GoogleKitConfig = {
  enabled: true,
  ga4MeasurementId: '',
  gtmContainerId: '',
  searchConsoleVerification: '',
  googleAdsId: '',
  adsensePublisherId: '',
};

const DEFAULT_META_STATE: MetaPixelAdminConfig = {
  enabled: true,
  pixelId: '2706604473123808',
  capiEnabled: true,
  hasAccessToken: false,
  envTokenConfigured: false,
  testEventCode: '',
};

const LOCATION_LABELS: Record<SnippetLocation, string> = {
  head: 'Header (<head>)',
  body_start: 'Body Start',
  body_end: 'Footer (Body End)',
};

const TYPE_LABELS: Record<SnippetType, string> = {
  html: 'HTML / Tags',
  script: 'JavaScript',
  css: 'Custom CSS',
};

const SCOPE_LABELS: Record<SnippetScope, string> = {
  all: 'All Storefront Pages',
  home: 'Home Page',
  books: 'Books Catalog',
  combo: '5-Book Combo Page',
  book: 'Book Detail Pages',
  checkout: 'Checkout Page',
  faq: 'FAQ Page',
};

export function AdminIntegrationsPanel({
  onNotice,
  onIntegrationsUpdated,
}: AdminIntegrationsPanelProps) {
  const [subTab, setSubTab] = useState<IntegrationSubTab>('smtp');
  const [loading, setLoading] = useState(true);

  // SMTP State
  const [smtp, setSmtp] = useState<SmtpConfigPublic>(DEFAULT_SMTP_STATE);
  const [smtpPassword, setSmtpPassword] = useState('');
  const [smtpSaving, setSmtpSaving] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState('support@we10x.tech');
  const [smtpTesting, setSmtpTesting] = useState(false);

  // Google Kit State
  const [googleKit, setGoogleKit] = useState<GoogleKitConfig>(DEFAULT_GOOGLE_STATE);
  const [googleSaving, setGoogleSaving] = useState(false);

  // Meta Pixel & CAPI State
  const [metaPixel, setMetaPixel] = useState<MetaPixelAdminConfig>(DEFAULT_META_STATE);
  const [metaToken, setMetaToken] = useState('');
  const [metaSaving, setMetaSaving] = useState(false);
  const [metaTesting, setMetaTesting] = useState(false);

  // Code Snippets State
  const [snippets, setSnippets] = useState<CodeSnippet[]>([]);
  const [snippetModalOpen, setSnippetModalOpen] = useState(false);
  const [editingSnippet, setEditingSnippet] = useState<CodeSnippet | null>(null);
  const [snipName, setSnipName] = useState('');
  const [snipLocation, setSnipLocation] = useState<SnippetLocation>('head');
  const [snipType, setSnipType] = useState<SnippetType>('html');
  const [snipScope, setSnipScope] = useState<SnippetScope>('all');
  const [snipCode, setSnipCode] = useState('');
  const [snipEnabled, setSnipEnabled] = useState(true);
  const [snipSaving, setSnipSaving] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [smtpRes, googleRes, metaRes, snipRes] = await Promise.all([
        apiFetch<{ smtp: SmtpConfigPublic }>('/api/admin/integrations/smtp'),
        apiFetch<{ googleKit: GoogleKitConfig }>('/api/admin/integrations/google'),
        apiFetch<{ metaPixel: MetaPixelAdminConfig }>('/api/admin/integrations/meta'),
        apiFetch<{ snippets: CodeSnippet[] }>('/api/admin/snippets'),
      ]);
      setSmtp(smtpRes.smtp);
      setTestEmailTo((prev) => prev || smtpRes.smtp.fromEmail || 'support@we10x.tech');
      setGoogleKit(googleRes.googleKit);
      setMetaPixel(metaRes.metaPixel);
      setSnippets(snipRes.snippets);
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Unable to load integration settings.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  // ---------------------------------------------------------------------------
  // SMTP HANDLERS
  // ---------------------------------------------------------------------------
  function applySmtpPreset(preset: 'hostinger' | 'gmail' | 'zoho') {
    if (preset === 'hostinger') {
      setSmtp((prev) => ({ ...prev, host: 'smtp.hostinger.com', port: 465, secure: true }));
    } else if (preset === 'gmail') {
      setSmtp((prev) => ({ ...prev, host: 'smtp.gmail.com', port: 587, secure: false }));
    } else {
      setSmtp((prev) => ({ ...prev, host: 'smtp.zoho.in', port: 465, secure: true }));
    }
  }

  async function handleSaveSmtp(e: React.FormEvent) {
    e.preventDefault();
    setSmtpSaving(true);
    try {
      const data = await apiFetch<{ smtp: SmtpConfigPublic }>('/api/admin/integrations/smtp', {
        method: 'PUT',
        body: JSON.stringify({
          ...smtp,
          password: smtpPassword || undefined,
        }),
      });
      setSmtp(data.smtp);
      setSmtpPassword('');
      onNotice('ok', 'SMTP configuration saved securely.');
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Could not save SMTP configuration.');
    } finally {
      setSmtpSaving(false);
    }
  }

  async function handleClearSmtpPassword() {
    setSmtpSaving(true);
    try {
      const data = await apiFetch<{ smtp: SmtpConfigPublic }>('/api/admin/integrations/smtp', {
        method: 'PUT',
        body: JSON.stringify({ clearPassword: true }),
      });
      setSmtp(data.smtp);
      setSmtpPassword('');
      onNotice('ok', 'Stored SMTP password cleared.');
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Could not clear SMTP password.');
    } finally {
      setSmtpSaving(false);
    }
  }

  async function handleTestSmtp(sendMail: boolean) {
    setSmtpTesting(true);
    try {
      const data = await apiFetch<{ message: string }>('/api/admin/integrations/smtp/test', {
        method: 'POST',
        body: JSON.stringify({ toEmail: sendMail ? testEmailTo : '' }),
      });
      onNotice('ok', data.message);
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'SMTP verification failed.');
    } finally {
      setSmtpTesting(false);
    }
  }

  // ---------------------------------------------------------------------------
  // GOOGLE KIT HANDLERS
  // ---------------------------------------------------------------------------
  async function handleSaveGoogle(e: React.FormEvent) {
    e.preventDefault();
    setGoogleSaving(true);
    try {
      const data = await apiFetch<{ googleKit: GoogleKitConfig }>('/api/admin/integrations/google', {
        method: 'PUT',
        body: JSON.stringify(googleKit),
      });
      setGoogleKit(data.googleKit);
      onIntegrationsUpdated();
      onNotice('ok', 'Google Site Kit settings saved and synced live to storefront.');
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Could not save Google Site Kit settings.');
    } finally {
      setGoogleSaving(false);
    }
  }

  // ---------------------------------------------------------------------------
  // META PIXEL & CAPI HANDLERS
  // ---------------------------------------------------------------------------
  async function handleSaveMeta(e: React.FormEvent) {
    e.preventDefault();
    setMetaSaving(true);
    try {
      const data = await apiFetch<{ metaPixel: MetaPixelAdminConfig }>('/api/admin/integrations/meta', {
        method: 'PUT',
        body: JSON.stringify({
          enabled: metaPixel.enabled,
          pixelId: metaPixel.pixelId,
          capiEnabled: metaPixel.capiEnabled,
          testEventCode: metaPixel.testEventCode,
          accessToken: metaToken.trim() || undefined,
        }),
      });
      setMetaPixel(data.metaPixel);
      setMetaToken('');
      onIntegrationsUpdated();
      onNotice('ok', 'Meta Pixel & Conversions API settings saved.');
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Could not save Meta Pixel & CAPI settings.');
    } finally {
      setMetaSaving(false);
    }
  }

  async function handleClearMetaToken() {
    setMetaSaving(true);
    try {
      const data = await apiFetch<{ metaPixel: MetaPixelAdminConfig }>('/api/admin/integrations/meta', {
        method: 'PUT',
        body: JSON.stringify({ clearAccessToken: true }),
      });
      setMetaPixel(data.metaPixel);
      setMetaToken('');
      onIntegrationsUpdated();
      onNotice('ok', 'Stored Meta Conversions API token cleared.');
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Could not clear Meta CAPI token.');
    } finally {
      setMetaSaving(false);
    }
  }

  async function handleTestMetaCapi() {
    setMetaTesting(true);
    try {
      const data = await apiFetch<{ message: string }>('/api/admin/integrations/meta/test', {
        method: 'POST',
        body: JSON.stringify({ testEventCode: metaPixel.testEventCode || undefined }),
      });
      onNotice('ok', data.message);
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Meta Conversions API test failed.');
    } finally {
      setMetaTesting(false);
    }
  }

  // ---------------------------------------------------------------------------
  // CODE SNIPPET HANDLERS
  // ---------------------------------------------------------------------------
  function openNewSnippet() {
    setEditingSnippet(null);
    setSnipName('');
    setSnipLocation('head');
    setSnipType('html');
    setSnipScope('all');
    setSnipCode('');
    setSnipEnabled(true);
    setSnippetModalOpen(true);
  }

  function openEditSnippet(s: CodeSnippet) {
    setEditingSnippet(s);
    setSnipName(s.name);
    setSnipLocation(s.location);
    setSnipType(s.type);
    setSnipScope(s.scope);
    setSnipCode(s.code);
    setSnipEnabled(s.enabled);
    setSnippetModalOpen(true);
  }

  async function handleSaveSnippet(e: React.FormEvent) {
    e.preventDefault();
    setSnipSaving(true);
    try {
      const payload = {
        name: snipName,
        location: snipLocation,
        type: snipType,
        scope: snipScope,
        code: snipCode,
        enabled: snipEnabled,
      };
      if (editingSnippet) {
        await apiFetch(`/api/admin/snippets/${encodeURIComponent(editingSnippet.id)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotice('ok', `Updated snippet "${snipName}" — live on storefront.`);
      } else {
        await apiFetch('/api/admin/snippets', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotice('ok', `Added snippet "${snipName}" — live on storefront.`);
      }
      setSnippetModalOpen(false);
      await loadAll();
      onIntegrationsUpdated();
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Could not save code snippet.');
    } finally {
      setSnipSaving(false);
    }
  }

  async function handleToggleSnippet(s: CodeSnippet) {
    try {
      await apiFetch(`/api/admin/snippets/${encodeURIComponent(s.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ enabled: !s.enabled }),
      });
      await loadAll();
      onIntegrationsUpdated();
      onNotice('ok', `"${s.name}" ${s.enabled ? 'paused' : 'activated'} on storefront.`);
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Could not toggle snippet.');
    }
  }

  async function handleDeleteSnippet(s: CodeSnippet) {
    try {
      await apiFetch(`/api/admin/snippets/${encodeURIComponent(s.id)}`, { method: 'DELETE' });
      await loadAll();
      onIntegrationsUpdated();
      onNotice('ok', `Deleted snippet "${s.name}".`);
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Could not delete snippet.');
    }
  }

  if (loading) {
    return (
      <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-10 text-center text-sm text-[#526071]">
        Loading SMTP, Google Site Kit, and Code Snippets...
      </div>
    );
  }

  const connectedGoogleCount = [
    googleKit.ga4MeasurementId,
    googleKit.gtmContainerId,
    googleKit.searchConsoleVerification,
    googleKit.googleAdsId,
    googleKit.adsensePublisherId,
  ].filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-medium text-[#0F1E36]">
          SMTP, Google Site Kit &amp; Code Snippets
        </h1>
        <p className="text-sm text-[#526071]">
          Configure outbound transactional email, connect Google Analytics &amp; Search Console, and inject custom storefront scripts.
        </p>
      </div>

      {/* Sub-tabs */}
      <div className="inline-flex flex-wrap gap-1 p-1 bg-[#F1F2EE] rounded-lg">
        {[
          { id: 'smtp', label: 'SMTP Mail Setup', icon: Mail },
          { id: 'google', label: `Google Site Kit (${connectedGoogleCount})`, icon: BarChart3 },
          { id: 'meta', label: 'Meta Pixel & CAPI', icon: Activity },
          { id: 'snippets', label: `Code Snippets (${snippets.length})`, icon: Code2 },
        ].map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id as IntegrationSubTab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium cursor-pointer ${
                active
                  ? 'bg-white text-[#0F1E36] shadow-xs font-semibold'
                  : 'text-[#526071] hover:text-[#0F1E36]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. SMTP SETUP PANEL */}
      {subTab === 'smtp' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveSmtp}
            className="lg:col-span-8 bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#0F1E36]/8">
              <div>
                <h2 className="text-base font-semibold text-[#0F1E36]">SMTP Server Configuration</h2>
                <p className="text-xs text-[#526071] mt-0.5">
                  Send automated purchase receipts and welcome emails from your own domain.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F1E36] cursor-pointer">
                <input
                  type="checkbox"
                  checked={smtp.enabled}
                  onChange={(e) => setSmtp({ ...smtp, enabled: e.target.checked })}
                />
                <span>Enable SMTP Mailer</span>
              </label>
            </div>

            {/* Quick Provider Presets */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#526071] font-medium">Quick Fill:</span>
              <button
                type="button"
                onClick={() => applySmtpPreset('hostinger')}
                className="px-3 py-1.5 rounded-lg border border-[#0F1E36]/15 hover:bg-[#F1F2EE] text-[#0F1E36] font-medium cursor-pointer"
              >
                Hostinger (Port 465 SSL)
              </button>
              <button
                type="button"
                onClick={() => applySmtpPreset('gmail')}
                className="px-3 py-1.5 rounded-lg border border-[#0F1E36]/15 hover:bg-[#F1F2EE] text-[#0F1E36] font-medium cursor-pointer"
              >
                Gmail (Port 587 TLS)
              </button>
              <button
                type="button"
                onClick={() => applySmtpPreset('zoho')}
                className="px-3 py-1.5 rounded-lg border border-[#0F1E36]/15 hover:bg-[#F1F2EE] text-[#0F1E36] font-medium cursor-pointer"
              >
                Zoho Mail (Port 465 SSL)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-6">
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">SMTP Host</label>
                <input
                  type="text"
                  required
                  value={smtp.host}
                  onChange={(e) => setSmtp({ ...smtp, host: e.target.value })}
                  placeholder="smtp.hostinger.com"
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Port</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={65535}
                  value={smtp.port}
                  onChange={(e) => setSmtp({ ...smtp, port: Number(e.target.value) })}
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm tabular-nums"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Encryption</label>
                <select
                  value={smtp.secure ? 'ssl' : 'starttls'}
                  onChange={(e) => setSmtp({ ...smtp, secure: e.target.value === 'ssl' })}
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                >
                  <option value="ssl">SSL / TLS (465)</option>
                  <option value="starttls">STARTTLS (587)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">SMTP Username</label>
                <input
                  type="text"
                  value={smtp.username}
                  onChange={(e) => setSmtp({ ...smtp, username: e.target.value })}
                  placeholder="support@we10x.tech"
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-[#0F1E36]">SMTP Password / App Password</label>
                  {smtp.hasPassword && (
                    <button
                      type="button"
                      onClick={handleClearSmtpPassword}
                      className="text-[11px] text-red-700 hover:underline cursor-pointer"
                    >
                      Clear saved
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  value={smtpPassword}
                  onChange={(e) => setSmtpPassword(e.target.value)}
                  placeholder={smtp.hasPassword ? 'Saved securely (leave blank to keep)' : 'Enter SMTP password'}
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">From Name</label>
                <input
                  type="text"
                  value={smtp.fromName}
                  onChange={(e) => setSmtp({ ...smtp, fromName: e.target.value })}
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">From Email</label>
                <input
                  type="email"
                  value={smtp.fromEmail}
                  onChange={(e) => setSmtp({ ...smtp, fromEmail: e.target.value })}
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Reply-To Email</label>
                <input
                  type="email"
                  value={smtp.replyTo}
                  onChange={(e) => setSmtp({ ...smtp, replyTo: e.target.value })}
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#0F1E36]/8">
              <label className="flex items-center gap-2.5 text-sm text-[#0F1E36] cursor-pointer">
                <input
                  type="checkbox"
                  checked={smtp.sendOrderConfirmation}
                  onChange={(e) => setSmtp({ ...smtp, sendOrderConfirmation: e.target.checked })}
                />
                <span>Automatically email order confirmation &amp; My Library link after verified payment</span>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-[#0F1E36] cursor-pointer">
                <input
                  type="checkbox"
                  checked={smtp.sendWelcomeEmail}
                  onChange={(e) => setSmtp({ ...smtp, sendWelcomeEmail: e.target.checked })}
                />
                <span>Send welcome email when a new customer registers</span>
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={smtpSaving}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{smtpSaving ? 'Saving...' : 'Save SMTP Settings'}</span>
              </button>
            </div>
          </form>

          {/* Test SMTP Card */}
          <div className="lg:col-span-4 bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F1E36]">
              <ShieldCheck className="w-4 h-4 text-[#C84B17]" aria-hidden="true" />
              <span>Test &amp; Verify Connection</span>
            </div>
            <p className="text-xs text-[#526071] leading-relaxed">
              Save your SMTP settings first, then verify credentials or send a real test message to your inbox.
            </p>

            <div className="text-xs space-y-1 p-3 rounded-lg bg-[#F8F8F6] border border-[#0F1E36]/8">
              <p>
                Status:{' '}
                <strong className={smtp.enabled ? 'text-[#156F44]' : 'text-[#526071]'}>
                  {smtp.enabled ? 'Enabled' : 'Disabled'}
                </strong>
              </p>
              <p>
                Password:{' '}
                <strong className={smtp.hasPassword ? 'text-[#156F44]' : 'text-amber-700'}>
                  {smtp.hasPassword ? 'Encrypted & Saved' : 'Not Set'}
                </strong>
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">Test Recipient Email</label>
              <input
                type="email"
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
                placeholder="you@domain.com"
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
              />
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={smtpTesting}
                onClick={() => handleTestSmtp(true)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{smtpTesting ? 'Sending...' : 'Send Test Email'}</span>
              </button>
              <button
                type="button"
                disabled={smtpTesting}
                onClick={() => handleTestSmtp(false)}
                className="w-full px-4 py-2.5 min-h-[40px] rounded-lg border border-[#0F1E36]/15 hover:bg-[#F1F2EE] disabled:opacity-60 text-xs font-medium text-[#0F1E36] cursor-pointer"
              >
                Verify Connection Only
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. GOOGLE SITE KIT PANEL */}
      {subTab === 'google' && (
        <form
          onSubmit={handleSaveGoogle}
          className="bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-6 max-w-[820px]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#0F1E36]/8">
            <div>
              <h2 className="text-base font-semibold text-[#0F1E36]">Google Site Kit Integration</h2>
              <p className="text-xs text-[#526071] mt-0.5">
                Connect Google Analytics 4, Tag Manager, Search Console, Ads, and AdSense—injected automatically on storefront pages.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F1E36] cursor-pointer">
              <input
                type="checkbox"
                checked={googleKit.enabled}
                onChange={(e) => setGoogleKit({ ...googleKit, enabled: e.target.checked })}
              />
              <span>Enable Google Kit</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">
                Google Analytics 4 (Measurement ID)
              </label>
              <input
                type="text"
                value={googleKit.ga4MeasurementId}
                onChange={(e) => setGoogleKit({ ...googleKit, ga4MeasurementId: e.target.value })}
                placeholder="G-XXXXXXXXXX"
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm font-mono"
              />
              <p className="text-[11.5px] text-[#526071] mt-1">
                Automatically tracks page views across all storefront routes.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">
                Google Tag Manager (Container ID)
              </label>
              <input
                type="text"
                value={googleKit.gtmContainerId}
                onChange={(e) => setGoogleKit({ ...googleKit, gtmContainerId: e.target.value })}
                placeholder="GTM-XXXXXXX"
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm font-mono"
              />
              <p className="text-[11.5px] text-[#526071] mt-1">
                Loads your GTM container on every customer-facing page.
              </p>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">
                Google Search Console Verification Token
              </label>
              <input
                type="text"
                value={googleKit.searchConsoleVerification}
                onChange={(e) => setGoogleKit({ ...googleKit, searchConsoleVerification: e.target.value })}
                placeholder='Paste verification code or full <meta name="google-site-verification" content="..." /> tag'
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm font-mono"
              />
              <p className="text-[11.5px] text-[#526071] mt-1">
                Rendered in the page &lt;head&gt; for instant Search Console ownership verification.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">
                Google Ads Conversion ID (optional)
              </label>
              <input
                type="text"
                value={googleKit.googleAdsId}
                onChange={(e) => setGoogleKit({ ...googleKit, googleAdsId: e.target.value })}
                placeholder="AW-123456789"
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">
                Google AdSense Publisher ID (optional)
              </label>
              <input
                type="text"
                value={googleKit.adsensePublisherId}
                onChange={(e) => setGoogleKit({ ...googleKit, adsensePublisherId: e.target.value })}
                placeholder="ca-pub-1234567890123456"
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#0F1E36]/8">
            <div className="flex items-center gap-2 text-xs text-[#526071]">
              <CheckCircle2 className="w-4 h-4 text-[#156F44] shrink-0" aria-hidden="true" />
              <span>Google tags never load inside /admin to keep your dashboard fast and private.</span>
            </div>
            <button
              type="submit"
              disabled={googleSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{googleSaving ? 'Saving...' : 'Save Google Site Kit'}</span>
            </button>
          </div>
        </form>
      )}

      {/* 2B. META PIXEL & CONVERSIONS API PANEL */}
      {subTab === 'meta' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveMeta}
            className="lg:col-span-8 bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#0F1E36]/8">
              <div>
                <h2 className="text-base font-semibold text-[#0F1E36]">Meta Pixel &amp; Conversions API (CAPI)</h2>
                <p className="text-xs text-[#526071] mt-0.5">
                  Deduplicated browser Pixel + server-side CAPI tracking for PageView, ViewContent, InitiateCheckout, and verified Purchase.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F1E36] cursor-pointer">
                <input
                  type="checkbox"
                  checked={metaPixel.enabled}
                  onChange={(e) => setMetaPixel({ ...metaPixel, enabled: e.target.checked })}
                />
                <span>Enable Meta Tracking</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Meta Pixel ID</label>
                <input
                  type="text"
                  value={metaPixel.pixelId}
                  onChange={(e) => setMetaPixel({ ...metaPixel, pixelId: e.target.value })}
                  placeholder="2706604473123808"
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm font-mono"
                />
                <p className="text-[11px] text-[#526071] mt-1">
                  Loaded automatically on storefront pages (never on /admin).
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">
                  Test Event Code (optional)
                </label>
                <input
                  type="text"
                  value={metaPixel.testEventCode}
                  onChange={(e) => setMetaPixel({ ...metaPixel, testEventCode: e.target.value })}
                  placeholder="TEST12345"
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm font-mono"
                />
                <p className="text-[11px] text-[#526071] mt-1">
                  Paste from Meta Events Manager &rarr; Test Events while debugging; clear when live.
                </p>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-[#0F1E36]">
                  Conversions API Access Token (Encrypted on Server)
                </label>
                {metaPixel.hasAccessToken && !metaPixel.envTokenConfigured && (
                  <button
                    type="button"
                    onClick={handleClearMetaToken}
                    className="text-[11px] text-red-700 hover:underline cursor-pointer"
                  >
                    Clear saved token
                  </button>
                )}
              </div>
              <input
                type="password"
                value={metaToken}
                onChange={(e) => setMetaToken(e.target.value)}
                placeholder={
                  metaPixel.hasAccessToken
                    ? 'Token saved securely (leave blank to keep)'
                    : 'Paste Meta Conversions API Access Token (EAA...)'
                }
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm font-mono"
              />
              <p className="text-[11.5px] text-[#526071] mt-1">
                Generate in Meta Events Manager &rarr; Settings &rarr; Conversions API &rarr; Generate access token. Customer emails, phones, and names are SHA-256 hashed before sending.
              </p>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-[#0F1E36] pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={metaPixel.capiEnabled}
                onChange={(e) => setMetaPixel({ ...metaPixel, capiEnabled: e.target.checked })}
              />
              <span>Send server-side Conversions API events with automatic browser Pixel deduplication</span>
            </label>

            <div className="flex justify-end pt-2 border-t border-[#0F1E36]/8">
              <button
                type="submit"
                disabled={metaSaving}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{metaSaving ? 'Saving...' : 'Save Meta Pixel & CAPI'}</span>
              </button>
            </div>
          </form>

          <div className="lg:col-span-4 bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F1E36]">
              <ShieldCheck className="w-4 h-4 text-[#C84B17]" aria-hidden="true" />
              <span>CAPI Status &amp; Event Test</span>
            </div>

            <div className="text-xs space-y-1.5 p-3 rounded-lg bg-[#F8F8F6] border border-[#0F1E36]/8">
              <p>
                Browser Pixel:{' '}
                <strong className={metaPixel.enabled && metaPixel.pixelId ? 'text-[#156F44]' : 'text-[#526071]'}>
                  {metaPixel.enabled && metaPixel.pixelId ? `Active (${metaPixel.pixelId})` : 'Paused'}
                </strong>
              </p>
              <p>
                Server CAPI Token:{' '}
                <strong className={metaPixel.hasAccessToken ? 'text-[#156F44]' : 'text-amber-700'}>
                  {metaPixel.envTokenConfigured
                    ? 'Set via .env'
                    : metaPixel.hasAccessToken
                    ? 'Encrypted & Saved'
                    : 'Not Set Yet'}
                </strong>
              </p>
              <p>
                Events Tracked: <strong>PageView, ViewContent, InitiateCheckout, Purchase (INR)</strong>
              </p>
            </div>

            <button
              type="button"
              disabled={metaTesting}
              onClick={handleTestMetaCapi}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{metaTesting ? 'Sending Test Event...' : 'Send Test CAPI Event'}</span>
            </button>
            <p className="text-[11px] text-[#526071] leading-relaxed">
              Save your Access Token first, then click above to verify live delivery to Meta Graph API.
            </p>
          </div>
        </div>
      )}

      {/* 3. CODE SNIPPETS MANAGER */}
      {subTab === 'snippets' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F1E36]">Custom Code Snippets</h2>
              <p className="text-xs text-[#526071]">
                Add Meta Pixel, Microsoft Clarity, WhatsApp widget, custom CSS, or verification scripts to header, body, or footer.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewSnippet}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Code Snippet</span>
            </button>
          </div>

          {snippets.length === 0 ? (
            <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-10 text-center">
              <p className="text-sm font-medium text-[#0F1E36] mb-1">No custom code snippets added yet</p>
              <p className="text-xs text-[#526071] mb-4">
                Insert tracking pixels, chat widgets, meta tags, or custom styles without editing source code.
              </p>
              <button
                type="button"
                onClick={openNewSnippet}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F1E36] text-white text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add First Snippet
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {snippets.map((s) => (
                <article
                  key={s.id}
                  className="bg-white border border-[#0F1E36]/8 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#526071] mb-1">
                      <span
                        className={`font-semibold ${
                          s.enabled ? 'text-[#156F44]' : 'text-amber-700'
                        }`}
                      >
                        {s.enabled ? 'Active' : 'Paused'}
                      </span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{TYPE_LABELS[s.type]}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{LOCATION_LABELS[s.location]}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{SCOPE_LABELS[s.scope]}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#0F1E36]">{s.name}</h3>
                    <p className="text-xs text-[#526071] font-mono truncate max-w-[520px] mt-1">
                      {s.code}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleSnippet(s)}
                      className="px-3 py-1.5 rounded-lg border border-[#0F1E36]/15 text-xs font-medium text-[#0F1E36] hover:bg-[#F1F2EE] cursor-pointer"
                    >
                      {s.enabled ? 'Pause' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditSnippet(s)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#0F1E36]/15 text-xs font-medium text-[#0F1E36] hover:bg-[#F1F2EE] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSnippet(s)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Code Snippet Modal */}
      {snippetModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1E36]/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#0F1E36]/10 rounded-2xl max-w-[640px] w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 shadow-lg">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-xl font-medium text-[#0F1E36]">
                {editingSnippet ? 'Edit Code Snippet' : 'Add Code Snippet'}
              </h2>
              <button
                type="button"
                onClick={() => setSnippetModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-[#0F1E36]/15 text-xs font-medium text-[#526071] hover:text-[#0F1E36] cursor-pointer"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveSnippet} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Snippet Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={snipName}
                  onChange={(e) => setSnipName(e.target.value)}
                  placeholder="e.g. Meta Pixel, Microsoft Clarity, Custom Font CSS"
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#0F1E36] mb-1">Code Type</label>
                  <select
                    value={snipType}
                    onChange={(e) => setSnipType(e.target.value as SnippetType)}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                  >
                    <option value="html">HTML / Script Tags</option>
                    <option value="script">Raw JavaScript</option>
                    <option value="css">Custom CSS</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0F1E36] mb-1">Placement</label>
                  <select
                    value={snipLocation}
                    onChange={(e) => setSnipLocation(e.target.value as SnippetLocation)}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                  >
                    <option value="head">Header (&lt;head&gt;)</option>
                    <option value="body_start">Body Start</option>
                    <option value="body_end">Footer (Body End)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0F1E36] mb-1">Run On</label>
                  <select
                    value={snipScope}
                    onChange={(e) => setSnipScope(e.target.value as SnippetScope)}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                  >
                    {Object.entries(SCOPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Code</label>
                <textarea
                  rows={8}
                  required
                  value={snipCode}
                  onChange={(e) => setSnipCode(e.target.value)}
                  placeholder={
                    snipType === 'css'
                      ? '.custom-banner { background: #0F1E36; }'
                      : snipType === 'script'
                      ? 'console.log("Storefront snippet ready");'
                      : '<script src="https://example.com/pixel.js" async></script>'
                  }
                  className="w-full rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 py-2.5 text-xs font-mono leading-relaxed"
                />
                <p className="text-[11px] text-[#526071] mt-1">
                  Snippets run strictly on customer storefront pages and never execute inside /admin.
                </p>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-[#0F1E36] cursor-pointer">
                <input
                  type="checkbox"
                  checked={snipEnabled}
                  onChange={(e) => setSnipEnabled(e.target.checked)}
                />
                <span>Active immediately after saving</span>
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSnippetModalOpen(false)}
                  className="px-4 py-2.5 rounded-lg border border-[#0F1E36]/15 text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={snipSaving}
                  className="px-5 py-2.5 rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] text-white text-sm font-medium cursor-pointer"
                >
                  {snipSaving ? 'Saving...' : editingSnippet ? 'Save Snippet' : 'Create Snippet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
