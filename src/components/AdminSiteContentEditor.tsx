import { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { FALLBACK_SITE_SETTINGS } from '../lib/defaultSettings.ts';
import type { SiteSettings } from '../types.ts';

interface AdminSiteContentEditorProps {
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}

type ContentSection = 'home' | 'catalog' | 'faq' | 'policies' | 'seo';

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
            Customize every page—Home, Books Catalog, 5-Book Combo, FAQ, Policies, Support Email, and Footer.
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
      <div className="inline-flex flex-wrap gap-1 p-1 bg-[#F1F2EE] rounded-lg">
        {[
          { id: 'home', label: 'Home, Brand & Footer' },
          { id: 'catalog', label: 'Catalog, Combo & Principles' },
          { id: 'faq', label: `FAQ Page (${form.faqs.length})` },
          { id: 'policies', label: 'Terms, Privacy & Refund' },
          { id: 'seo', label: 'SEO & Meta Tags' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id as ContentSection)}
            className={`px-3.5 py-2 rounded-md text-xs font-medium cursor-pointer ${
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
            <h2 className="text-sm font-semibold text-[#0F1E36]">5-Book Combo Page Headings</h2>
            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">Combo Kicker Label</label>
              <input
                type="text"
                value={form.comboKicker}
                onChange={(e) => setForm({ ...form, comboKicker: e.target.value })}
                className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F1E36] mb-1">Combo Subtitle Fallback</label>
              <textarea
                rows={2}
                value={form.comboSubtitle}
                onChange={(e) => setForm({ ...form, comboSubtitle: e.target.value })}
                className="w-full rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#0F1E36]">Editorial Value Principles</h2>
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

          <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-3">
            <h2 className="text-sm font-semibold text-[#0F1E36]">Refund Policy Page (/refund)</h2>
            <input
              type="text"
              value={form.refundTitle}
              onChange={(e) => setForm({ ...form, refundTitle: e.target.value })}
              className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm font-medium"
            />
            <textarea
              rows={6}
              value={form.refundContent}
              onChange={(e) => setForm({ ...form, refundContent: e.target.value })}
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
                placeholder="/api/covers/cover_combo_5_books.svg"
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
                label: '5-Book Combo Page (/combo)',
                titleKey: 'seoComboTitle',
                descKey: 'seoComboDescription',
              },
              {
                label: 'FAQ & Support Page (/faq)',
                titleKey: 'seoFaqTitle',
                descKey: 'seoFaqDescription',
              },
              {
                label: 'Terms of Use Page (/terms)',
                titleKey: 'seoTermsTitle',
                descKey: 'seoTermsDescription',
              },
              {
                label: 'Privacy Policy Page (/privacy)',
                titleKey: 'seoPrivacyTitle',
                descKey: 'seoPrivacyDescription',
              },
              {
                label: 'Refund Policy Page (/refund)',
                titleKey: 'seoRefundTitle',
                descKey: 'seoRefundDescription',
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
