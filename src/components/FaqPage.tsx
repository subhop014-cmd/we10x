import { useState } from 'react';
import { ArrowRight, Mail, Plus } from 'lucide-react';
import type { SiteSettings } from '../types.ts';

interface FaqPageProps {
  settings: SiteSettings;
  onBrowseBooks: () => void;
  onOpenPolicy: (policy: 'terms' | 'privacy' | 'refund') => void;
}

export function FaqPage({ settings, onBrowseBooks, onOpenPolicy }: FaqPageProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="max-w-[820px] mx-auto px-5 sm:px-6 py-12 md:py-16">
      <div className="pb-8 mb-10 border-b border-[#0F1E36]/8">
        <p className="text-[13px] font-medium text-[#526071] mb-2">Help &amp; Support</p>
        <h1 className="font-display text-[2rem] sm:text-[2.5rem] font-medium text-[#0F1E36] leading-[1.15] text-balance mb-3">
          {settings.faqHeading}
        </h1>
        <p className="text-[15.5px] text-[#526071] leading-relaxed">{settings.faqSubtitle}</p>
      </div>

      {settings.faqs.length === 0 ? (
        <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-10 text-center mb-12">
          <p className="text-sm text-[#526071]">No questions published yet.</p>
        </div>
      ) : (
        <div className="divide-y divide-[#0F1E36]/10 border-y border-[#0F1E36]/10 mb-14">
          {settings.faqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.id || `${item.question}-${idx}`}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full py-5 text-left flex items-center justify-between gap-4 text-[15.5px] font-medium text-[#0F1E36] hover:text-[#C84B17] transition-colors cursor-pointer"
                >
                  <span>{item.question}</span>
                  <Plus
                    className={`w-4 h-4 text-[#526071] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-45 text-[#C84B17]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="pb-5 text-[14.5px] text-[#526071] leading-[1.75] pr-8 whitespace-pre-line">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Support & Policy Links */}
      <div className="bg-white border border-[#0F1E36]/8 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <h2 className="font-display text-[1.35rem] font-medium text-[#0F1E36] mb-1.5">
            Still need assistance?
          </h2>
          <p className="text-[14px] text-[#526071] leading-relaxed max-w-md mb-4">
            Write to us with your Order Reference for download help, billing receipts, or edition questions.
          </p>
          <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#526071]">
            <button
              type="button"
              onClick={() => onOpenPolicy('refund')}
              className="hover:text-[#0F1E36] underline underline-offset-4 cursor-pointer"
            >
              {settings.refundTitle}
            </button>
            <button
              type="button"
              onClick={() => onOpenPolicy('terms')}
              className="hover:text-[#0F1E36] underline underline-offset-4 cursor-pointer"
            >
              {settings.termsTitle}
            </button>
            <button
              type="button"
              onClick={() => onOpenPolicy('privacy')}
              className="hover:text-[#0F1E36] underline underline-offset-4 cursor-pointer"
            >
              {settings.privacyTitle}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 shrink-0">
          <a
            href={`mailto:${settings.supportEmail}`}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] text-white text-[14px] font-medium transition-colors whitespace-nowrap"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>{settings.supportEmail}</span>
          </a>
          <button
            type="button"
            onClick={onBrowseBooks}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg border border-[#0F1E36]/15 text-[13.5px] font-medium text-[#0F1E36] hover:bg-[#F8F8F6] transition-colors cursor-pointer"
          >
            <span>Browse E-Books</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
