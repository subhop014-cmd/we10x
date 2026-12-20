import { ArrowLeft, Mail } from 'lucide-react';
import type { SiteSettings } from '../types.ts';

interface PolicyPageProps {
  kind: 'terms' | 'privacy';
  settings: SiteSettings;
  onBackHome: () => void;
  onSwitchPolicy: (kind: 'terms' | 'privacy') => void;
}

export function PolicyPage({ kind, settings, onBackHome, onSwitchPolicy }: PolicyPageProps) {
  const title = kind === 'terms' ? settings.termsTitle : settings.privacyTitle;
  const content = kind === 'terms' ? settings.termsContent : settings.privacyContent;

  const paragraphs = content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-8 md:py-16">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex items-center gap-2 min-h-[44px] text-sm font-medium text-[#475569] hover:text-[#0F1E36] transition-colors mb-5 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Home</span>
      </button>

      <div className="flex flex-wrap items-center gap-2 mb-6">
        {(['terms', 'privacy'] as const).map((item) => {
          const label = item === 'terms' ? settings.termsTitle : settings.privacyTitle;
          const active = item === kind;
          return (
            <button
              key={item}
              type="button"
              onClick={() => onSwitchPolicy(item)}
              className={`px-4 min-h-[44px] rounded-xl text-[13px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0F1E36] text-white'
                  : 'bg-[#F8FAFC] border border-[#0F1E36]/12 text-[#475569] hover:text-[#0F1E36]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <article className="bg-white border border-[#0F1E36]/10 rounded-2xl p-5 sm:p-10">
        <p className="text-[12.5px] font-semibold text-[#475569] mb-2">{settings.brandName} Policy</p>
        <h1 className="font-display text-[1.75rem] sm:text-[2.4rem] font-medium text-[#0F1E36] leading-tight mb-6">
          {title}
        </h1>

        <div className="space-y-4 text-[15px] text-[#0F1E36]/85 leading-[1.75]">
          {paragraphs.length > 0 ? (
            paragraphs.map((paragraph, idx) => (
              <p key={idx} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))
          ) : (
            <p className="text-[#475569]">Policy details are available upon request.</p>
          )}
        </div>

        <div className="mt-8 pt-6 border-t border-[#0F1E36]/10 flex flex-wrap items-center justify-between gap-3 text-[13.5px] text-[#475569]">
          <span>Questions about this policy?</span>
          <a
            href={`mailto:${settings.supportEmail}`}
            className="inline-flex items-center gap-2 min-h-[44px] font-semibold text-[#0F1E36] hover:text-[#C84B17] transition-colors"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>{settings.supportEmail}</span>
          </a>
        </div>
      </article>
    </div>
  );
}
