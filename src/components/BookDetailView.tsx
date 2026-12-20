import { useEffect, useState } from 'react';
import { ArrowLeft, Check, CheckCircle2, Clock, Download, Edit3, FileText, ShieldCheck, ShoppingCart, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { isLoveBook } from '../lib/collections.ts';
import { trackMetaEvent } from '../lib/metaPixel.ts';
import { trackBookClick, trackBookImpression } from '../lib/tracking.ts';
import type { Book, Review, User } from '../types.ts';
import { BookCover } from './BookCover.tsx';
import { StarDisplay, StarInput } from './StarRating.tsx';

interface BookDetailViewProps {
  slug: string;
  user: User | null;
  cartBookIds: number[];
  catalogRevision?: number;
  onBack: () => void;
  onBackLove?: () => void;
  onBuyBook: (slug: string) => void;
  onAddToCart: (bookId: number) => void;
  onOpenCart: () => void;
  onDownloadOwned: (orderRef: string) => void;
  onGoLibrary: () => void;
  onReviewsChanged: () => void;
}

export function BookDetailView({
  slug,
  user,
  cartBookIds,
  catalogRevision = 0,
  onBack,
  onBackLove,
  onBuyBook,
  onAddToCart,
  onOpenCart,
  onDownloadOwned,
  onGoLibrary,
  onReviewsChanged,
}: BookDetailViewProps) {
  const [book, setBook] = useState<Book | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [purchasedOrderRef, setPurchasedOrderRef] = useState<string | null>(null);
  const [userReview, setUserReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reviewerName, setReviewerName] = useState(user?.name || '');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [editing, setEditing] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);

  async function loadDetail(silent = false) {
    if (!silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await apiFetch<{
        book: Book;
        reviews: Review[];
        purchasedOrderRef: string | null;
        userReview: Review | null;
      }>(`/api/books/${encodeURIComponent(slug)}`);
      setBook(data.book);
      setReviews(data.reviews);
      setPurchasedOrderRef(data.purchasedOrderRef);
      setUserReview(data.userReview);
      if (data.userReview) {
        setReviewerName(data.userReview.reviewer_name || user?.name || '');
        setRating(data.userReview.rating);
        setComment(data.userReview.comment);
      } else {
        setReviewerName(user?.name || '');
        setRating(5);
        setComment('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load book details.');
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    loadDetail(false);
  }, [slug, user?.id]);

  useEffect(() => {
    if (catalogRevision > 0) {
      loadDetail(true);
    }
  }, [catalogRevision]);

  useEffect(() => {
    if (!book) return;
    trackBookImpression(book.id, 'book_detail');
    trackMetaEvent({
      eventName: 'ViewContent',
      value: book.discounted_price,
      currency: 'INR',
      contentIds: [String(book.id)],
      contentName: book.title,
      numItems: 1,
    });
  }, [book?.id]);

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!book) return;
    setReviewError(null);
    setReviewMessage(null);
    setSubmittingReview(true);
    try {
      if (userReview && editing) {
        const res = await apiFetch<{ message?: string }>(`/api/reviews/${userReview.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ reviewerName, rating, comment }),
        });
        setReviewMessage(res.message || 'Your updated review has been submitted for admin approval.');
        setEditing(false);
      } else {
        const res = await apiFetch<{ message?: string }>(`/api/books/${book.id}/reviews`, {
          method: 'POST',
          body: JSON.stringify({ reviewerName, rating, comment }),
        });
        setReviewMessage(res.message || 'Thank you! Your review has been submitted and is awaiting admin approval.');
        if (!user) {
          setReviewerName('');
          setRating(5);
          setComment('');
        }
      }
      await loadDetail(true);
      onReviewsChanged();
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Could not save review.');
    } finally {
      setSubmittingReview(false);
    }
  }

  async function handleDeleteReview() {
    if (!userReview) return;
    setReviewError(null);
    setReviewMessage(null);
    setSubmittingReview(true);
    try {
      await apiFetch(`/api/reviews/${userReview.id}`, { method: 'DELETE' });
      setReviewMessage('Your review was deleted.');
      setEditing(false);
      await loadDetail(true);
      onReviewsChanged();
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Could not delete review.');
    } finally {
      setSubmittingReview(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-10">
        <div className="h-6 w-36 bg-[#0F1E36]/8 rounded mb-6 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-4 aspect-[2/3] max-w-[200px] md:max-w-none bg-[#0F1E36]/8 rounded-xl animate-pulse" />
          <div className="md:col-span-8 space-y-4">
            <div className="h-9 w-3/4 bg-[#0F1E36]/8 rounded animate-pulse" />
            <div className="h-24 w-full bg-[#0F1E36]/8 rounded animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-16 text-center">
        <h2 className="font-display text-2xl font-medium text-[#0F1E36] mb-3">Book not found</h2>
        <p className="text-[#475569] mb-6">{error || 'This title could not be loaded.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl bg-[#0F1E36] text-white text-sm font-medium cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to All Books
        </button>
      </div>
    );
  }

  const reviewCount = Number(book.review_count || 0);
  const avgRating = Number(book.avg_rating || 0);
  const loveBook = isLoveBook(book);

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-8 md:py-14">
      <button
        type="button"
        onClick={loveBook && onBackLove ? onBackLove : onBack}
        className="inline-flex items-center gap-2 min-h-[44px] text-sm font-medium text-[#475569] hover:text-[#0F1E36] transition-colors mb-5 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>{loveBook ? 'Love & Relationships' : 'All Books'}</span>
      </button>

      {/* Main Book Detail Layout — Mobile-First: Cover -> Title & Price -> Buy Now -> Description */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start pb-12 border-b border-[#0F1E36]/8">
        <div className="md:col-span-5 lg:col-span-4 max-w-[190px] sm:max-w-[240px] md:max-w-[310px] w-full mx-auto md:mx-0">
          <BookCover src={book.cover_path} title={book.title} category={book.category} priority />
        </div>

        <div className="md:col-span-7 lg:col-span-8">
          <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-[#475569] mb-2 tabular-nums">
            <span>{book.category}</span>
            <span aria-hidden="true">&middot;</span>
            <span>{book.page_count} pages</span>
            <span aria-hidden="true">&middot;</span>
            <span>PDF Book</span>
          </div>

          <h1 className="font-display text-[1.75rem] sm:text-[2.3rem] font-medium text-[#0F1E36] leading-[1.15] text-balance mb-2.5">
            {book.title}
          </h1>

          {book.subtitle && (
            <p className="text-[15.5px] sm:text-[16.5px] text-[#475569] leading-relaxed mb-3">
              {book.subtitle}
            </p>
          )}

          {reviewCount > 0 && avgRating > 0 && (
            <div className="flex items-center gap-2.5 mb-5 tabular-nums">
              <StarDisplay rating={avgRating} size={15} />
              <span className="text-[14px] font-semibold text-[#0F1E36]">
                {avgRating.toFixed(1)}/5
              </span>
              <span className="text-[13px] text-[#475569]">
                ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
              </span>
            </div>
          )}

          {/* Immediate Purchase Module */}
          <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-5 sm:p-6 mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="tabular-nums">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-[32px] font-bold text-[#0F1E36] leading-none">
                    ₹{book.discounted_price}
                  </span>
                  {book.original_price > book.discounted_price && (
                    <span className="text-base text-[#64748B] line-through">
                      ₹{book.original_price}
                    </span>
                  )}
                </div>
                <p className="text-[13px] text-[#475569] mt-1.5">
                  Pay once &middot; Instant digital PDF access
                </p>
              </div>

              {purchasedOrderRef ? (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onDownloadOwned(purchasedOrderRef)}
                    className="inline-flex items-center justify-center gap-2 px-6 min-h-[50px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] text-white font-semibold text-[15px] transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Download PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={onGoLibrary}
                    className="inline-flex items-center justify-center px-5 min-h-[48px] rounded-xl border border-[#0F1E36]/15 text-[#0F1E36] font-medium text-[14px] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    My Purchases
                  </button>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                  <button
                    type="button"
                    disabled={!book.has_pdf}
                    onClick={() => {
                      trackBookClick(book.id, 'book_detail');
                      if (cartBookIds.includes(book.id)) onOpenCart();
                      else onAddToCart(book.id);
                    }}
                    className={`inline-flex items-center justify-center gap-2 px-5 min-h-[50px] rounded-xl border font-semibold text-[14.5px] transition-colors cursor-pointer disabled:opacity-50 ${
                      cartBookIds.includes(book.id)
                        ? 'border-[#156F44]/30 bg-[#EAF7F0] text-[#156F44]'
                        : 'border-[#0F1E36]/15 bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F1E36]'
                    }`}
                  >
                    {cartBookIds.includes(book.id) ? (
                      <>
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>View Cart</span>
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                        <span>Add to Cart</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      trackBookClick(book.id, 'book_detail');
                      onBuyBook(book.slug);
                    }}
                    disabled={!book.has_pdf}
                    className="inline-flex items-center justify-center px-7 min-h-[50px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] disabled:opacity-50 text-white font-semibold text-[15.5px] transition-colors cursor-pointer"
                  >
                    {book.has_pdf ? `Buy Now — ₹${book.discounted_price}` : 'PDF Pending'}
                  </button>
                </div>
              )}
            </div>

            <div className="mt-4 pt-4 border-t border-[#0F1E36]/8 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px] text-[#475569]">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#156F44] shrink-0" aria-hidden="true" />
                <span>Download button appears right after paying</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#156F44] shrink-0" aria-hidden="true" />
                <span>Pay with UPI, Cards &amp; Netbanking &middot; Instant access</span>
              </div>
            </div>
          </div>

          <p className="text-[15.5px] text-[#0F1E36]/90 leading-[1.7] mb-6 whitespace-pre-line max-w-[640px]">
            {book.description}
          </p>

          {book.highlights && book.highlights.trim().length > 0 && (
            <div className="max-w-[640px]">
              <h2 className="text-[14px] font-semibold text-[#0F1E36] mb-3">
                What you get inside
              </h2>
              <ul className="space-y-2.5">
                {book.highlights
                  .split('\n')
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .map((line, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-[14.5px] text-[#475569]">
                      <CheckCircle2 className="w-4 h-4 text-[#156F44] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Customer Reviews Section (Available on Every Individual Book Page) */}
      <section className="pt-10" aria-labelledby="reviews-heading">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 id="reviews-heading" className="font-display text-2xl font-medium text-[#0F1E36]">
              Customer Reviews
            </h2>
            <p className="text-sm text-[#475569] mt-1">
              Honest feedback from readers. Submitted reviews are published after admin approval.
            </p>
          </div>
          {reviewCount > 0 && avgRating > 0 && (
            <div className="flex items-center gap-2 text-sm text-[#0F1E36] tabular-nums">
              <StarDisplay rating={avgRating} size={15} />
              <span className="font-semibold">
                {avgRating.toFixed(1)} / 5 ({reviewCount})
              </span>
            </div>
          )}
        </div>

        {/* Review Submission / User's Submitted Review Card */}
        <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-5 sm:p-6 mb-7">
          {user && userReview && !editing ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-semibold text-[#0F1E36]">Your Review</span>
                  {userReview.status === 'pending' && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      Awaiting Approval
                    </span>
                  )}
                  {userReview.status === 'approved' && (
                    <span className="text-xs font-medium text-[#156F44]">Published</span>
                  )}
                  {userReview.status === 'rejected' && (
                    <span className="text-xs font-medium text-red-700">Not Published</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0F1E36] px-3.5 min-h-[44px] rounded-lg border border-[#0F1E36]/15 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteReview}
                    disabled={submittingReview}
                    className="inline-flex items-center gap-1 text-xs font-medium text-red-700 px-3.5 min-h-[44px] rounded-lg border border-red-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
              <StarDisplay rating={userReview.rating} />
              <p className="text-sm text-[#0F1E36] mt-2">{userReview.comment}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#0F1E36]">
                  {editing ? 'Edit Your Review' : 'Write a Review'}
                </h3>
                {editing && (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="text-xs font-medium text-[#475569] cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reviewerName" className="block text-xs font-medium text-[#475569] mb-1.5">
                    Your Name / Display Name
                  </label>
                  <input
                    id="reviewerName"
                    type="text"
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder="Enter your name"
                    required
                    minLength={2}
                    maxLength={60}
                    className="w-full min-h-[46px] rounded-xl border border-[#0F1E36]/15 bg-[#F8FAFC] px-3.5 text-[16px] sm:text-sm text-[#0F1E36] focus:outline-none focus:border-[#0F1E36]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1.5">Star Rating</label>
                  <div className="min-h-[46px] flex items-center">
                    <StarInput value={rating} onChange={setRating} />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="reviewComment" className="block text-xs font-medium text-[#475569] mb-1.5">
                  Customer Review
                </label>
                <textarea
                  id="reviewComment"
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share what you liked or learned from this book..."
                  required
                  minLength={5}
                  maxLength={1500}
                  className="w-full rounded-xl border border-[#0F1E36]/15 bg-[#F8FAFC] px-3.5 py-2.5 text-[16px] sm:text-sm text-[#0F1E36] focus:outline-none focus:border-[#0F1E36]"
                />
              </div>

              {reviewError && <p className="text-sm text-red-700 font-medium">{reviewError}</p>}
              {reviewMessage && <p className="text-sm text-[#156F44] font-medium">{reviewMessage}</p>}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#64748B]">
                  Reviews are published after admin approval.
                </p>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-full sm:w-auto inline-flex items-center justify-center px-6 min-h-[46px] rounded-xl bg-[#0F1E36] hover:bg-[#1B3154] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {submittingReview ? 'Submitting...' : editing ? 'Update Review' : 'Submit Review'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Approved Reviews List */}
        {reviews.length === 0 ? (
          <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-8 text-center">
            <p className="text-base font-medium text-[#0F1E36]">
              Be the first to review this book.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {reviews.map((rev) => (
              <article
                key={rev.id}
                className="bg-white border border-[#0F1E36]/10 rounded-2xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <StarDisplay rating={rev.rating} size={14} />
                    {Boolean(rev.is_verified_buyer) && (
                      <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#156F44]">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Verified Buyer
                      </span>
                    )}
                  </div>
                  <p className="text-[14.5px] text-[#0F1E36] leading-relaxed mb-4">{rev.comment}</p>
                </div>
                <div className="flex items-center justify-between text-xs text-[#64748B] pt-3 border-t border-[#0F1E36]/8">
                  <span className="font-medium text-[#0F1E36]">{rev.reviewer_name}</span>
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
      </section>

      {/* Mobile Sticky Bottom Buy Bar on Product Page */}
      {!purchasedOrderRef && Boolean(book.has_pdf) && (
        <div className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white/95 backdrop-blur-md border-t border-[#0F1E36]/12 px-4 py-2.5 pb-safe shadow-[0_-4px_16px_rgba(15,30,54,0.08)]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 tabular-nums">
              <p className="text-[12px] text-[#475569] truncate">{book.title}</p>
              <div className="flex items-baseline gap-2">
                <span className="text-[18px] font-bold text-[#0F1E36]">
                  ₹{book.discounted_price}
                </span>
                {book.original_price > book.discounted_price && (
                  <span className="text-[12px] text-[#64748B] line-through">
                    ₹{book.original_price}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => (cartBookIds.includes(book.id) ? onOpenCart() : onAddToCart(book.id))}
                aria-label={cartBookIds.includes(book.id) ? 'View Cart' : 'Add to Cart'}
                className={`inline-flex items-center justify-center min-w-[48px] min-h-[48px] px-3 rounded-xl border text-[13px] font-semibold cursor-pointer ${
                  cartBookIds.includes(book.id)
                    ? 'border-[#156F44]/30 bg-[#EAF7F0] text-[#156F44]'
                    : 'border-[#0F1E36]/15 bg-[#F8FAFC] text-[#0F1E36]'
                }`}
              >
                {cartBookIds.includes(book.id) ? (
                  <Check className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onBuyBook(book.slug)}
                className="shrink-0 inline-flex items-center justify-center px-5 min-h-[48px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] active:scale-[0.99] text-white text-[14.5px] font-semibold transition-all whitespace-nowrap cursor-pointer tabular-nums"
              >
                Buy ₹{book.discounted_price}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
