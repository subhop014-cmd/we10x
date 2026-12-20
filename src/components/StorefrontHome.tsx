import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Check, CheckCircle2, Download, Heart, IndianRupee, Mail, Plus, ShoppingCart, Smartphone, Zap } from 'lucide-react';
import { isAiBook } from '../lib/collections.ts';
import { trackBookClick } from '../lib/tracking.ts';
import type { Book, PurchasedBook, Review, SiteSettings } from '../types.ts';
import { BookCover } from './BookCover.tsx';
import { HeroBookShowcase } from './HeroBookShowcase.tsx';
import { StarDisplay } from './StarRating.tsx';
import { TrackedBookArticle } from './TrackedBookArticle.tsx';

interface StorefrontHomeProps {
  books: Book[];
  reviews: Review[];
  loadingBooks: boolean;
  settings: SiteSettings;
  ownedByBookId: Record<number, PurchasedBook>;
  cartBookIds: number[];
  onSelectBook: (slug: string) => void;
  onBuyBook: (slug: string) => void;
  onAddToCart: (bookId: number) => void;
  onOpenCart: () => void;
  onDownloadOwned: (orderRef: string) => void;
  onGoBooks: () => void;
  onGoLoveBooks: () => void;
}

const PRINCIPLE_ICONS = [BookOpen, IndianRupee, Zap, Smartphone];

