import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Lock, ShieldCheck, ShoppingBag, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { AppliedCouponSummary, Book } from '../types.ts';
import { BookCover } from './BookCover.tsx';
import { CouponBox } from './CouponBox.tsx';

interface CartPageProps {
  books: Book[];
  loadingBooks: boolean;
  savedCouponCode: string;
  onSavedCouponChange: (code: string) => void;
  onSelectBook: (slug: string) => void;
  onRemoveBook: (bookId: number) => void;
  onClearCart: () => void;
  onBrowseBooks: () => void;
  onProceedToCheckout: () => void;
}

export function CartPage({
  books,
  loadingBooks,
  savedCouponCode,
  onSavedCouponChange,
  onSelectBook,
  onRemoveBook,
  onClearCart,
  onBrowseBooks,
  onProceedToCheckout,
}: CartPageProps) {
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponSummary | null>(null);
  const [couponNotice, setCouponNotice] = useState<string | null>(null);

  const bookIdsKey = books.map((b) => b.id).join(',');
  const bookIds = books.map((b) => b.id);

  // Revalidate saved coupon automatically whenever cart books change
  useEffect(() => {
    if (!savedCouponCode || books.length === 0) {
      setAppliedCoupon(null);
      return;
    }
    let active = true;
    async function revalidate() {
      try {
        const res = await apiFetch<{ valid: boolean; coupon?: AppliedCouponSummary; error?: string }>(
          '/api/coupons/validate',
          {
            method: 'POST',
            body: JSON.stringify({ code: savedCouponCode, bookIds }),
          }
        );
        if (!active) return;
        if (res.valid && res.coupon) {
          setAppliedCoupon(res.coupon);
          setCouponNotice(null);
        } else {
          setAppliedCoupon(null);
          onSavedCouponChange('');
          setCouponNotice(res.error || `Coupon "${savedCouponCode}" is no longer valid for these books.`);
        }
      } catch (err) {
        if (!active) return;
        setAppliedCoupon(null);
        onSavedCouponChange('');
        setCouponNotice(
          err instanceof Error
            ? err.message
            : `Coupon "${savedCouponCode}" could not be applied to your updated cart.`
        );
      }
    }
    revalidate();
    return () => {
      active = false;
    };
  }, [savedCouponCode, bookIdsKey]);

  const totalRegular = books.reduce(
    (sum, b) => sum + Math.max(Number(b.original_price || 0), Number(b.discounted_price || 0)),
    0
  );
  const totalBookPrice = books.reduce((sum, b) => sum + Number(b.discounted_price || 0), 0);
  const couponDiscount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const finalPayable = Math.max(0, totalBookPrice - couponDiscount);
  const catalogSavings = Math.max(0, totalRegular - totalBookPrice);

  if (loadingBooks && books.length === 0) {
    return (
      <div className="max-w-[980px] mx-auto px-4 sm:px-6 py-10">
        <div className="h-44 rounded-2xl bg-white border border-[#0F1E36]/10 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8 md:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <button
          type="button"
          onClick={onBrowseBooks}
          className="inline-flex items-center gap-2 min-h-[44px] text-sm font-medium text-[#475569] hover:text-[#0F1E36] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Continue Shopping</span>
        </button>

        {books.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setAppliedCoupon(null);
              onSavedCouponChange('');
              onClearCart();
            }}
            className="text-xs font-medium text-[#475569] hover:text-red-700 min-h-[40px] px-2 cursor-pointer"
          >
            Clear Cart
          </button>
        )}
      </div>

      <div className="mb-6 sm:mb-8">
        <h1 className="font-display text-[1.75rem] sm:text-[2.25rem] font-medium text-[#0F1E36] leading-tight">
          Your Shopping Cart
        </h1>
        <p className="text-[14.5px] text-[#475569] mt-1 tabular-nums">
          {books.length === 0
            ? 'Your cart is currently empty.'
            : `${books.length} ${books.length === 1 ? 'digital book' : 'digital books'} selected for instant PDF download.`}
        </p>
      </div>

      {books.length === 0 ? (
        <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-8 sm:p-12 text-center max-w-[560px] mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] border border-[#0F1E36]/10 text-[#0F1E36] inline-flex items-center justify-center mb-4">
            <ShoppingBag className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-xl font-medium text-[#0F1E36] mb-2">
            No books in your cart yet
          </h2>
          <p className="text-[14.5px] text-[#475569] mb-6 leading-relaxed">
            Browse our practical AI and career PDF books and add the titles you want to learn from.
          </p>
          <button
            type="button"
            onClick={onBrowseBooks}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 min-h-[50px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] text-white text-[15px] font-semibold transition-colors cursor-pointer"
          >
            <span>Explore Books</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Selected Books List */}
          <div className="lg:col-span-7 space-y-4">
            {books.map((book) => (
              <article
                key={book.id}
                className="bg-white border border-[#0F1E36]/10 rounded-2xl p-4 sm:p-5 flex items-start gap-4"
              >
                <button
                  type="button"
                  onClick={() => onSelectBook(book.slug)}
                  className="w-[74px] sm:w-[86px] shrink-0 block cursor-pointer"
                  aria-label={`View ${book.title}`}
                >
                  <BookCover src={book.cover_path} title={book.title} category={book.category} />
                </button>

                <div className="min-w-0 flex-1">
                  <p className="text-[12px] text-[#64748B] tabular-nums mb-1">
                    {book.category} &middot; {book.page_count} pages &middot; PDF
                  </p>
                  <h2 className="text-[16px] sm:text-[17px] font-semibold text-[#0F1E36] leading-snug mb-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectBook(book.slug)}
                      className="text-left hover:text-[#C84B17] transition-colors cursor-pointer"
                    >
                      {book.title}
                    </button>
                  </h2>
                  <p className="text-[13px] text-[#475569] mb-3">
                    1 digital PDF copy (instant access after payment)
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#0F1E36]/8">
                    <div className="flex items-baseline gap-2 tabular-nums">
                      <span className="text-[20px] font-bold text-[#0F1E36]">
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
                      onClick={() => onRemoveBook(book.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-xl border border-[#0F1E36]/12 text-[13px] font-medium text-[#475569] hover:text-red-700 hover:border-red-200 hover:bg-red-50/50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Order Total, Coupon Box & Proceed to Checkout */}
          <aside className="lg:col-span-5 bg-white border border-[#0F1E36]/10 rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[#0F1E36] mb-3.5">Order Summary</h2>

              <CouponBox
                bookIds={bookIds}
                appliedCoupon={appliedCoupon}
                savedCode={savedCouponCode}
                onApply={(coupon) => {
                  setAppliedCoupon(coupon);
                  setCouponNotice(null);
                  onSavedCouponChange(coupon.code);
                }}
                onRemove={() => {
                  setAppliedCoupon(null);
                  setCouponNotice(null);
                  onSavedCouponChange('');
                }}
              />

              {couponNotice && (
                <p className="mt-2 text-xs font-medium text-amber-700">{couponNotice}</p>
              )}
            </div>

            <div className="space-y-2.5 text-[14px] tabular-nums pb-4 border-b border-[#0F1E36]/8">
              <div className="flex justify-between text-[#475569]">
                <span>Original Price ({books.length} {books.length === 1 ? 'book' : 'books'})</span>
                <span>₹{totalBookPrice}</span>
              </div>
              {catalogSavings > 0 && (
                <div className="flex justify-between text-[#64748B] text-[13px]">
                  <span>List Price Savings</span>
                  <span>-₹{catalogSavings}</span>
                </div>
              )}
              {couponDiscount > 0 && appliedCoupon && (
                <div className="flex justify-between text-[#156F44] font-semibold">
                  <span>Coupon ({appliedCoupon.code})</span>
                  <span>-₹{couponDiscount}</span>
                </div>
              )}
              <div className="flex justify-between text-[#475569]">
                <span>Delivery</span>
                <span>Instant PDF Download</span>
              </div>
            </div>

            <div className="flex justify-between items-baseline tabular-nums">
              <span className="text-[15px] font-semibold text-[#0F1E36]">Final Price</span>
              <span className="text-[26px] font-bold text-[#0F1E36]">₹{finalPayable}</span>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full min-h-[54px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] text-white text-[16px] font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer tabular-nums"
            >
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>Proceed to Checkout &mdash; ₹{finalPayable}</span>
            </button>

            <div className="pt-4 border-t border-[#0F1E36]/8 space-y-1.5 text-[12.5px] text-[#475569]">
              <p className="flex items-center gap-1.5 font-medium text-[#0F1E36]">
                <ShieldCheck className="w-4 h-4 text-[#156F44] shrink-0" aria-hidden="true" />
                <span>Pay once via UPI, Cards, or Netbanking</span>
              </p>
              <p>Download links for all selected books appear right after payment.</p>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Sticky Bottom Checkout Bar */}
      {books.length > 0 && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#0F1E36]/12 px-4 py-2.5 pb-safe shadow-[0_-4px_16px_rgba(15,30,54,0.08)]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 tabular-nums">
              <p className="text-[11.5px] text-[#475569]">
                {books.length} {books.length === 1 ? 'book' : 'books'} &middot; Total
              </p>
              <div className="flex items-baseline gap-2">
                <span className="text-[20px] font-bold text-[#0F1E36] leading-tight">
                  ₹{finalPayable}
                </span>
                {couponDiscount > 0 && (
                  <span className="text-[12px] font-medium text-[#156F44]">
                    -₹{couponDiscount} off
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onProceedToCheckout}
              className="shrink-0 inline-flex items-center justify-center gap-2 px-5 min-h-[48px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] active:scale-[0.99] text-white text-[14.5px] font-semibold transition-all whitespace-nowrap cursor-pointer tabular-nums"
            >
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>Checkout &mdash; ₹{finalPayable}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

