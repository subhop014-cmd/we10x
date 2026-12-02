import { useMemo, useState } from 'react';
import { ArrowRight, Download, Plus } from 'lucide-react';
import type { Book, PurchasedBook, SiteSettings } from '../types.ts';
import { BookCover } from './BookCover.tsx';
import { HeroBookShowcase } from './HeroBookShowcase.tsx';
import { StarDisplay } from './StarRating.tsx';

interface StorefrontHomeProps {
  books: Book[];
  loadingBooks: boolean;
  settings: SiteSettings;
  ownedByBookId: Record<number, PurchasedBook>;
  onSelectBook: (slug: string) => void;
  onBuyBook: (slug: string) => void;
  onDownloadOwned: (orderRef: string) => void;
  onGoBooks: () => void;
  onGoCombo: () => void;
  onGoFaq: () => void;
}

export function StorefrontHome({
  books,
  loadingBooks,
  settings,
  ownedByBookId,
  onSelectBook,
  onBuyBook,
  onDownloadOwned,
  onGoBooks,
  onGoCombo,
  onGoFaq,
}: StorefrontHomeProps) {
  const [selectedFilter, setSelectedFilter] = useState<string>('All');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const comboBook = useMemo(() => books.find((b) => Boolean(b.is_combo)) || null, [books]);
  const bestSellers = useMemo(() => books.filter((b) => Boolean(b.is_bestseller)), [books]);

  const categories = useMemo(() => {
    const uniqueCats = Array.from(new Set(books.map((b) => b.category)));
    const tabs = ['All'];
    if (bestSellers.length > 0) {
      tabs.push('Best Sellers');
    }
    for (const cat of uniqueCats) {
      if (!tabs.includes(cat)) {
        tabs.push(cat);
      }
    }
    return tabs;
  }, [books, bestSellers.length]);

  const activeFilter = categories.includes(selectedFilter) ? selectedFilter : 'All';

  const filteredBooks = useMemo(() => {
    if (activeFilter === 'All') return books;
    if (activeFilter === 'Best Sellers') return books.filter((b) => Boolean(b.is_bestseller));
    return books.filter((b) => b.category.toLowerCase() === activeFilter.toLowerCase());
  }, [books, activeFilter]);

  const comboOwned = comboBook ? ownedByBookId[comboBook.id] : undefined;
  const comboSavings =
    comboBook && comboBook.original_price > comboBook.discounted_price
      ? comboBook.original_price - comboBook.discounted_price
      : 0;

  const previewFaqs = settings.faqs.slice(0, 4);

  return (
    <div>
      {/* 1. CALM EDITORIAL HERO */}
      <section className="py-12 md:py-20 border-b border-[#0F1E36]/8 overflow-x-clip">
        <div className="max-w-[1120px] mx-auto px-5 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-12 items-center">
          <div className="lg:col-span-7">
            {settings.heroKicker && (
              <p className="text-[13px] font-medium text-[#526071] mb-4">{settings.heroKicker}</p>
            )}
            <h1 className="font-display text-[2.25rem] sm:text-[2.85rem] lg:text-[3.35rem] font-medium leading-[1.12] tracking-[-0.02em] text-[#0F1E36] text-balance mb-5">
              {settings.heroHeadline}
            </h1>
            <p className="text-[16px] text-[#526071] leading-[1.7] max-w-[540px] mb-8">
              {settings.heroSubheadline}
            </p>

            <div className="flex flex-wrap items-center gap-4 mb-8">
              <button
                type="button"
                onClick={onGoBooks}
                className="inline-flex items-center justify-center px-6 py-3 min-h-[46px] rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] text-white text-[14.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {settings.heroPrimaryCta}
              </button>
              {comboBook && (
                <button
                  type="button"
                  onClick={onGoCombo}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[46px] rounded-lg border border-[#0F1E36]/15 bg-white hover:border-[#0F1E36]/30 text-[#0F1E36] text-[14.5px] font-medium transition-colors whitespace-nowrap tabular-nums cursor-pointer"
                >
                  <span>5-Book Combo &middot; ₹{comboBook.discounted_price}</span>
                  <ArrowRight className="w-4 h-4 text-[#526071]" aria-hidden="true" />
                </button>
              )}
            </div>

            {settings.heroTrustItems.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-[#526071]">
                {settings.heroTrustItems.map((item, idx) => (
                  <span key={`${item}-${idx}`} className="inline-flex items-center gap-4">
                    {idx > 0 && <span aria-hidden="true">&middot;</span>}
                    <span>{item}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Interactive 3D Animated Book Showcase */}
          <div className="lg:col-span-5">
            <HeroBookShowcase books={books} onSelectBook={onSelectBook} />
          </div>
        </div>
      </section>

      {/* 2. 5-BOOK COMBO SPOTLIGHT */}
      {comboBook && (
        <section className="py-16 md:py-20" id="combo">
          <div className="max-w-[1120px] mx-auto px-5 sm:px-6">
            <div className="bg-white border border-[#0F1E36]/8 rounded-2xl p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-4 max-w-[280px] w-full mx-auto lg:mx-0">
                <button
                  type="button"
                  onClick={onGoCombo}
                  className="group w-full block cursor-pointer"
                  aria-label={`View ${comboBook.title}`}
                >
                  <BookCover
                    src={comboBook.cover_path}
                    title={comboBook.title}
                    category={comboBook.category}
                  />
                </button>
              </div>

              <div className="lg:col-span-8">
                <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#526071] mb-3 tabular-nums">
                  {Boolean(comboBook.is_bestseller) && (
                    <>
                      <span className="font-semibold text-[#C84B17]">Best Seller</span>
                      <span aria-hidden="true">&middot;</span>
                    </>
                  )}
                  <span>{settings.comboKicker || comboBook.category}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>{comboBook.page_count} pages</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>PDF Edition</span>
                </div>

                <h2 className="font-display text-[1.75rem] sm:text-[2.2rem] font-medium text-[#0F1E36] leading-[1.18] text-balance mb-3">
                  {comboBook.title}
                </h2>

                <p className="text-[15.5px] text-[#526071] leading-relaxed mb-4">
                  {comboBook.subtitle || settings.comboSubtitle}
                </p>

                <p className="text-[14.5px] text-[#0F1E36]/80 leading-[1.7] whitespace-pre-line mb-7 max-w-[600px]">
                  {comboBook.description}
                </p>

                <div className="pt-6 border-t border-[#0F1E36]/8 flex flex-wrap items-center justify-between gap-5">
                  <div className="tabular-nums">
                    <div className="flex items-baseline gap-3">
                      <span className="text-[28px] font-semibold text-[#0F1E36]">
                        ₹{comboBook.discounted_price}
                      </span>
                      {comboBook.original_price > comboBook.discounted_price && (
                        <span className="text-[15px] text-[#526071] line-through">
                          ₹{comboBook.original_price}
                        </span>
                      )}
                    </div>
                    {comboSavings > 0 && (
                      <p className="text-[12.5px] text-[#526071] mt-0.5">
                        Save ₹{comboSavings} compared to individual pricing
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
                      onClick={onGoCombo}
                      className="px-4 py-3 min-h-[46px] text-[14px] font-medium text-[#526071] hover:text-[#0F1E36] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      View Combo Page
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 3. BOOK CATALOG PREVIEW WITH FILTERS */}
      <section className="py-16 md:py-20 bg-white border-y border-[#0F1E36]/8" id="catalog">
        <div className="max-w-[1120px] mx-auto px-5 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-[560px]">
              <p className="text-[13px] font-medium text-[#526071] mb-2">{settings.catalogKicker}</p>
              <h2 className="font-display text-[1.75rem] md:text-[2.2rem] font-medium text-[#0F1E36] leading-tight text-balance">
                {settings.catalogHeading}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                className="inline-flex flex-wrap gap-1 p-1 bg-[#F1F2EE] rounded-lg"
                role="tablist"
                aria-label="Filter e-books"
              >
                {categories.map((cat) => {
                  const active = activeFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedFilter(cat)}
                      className={`px-3.5 py-2 rounded-md text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-[#0F1E36] shadow-xs font-semibold'
                          : 'text-[#526071] hover:text-[#0F1E36]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {loadingBooks ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
              {[1, 2, 3].map((n) => (
                <div key={n} className="bg-[#F8F8F6] rounded-xl p-5 h-[440px] animate-pulse" />
              ))}
            </div>
          ) : filteredBooks.length === 0 ? (
            <div className="bg-[#F8F8F6] border border-[#0F1E36]/8 rounded-xl p-12 text-center">
              <p className="text-[#0F1E36] font-semibold mb-1">No books found in this view</p>
              <p className="text-sm text-[#526071]">Select All to see every published edition.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
                {filteredBooks.map((book) => {
                  const ownedOrder = ownedByBookId[book.id];
                  const reviewCount = Number(book.review_count || 0);
                  const avgRating = Number(book.avg_rating || 0);

                  return (
                    <article
                      key={book.id}
                      className="group bg-[#F8F8F6] border border-[#0F1E36]/8 rounded-xl p-5 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0F1E36]/16"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => onSelectBook(book.slug)}
                          className="w-full text-left block mb-4 cursor-pointer"
                        >
                          <BookCover
                            src={book.cover_path}
                            title={book.title}
                            category={book.category}
                          />
                        </button>

                        <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#526071] mb-2 tabular-nums">
                          {Boolean(book.is_bestseller) && (
                            <>
                              <span className="font-semibold text-[#C84B17]">Best Seller</span>
                              <span aria-hidden="true">&middot;</span>
                            </>
                          )}
                          <span>{book.category}</span>
                          <span aria-hidden="true">&middot;</span>
                          <span>{book.page_count} pages</span>
                        </div>

                        <h3 className="text-[16.5px] font-semibold text-[#0F1E36] leading-snug mb-2">
                          <button
                            type="button"
                            onClick={() => onSelectBook(book.slug)}
                            className="text-left hover:text-[#C84B17] transition-colors cursor-pointer"
                          >
                            {book.title}
                          </button>
                        </h3>

                        <p className="text-[13.5px] text-[#526071] leading-relaxed line-clamp-2 mb-4">
                          {book.subtitle || book.description}
                        </p>
                      </div>

                      <div>
                        <div className="pt-3 border-t border-[#0F1E36]/8 mb-4 flex items-center justify-between text-[12.5px] text-[#526071] tabular-nums">
                          {reviewCount > 0 ? (
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#0F1E36]">
                              <StarDisplay rating={avgRating} size={13} />
                              <span>
                                {avgRating.toFixed(1)} ({reviewCount})
                              </span>
                            </span>
                          ) : (
                            <span>PDF Digital Edition</span>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectBook(book.slug)}
                            className="font-medium text-[#0F1E36] hover:text-[#C84B17] transition-colors cursor-pointer"
                          >
                            Details
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-baseline gap-2 tabular-nums">
                            <span className="text-[19px] font-semibold text-[#0F1E36]">
                              ₹{book.discounted_price}
                            </span>
                            {book.original_price > book.discounted_price && (
                              <span className="text-[13px] text-[#526071] line-through">
                                ₹{book.original_price}
                              </span>
                            )}
                          </div>

                          {ownedOrder ? (
                            <button
                              type="button"
                              onClick={() => onDownloadOwned(ownedOrder.order_ref)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] text-white text-[13.5px] font-medium transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Download</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onBuyBook(book.slug)}
                              className="inline-flex items-center justify-center px-4 py-2 min-h-[40px] rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] text-white text-[13.5px] font-medium transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Buy Now
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="mt-10 text-center">
                <button
                  type="button"
                  onClick={onGoBooks}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] hover:border-[#0F1E36]/30 text-[14px] font-medium text-[#0F1E36] transition-colors cursor-pointer"
                >
                  <span>Open Full Catalog &amp; Search</span>
                  <ArrowRight className="w-4 h-4 text-[#526071]" aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      {/* 4. QUIET PRINCIPLES & FAQ PREVIEW */}
      <section className="py-16 md:py-22" id="faq">
        <div className="max-w-[1120px] mx-auto px-5 sm:px-6">
          {settings.principles.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-16 mb-16 border-b border-[#0F1E36]/8">
              {settings.principles.map((item, idx) => (
                <div key={`${item.title}-${idx}`}>
                  <p className="text-[12.5px] font-semibold text-[#C84B17] mb-2 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}.
                  </p>
                  <h3 className="text-[16px] font-semibold text-[#0F1E36] mb-2">{item.title}</h3>
                  <p className="text-[14px] text-[#526071] leading-relaxed">{item.description}</p>
                </div>
              ))}
            </div>
          )}

          {previewFaqs.length > 0 && (
            <div className="max-w-[760px] mx-auto">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                <div>
                  <p className="text-[13px] font-medium text-[#526071] mb-2">Common Questions</p>
                  <h2 className="font-display text-[1.65rem] md:text-[2rem] font-medium text-[#0F1E36]">
                    {settings.faqHeading}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onGoFaq}
                  className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0F1E36] hover:text-[#C84B17] transition-colors cursor-pointer"
                >
                  <span>All FAQs &amp; Support</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="divide-y divide-[#0F1E36]/10 border-y border-[#0F1E36]/10">
                {previewFaqs.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.id || `${item.question}-${idx}`}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="w-full py-5 text-left flex items-center justify-between gap-4 text-[15px] font-medium text-[#0F1E36] hover:text-[#C84B17] transition-colors cursor-pointer"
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
                        <div className="pb-5 text-[14.5px] text-[#526071] leading-relaxed pr-8 whitespace-pre-line">
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
