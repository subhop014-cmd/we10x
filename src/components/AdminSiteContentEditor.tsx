import { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { FALLBACK_SITE_SETTINGS } from '../lib/defaultSettings.ts';
import type { SiteSettings } from '../types.ts';
import { StorefrontPopup } from './StorefrontPopup.tsx';
import { TopHeaderMarquee } from './TopHeaderMarquee.tsx';

interface AdminSiteContentEditorProps {
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}

type ContentSection = 'home' | 'popup' | 'catalog' | 'faq' | 'policies' | 'seo';

export function AdminSiteContentEditor({ onSaved, onError }: AdminSiteContentEditorProps) {
  const [section, setSection] = useState<ContentSection>('home');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<SiteSettings>(FALLBACK_SITE_SETTINGS);
  const [trustText, setTrustText] = useState(FALLBACK_SITE_SETTINGS.heroTrustItems.join('\n'));

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const data = await apiFetch<{ settings: SiteSettings }>('/api/admin/settings');
        if (active && data.settings) {
          setForm(data.settings);
          setTrustText(data.settings.heroTrustItems.join('\n'));
        }
      } catch (err) {
        if (active) {
          onError(err instanceof Error ? err.message : 'Unable to load site content settings.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [onError]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: SiteSettings = {
        ...form,
        heroTrustItems: trustText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      };
      const data = await apiFetch<{ settings: SiteSettings }>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setForm(data.settings);
      setTrustText(data.settings.heroTrustItems.join('\n'));
      onSaved('Site content saved and published live across all pages.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save site content.');
    } finally {
      setSaving(false);
    }
  }

  function updatePrinciple(index: number, field: 'title' | 'description', value: string) {
    setForm((prev) => ({
      ...prev,
      principles: prev.principles.map((p, i) => (i === index ? { ...p, [field]: value } : p)),
    }));
  }

  function addPrinciple() {
    setForm((prev) => ({
      ...prev,
      principles: [...prev.principles, { title: '', description: '' }],
    }));
  }

  function removePrinciple(index: number) {
    setForm((prev) => ({
      ...prev,
      principles: prev.principles.filter((_, i) => i !== index),
    }));
  }

  function updateFaq(index: number, field: 'question' | 'answer', value: string) {
    setForm((prev) => ({
      ...prev,
      faqs: prev.faqs.map((f, i) => (i === index ? { ...f, [field]: value } : f)),
    }));
  }

  function addFaq() {
    setForm((prev) => ({
      ...prev,
      faqs: [
        ...prev.faqs,
        { id: `faq-${Date.now()}`, question: '', answer: '' },
      ],
    }));
  }

  function removeFaq(index: number) {
    setForm((prev) => ({
      ...prev,
      faqs: prev.faqs.filter((_, i) => i !== index),
    }));
  }

  if (loading) {
    return (
      <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-10 text-center text-sm text-[#526071]">
        Loading editable site content...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-[#0F1E36]">Edit All Site Content</h1>
          <p className="text-sm text-[#526071]">
            Customize every page—Home, Books Catalog, FAQ, Policies, Support Email, and Footer.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>{saving ? 'Saving...' : 'Save & Publish Changes'}</span>
        </button>
      </div>

      {/* Sub-section Tabs */}
      <div className="flex overflow-x-auto no-scrollbar sm:inline-flex sm:flex-wrap gap-1 p-1 bg-[#F1F2EE] rounded-lg max-w-full">
        {[
          { id: 'home', label: 'Home, Brand & Footer' },
          { id: 'popup', label: `Popup (${form.popupEnabled ? 'On' : 'Off'})` },
          { id: 'catalog', label: 'Catalog & Why Choose WE10X' },
          { id: 'faq', label: `FAQs (${form.faqs.length})` },
          { id: 'policies', label: 'Terms & Privacy' },
          { id: 'seo', label: 'SEO & Meta Tags' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id as ContentSection)}
            className={`px-3.5 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              section === item.id
                ? 'bg-white text-[#0F1E36] shadow-xs font-semibold'
                : 'text-[#526071] hover:text-[#0F1E36]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* SECTION 1: HOME, BRAND & FOOTER */}
      {section === 'home' && (
        <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">Brand Name</label>
              <input
                type="text"
                required
                value={form.brandName}
                onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">Support Email</label>
              <input
                type="email"
                required
                value={form.supportEmail}
                onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#0F1E36]/8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#0F1E36]">Top Header Marquee Banner</h2>
                <p className="text-xs text-[#526071]">
                  Scrolling announcement strip displayed above the header across all pages.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F1E36] cursor-pointer select-none min-h-[40px]">
                <input
                  type="checkbox"
                  checked={Boolean(form.marqueeEnabled)}
                  onChange={(e) => setForm({ ...form, marqueeEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[#C84B17] rounded cursor-pointer"
                />
                <span>{form.marqueeEnabled ? 'Enabled' : 'Hidden'}</span>
              </label>
            </div>

            {form.marqueeEnabled && form.marqueeText.trim() && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[#526071]">Live Preview</p>
                <TopHeaderMarquee
                  enabled={form.marqueeEnabled}
                  text={form.marqueeText}
                  speed={form.marqueeSpeed}
                  bgColor={form.marqueeBgColor}
                  textColor={form.marqueeTextColor}
                  preview
                />
              </div>
            )}

            <div>
              <label htmlFor="marquee-text" className="block text-xs font-medium text-[#0F1E36] mb-1">
                Announcement Text
              </label>
              <textarea
                id="marquee-text"
                rows={2}
                maxLength={300}
                value={form.marqueeText}
                onChange={(e) => setForm({ ...form, marqueeText: e.target.value })}
                placeholder="e.g., Instant PDF download after payment · New Love & Relationships guides available now"
                className="w-full rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 py-2 text-[16px] sm:text-sm"
              />
              <p className="text-[11px] text-[#526071] mt-1 tabular-nums">
                {form.marqueeText.length} / 300 characters. Separate multiple announcements with &middot; or |.
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-12 gap-3.5 sm:gap-4">
              <div className="col-span-2 lg:col-span-5">
                <label htmlFor="marquee-link" className="block text-xs font-medium text-[#0F1E36] mb-1">
                  Optional Click Link
                </label>
                <input
                  id="marquee-link"
                  type="text"
                  maxLength={240}
                  value={form.marqueeLink}
                  onChange={(e) => setForm({ ...form, marqueeLink: e.target.value })}
                  placeholder="/love, /books, or https://..."
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-[16px] sm:text-sm"
                />
              </div>

              <div className="col-span-2 sm:col-span-2 lg:col-span-3">
                <label htmlFor="marquee-speed" className="block text-xs font-medium text-[#0F1E36] mb-1">
                  Scroll Speed
                </label>
                <select
                  id="marquee-speed"
                  value={form.marqueeSpeed}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      marqueeSpeed: e.target.value as 'slow' | 'normal' | 'fast',
                    })
                  }
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-[16px] sm:text-sm cursor-pointer"
                >
                  <option value="slow">Slow</option>
                  <option value="normal">Normal</option>
                  <option value="fast">Fast</option>
                </select>
              </div>

              <div className="col-span-1 lg:col-span-2">
                <label htmlFor="marquee-bg" className="block text-xs font-medium text-[#0F1E36] mb-1">
                  Background
                </label>
                <div className="flex items-center gap-2 min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-2.5">
                  <input
                    id="marquee-bg"
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(form.marqueeBgColor) ? form.marqueeBgColor : '#0F1E36'}
                    onChange={(e) => setForm({ ...form, marqueeBgColor: e.target.value.toUpperCase() })}
                    className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer shrink-0"
                  />
                  <span className="text-[11px] font-mono text-[#0F1E36] tabular-nums">
                    {form.marqueeBgColor}
                  </span>
                </div>
              </div>

              <div className="col-span-1 lg:col-span-2">
                <label htmlFor="marquee-color" className="block text-xs font-medium text-[#0F1E36] mb-1">
                  Text Color
                </label>
                <div className="flex items-center gap-2 min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-2.5">
                  <input
                    id="marquee-color"
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(form.marqueeTextColor) ? form.marqueeTextColor : '#FFFFFF'}
                    onChange={(e) => setForm({ ...form, marqueeTextColor: e.target.value.toUpperCase() })}
                    className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer shrink-0"
                  />
                  <span className="text-[11px] font-mono text-[#0F1E36] tabular-nums">
                    {form.marqueeTextColor}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#0F1E36]/8 space-y-4">
            <h2 className="text-sm font-semibold text-[#0F1E36]">Home Hero Section</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Hero Eyebrow / Kicker</label>
                <input
                  type="text"
                  value={form.heroKicker}
                  onChange={(e) => setForm({ ...form, heroKicker: e.target.value })}
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Primary Button Label</label>
                <input
                  type="text"
                  required
                  value={form.heroPrimaryCta}
                  onChange={(e) => setForm({ ...form, heroPrimaryCta: e.target.value })}
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">Main Hero Headline</label>
              <input
                type="text"
                required
                value={form.heroHeadline}
                onChange={(e) => setForm({ ...form, heroHeadline: e.target.value })}
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">Hero Description</label>
              <textarea
                rows={3}
                value={form.heroSubheadline}
                onChange={(e) => setForm({ ...form, heroSubheadline: e.target.value })}
                className="w-full rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">
                Hero Trust Highlights (one per line)
              </label>
              <textarea
                rows={3}
                value={trustText}
                onChange={(e) => setTrustText(e.target.value)}
                className="w-full rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#0F1E36]/8 space-y-4">
            <h2 className="text-sm font-semibold text-[#0F1E36]">Footer Copy</h2>
            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">Footer Brand Summary</label>
              <textarea
                rows={2}
                value={form.footerTagline}
                onChange={(e) => setForm({ ...form, footerTagline: e.target.value })}
                className="w-full rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">Footer Bottom Note</label>
              <input
                type="text"
                value={form.footerDisclaimer}
                onChange={(e) => setForm({ ...form, footerDisclaimer: e.target.value })}
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
              />
            </div>
          </div>
        </div>
      )}

      {/* SECTION 1B: STOREFRONT POPUP */}
      {section === 'popup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 bg-white border border-[#0F1E36]/8 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#0F1E36]/8">
              <div>
                <h2 className="text-sm font-semibold text-[#0F1E36]">Storefront Popup</h2>
                <p className="text-xs text-[#526071]">
                  Shows as a bottom sheet on mobile and a centered card on desktop. Automatically hidden on Cart and Checkout pages.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F1E36] cursor-pointer select-none min-h-[44px] px-3 rounded-lg bg-[#F8F8F6] border border-[#0F1E36]/10">
                <input
                  type="checkbox"
                  checked={Boolean(form.popupEnabled)}
                  onChange={(e) => setForm({ ...form, popupEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[#C84B17] rounded cursor-pointer"
                />
                <span>{form.popupEnabled ? 'Enabled' : 'Hidden'}</span>
              </label>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="popup-title" className="block text-xs font-medium text-[#0F1E36] mb-1">
                  Popup Headline
                </label>
                <input
                  id="popup-title"
                  type="text"
                  maxLength={120}
                  value={form.popupTitle}
                  onChange={(e) => setForm({ ...form, popupTitle: e.target.value })}
                  placeholder="e.g., New: Love & Relationships Guides"
                  className="w-full min-h-[44px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-[16px] sm:text-sm"
                />
              </div>

              <div>
                <label htmlFor="popup-body" className="block text-xs font-medium text-[#0F1E36] mb-1">
                  Message
                </label>
                <textarea
                  id="popup-body"
                  rows={3}
                  maxLength={500}
                  value={form.popupBody}
                  onChange={(e) => setForm({ ...form, popupBody: e.target.value })}
                  placeholder="Write a short, clear message for your visitors..."
                  className="w-full rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 py-2.5 text-[16px] sm:text-sm"
                />
                <p className="text-[11px] text-[#526071] mt-1 tabular-nums">
                  {form.popupBody.length} / 500 characters
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="popup-image" className="block text-xs font-medium text-[#0F1E36] mb-1">
                    Optional Image URL
                  </label>
                  <input
                    id="popup-image"
                    type="text"
                    maxLength={300}
                    value={form.popupImageUrl}
                    onChange={(e) => setForm({ ...form, popupImageUrl: e.target.value })}
                    placeholder="/assets/... or https://..."
                    className="w-full min-h-[44px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-[16px] sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="popup-coupon" className="block text-xs font-medium text-[#0F1E36] mb-1">
                    Optional Coupon Code
                  </label>
                  <input
                    id="popup-coupon"
                    type="text"
                    maxLength={40}
                    value={form.popupCouponCode}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        popupCouponCode: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                      })
                    }
                    placeholder="Leave blank if no coupon"
                    className="w-full min-h-[44px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-[16px] sm:text-sm uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="popup-cta-text" className="block text-xs font-medium text-[#0F1E36] mb-1">
                    Primary Button Label
                  </label>
                  <input
                    id="popup-cta-text"
                    type="text"
                    maxLength={50}
                    value={form.popupCtaText}
                    onChange={(e) => setForm({ ...form, popupCtaText: e.target.value })}
                    placeholder="Explore Love Books"
                    className="w-full min-h-[44px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-[16px] sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="popup-cta-link" className="block text-xs font-medium text-[#0F1E36] mb-1">
                    Primary Button Link
                  </label>
                  <input
                    id="popup-cta-link"
                    type="text"
                    maxLength={300}
                    value={form.popupCtaLink}
                    onChange={(e) => setForm({ ...form, popupCtaLink: e.target.value })}
                    placeholder="/love, /books, or https://..."
                    className="w-full min-h-[44px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-[16px] sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="popup-dismiss" className="block text-xs font-medium text-[#0F1E36] mb-1">
                    Dismiss Button Text
                  </label>
                  <input
                    id="popup-dismiss"
                    type="text"
                    maxLength={40}
                    value={form.popupDismissText}
                    onChange={(e) => setForm({ ...form, popupDismissText: e.target.value })}
                    placeholder="Maybe later"
                    className="w-full min-h-[44px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-[16px] sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="popup-delay" className="block text-xs font-medium text-[#0F1E36] mb-1">
                    Delay (seconds)
                  </label>
                  <input
                    id="popup-delay"
                    type="number"
                    min={0}
                    max={30}
                    value={form.popupDelaySeconds}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        popupDelaySeconds: Math.max(0, Math.min(30, Math.round(Number(e.target.value) || 0))),
                      })
                    }
                    className="w-full min-h-[44px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-[16px] sm:text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="popup-freq" className="block text-xs font-medium text-[#0F1E36] mb-1">
                    Show Frequency
                  </label>
                  <select
                    id="popup-freq"
                    value={form.popupFrequency}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        popupFrequency: e.target.value as SiteSettings['popupFrequency'],
                      })
                    }
                    className="w-full min-h-[44px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-[16px] sm:text-sm cursor-pointer"
                  >
                    <option value="once_per_session">Once per session</option>
                    <option value="once_per_day">Once per day</option>
                    <option value="always">Every page visit</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                <div>
                  <label htmlFor="popup-bg" className="block text-xs font-medium text-[#0F1E36] mb-1">
                    Card Background
                  </label>
                  <div className="flex items-center gap-2 min-h-[44px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-2.5">
                    <input
                      id="popup-bg"
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(form.popupBgColor) ? form.popupBgColor : '#FFFFFF'}
                      onChange={(e) => setForm({ ...form, popupBgColor: e.target.value.toUpperCase() })}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer shrink-0"
                    />
                    <span className="text-xs font-mono text-[#0F1E36] tabular-nums">{form.popupBgColor}</span>
                  </div>
                </div>

                <div>
                  <label htmlFor="popup-text-color" className="block text-xs font-medium text-[#0F1E36] mb-1">
                    Text Color
                  </label>
                  <div className="flex items-center gap-2 min-h-[44px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-2.5">
                    <input
                      id="popup-text-color"
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(form.popupTextColor) ? form.popupTextColor : '#0F1E36'}
                      onChange={(e) => setForm({ ...form, popupTextColor: e.target.value.toUpperCase() })}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer shrink-0"
                    />
                    <span className="text-xs font-mono text-[#0F1E36] tabular-nums">{form.popupTextColor}</span>
                  </div>
                </div>

                <div>
                  <label htmlFor="popup-accent" className="block text-xs font-medium text-[#0F1E36] mb-1">
                    Button Color
                  </label>
                  <div className="flex items-center gap-2 min-h-[44px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-2.5">
                    <input
                      id="popup-accent"
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(form.popupAccentColor) ? form.popupAccentColor : '#C84B17'}
                      onChange={(e) => setForm({ ...form, popupAccentColor: e.target.value.toUpperCase() })}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer shrink-0"
                    />
                    <span className="text-xs font-mono text-[#0F1E36] tabular-nums">{form.popupAccentColor}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 lg:sticky lg:top-6 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#0F1E36]">Live Preview</p>
              <span className="text-[11px] text-[#526071]">
                {form.popupEnabled ? 'Active on storefront' : 'Currently hidden'}
              </span>
            </div>
            <StorefrontPopup settings={form} preview />
            <p className="text-[11px] text-[#526071] leading-relaxed">
              Tip: If you add a coupon code, make sure you also create an active matching coupon in the <strong>Coupons</strong> tab. Visitors can tap Copy to save it for checkout.
            </p>
          </div>
        </div>
      )}

      {/* SECTION 2: CATALOG, COMBO & PRINCIPLES */}
      {section === 'catalog' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#0F1E36]">Books Catalog Page Headings</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Catalog Eyebrow</label>
                <input
                  type="text"
                  value={form.catalogKicker}
                  onChange={(e) => setForm({ ...form, catalogKicker: e.target.value })}
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Catalog Heading</label>
                <input
                  type="text"
                  value={form.catalogHeading}
                  onChange={(e) => setForm({ ...form, catalogHeading: e.target.value })}
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">Catalog Subtitle</label>
              <textarea
                rows={2}
                value={form.catalogSubtitle}
                onChange={(e) => setForm({ ...form, catalogSubtitle: e.target.value })}
                className="w-full rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#0F1E36]">Why Choose WE10X? Items</h2>
              {form.principles.length < 6 && (
                <button
                  type="button"
                  onClick={addPrinciple}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0F1E36]/15 text-xs font-medium text-[#0F1E36] hover:bg-[#F1F2EE] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Principle
                </button>
              )}
            </div>

            <div className="space-y-4">
              {form.principles.map((p, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-[#F8F8F6] border border-[#0F1E36]/8 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#C84B17]">0{idx + 1}.</span>
                    <button
                      type="button"
                      onClick={() => removePrinciple(idx)}
                      className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Principle title"
                    value={p.title}
                    onChange={(e) => updatePrinciple(idx, 'title', e.target.value)}
                    className="w-full min-h-[40px] rounded-lg border border-[#0F1E36]/15 bg-white px-3 text-sm"
                  />
                  <textarea
                    rows={2}
                    placeholder="Short description"
                    value={p.description}
                    onChange={(e) => updatePrinciple(idx, 'description', e.target.value)}
                    className="w-full rounded-lg border border-[#0F1E36]/15 bg-white px-3 py-2 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: FAQ MANAGER */}
      {section === 'faq' && (
        <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">FAQ Page Heading</label>
              <input
                type="text"
                value={form.faqHeading}
                onChange={(e) => setForm({ ...form, faqHeading: e.target.value })}
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">FAQ Subtitle</label>
              <input
                type="text"
                value={form.faqSubtitle}
                onChange={(e) => setForm({ ...form, faqSubtitle: e.target.value })}
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#0F1E36]/8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-[#0F1E36]">Questions &amp; Answers</h2>
              <button
                type="button"
                onClick={addFaq}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F1E36] text-white text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add FAQ
              </button>
            </div>

            <div className="space-y-4">
              {form.faqs.map((faq, idx) => (
                <div
                  key={faq.id || idx}
                  className="p-4 rounded-xl bg-[#F8F8F6] border border-[#0F1E36]/8 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#526071]">Question #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => removeFaq(idx)}
                      className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Enter question..."
                    value={faq.question}
                    onChange={(e) => updateFaq(idx, 'question', e.target.value)}
                    className="w-full min-h-[40px] rounded-lg border border-[#0F1E36]/15 bg-white px-3 text-sm font-medium"
                  />
                  <textarea
                    rows={3}
                    placeholder="Enter clear answer..."
                    value={faq.answer}
                    onChange={(e) => updateFaq(idx, 'answer', e.target.value)}
                    className="w-full rounded-lg border border-[#0F1E36]/15 bg-white px-3 py-2 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: POLICY PAGES */}
      {section === 'policies' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-3">
            <h2 className="text-sm font-semibold text-[#0F1E36]">Terms Page (/terms)</h2>
            <input
              type="text"
              value={form.termsTitle}
              onChange={(e) => setForm({ ...form, termsTitle: e.target.value })}
              className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm font-medium"
            />
            <textarea
              rows={6}
              value={form.termsContent}
              onChange={(e) => setForm({ ...form, termsContent: e.target.value })}
              className="w-full rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 py-2 text-sm"
            />
          </div>

          <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-3">
            <h2 className="text-sm font-semibold text-[#0F1E36]">Privacy Policy Page (/privacy)</h2>
            <input
              type="text"
              value={form.privacyTitle}
              onChange={(e) => setForm({ ...form, privacyTitle: e.target.value })}
              className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm font-medium"
            />
            <textarea
              rows={6}
              value={form.privacyContent}
              onChange={(e) => setForm({ ...form, privacyContent: e.target.value })}
              className="w-full rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 py-2 text-sm"
            />
          </div>
        </div>
      )}

      {/* SECTION 5: SEO & META TAGS */}
      {section === 'seo' && (
        <div className="space-y-5">
          {/* Live Google Search Snippet Preview & Technical SEO Links */}
          <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-[#0F1E36]">Search Preview (Home Page)</h2>
                <p className="text-xs text-[#526071]">
                  Keep Meta Titles between 30–60 characters and Meta Descriptions between 120–160 characters.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-medium">
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#C84B17] hover:underline"
                >
                  Open sitemap.xml
                </a>
                <span className="text-[#526071]">&middot;</span>
                <a
                  href="/robots.txt"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#C84B17] hover:underline"
                >
                  Open robots.txt
                </a>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F8F6] border border-[#0F1E36]/8 max-w-[640px]">
              <p className="text-xs text-[#156F44] truncate mb-0.5">
                {typeof window !== 'undefined' ? window.location.origin : 'https://we10x.tech'}/
              </p>
              <p className="text-[17px] font-medium text-[#1A0DAB] leading-snug mb-1">
                {form.seoHomeTitle || 'WE10X Digital Bookstore'}
              </p>
              <p className="text-[13px] text-[#526071] leading-relaxed">
                {form.seoHomeDescription || 'Add a meta description for search engine snippets.'}
              </p>
            </div>
          </div>

          {/* Global Keywords & Default Social Share Image */}
          <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">
                Global SEO Keywords (comma separated)
              </label>
              <input
                type="text"
                value={form.seoKeywords}
                onChange={(e) => setForm({ ...form, seoKeywords: e.target.value })}
                placeholder="AI e-books India, Excel AI PDF, career guides"
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">
                Default OpenGraph / Social Share Image URL
              </label>
              <input
                type="text"
                value={form.seoDefaultOgImage}
                onChange={(e) => setForm({ ...form, seoDefaultOgImage: e.target.value })}
                placeholder="/api/covers/cover_excel_ai.svg"
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
              />
            </div>
          </div>

          {/* Per-Page Meta Titles & Meta Descriptions */}
          {(
            [
              {
                label: 'Home Page (/)',
                titleKey: 'seoHomeTitle',
                descKey: 'seoHomeDescription',
              },
              {
                label: 'All Books Catalog (/books)',
                titleKey: 'seoBooksTitle',
                descKey: 'seoBooksDescription',
              },
              {
                label: 'FAQ & Support Page (/faq)',
                titleKey: 'seoFaqTitle',
                descKey: 'seoFaqDescription',
              },
              {
                label: 'Terms and Conditions Page (/terms)',
                titleKey: 'seoTermsTitle',
                descKey: 'seoTermsDescription',
              },
              {
                label: 'Privacy Policy Page (/privacy)',
                titleKey: 'seoPrivacyTitle',
                descKey: 'seoPrivacyDescription',
              },
            ] as const
          ).map((page) => {
            const titleVal = form[page.titleKey] || '';
            const descVal = form[page.descKey] || '';
            return (
              <div
                key={page.titleKey}
                className="bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-3"
              >
                <h3 className="text-sm font-semibold text-[#0F1E36]">{page.label}</h3>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-[#0F1E36]">Meta Title</label>
                    <span
                      className={`text-[11px] tabular-nums ${
                        titleVal.length > 65 ? 'text-amber-700 font-medium' : 'text-[#526071]'
                      }`}
                    >
                      {titleVal.length} / 60 chars
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={120}
                    value={titleVal}
                    onChange={(e) => setForm({ ...form, [page.titleKey]: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-[#0F1E36]">Meta Description</label>
                    <span
                      className={`text-[11px] tabular-nums ${
                        descVal.length > 165 ? 'text-amber-700 font-medium' : 'text-[#526071]'
                      }`}
                    >
                      {descVal.length} / 160 chars
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={320}
                    value={descVal}
                    onChange={(e) => setForm({ ...form, [page.descKey]: e.target.value })}
                    className="w-full rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            );
          })}
          <p className="text-xs text-[#526071]">
            Tip: You can also set a custom Meta Title and Meta Description for each individual e-book inside the <strong>Books</strong> tab by clicking <strong>Edit</strong> on any title.
          </p>
        </div>
      )}
    </form>
  );
}
