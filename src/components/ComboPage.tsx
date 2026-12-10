import { useEffect, useMemo } from 'react';
import { ArrowLeft, ArrowRight, Check, Download, FileText, ShieldCheck } from 'lucide-react';
import { trackMetaEvent } from '../lib/metaPixel.ts';
import type { Book, PurchasedBook, SiteSettings } from '../types.ts';
import { BookCover } from './BookCover.tsx';
import { DiscountBadge } from './DiscountBadge.tsx';

interface ComboPageProps {
  books: Book[];
  loadingBooks: boolean;
  settings: SiteSettings;
  ownedByBookId: Record<number, PurchasedBook>;
  onSelectBook: (slug: string) => void;
  onBuyBook: (slug: string) => void;
  onDownloadOwned: (orderRef: string) => void;
  onBrowseAll: () => void;
  onGoFaq: () => void;
}

export function ComboPage({
  books,
  loadingBooks,
  settings,
  ownedByBookId,
  onSelectBook,
  onBuyBook,
  onDownloadOwned,
  onBrowseAll,
  onGoFaq,
}: ComboPageProps) {
  const comboBook = useMemo(() => books.find((b) => Boolean(b.is_combo)) || null, [books]);
  const individualBooks = useMemo(
    () => books.filter((b) => !b.is_combo).slice(0, 5),
    [books]
  );

  useEffect(() => {
    if (!comboBook) return;
    trackMetaEvent({
      eventName: 'ViewContent',
      value: comboBook.discounted_price,
      currency: 'INR',
      contentIds: [String(comboBook.id)],
      contentName: comboBook.title,
      numItems: 1,
    });
  }, [comboBook?.id]);

  if (loadingBooks) {
    return (
      <div className="max-w-[1120px] mx-auto px-5 sm:px-6 py-14">
        <div className="h-96 bg-white border border-[#0F1E36]/8 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!comboBook) {
    return (
      <div className="max-w-[1120px] mx-auto px-5 sm:px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-medium text-[#0F1E36] mb-3">
          Combo bundle currently unavailable
        </h1>
        <p className="text-sm text-[#526071] mb-6">
          Browse our individual digital editions in the catalog.
        </p>
        <button
          type="button"
          onClick={onBrowseAll}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F1E36] text-white text-sm font-medium cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Browse All E-Books
        </button>
      </div>
    );
  }

  const comboOwned = ownedByBookId[comboBook.id];
  const savings =
    comboBook.original_price > comboBook.discounted_price
      ? comboBook.original_price - comboBook.discounted_price
      : 0;
  const highlights = (comboBook.highlights || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="max-w-[1120px] mx-auto px-5 sm:px-6 py-12 md:py-16">
      <button
        type="button"
        onClick={onBrowseAll}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#526071] hover:text-[#0F1E36] transition-colors mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>All E-Books</span>
      </button>

      {/* Main Combo Spotlight */}
      <section className="bg-white border border-[#0F1E36]/8 rounded-2xl p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center mb-14">
        <div className="lg:col-span-4 max-w-[300px] w-full mx-auto lg:mx-0">
          <BookCover
            src={comboBook.cover_path}
            title={comboBook.title}
            category={comboBook.category}
            priority
          />
        </div>

        <div className="lg:col-span-8">
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#526071] mb-3 tabular-nums">
            <span className="font-semibold text-[#C84B17]">{settings.comboKicker}</span>
            <span aria-hidden="true">&middot;</span>
            <span>{comboBook.page_count} pages</span>
            <span aria-hidden="true">&middot;</span>
            <span>Instant PDF</span>
          </div>

          <h1 className="font-display text-[2rem] sm:text-[2.55rem] font-medium text-[#0F1E36] leading-[1.14] text-balance mb-3">
            {comboBook.title}
          </h1>

          <p className="text-[16px] text-[#526071] leading-relaxed mb-4">
            {comboBook.subtitle || settings.comboSubtitle}
          </p>

          <p className="text-[15px] text-[#0F1E36]/85 leading-[1.75] whitespace-pre-line mb-6 max-w-[620px]">
            {comboBook.description}
          </p>

          {highlights.length > 0 && (
            <ul className="space-y-2 mb-7">
              {highlights.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-[14px] text-[#0F1E36]">
                  <Check className="w-4 h-4 text-[#C84B17] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="pt-6 border-t border-[#0F1E36]/8 flex flex-wrap items-center justify-between gap-5">
            <div className="tabular-nums">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[32px] font-semibold text-[#0F1E36]">
                  ₹{comboBook.discounted_price}
                </span>
                {comboBook.original_price > comboBook.discounted_price && (
                  <span className="text-[16px] text-[#526071] line-through">
                    ₹{comboBook.original_price}
                  </span>
                )}
                <DiscountBadge
                  originalPrice={comboBook.original_price}
                  discountedPrice={comboBook.discounted_price}
                  variant="accent"
                />
              </div>
              {savings > 0 && (
                <p className="text-[13px] text-[#526071] mt-0.5">
                  Save ₹{savings} compared to individual pricing &middot; One-time payment
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {comboOwned ? (
                <button
                  type="button"
                  onClick={() => onDownloadOwned(comboOwned.order_ref)}
                  className="inline-flex items-center gap-2 px-6 py-3 min-h-[46px] rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] text-white text-[14.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Download Combo PDF</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onBuyBook(comboBook.slug)}
                  className="inline-flex items-center justify-center px-6 py-3 min-h-[46px] rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] text-white text-[14.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  Get 5-Book Combo — ₹{comboBook.discounted_price}
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectBook(comboBook.slug)}
                className="px-4 py-3 min-h-[46px] rounded-lg border border-[#0F1E36]/15 text-[14px] font-medium text-[#0F1E36] hover:bg-[#F8F8F6] transition-colors whitespace-nowrap cursor-pointer"
              >
                Reviews &amp; Details
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px] text-[#526071] mt-6">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#C84B17] shrink-0" aria-hidden="true" />
              <span>Instant private PDF download in My Library</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C84B17] shrink-0" aria-hidden="true" />
              <span>Re-download anytime across phone &amp; laptop</span>
            </div>
          </div>
        </div>
      </section>

      {/* Included Editions Overview */}
      {individualBooks.length > 0 && (
        <section className="mb-14">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
            <div>
              <p className="text-[13px] font-medium text-[#526071] mb-1.5">Inside the collection</p>
              <h2 className="font-display text-[1.65rem] md:text-[2rem] font-medium text-[#0F1E36]">
                Five practical guides included
              </h2>
            </div>
            <button
              type="button"
              onClick={onBrowseAll}
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0F1E36] hover:text-[#C84B17] transition-colors cursor-pointer"
            >
              <span>Browse individual editions</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {individualBooks.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectBook(item.slug)}
                className="group text-left bg-white border border-[#0F1E36]/8 rounded-xl p-4 flex flex-col justify-between hover:border-[#0F1E36]/20 transition-all cursor-pointer"
              >
                <div>
                  <div className="mb-3">
                    <BookCover src={item.cover_path} title={item.title} category={item.category} />
                  </div>
                  <p className="text-[11.5px] font-semibold text-[#C84B17] mb-1 tabular-nums">
                    Edition 0{idx + 1}
                  </p>
                  <h3 className="text-[14px] font-semibold text-[#0F1E36] leading-snug group-hover:text-[#C84B17] transition-colors mb-1.5">
                    {item.title}
                  </h3>
                </div>
                <p className="text-[12px] text-[#526071] tabular-nums">
                  {item.page_count} pages &middot; Worth ₹{item.discounted_price}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Calm Support Link */}
      <div className="bg-[#F1F2EE] border border-[#0F1E36]/8 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[16px] font-semibold text-[#0F1E36] mb-1">
            Have a question before ordering the combo?
          </h2>
          <p className="text-[14px] text-[#526071]">
            Read answers about PDF formats, lifetime downloads, and payment verification.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoFaq}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white border border-[#0F1E36]/15 text-[14px] font-medium text-[#0F1E36] hover:border-[#0F1E36]/30 whitespace-nowrap cursor-pointer"
        >
          <span>Read FAQ</span>
          <ArrowRight className="w-4 h-4 text-[#526071]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
