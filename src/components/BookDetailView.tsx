import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Download, Edit3, FileText, ShieldCheck, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { trackMetaEvent } from '../lib/metaPixel.ts';
import type { Book, Review, User } from '../types.ts';
import { BookCover } from './BookCover.tsx';
import { StarDisplay, StarInput } from './StarRating.tsx';

interface BookDetailViewProps {
  slug: string;
  user: User | null;
  catalogRevision?: number;
  onBack: () => void;
  onBuyBook: (slug: string) => void;
  onDownloadOwned: (orderRef: string) => void;
  onGoLibrary: () => void;
  onReviewsChanged: () => void;
}

export function BookDetailView({
  slug,
  user,
  catalogRevision = 0,
  onBack,
  onBuyBook,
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
        setRating(data.userReview.rating);
        setComment(data.userReview.comment);
      } else {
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

  // Auto-refresh when Admin updates book details in another tab
  useEffect(() => {
    if (catalogRevision > 0) {
      loadDetail(true);
    }
  }, [catalogRevision]);

  useEffect(() => {
    if (!book) return;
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
        await apiFetch(`/api/reviews/${userReview.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ rating, comment }),
        });
        setReviewMessage('Your review has been updated.');
        setEditing(false);
      } else {
        await apiFetch(`/api/books/${book.id}/reviews`, {
          method: 'POST',
          body: JSON.stringify({ rating, comment }),
        });
        setReviewMessage('Thank you! Your verified review has been published.');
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
      <div className="max-w-[1120px] mx-auto px-5 sm:px-6 py-12">
        <div className="h-6 w-36 bg-[#0F1E36]/8 rounded mb-8 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 aspect-[2/3] bg-[#0F1E36]/8 rounded-xl animate-pulse" />
          <div className="md:col-span-8 space-y-4">
            <div className="h-10 w-3/4 bg-[#0F1E36]/8 rounded animate-pulse" />
            <div className="h-24 w-full bg-[#0F1E36]/8 rounded animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="max-w-[1120px] mx-auto px-5 sm:px-6 py-20 text-center">
        <h2 className="font-display text-2xl font-medium text-[#0F1E36] mb-3">Edition not available</h2>
        <p className="text-[#526071] mb-6">{error || 'This title could not be found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F1E36] text-white text-sm font-medium cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Catalog
        </button>
      </div>
    );
  }

  const reviewCount = Number(book.review_count || 0);
  const avgRating = Number(book.avg_rating || 0);

  return (
    <div className="max-w-[1120px] mx-auto px-5 sm:px-6 py-10 md:py-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#526071] hover:text-[#0F1E36] transition-colors mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Catalog</span>
      </button>

      {/* Main Book Detail Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-14 items-start pb-14 border-b border-[#0F1E36]/8">
        <div className="md:col-span-5 lg:col-span-4 max-w-[330px] w-full mx-auto md:mx-0">
          <BookCover src={book.cover_path} title={book.title} category={book.category} priority />
        </div>

        <div className="md:col-span-7 lg:col-span-8">
          <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-[#526071] mb-3 tabular-nums">
            {Boolean(book.is_bestseller) && (
              <>
                <span className="text-[#C84B17] font-semibold">Best Seller</span>
                <span aria-hidden="true">&middot;</span>
              </>
            )}
            <span>{book.category}</span>
            <span aria-hidden="true">&middot;</span>
            <span>{book.page_count} pages</span>
            <span aria-hidden="true">&middot;</span>
            <span>PDF Edition</span>
          </div>

          <h1 className="font-display text-[1.9rem] sm:text-[2.4rem] font-medium text-[#0F1E36] leading-[1.15] text-balance mb-3">
            {book.title}
          </h1>

          {book.subtitle && (
            <p className="text-[16px] text-[#526071] leading-relaxed mb-4">{book.subtitle}</p>
          )}

          {/* Verified Rating Summary */}
          <div className="flex items-center gap-3 mb-6 tabular-nums">
            {reviewCount > 0 ? (
              <>
                <StarDisplay rating={avgRating} size={16} />
                <span className="text-[14px] font-semibold text-[#0F1E36]">
                  {avgRating.toFixed(1)} out of 5
                </span>
                <span className="text-[13px] text-[#526071]">
                  ({reviewCount} verified {reviewCount === 1 ? 'review' : 'reviews'})
                </span>
              </>
            ) : (
              <span className="text-[13px] text-[#526071]">No verified reviews yet</span>
            )}
          </div>

          <p className="text-[15px] text-[#0F1E36]/85 leading-[1.75] mb-6 whitespace-pre-line max-w-[640px]">
            {book.description}
          </p>

          {book.highlights && book.highlights.trim().length > 0 && (
            <div className="mb-8 max-w-[640px]">
              <h2 className="text-[13px] font-semibold uppercase tracking-wide text-[#526071] mb-3">
                What&apos;s Inside This Edition
              </h2>
              <ul className="space-y-2">
                {book.highlights
                  .split('\n')
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .map((line, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-[14.5px] text-[#0F1E36]">
                      <CheckCircle2 className="w-4 h-4 text-[#C84B17] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
              </ul>
            </div>
          )}

          {/* Calm Contiguous Purchase Box */}
          <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-6 mb-6">
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div>
                <div className="flex items-baseline gap-3 tabular-nums">
                  <span className="text-3xl font-semibold text-[#0F1E36]">₹{book.discounted_price}</span>
                  {book.original_price > book.discounted_price && (
                    <span className="text-base text-[#526071] line-through">
                      ₹{book.original_price}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#526071] mt-1">
                  One-time payment &middot; Instant download in My Library
                </p>
              </div>

              {purchasedOrderRef ? (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onDownloadOwned(purchasedOrderRef)}
                    className="inline-flex items-center gap-2 px-6 py-3 min-h-[46px] rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] text-white font-semibold text-[14.5px] transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={onGoLibrary}
                    className="inline-flex items-center px-4 py-3 min-h-[46px] rounded-lg border border-[#0F1E36]/15 text-[#0F1E36] font-medium text-[14px] hover:bg-[#F1F2EE] transition-colors cursor-pointer"
                  >
                    Open My Library
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onBuyBook(book.slug)}
                  disabled={!book.has_pdf}
                  className="inline-flex items-center justify-center px-7 py-3.5 min-h-[48px] rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] disabled:opacity-50 text-white font-semibold text-[14.5px] transition-colors cursor-pointer"
                >
                  {book.has_pdf ? `Buy Now — ₹${book.discounted_price}` : 'PDF Pending Upload'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px] text-[#526071]">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#C84B17] shrink-0" aria-hidden="true" />
              <span>Authenticated PDF download via My Library</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C84B17] shrink-0" aria-hidden="true" />
              <span>Server-verified payment before file unlock</span>
            </div>
          </div>
        </div>
      </div>

      {/* Verified Customer Reviews Section */}
      <section className="pt-12" aria-labelledby="reviews-heading">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
          <div>
            <h2 id="reviews-heading" className="font-display text-2xl font-medium text-[#0F1E36]">
              Reader Reviews
            </h2>
            <p className="text-sm text-[#526071] mt-1">
              Submitted exclusively by verified purchasers of this edition.
            </p>
          </div>
          {reviewCount > 0 && (
            <div className="flex items-center gap-2.5 text-sm text-[#0F1E36] tabular-nums">
              <StarDisplay rating={avgRating} size={15} />
              <span className="font-semibold">
                {avgRating.toFixed(1)} / 5 ({reviewCount})
              </span>
            </div>
          )}
        </div>

        {/* Verified Purchaser Review Form */}
        {purchasedOrderRef && (
          <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-6 mb-8">
            {userReview && !editing ? (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#0F1E36]">Your Review</span>
                    {userReview.status === 'hidden' && (
                      <span className="text-xs font-medium text-amber-700">Hidden by moderator</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0F1E36] hover:text-[#C84B17] px-2.5 py-1.5 rounded-lg border border-[#0F1E36]/15 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteReview}
                      disabled={submittingReview}
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:bg-red-50 px-2.5 py-1.5 rounded-lg border border-red-200 cursor-pointer"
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
                    {editing ? 'Edit your review' : 'Write a verified review'}
                  </h3>
                  {editing && (
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="text-xs font-medium text-[#526071] hover:text-[#0F1E36] cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#526071] mb-1">Rating</label>
                  <StarInput value={rating} onChange={setRating} />
                </div>

                <div>
                  <label htmlFor="reviewComment" className="block text-xs font-medium text-[#526071] mb-1.5">
                    Your Experience
                  </label>
                  <textarea
                    id="reviewComment"
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share how practical this book was for your work..."
                    required
                    minLength={5}
                    maxLength={1500}
                    className="w-full rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3.5 py-2.5 text-sm text-[#0F1E36] focus:outline-none focus:border-[#0F1E36]"
                  />
                </div>

                {reviewError && <p className="text-sm text-red-700 font-medium">{reviewError}</p>}
                {reviewMessage && <p className="text-sm text-[#156F44] font-medium">{reviewMessage}</p>}

                <button
                  type="submit"
                  disabled={submittingReview}
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] text-white text-sm font-medium disabled:opacity-60 cursor-pointer"
                >
                  {submittingReview ? 'Saving...' : editing ? 'Update Review' : 'Submit Review'}
                </button>
              </form>
            )}
          </div>
        )}

        {reviewMessage && !purchasedOrderRef && (
          <p className="text-sm text-[#156F44] font-medium mb-4">{reviewMessage}</p>
        )}

        {/* Approved Reviews List or Empty State */}
        {reviews.length === 0 ? (
          <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-8 text-center">
            <p className="text-base font-medium text-[#0F1E36] mb-1">No reader reviews yet</p>
            <p className="text-sm text-[#526071]">
              Verified buyers can share ratings and feedback here after completing a purchase.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {reviews.map((rev) => (
              <article
                key={rev.id}
                className="bg-white border border-[#0F1E36]/8 rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <StarDisplay rating={rev.rating} size={14} />
                    <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#156F44]">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Verified Purchase
                    </span>
                  </div>
                  <p className="text-[14.5px] text-[#0F1E36] leading-relaxed mb-4">{rev.comment}</p>
                </div>
                <div className="flex items-center justify-between text-xs text-[#526071] pt-3 border-t border-[#0F1E36]/8">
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
    </div>
  );
}
