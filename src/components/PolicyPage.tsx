import { ArrowLeft, Mail } from 'lucide-react';
import type { SiteSettings } from '../types.ts';

interface PolicyPageProps {
  kind: 'terms' | 'privacy' | 'refund';
  settings: SiteSettings;
  onBackHome: () => void;
  onSwitchPolicy: (kind: 'terms' | 'privacy' | 'refund') => void;
}

export function PolicyPage({ kind, settings, onBackHome, onSwitchPolicy }: PolicyPageProps) {
  const title =
    kind === 'terms'
      ? settings.termsTitle
      : kind === 'privacy'
      ? settings.privacyTitle
      : settings.refundTitle;

  const content =
    kind === 'terms'
      ? settings.termsContent
      : kind === 'privacy'
      ? settings.privacyContent
      : settings.refundContent;

  const paragraphs = content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="max-w-[760px] mx-auto px-5 sm:px-6 py-12 md:py-16">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#526071] hover:text-[#0F1E36] transition-colors mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Home</span>
      </button>

      <div className="flex flex-wrap items-center gap-2 mb-8">
        {(['terms', 'privacy', 'refund'] as const).map((item) => {
          const label =
            item === 'terms'
              ? settings.termsTitle
              : item === 'privacy'
              ? settings.privacyTitle
              : settings.refundTitle;
          const active = item === kind;
          return (
            <button
              key={item}
              type="button"
              onClick={() => onSwitchPolicy(item)}
              className={`px-3.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0F1E36] text-white'
                  : 'bg-white border border-[#0F1E36]/12 text-[#526071] hover:text-[#0F1E36]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <article className="bg-white border border-[#0F1E36]/8 rounded-2xl p-7 sm:p-10">
        <p className="text-[12.5px] font-medium text-[#526071] mb-2">{settings.brandName} Policy</p>
        <h1 className="font-display text-[1.9rem] sm:text-[2.4rem] font-medium text-[#0F1E36] leading-tight mb-6">
          {title}
        </h1>

        <div className="space-y-4 text-[15px] text-[#0F1E36]/85 leading-[1.8]">
          {paragraphs.length > 0 ? (
            paragraphs.map((paragraph, idx) => (
              <p key={idx} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))
          ) : (
            <p className="text-[#526071]">Policy details are available upon request.</p>
          )}
        </div>

        <div className="mt-8 pt-6 border-t border-[#0F1E36]/8 flex flex-wrap items-center justify-between gap-3 text-[13.5px] text-[#526071]">
          <span>Questions about this policy?</span>
          <a
            href={`mailto:${settings.supportEmail}`}
            className="inline-flex items-center gap-2 font-medium text-[#0F1E36] hover:text-[#C84B17] transition-colors"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>{settings.supportEmail}</span>
          </a>
        </div>
      </article>
    </div>
  );
}
