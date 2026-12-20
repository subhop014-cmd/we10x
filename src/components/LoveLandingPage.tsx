import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  Heart,
  Mail,
  MessageCircle,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
} from 'lucide-react';
import loveHeroImg from '../assets/images/love_hero_editorial_1797669073457.jpg';
import { isLoveBook } from '../lib/collections.ts';
import { trackBookClick } from '../lib/tracking.ts';
import type { Book, PurchasedBook, Review, SiteSettings } from '../types.ts';
import { BookCover } from './BookCover.tsx';
import { StarDisplay } from './StarRating.tsx';
import { TrackedBookArticle } from './TrackedBookArticle.tsx';

interface LoveLandingPageProps {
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
  onGoAiBooks: () => void;
}

const LOVE_PILLARS = [
  {
    index: '01',
    title: 'Natural Confidence',
    description: 'Calm, everyday habits to start real conversations without memorized scripts or awkward pressure.',
    icon: Sparkles,
  },
  {
    index: '02',
    title: 'Respectful Playfulness',
    description: 'Warm humor, genuine compliments, and reading comfort cues so flirting always feels easy and safe.',
    icon: MessageCircle,
  },
  {
    index: '03',
    title: 'Trust & Connection',
    description: 'Practical steps for building emotional honesty, healthy boundaries, and lasting closeness.',
    icon: Heart,
  },
  {
    index: '04',
    title: 'Private Mobile Reading',
    description: 'Instant PDF download after checkout—read privately on your phone, tablet, or laptop anytime.',
    icon: ShieldCheck,
  },
];

const LOVE_FAQS = [
  {
    question: 'Are these Love & Relationships books separate from the AI books?',
    answer:
      'Yes. This collection is completely separate from our AI & Productivity library. Each book is written specifically for confidence, dating, communication, and healthy relationships.',
  },
  {
    question: 'How will I receive my book after payment?',
    answer:
      'As soon as your payment is confirmed, your download button appears immediately on the screen and stays saved inside My Purchases.',
  },
  {
    question: 'Can I read these PDFs privately on my phone?',
    answer:
      'Yes. Every guide is delivered as a clean, mobile-friendly PDF that opens on any Android phone, iPhone, tablet, or laptop.',
  },
  {
    question: 'Is the advice practical and respectful?',
    answer:
      'Yes. Every guide focuses on honest communication, real self-confidence, emotional understanding, and mutual respect—never cheesy tricks or manipulation.',
  },
  {
    question: 'Can I buy more than one book together?',
    answer:
      'Yes. Tap Add to Cart on any books you want, then complete one simple checkout. You can also apply a valid coupon code in the cart or checkout.',
  },
];