export function StorefrontHome({
  books,
  reviews,
  loadingBooks,
  settings,
  ownedByBookId,
  cartBookIds,
  onSelectBook,
  onBuyBook,
  onAddToCart,
  onOpenCart,
  onDownloadOwned,
  onGoBooks,
  onGoLoveBooks,
}: StorefrontHomeProps) {
  const individualBooks = useMemo(
    () => books.filter((b) => !b.is_combo && isAiBook(b)),
    [books]
  );

  const aiBookIds = useMemo(() => new Set(individualBooks.map((b) => b.id)), [individualBooks]);
  const aiReviews = useMemo(
    () => reviews.filter((r) => aiBookIds.has(r.book_id)),
    [reviews, aiBookIds]
  );

  const popularBooks = useMemo(() => {
    const marked = individualBooks.filter((b) => Boolean(b.is_bestseller));
    return marked.length > 0 ? marked : individualBooks.slice(0, 3);
  }, [individualBooks]);

  const [showAllReviews, setShowAllReviews] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const visibleReviews = useMemo(
    () => (showAllReviews ? aiReviews : aiReviews.slice(0, 3)),
    [aiReviews, showAllReviews]
  );

  function scrollToExploreBooks() {
    const target = document.getElementById('explore-books');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      onGoBooks();
    }
  }

  return (
    <div className="overflow-x-clip">
      {/* ====================================================================
          SECTION 2: MAIN BANNER (Mobile-First, Clear Value & Primary Button)
         ==================================================================== */}
      <section className="pt-7 pb-9 sm:py-16 lg:py-20 bg-white border-b border-[#0F1E36]/8">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 min-w-0">
            <h1 className="font-display text-[1.95rem] sm:text-[2.75rem] lg:text-[3.2rem] font-medium leading-[1.12] tracking-[-0.015em] text-[#0F1E36] text-balance mb-3.5 sm:mb-4">
              {settings.heroHeadline || 'Learn More. Grow Faster. Achieve More.'}
            </h1>

            <p className="text-[15.5px] sm:text-[18px] text-[#475569] leading-[1.6] max-w-[540px] mb-6 sm:mb-7">
              {settings.heroSubheadline ||
                'Discover easy-to-read digital books that help you learn new skills, grow your knowledge, and build your future.'}
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={scrollToExploreBooks}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 min-h-[52px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] active:scale-[0.99] text-white text-[16px] font-semibold transition-all whitespace-nowrap cursor-pointer"
              >
                <span>{settings.heroPrimaryCta || 'Explore Books'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onGoBooks}
                className="w-full sm:w-auto inline-flex items-center justify-center px-6 min-h-[48px] sm:min-h-[52px] rounded-xl border border-[#0F1E36]/15 bg-[#F8FAFC] hover:bg-[#F1F5F9] active:scale-[0.99] text-[#0F1E36] text-[15px] font-semibold transition-all whitespace-nowrap cursor-pointer"
              >
                View All Books
              </button>
            </div>
          </div>

          <div className="hidden lg:block lg:col-span-5 min-w-0">
            <HeroBookShowcase books={individualBooks} onSelectBook={onSelectBook} />
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 3: EXPLORE OUR BOOKS (Cover, Title, Price, Real Rating, Buy)
         ==================================================================== */}
      <section className="py-12 sm:py-16 bg-[#F8FAFC]" id="explore-books">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-7 sm:mb-9">
            <div>
              <h2 className="font-display text-[1.6rem] sm:text-[2.15rem] font-medium text-[#0F1E36] leading-tight">
                Explore Our Books
              </h2>
              <p className="text-[15px] text-[#475569] mt-1.5">
                Pick any practical guide and download your PDF right after checkout.
              </p>
            </div>

            <button
              type="button"
              onClick={onGoBooks}
              className="inline-flex items-center gap-1.5 min-h-[44px] text-[14.5px] font-semibold text-[#0F1E36] hover:text-[#C84B17] transition-colors cursor-pointer"
            >
              <span>All Books</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {loadingBooks ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-[240px] sm:h-[380px] rounded-2xl bg-white border border-[#0F1E36]/8 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {individualBooks.map((book) => {
                const ownedOrder = ownedByBookId[book.id];
                const inCart = cartBookIds.includes(book.id);
                const reviewCount = Number(book.review_count || 0);
                const avgRating = Number(book.avg_rating || 0);

                return (
                  <TrackedBookArticle
                    key={book.id}
                    bookId={book.id}
                    source="home"
                    className="bg-white border border-[#0F1E36]/10 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex sm:flex-col items-start gap-4 sm:gap-0">
                      <button
                        type="button"
                        onClick={() => {
                          trackBookClick(book.id, 'home');
                          onSelectBook(book.slug);
                        }}
                        className="w-[96px] sm:w-full shrink-0 block sm:mb-4 cursor-pointer"
                        aria-label={`View details for ${book.title}`}
                      >
                        <BookCover src={book.cover_path} title={book.title} category={book.category} />
                      </button>

                      <div className="min-w-0 flex-1 w-full">
                        <p className="text-[12px] text-[#64748B] tabular-nums mb-1">
                          {book.category} &middot; {book.page_count} pages
                        </p>
                        <h3 className="text-[16.5px] font-semibold text-[#0F1E36] leading-snug mb-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              trackBookClick(book.id, 'home');
                              onSelectBook(book.slug);
                            }}
                            className="text-left hover:text-[#C84B17] transition-colors cursor-pointer"
                          >
                            {book.title}
                          </button>
                        </h3>
                        <p className="text-[13.5px] text-[#475569] leading-snug line-clamp-2 mb-2.5">
                          {book.subtitle || book.description}
                        </p>

                        {reviewCount > 0 && avgRating > 0 && (
                          <div className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#0F1E36] tabular-nums">
                            <StarDisplay rating={avgRating} size={13} />
                            <span>
                              {avgRating.toFixed(1)} ({reviewCount})
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-3.5 border-t border-[#0F1E36]/8 space-y-3 tabular-nums">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="text-[22px] font-bold text-[#0F1E36]">
                            ₹{book.discounted_price}
                          </span>
                          {book.original_price > book.discounted_price && (
                            <span className="text-[13px] text-[#64748B] line-through">
                              ₹{book.original_price}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            trackBookClick(book.id, 'home');
                            onSelectBook(book.slug);
                          }}
                          className="sm:hidden inline-flex items-center min-h-[44px] px-1 text-[13.5px] font-medium text-[#475569] underline underline-offset-4 cursor-pointer"
                        >
                          View Book
                        </button>
                      </div>

                      {ownedOrder ? (
                        <button
                          type="button"
                          onClick={() => onDownloadOwned(ownedOrder.order_ref)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-5 min-h-[48px] sm:min-h-[44px] rounded-xl bg-[#0F1E36] hover:bg-[#1B3154] active:scale-[0.99] text-white text-[14.5px] font-semibold transition-all whitespace-nowrap cursor-pointer"
                        >
                          <Download className="w-4 h-4" aria-hidden="true" />
                          <span>Download PDF</span>
                        </button>
                      ) : (
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              trackBookClick(book.id, 'home');
                              if (inCart) onOpenCart();
                              else onAddToCart(book.id);
                            }}
                            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[48px] sm:min-h-[44px] rounded-xl border text-[13.5px] font-semibold transition-all active:scale-[0.99] whitespace-nowrap cursor-pointer ${
                              inCart
                                ? 'border-[#156F44]/30 bg-[#EAF7F0] text-[#156F44]'
                                : 'border-[#0F1E36]/15 bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F1E36]'
                            }`}
                          >
                            {inCart ? (
                              <>
                                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>In Cart</span>
                              </>
                            ) : (
                              <>
                                <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Add to Cart</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              trackBookClick(book.id, 'home');
                              onBuyBook(book.slug);
                            }}
                            className="inline-flex items-center justify-center px-3 min-h-[48px] sm:min-h-[44px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] active:scale-[0.99] text-white text-[14px] font-semibold transition-all whitespace-nowrap cursor-pointer"
                          >
                            Buy Now
                          </button>
                        </div>
                      )}
                    </div>
                  </TrackedBookArticle>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ====================================================================
          SECTION 4: WHY CHOOSE WE10X?
         ==================================================================== */}
      <section className="py-12 sm:py-16 bg-white border-y border-[#0F1E36]/8">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
          <div className="max-w-[580px] mb-8">
            <h2 className="font-display text-[1.6rem] sm:text-[2.15rem] font-medium text-[#0F1E36] leading-tight">
              Why Choose WE10X?
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {settings.principles.map((item, idx) => {
              const Icon = PRINCIPLE_ICONS[idx % PRINCIPLE_ICONS.length];
              return (
                <div
                  key={`${item.title}-${idx}`}
                  className="bg-[#F8FAFC] border border-[#0F1E36]/10 rounded-2xl p-4 sm:p-5 flex items-start gap-3.5 sm:block"
                >
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#0F1E36]/10 text-[#C84B17] inline-flex items-center justify-center shrink-0 sm:mb-3.5">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[15.5px] sm:text-[16px] font-semibold text-[#0F1E36] leading-snug mb-1">
                      {item.title}
                    </h3>
                    <p className="text-[13.5px] sm:text-[14px] text-[#475569] leading-relaxed">{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 5: POPULAR BOOKS
         ==================================================================== */}
      {popularBooks.length > 0 && (
        <section className="py-12 sm:py-16 bg-[#F8FAFC]">
          <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-7 sm:mb-9">
              <div>
                <h2 className="font-display text-[1.6rem] sm:text-[2.15rem] font-medium text-[#0F1E36] leading-tight">
                  Popular Books
                </h2>
                <p className="text-[15px] text-[#475569] mt-1.5">
                  Reader favorites selected for practical work and career growth.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
              {popularBooks.map((book) => {
                const ownedOrder = ownedByBookId[book.id];
                const inCart = cartBookIds.includes(book.id);
                const reviewCount = Number(book.review_count || 0);
                const avgRating = Number(book.avg_rating || 0);

                return (
                  <TrackedBookArticle
                    key={book.id}
                    bookId={book.id}
                    source="popular"
                    className="bg-white border border-[#0F1E36]/10 rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start gap-4">
                      <button
                        type="button"
                        onClick={() => {
                          trackBookClick(book.id, 'popular');
                          onSelectBook(book.slug);
                        }}
                        className="w-[82px] shrink-0 block cursor-pointer"
                        aria-label={`View ${book.title}`}
                      >
                        <BookCover src={book.cover_path} title={book.title} category={book.category} />
                      </button>

                      <div className="min-w-0 flex-1">
                        <p className="text-[12px] font-medium text-[#C84B17] mb-1">Popular Pick</p>
                        <h3 className="text-[16px] font-semibold text-[#0F1E36] leading-snug mb-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              trackBookClick(book.id, 'popular');
                              onSelectBook(book.slug);
                            }}
                            className="text-left hover:text-[#C84B17] transition-colors cursor-pointer"
                          >
                            {book.title}
                          </button>
                        </h3>
                        {reviewCount > 0 && avgRating > 0 ? (
                          <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0F1E36] tabular-nums">
                            <StarDisplay rating={avgRating} size={13} />
                            <span>
                              {avgRating.toFixed(1)} ({reviewCount})
                            </span>
                          </div>
                        ) : (
                          <p className="text-[12.5px] text-[#64748B] tabular-nums">
                            {book.page_count} pages &middot; PDF
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="pt-3.5 border-t border-[#0F1E36]/8 space-y-3 tabular-nums">
                      <div className="flex items-baseline gap-2">
                        <span className="text-[22px] font-bold text-[#0F1E36]">
                          ₹{book.discounted_price}
                        </span>
                        {book.original_price > book.discounted_price && (
                          <span className="text-[13px] text-[#64748B] line-through">
                            ₹{book.original_price}
                          </span>
                        )}
                      </div>

                      {ownedOrder ? (
                        <button
                          type="button"
                          onClick={() => onDownloadOwned(ownedOrder.order_ref)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-4 min-h-[48px] sm:min-h-[46px] rounded-xl bg-[#0F1E36] hover:bg-[#1B3154] active:scale-[0.99] text-white text-[14px] font-semibold whitespace-nowrap cursor-pointer"
                        >
                          <Download className="w-4 h-4" aria-hidden="true" />
                          <span>Download PDF</span>
                        </button>
                      ) : (
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              trackBookClick(book.id, 'popular');
                              if (inCart) onOpenCart();
                              else onAddToCart(book.id);
                            }}
                            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[48px] sm:min-h-[46px] rounded-xl border text-[13.5px] font-semibold whitespace-nowrap cursor-pointer ${
                              inCart
                                ? 'border-[#156F44]/30 bg-[#EAF7F0] text-[#156F44]'
                                : 'border-[#0F1E36]/15 bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F1E36]'
                            }`}
                          >
                            {inCart ? (
                              <>
                                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>In Cart</span>
                              </>
                            ) : (
                              <>
                                <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Add to Cart</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              trackBookClick(book.id, 'popular');
                              onBuyBook(book.slug);
                            }}
                            className="inline-flex items-center justify-center px-3 min-h-[48px] sm:min-h-[46px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] active:scale-[0.99] text-white text-[14px] font-semibold whitespace-nowrap cursor-pointer"
                          >
                            Buy Now
                          </button>
                        </div>
                      )}
                    </div>
                  </TrackedBookArticle>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ====================================================================
          SECTION 6: CUSTOMER REVIEWS (Genuine Admin-Approved Reviews Only)
         ==================================================================== */}
      <section className="py-12 sm:py-16 bg-white border-t border-[#0F1E36]/8" id="reviews">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div className="max-w-[600px]">
              <h2 className="font-display text-[1.6rem] sm:text-[2.15rem] font-medium text-[#0F1E36] leading-tight">
                Customer Reviews
              </h2>
              <p className="text-[15px] text-[#475569] mt-1.5">
                Genuine feedback submitted by readers on individual book pages.
              </p>
            </div>
            {aiReviews.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllReviews((prev) => !prev)}
                className="inline-flex items-center gap-1.5 min-h-[44px] text-[14px] font-semibold text-[#C84B17] hover:underline cursor-pointer"
              >
                <span>
                  {showAllReviews ? 'Show Fewer Reviews' : `View All Reviews (${aiReviews.length})`}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {aiReviews.length === 0 ? (
            <div className="bg-[#F8FAFC] border border-[#0F1E36]/10 rounded-2xl p-8 text-center">
              <p className="text-[16px] font-medium text-[#0F1E36] mb-1.5">
                No customer reviews yet.
              </p>
              <p className="text-[14px] text-[#475569] mb-5">
                Read a WE10X AI book? Share your honest rating and feedback on any book page.
              </p>
              <button
                type="button"
                onClick={onGoBooks}
                className="inline-flex items-center justify-center px-5 min-h-[46px] rounded-xl bg-[#0F1E36] hover:bg-[#1B3154] text-white text-[14px] font-semibold cursor-pointer"
              >
                Browse Books
              </button>
            </div>
          ) : (
            <div className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-4 px-4 gap-4 pb-1 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-5 md:mx-0 md:px-0 md:pb-0">
              {visibleReviews.map((rev) => (
                <article
                  key={rev.id}
                  className="min-w-[85%] sm:min-w-[320px] md:min-w-0 snap-start bg-[#F8FAFC] border border-[#0F1E36]/10 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <StarDisplay rating={rev.rating} size={14} />
                      {Boolean(rev.is_verified_buyer) && (
                        <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#156F44]">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Verified Buyer
                        </span>
                      )}
                    </div>
                    <p className="text-[14.5px] text-[#0F1E36] leading-relaxed mb-3">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                    {rev.book_title && rev.book_slug && (
                      <button
                        type="button"
                        onClick={() => onSelectBook(rev.book_slug!)}
                        className="text-[12.5px] font-medium text-[#C84B17] hover:underline text-left cursor-pointer"
                      >
                        {rev.book_title}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#64748B] pt-3 border-t border-[#0F1E36]/8">
                    <span className="font-semibold text-[#0F1E36]">{rev.reviewer_name}</span>
                    <span className="tabular-nums">
                      {new Date(rev.created_at + 'Z').toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SEPARATE COLLECTION ENTRY: LOVE & RELATIONSHIPS */}
      <section className="py-10 sm:py-12 bg-[#FBF8F5] border-t border-[#23181B]/10">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="max-w-[600px]">
            <p className="text-[12.5px] font-medium text-[#9B2C3E] inline-flex items-center gap-1.5 mb-1.5">
              <Heart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Separate Collection</span>
            </p>
            <h2 className="font-display text-[1.45rem] sm:text-[1.85rem] font-medium text-[#23181B] leading-tight">
              Love &amp; Relationships Guides
            </h2>
            <p className="text-[14.5px] text-[#5A494E] mt-1.5">
              Explore 5 dedicated guides on confidence, flirting, emotional trust, long-distance love, and first dates.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoLoveBooks}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[48px] rounded-xl bg-[#9B2C3E] hover:bg-[#7E2232] text-white text-[14.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open Love Collection</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* ====================================================================
          SECTION 7: FREQUENTLY ASKED QUESTIONS (Expandable Mobile-First FAQ)
         ==================================================================== */}
      {settings.faqs.length > 0 && (
        <section className="py-12 sm:py-16 bg-[#F8FAFC] border-t border-[#0F1E36]/8" id="faq">
          <div className="max-w-[820px] mx-auto px-4 sm:px-6">
            <div className="mb-7 sm:mb-9">
              <h2 className="font-display text-[1.6rem] sm:text-[2.15rem] font-medium text-[#0F1E36] leading-tight">
                {settings.faqHeading || 'Frequently Asked Questions'}
              </h2>
              {settings.faqSubtitle && (
                <p className="text-[15px] text-[#475569] mt-1.5">{settings.faqSubtitle}</p>
              )}
            </div>

            <div className="bg-white border border-[#0F1E36]/10 rounded-2xl divide-y divide-[#0F1E36]/10 px-4 sm:px-6">
              {settings.faqs.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.id || `${item.question}-${idx}`}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full py-4 sm:py-5 min-h-[54px] text-left flex items-center justify-between gap-4 text-[15.5px] font-medium text-[#0F1E36] hover:text-[#C84B17] transition-colors cursor-pointer"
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

            <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[14px] text-[#475569]">
              <span>Need help with an order or PDF download?</span>
              <a
                href={`mailto:${settings.supportEmail}`}
                className="inline-flex items-center gap-2 font-semibold text-[#0F1E36] hover:text-[#C84B17] transition-colors min-h-[44px]"
              >
                <Mail className="w-4 h-4" aria-hidden="true" />
                <span>{settings.supportEmail}</span>
              </a>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
