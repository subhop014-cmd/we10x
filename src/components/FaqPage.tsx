import { useState } from 'react';
import { ArrowRight, Mail, Plus } from 'lucide-react';
import type { SiteSettings } from '../types.ts';

interface FaqPageProps {
  settings: SiteSettings;
  onBrowseBooks: () => void;
  onOpenPolicy: (policy: 'terms' | 'privacy') => void;
}

export function FaqPage({ settings, onBrowseBooks, onOpenPolicy }: FaqPageProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 py-10 md:py-16">
      <div className="pb-6 md:pb-8 mb-8 md:mb-10 border-b border-[#0F1E36]/10">
        <p className="text-[13px] font-semibold text-[#475569] mb-2">Help &amp; Support</p>
        <h1 className="font-display text-[1.9rem] sm:text-[2.5rem] font-medium text-[#0F1E36] leading-[1.15] text-balance mb-3">
          {settings.faqHeading}
        </h1>
        <p className="text-[15.5px] text-[#475569] leading-relaxed">{settings.faqSubtitle}</p>
      </div>

      {settings.faqs.length === 0 ? (
        <div className="bg-white border border-[#0F1E36]/10 rounded-xl p-10 text-center mb-12">
          <p className="text-sm text-[#475569]">No questions published yet.</p>
        </div>
      ) : (
        <div className="divide-y divide-[#0F1E36]/10 border-y border-[#0F1E36]/10 mb-12 md:mb-14">
          {settings.faqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.id || `${item.question}-${idx}`}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full py-4 sm:py-5 min-h-[52px] text-left flex items-center justify-between gap-4 text-[15.5px] font-medium text-[#0F1E36] hover:text-[#C84B17] transition-colors cursor-pointer"
                >
                  <span>{item.question}</span>
                  <Plus
                    className={`w-4 h-4 text-[#475569] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-45 text-[#C84B17]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="pb-5 text-[14.5px] text-[#475569] leading-[1.7] pr-4 sm:pr-8 whitespace-pre-line">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="bg-[#F8FAFC] border border-[#0F1E36]/10 rounded-2xl p-5 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <h2 className="font-display text-[1.3rem] font-medium text-[#0F1E36] mb-1.5">
            Still need help?
          </h2>
          <p className="text-[14px] text-[#475569] leading-relaxed max-w-md mb-4">
            Write to us with your Order Reference or email address for download help or purchase support.
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#475569]">
            <button
              type="button"
              onClick={() => onOpenPolicy('terms')}
              className="min-h-[40px] inline-flex items-center hover:text-[#0F1E36] underline underline-offset-4 cursor-pointer"
            >
              {settings.termsTitle}
            </button>
            <button
              type="button"
              onClick={() => onOpenPolicy('privacy')}
              className="min-h-[40px] inline-flex items-center hover:text-[#0F1E36] underline underline-offset-4 cursor-pointer"
            >
              {settings.privacyTitle}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 shrink-0 w-full sm:w-auto">
          <a
            href={`mailto:${settings.supportEmail}`}
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-xl bg-[#0F1E36] hover:bg-[#1B3154] text-white text-[14px] font-semibold transition-colors whitespace-nowrap"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>{settings.supportEmail}</span>
          </a>
          <button
            type="button"
            onClick={onBrowseBooks}
            className="inline-flex items-center justify-center gap-1.5 px-5 min-h-[44px] rounded-xl bg-white border border-[#0F1E36]/15 text-[14px] font-semibold text-[#0F1E36] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            <span>Browse All Books</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