export function LoveLandingPage({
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
  onGoAiBooks,
}: LoveLandingPageProps) {
  const loveBooks = useMemo(() => books.filter((b) => !b.is_combo && isLoveBook(b)), [books]);
  const loveBookIds = useMemo(() => new Set(loveBooks.map((b) => b.id)), [loveBooks]);
  const loveReviews = useMemo(
    () => reviews.filter((r) => loveBookIds.has(r.book_id)),
    [reviews, loveBookIds]
  );

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const visibleReviews = showAllReviews ? loveReviews : loveReviews.slice(0, 3);

  function scrollToCollection() {
    const el = document.getElementById('love-books');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <div className="bg-[#FBF8F5] text-[#23181B] overflow-x-clip">
      {/* HERO SECTION — Warm Editorial 2-Column Split */}
      <section className="pt-6 pb-8 sm:py-16 lg:py-20 bg-[#FBF8F5] border-b border-[#23181B]/10">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center min-w-0">
            <p className="text-[13px] font-medium text-[#9B2C3E] mb-2.5 tracking-wide">
              Love &amp; Relationships Collection
            </p>

            <h1 className="font-display text-[1.95rem] sm:text-[2.9rem] lg:text-[3.35rem] font-medium leading-[1.1] tracking-[-0.015em] text-[#23181B] text-balance mb-3.5 sm:mb-4">
              Build Real Confidence. Create Deeper Connection.
            </h1>

            <p className="text-[15.5px] sm:text-[17.5px] text-[#5A494E] leading-[1.6] max-w-[520px] mb-6 sm:mb-7">
              Five practical, plain-English guides covering natural conversations, respectful flirting,
              emotional trust, long-distance relationships, and first date confidence.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={scrollToCollection}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 min-h-[52px] rounded-xl bg-[#9B2C3E] hover:bg-[#7E2232] active:scale-[0.99] text-white text-[15.5px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explore the 5 Guides</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onGoAiBooks}
                className="w-full sm:w-auto inline-flex items-center justify-center px-6 min-h-[48px] sm:min-h-[52px] rounded-xl border border-[#23181B]/15 bg-white hover:bg-[#F4EDE8] active:scale-[0.99] text-[#23181B] text-[14.5px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                View AI Books Instead
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 min-w-0">
            <div className="aspect-[16/10] sm:aspect-[4/3] lg:aspect-auto lg:h-full w-full overflow-hidden rounded-2xl border border-[#23181B]/10 bg-[#EDE3DC]">
              {!heroImgFailed ? (
                <img
                  src={loveHeroImg}
                  alt="Warm sunlit cafe table with two espresso cups and an open journal"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full min-h-[280px] flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#3D1E26] to-[#6B3340] text-white">
                  <Heart className="w-10 h-10 text-[#E8B4BC] mb-3" aria-hidden="true" />
                  <p className="font-display text-2xl font-medium">WE10X Relationships Edition</p>
                  <p className="text-sm text-white/80 mt-2 max-w-xs">
                    Practical guides for confidence, trust, and genuine connection.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* THE 5 BOOKS GRID */}
      <section className="py-12 sm:py-16 bg-white" id="love-books">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8 sm:mb-10">
            <div>
              <h2 className="font-display text-[1.7rem] sm:text-[2.25rem] font-medium text-[#23181B] leading-tight">
                The 5 Love &amp; Relationships Guides
              </h2>
              <p className="text-[15px] text-[#5A494E] mt-1.5">
                Choose any single guide below and download your PDF right after checkout.
              </p>
            </div>
            <p className="text-[13px] text-[#5A494E] tabular-nums">
              {loveBooks.length} {loveBooks.length === 1 ? 'edition' : 'editions'} &middot; Instant PDF
            </p>
          </div>

          {loadingBooks ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="h-[260px] sm:h-[420px] rounded-2xl bg-[#FBF8F5] border border-[#23181B]/8 animate-pulse"
                />
              ))}
            </div>
          ) : loveBooks.length === 0 ? (
            <div className="rounded-2xl bg-[#FBF8F5] border border-[#23181B]/10 p-10 text-center">
              <p className="text-[16px] font-medium text-[#23181B]">
                No Love &amp; Relationships guides are published yet.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-7">
              {loveBooks.map((book, idx) => {
                const ownedOrder = ownedByBookId[book.id];
                const inCart = cartBookIds.includes(book.id);
                const reviewCount = Number(book.review_count || 0);
                const avgRating = Number(book.avg_rating || 0);

                return (
                  <TrackedBookArticle
                    key={book.id}
                    bookId={book.id}
                    source="love"
                    className="group bg-[#FBF8F5] border border-[#23181B]/10 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <div className="flex sm:flex-col items-start gap-4 sm:gap-0">
                      <button
                        type="button"
                        onClick={() => {
                          trackBookClick(book.id, 'love');
                          onSelectBook(book.slug);
                        }}
                        className="w-[96px] sm:w-full shrink-0 block sm:mb-4 cursor-pointer"
                        aria-label={`View details for ${book.title}`}
                      >
                        <BookCover
                          src={book.cover_path}
                          title={book.title}
                          category={book.category}
                          priority={idx < 3}
                        />
                      </button>

                      <div className="min-w-0 flex-1 w-full">
                        <p className="text-[12px] text-[#7A666C] tabular-nums mb-1">
                          Guide {String(idx + 1).padStart(2, '0')} &middot; {book.page_count} pages
                        </p>
                        <h3 className="text-[17px] font-semibold text-[#23181B] leading-snug mb-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              trackBookClick(book.id, 'love');
                              onSelectBook(book.slug);
                            }}
                            className="text-left hover:text-[#9B2C3E] transition-colors cursor-pointer"
                          >
                            {book.title}
                          </button>
                        </h3>
                        <p className="text-[14px] text-[#5A494E] leading-snug line-clamp-2 mb-2.5">
                          {book.subtitle || book.description}
                        </p>

                        {reviewCount > 0 && avgRating > 0 && (
                          <div className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#23181B] tabular-nums">
                            <StarDisplay rating={avgRating} size={13} />
                            <span>
                              {avgRating.toFixed(1)} ({reviewCount})
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-3.5 border-t border-[#23181B]/10 space-y-3 tabular-nums">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="text-[22px] font-bold text-[#23181B]">
                            ₹{book.discounted_price}
                          </span>
                          {book.original_price > book.discounted_price && (
                            <span className="text-[13px] text-[#7A666C] line-through">
                              ₹{book.original_price}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            trackBookClick(book.id, 'love');
                            onSelectBook(book.slug);
                          }}
                          className="inline-flex items-center min-h-[44px] px-1 text-[13.5px] font-medium text-[#5A494E] hover:text-[#9B2C3E] underline underline-offset-4 cursor-pointer"
                        >
                          Read Details
                        </button>
                      </div>

                      {ownedOrder ? (
                        <button
                          type="button"
                          onClick={() => onDownloadOwned(ownedOrder.order_ref)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-5 min-h-[48px] sm:min-h-[46px] rounded-xl bg-[#23181B] hover:bg-[#3A282D] active:scale-[0.99] text-white text-[14.5px] font-semibold transition-all whitespace-nowrap cursor-pointer"
                        >
                          <Download className="w-4 h-4" aria-hidden="true" />
                          <span>Download PDF</span>
                        </button>
                      ) : (
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              trackBookClick(book.id, 'love');
                              if (inCart) onOpenCart();
                              else onAddToCart(book.id);
                            }}
                            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[48px] sm:min-h-[44px] rounded-xl border text-[13.5px] font-semibold transition-all active:scale-[0.99] whitespace-nowrap cursor-pointer ${
                              inCart
                                ? 'border-[#156F44]/30 bg-[#EAF7F0] text-[#156F44]'
                                : 'border-[#23181B]/15 bg-white hover:bg-[#F4EDE8] text-[#23181B]'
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
                              trackBookClick(book.id, 'love');
                              onBuyBook(book.slug);
                            }}
                            className="inline-flex items-center justify-center px-3 min-h-[48px] sm:min-h-[44px] rounded-xl bg-[#9B2C3E] hover:bg-[#7E2232] active:scale-[0.99] text-white text-[14px] font-semibold transition-all whitespace-nowrap cursor-pointer"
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

      {/* WHAT YOU WILL LEARN */}
      <section className="py-12 sm:py-16 bg-[#F4EDE8] border-y border-[#23181B]/10">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
          <div className="max-w-[600px] mb-8">
            <h2 className="font-display text-[1.6rem] sm:text-[2.15rem] font-medium text-[#23181B] leading-tight">
              Written for Real Everyday Moments
            </h2>
            <p className="text-[15px] text-[#5A494E] mt-1.5">
              Short chapters, clear examples, and respectful communication you can actually use.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {LOVE_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.index}
                  className="bg-white border border-[#23181B]/8 rounded-2xl p-4 sm:p-5 flex items-start gap-3.5 sm:block"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#FBF8F5] border border-[#23181B]/10 text-[#9B2C3E] inline-flex items-center justify-center shrink-0 sm:hidden">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="hidden sm:flex items-center justify-between mb-3.5">
                    <span className="text-xs font-semibold text-[#9B2C3E] tabular-nums">
                      {item.index}
                    </span>
                    <Icon className="w-4 h-4 text-[#9B2C3E]" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[15.5px] sm:text-[16px] font-semibold text-[#23181B] leading-snug mb-1">
                      {item.title}
                    </h3>
                    <p className="text-[13.5px] sm:text-[14px] text-[#5A494E] leading-relaxed">{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CUSTOMER REVIEWS (Strictly Love & Relationships Books Only) */}
      <section className="py-12 sm:py-16 bg-white border-b border-[#23181B]/10" id="love-reviews">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div className="max-w-[600px]">
              <h2 className="font-display text-[1.6rem] sm:text-[2.15rem] font-medium text-[#23181B] leading-tight">
                Reader Reviews
              </h2>
              <p className="text-[15px] text-[#5A494E] mt-1.5">
                Approved reviews from readers of the Love &amp; Relationships collection.
              </p>
            </div>
            {loveReviews.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllReviews((prev) => !prev)}
                className="inline-flex items-center gap-1.5 min-h-[44px] text-[14px] font-semibold text-[#9B2C3E] hover:underline cursor-pointer"
              >
                <span>
                  {showAllReviews ? 'Show Fewer' : `View All Reviews (${loveReviews.length})`}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {loveReviews.length === 0 ? (
            <div className="bg-[#FBF8F5] border border-[#23181B]/10 rounded-2xl p-8 text-center">
              <p className="text-[16px] font-medium text-[#23181B] mb-1.5">
                No reviews for this collection yet.
              </p>
              <p className="text-[14px] text-[#5A494E] mb-5">
                After reading any guide, open its page to share your honest rating and feedback.
              </p>
              <button
                type="button"
                onClick={scrollToCollection}
                className="inline-flex items-center justify-center px-5 min-h-[46px] rounded-xl bg-[#9B2C3E] hover:bg-[#7E2232] text-white text-[14px] font-semibold cursor-pointer"
              >
                Browse the 5 Guides
              </button>
            </div>
          ) : (
            <div className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-4 px-4 gap-4 pb-1 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-5 md:mx-0 md:px-0 md:pb-0">
              {visibleReviews.map((rev) => (
                <article
                  key={rev.id}
                  className="min-w-[85%] sm:min-w-[320px] md:min-w-0 snap-start bg-[#FBF8F5] border border-[#23181B]/10 rounded-2xl p-5 flex flex-col justify-between gap-4"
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
                    <p className="text-[14.5px] text-[#23181B] leading-relaxed mb-3">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                    {rev.book_title && rev.book_slug && (
                      <button
                        type="button"
                        onClick={() => onSelectBook(rev.book_slug!)}
                        className="text-[12.5px] font-medium text-[#9B2C3E] hover:underline text-left cursor-pointer"
                      >
                        {rev.book_title}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#7A666C] pt-3 border-t border-[#23181B]/8">
                    <span className="font-semibold text-[#23181B]">{rev.reviewer_name}</span>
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

      {/* SIMPLE FAQ */}
      <section className="py-12 sm:py-16 bg-[#FBF8F5]" id="love-faq">
        <div className="max-w-[820px] mx-auto px-4 sm:px-6">
          <div className="mb-7 sm:mb-9">
            <h2 className="font-display text-[1.6rem] sm:text-[2.15rem] font-medium text-[#23181B] leading-tight">
              Frequently Asked Questions
            </h2>
            <p className="text-[15px] text-[#5A494E] mt-1.5">
              Quick answers about the Love &amp; Relationships collection.
            </p>
          </div>

          <div className="bg-white border border-[#23181B]/10 rounded-2xl divide-y divide-[#23181B]/10 px-4 sm:px-6">
            {LOVE_FAQS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={item.question}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full py-4 sm:py-5 min-h-[54px] text-left flex items-center justify-between gap-4 text-[15.5px] font-medium text-[#23181B] hover:text-[#9B2C3E] transition-colors cursor-pointer"
                  >
                    <span>{item.question}</span>
                    <Plus
                      className={`w-4 h-4 text-[#5A494E] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-45 text-[#9B2C3E]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-5 text-[14.5px] text-[#5A494E] leading-[1.7] pr-4 sm:pr-8">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[14px] text-[#5A494E]">
            <span>Need help with an order or PDF download?</span>
            <a
              href={`mailto:${settings.supportEmail}`}
              className="inline-flex items-center gap-2 font-semibold text-[#23181B] hover:text-[#9B2C3E] transition-colors min-h-[44px]"
            >
              <Mail className="w-4 h-4" aria-hidden="true" />
              <span>{settings.supportEmail}</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
