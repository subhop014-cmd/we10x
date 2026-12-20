import { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, CreditCard, Download, Lock, Mail, ShieldCheck, Smartphone } from 'lucide-react';
import { trackCheckoutStarted } from '../lib/analytics.ts';
import { apiFetch, setMemoryAuthToken } from '../lib/api.ts';
import { getBrowserCookie, trackMetaBrowserOnly } from '../lib/metaPixel.ts';
import type { AppliedCouponSummary, Book, User } from '../types.ts';
import { BookCover } from './BookCover.tsx';
import { CouponBox } from './CouponBox.tsx';

interface PurchasedItemReceipt {
  bookId: number;
  title: string;
  slug: string;
  orderRef: string;
  amount: number;
  downloadUrl: string;
}

interface CheckoutViewProps {
  slug: string;
  user: User | null;
  cartBooks?: Book[];
  savedCouponCode?: string;
  onSavedCouponChange?: (code: string) => void;
  onAuthSuccess: (user: User) => void;
  onBack: () => void;
  onGoLibrary: () => void;
  onDownloadOwned: (orderRef: string) => void;
  onPurchaseComplete: () => void;
  onPurchasedBookIdsClear?: (bookIds: number[]) => void;
}

interface PendingGatewaySession {
  checkoutRef?: string;
  orderRef: string;
  orderAccessToken: string;
  gatewayMode: 'razorpay' | 'sandbox';
  razorpayKeyId: string | null;
  gatewayOrderId: string;
  amount: number;
  amountPaise: number;
  currency: string;
  challengeToken: string | null;
  metaEventId?: string;
  book: { id: number; title: string; slug: string };
  books?: Array<{ id: number; title: string; slug: string; discounted_price: number }>;
  prefill: { name: string; email: string; contact: string };
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CheckoutView({
  slug,
  user,
  cartBooks = [],
  savedCouponCode = '',
  onSavedCouponChange,
  onAuthSuccess,
  onBack,
  onGoLibrary,
  onDownloadOwned,
  onPurchaseComplete,
  onPurchasedBookIdsClear,
}: CheckoutViewProps) {
  const isCartMode = slug === 'cart';
  const [book, setBook] = useState<Book | null>(null);
  const [purchasedOrderRef, setPurchasedOrderRef] = useState<string | null>(null);
  const [loading, setLoading] = useState(!isCartMode);
  const [error, setError] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponSummary | null>(null);
  const [couponNotice, setCouponNotice] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [gatewaySession, setGatewaySession] = useState<PendingGatewaySession | null>(null);
  const [sandboxMethod, setSandboxMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [verifying, setVerifying] = useState(false);
  const [confirmedOrderRef, setConfirmedOrderRef] = useState<string | null>(null);
  const [confirmedDownloadUrl, setConfirmedDownloadUrl] = useState<string | null>(null);
  const [confirmedItems, setConfirmedItems] = useState<PurchasedItemReceipt[]>([]);
  const [confirmedAmount, setConfirmedAmount] = useState<number>(0);
  const [confirmedOriginalAmount, setConfirmedOriginalAmount] = useState<number>(0);
  const [confirmedDiscountAmount, setConfirmedDiscountAmount] = useState<number>(0);
  const [confirmedCouponCode, setConfirmedCouponCode] = useState<string | null>(null);
  const [confirmedEmail, setConfirmedEmail] = useState<string>('');

  const checkoutItems: Book[] = isCartMode ? cartBooks : book ? [book] : [];
  const checkoutBookIds = checkoutItems.map((b) => b.id);
  const checkoutBookIdsKey = checkoutBookIds.join(',');

  const totalRegularPrice = checkoutItems.reduce(
    (sum, b) => sum + Math.max(Number(b.original_price || 0), Number(b.discounted_price || 0)),
    0
  );
  const totalBookPrice = checkoutItems.reduce(
    (sum, b) => sum + Number(b.discounted_price || 0),
    0
  );
  const couponDiscount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const totalDiscountedPrice = Math.max(0, totalBookPrice - couponDiscount);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerEmail((prev) => prev || user.email);
      setCustomerPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    if (!savedCouponCode || checkoutItems.length === 0) {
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
            body: JSON.stringify({
              code: savedCouponCode,
              bookIds: checkoutBookIds,
              customerEmail: customerEmail || user?.email || undefined,
            }),
          }
        );
        if (!active) return;
        if (res.valid && res.coupon) {
          setAppliedCoupon(res.coupon);
          setCouponNotice(null);
        } else {
          setAppliedCoupon(null);
          if (onSavedCouponChange) onSavedCouponChange('');
          setCouponNotice(res.error || `Coupon "${savedCouponCode}" is not valid for this order.`);
        }
      } catch (err) {
        if (!active) return;
        setAppliedCoupon(null);
        if (onSavedCouponChange) onSavedCouponChange('');
        setCouponNotice(
          err instanceof Error
            ? err.message
            : `Coupon "${savedCouponCode}" could not be applied to this order.`
        );
      }
    }
    revalidate();
    return () => {
      active = false;
    };
  }, [savedCouponCode, checkoutBookIdsKey, user?.id]);

  useEffect(() => {
    if (isCartMode) {
      setBook(null);
      setPurchasedOrderRef(null);
      setError(null);
      setLoading(false);
      return;
    }
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await apiFetch<{ book: Book; purchasedOrderRef: string | null }>(
          `/api/books/${encodeURIComponent(slug)}`
        );
        if (!active) return;
        setBook(data.book);
        setPurchasedOrderRef(data.purchasedOrderRef);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load checkout.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [slug, isCartMode, user?.id]);

  function applyVerifiedSuccess(
    orderSession: PendingGatewaySession,
    verifyRes: {
      orderRef: string;
      checkoutRef?: string;
      totalAmount?: number;
      downloadUrl?: string;
      purchasedItems?: PurchasedItemReceipt[];
      customerEmail?: string;
      user?: User;
      token?: string;
      metaPurchase?: {
        eventId: string;
        value: number;
        currency: string;
        contentId: string;
        contentIds?: string[];
        contentName: string;
        numItems?: number;
      };
    }
  ) {
    if (verifyRes.metaPurchase) {
      trackMetaBrowserOnly({
        eventName: 'Purchase',
        eventId: verifyRes.metaPurchase.eventId,
        value: verifyRes.metaPurchase.value,
        currency: verifyRes.metaPurchase.currency,
        contentIds: verifyRes.metaPurchase.contentIds || [verifyRes.metaPurchase.contentId],
        contentName: verifyRes.metaPurchase.contentName,
        numItems: verifyRes.metaPurchase.numItems || 1,
        orderId: verifyRes.orderRef,
      });
    }
    if (verifyRes.token && verifyRes.user) {
      setMemoryAuthToken(verifyRes.token);
      onAuthSuccess(verifyRes.user);
    }
    const items =
      verifyRes.purchasedItems && verifyRes.purchasedItems.length > 0
        ? verifyRes.purchasedItems
        : [
            {
              bookId: orderSession.book.id,
              title: orderSession.book.title,
              slug: orderSession.book.slug,
              orderRef: orderSession.orderRef,
              amount: orderSession.amount,
              downloadUrl: verifyRes.downloadUrl || '',
            },
          ];

    setConfirmedItems(items);
    setConfirmedAmount(verifyRes.totalAmount ?? orderSession.amount);
    setConfirmedOriginalAmount(totalBookPrice);
    setConfirmedDiscountAmount(couponDiscount);
    setConfirmedCouponCode(appliedCoupon?.code || null);
    setConfirmedOrderRef(verifyRes.checkoutRef || orderSession.orderRef);
    setConfirmedDownloadUrl(verifyRes.downloadUrl || items[0]?.downloadUrl || null);
    setConfirmedEmail(verifyRes.customerEmail || customerEmail);
    setPurchasedOrderRef(items[0]?.orderRef || orderSession.orderRef);
    if (onSavedCouponChange) {
      onSavedCouponChange('');
    }
    setAppliedCoupon(null);
    if (onPurchasedBookIdsClear) {
      onPurchasedBookIdsClear(items.map((item) => item.bookId));
    }
    onPurchaseComplete();
  }

  async function handleStartPayment(e: React.FormEvent) {
    e.preventDefault();
    if (checkoutItems.length === 0) return;
    setCheckoutError(null);
    setCouponNotice(null);
    setSubmitting(true);

    trackCheckoutStarted({
      bookSlug: isCartMode ? 'cart' : checkoutItems[0].slug,
      bookTitle: isCartMode
        ? checkoutItems.map((b) => b.title).join(', ')
        : checkoutItems[0].title,
      price: totalDiscountedPrice,
    });

    try {
      const endpoint = isCartMode ? '/api/checkout/create-cart-order' : '/api/checkout/create-order';
      const activeCouponCode = appliedCoupon?.code || undefined;
      const bodyPayload = isCartMode
        ? {
            bookIds: checkoutItems.map((b) => b.id),
            customerName,
            customerEmail,
            customerPhone,
            couponCode: activeCouponCode,
            fbp: getBrowserCookie('_fbp') || undefined,
            fbc: getBrowserCookie('_fbc') || undefined,
          }
        : {
            bookId: checkoutItems[0].id,
            customerName,
            customerEmail,
            customerPhone,
            couponCode: activeCouponCode,
            fbp: getBrowserCookie('_fbp') || undefined,
            fbc: getBrowserCookie('_fbc') || undefined,
          };

      const orderSession = await apiFetch<PendingGatewaySession>(endpoint, {
        method: 'POST',
        body: JSON.stringify(bodyPayload),
      });

      if (orderSession.metaEventId) {
        trackMetaBrowserOnly({
          eventName: 'InitiateCheckout',
          eventId: orderSession.metaEventId,
          value: orderSession.amount,
          currency: orderSession.currency,
          contentIds: checkoutItems.map((b) => String(b.id)),
          contentName: orderSession.book.title,
          numItems: checkoutItems.length,
        });
      }

      // =========================================================================
      // PLACEHOLDER — RAZORPAY CHECKOUT KEY
      // Set RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in `.env` (server-side) and
      // optionally VITE_RAZORPAY_KEY_ID for client fallback. NEVER expose SECRET.
      // =========================================================================
      const razorpayKeyId = orderSession.razorpayKeyId || (import.meta.env.VITE_RAZORPAY_KEY_ID || '').trim();
      if (orderSession.gatewayMode === 'razorpay' && razorpayKeyId) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          throw new Error('Could not load Razorpay checkout script. Check your network connection.');
        }

        const rzp = new window.Razorpay({
          key: razorpayKeyId,
          amount: orderSession.amountPaise,
          currency: orderSession.currency,
          name: 'WE10X',
          description: orderSession.book.title,
          order_id: orderSession.gatewayOrderId,
          prefill: orderSession.prefill,
          theme: { color: '#0F1E36' },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            setVerifying(true);
            try {
              const verifyRes = await apiFetch<{
                ok: boolean;
                orderRef: string;
                checkoutRef?: string;
                totalAmount?: number;
                downloadUrl?: string;
                purchasedItems?: PurchasedItemReceipt[];
                customerEmail?: string;
                user?: User;
                token?: string;
                metaPurchase?: {
                  eventId: string;
                  value: number;
                  currency: string;
                  contentId: string;
                  contentIds?: string[];
                  contentName: string;
                  numItems?: number;
                };
              }>('/api/checkout/verify-payment', {
                method: 'POST',
                body: JSON.stringify({
                  orderRef: orderSession.orderRef,
                  checkoutRef: orderSession.checkoutRef || orderSession.orderRef,
                  orderAccessToken: orderSession.orderAccessToken,
                  gatewayOrderId: response.razorpay_order_id,
                  gatewayPaymentId: response.razorpay_payment_id,
                  gatewaySignature: response.razorpay_signature,
                  fbp: getBrowserCookie('_fbp') || undefined,
                  fbc: getBrowserCookie('_fbc') || undefined,
                }),
              });
              applyVerifiedSuccess(orderSession, verifyRes);
            } catch (verifyErr) {
              setCheckoutError(
                verifyErr instanceof Error ? verifyErr.message : 'Payment verification failed.'
              );
            } finally {
              setVerifying(false);
            }
          },
          modal: {
            ondismiss: async () => {
              await apiFetch('/api/checkout/mark-status', {
                method: 'POST',
                body: JSON.stringify({
                  orderRef: orderSession.orderRef,
                  orderAccessToken: orderSession.orderAccessToken,
                  status: 'cancelled',
                  reason: 'Checkout modal closed before completing payment',
                }),
              }).catch(() => {});
              setCheckoutError('Payment was cancelled before completion. You can try again anytime.');
            },
          },
        });

        rzp.on('payment.failed', async (resp) => {
          const reason = resp.error?.description || 'Payment declined by bank or gateway';
          await apiFetch('/api/checkout/mark-status', {
            method: 'POST',
            body: JSON.stringify({
              orderRef: orderSession.orderRef,
              orderAccessToken: orderSession.orderAccessToken,
              status: 'failed',
              reason,
            }),
          }).catch(() => {});
          setCheckoutError(`Payment failed: ${reason}`);
        });

        rzp.open();
      } else {
        // Server-verified Gateway Sandbox Session
        setGatewaySession(orderSession);
      }
    } catch (err) {
      const customErr = err as Error & {
        data?: { alreadyOwned?: boolean; orderRef?: string; couponError?: boolean };
      };
      if (customErr.data?.alreadyOwned && customErr.data?.orderRef) {
        setPurchasedOrderRef(customErr.data.orderRef);
      }
      if (customErr.data?.couponError) {
        setAppliedCoupon(null);
        if (onSavedCouponChange) onSavedCouponChange('');
      }
      setCheckoutError(err instanceof Error ? err.message : 'Unable to start checkout.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSandboxSuccess() {
    if (!gatewaySession) return;
    setVerifying(true);
    setCheckoutError(null);
    try {
      const fakePayId = `pay_sbx_${Date.now().toString(36)}`;
      const verifyRes = await apiFetch<{
        ok: boolean;
        orderRef: string;
        checkoutRef?: string;
        totalAmount?: number;
        downloadUrl?: string;
        purchasedItems?: PurchasedItemReceipt[];
        customerEmail?: string;
        user?: User;
        token?: string;
        metaPurchase?: {
          eventId: string;
          value: number;
          currency: string;
          contentId: string;
          contentIds?: string[];
          contentName: string;
          numItems?: number;
        };
      }>('/api/checkout/verify-payment', {
        method: 'POST',
        body: JSON.stringify({
          orderRef: gatewaySession.orderRef,
          checkoutRef: gatewaySession.checkoutRef || gatewaySession.orderRef,
          orderAccessToken: gatewaySession.orderAccessToken,
          gatewayOrderId: gatewaySession.gatewayOrderId,
          gatewayPaymentId: fakePayId,
          challengeToken: gatewaySession.challengeToken,
          fbp: getBrowserCookie('_fbp') || undefined,
          fbc: getBrowserCookie('_fbc') || undefined,
        }),
      });
      applyVerifiedSuccess(gatewaySession, verifyRes);
      setGatewaySession(null);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Payment verification failed.');
      setGatewaySession(null);
    } finally {
      setVerifying(false);
    }
  }

  async function handleSandboxOutcome(status: 'failed' | 'cancelled') {
    if (!gatewaySession) return;
    setVerifying(true);
    const reason =
      status === 'failed'
        ? 'Payment declined by issuing bank / UPI app'
        : 'Customer cancelled payment in gateway';
    try {
      await apiFetch('/api/checkout/mark-status', {
        method: 'POST',
        body: JSON.stringify({
          orderRef: gatewaySession.orderRef,
          orderAccessToken: gatewaySession.orderAccessToken,
          status,
          reason,
        }),
      });
      setGatewaySession(null);
      setCheckoutError(
        status === 'failed'
          ? 'Payment failed: Transaction was declined. No amount was charged—please try again.'
          : 'Payment cancelled. Your order has not been charged—you can retry whenever ready.'
      );
      onPurchaseComplete();
    } finally {
      setVerifying(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-[920px] mx-auto px-5 py-14">
        <div className="h-48 bg-white border border-[#0B1B3A]/10 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!confirmedOrderRef && (error || checkoutItems.length === 0)) {
    return (
      <div className="max-w-[920px] mx-auto px-5 py-14 text-center">
        <h2 className="text-xl font-bold text-[#0B1B3A] mb-2">
          {isCartMode ? 'Your cart is empty' : 'Checkout unavailable'}
        </h2>
        <p className="text-sm text-[#4A5568] mb-6">
          {error || (isCartMode ? 'Add at least one book to your cart before checking out.' : 'Book not found.')}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-lg bg-[#0B1B3A] text-white text-sm font-semibold cursor-pointer"
        >
          {isCartMode ? 'Return to Cart' : 'Back to Catalog'}
        </button>
      </div>
    );
  }

  // Confirmed Purchase Thank-You Screen with direct PDF download links & email copy notice
  if (confirmedOrderRef) {
    return (
      <div className="max-w-[620px] mx-auto px-4 sm:px-5 py-10 sm:py-16">
        <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-6 sm:p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-[#EAF7F0] text-[#156F44] flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-medium text-[#0F1E36] mb-2">
            Payment successful! {confirmedItems.length > 1 ? 'Your PDFs are ready' : 'Your PDF is ready'}
          </h1>
          <p className="text-[15px] text-[#475569] mb-4">
            {confirmedItems.length > 1 ? (
              <>
                Thank you for purchasing <strong>{confirmedItems.length} books</strong>. Tap any title below to download your PDF now.
              </>
            ) : (
              <>
                Thank you for buying <strong>{confirmedItems[0]?.title || book?.title}</strong>. Tap below to download your file now.
              </>
            )}
          </p>
          {confirmedEmail && (
            <p className="inline-flex items-center justify-center gap-1.5 max-w-full text-xs font-medium text-[#156F44] bg-[#EAF7F0] px-3 py-1.5 rounded-lg mb-6 break-all">
              <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Backup link emailed to {confirmedEmail}</span>
            </p>
          )}

          <div className="bg-[#F8FAFC] border border-[#0F1E36]/8 rounded-xl p-4 text-left text-sm space-y-2 mb-6 tabular-nums">
            <div className="flex justify-between gap-3">
              <span className="text-[#475569] shrink-0">Order Reference</span>
              <span className="font-semibold text-[#0F1E36] text-right break-all">{confirmedOrderRef}</span>
            </div>
            {confirmedDiscountAmount > 0 && confirmedCouponCode && (
              <>
                <div className="flex justify-between gap-3">
                  <span className="text-[#475569]">Original Price</span>
                  <span className="text-[#475569]">₹{confirmedOriginalAmount}</span>
                </div>
                <div className="flex justify-between gap-3 text-[#156F44] font-medium">
                  <span>Coupon Discount ({confirmedCouponCode})</span>
                  <span>-₹{confirmedDiscountAmount}</span>
                </div>
              </>
            )}
            <div className="flex justify-between gap-3">
              <span className="text-[#475569]">Amount Paid</span>
              <span className="font-semibold text-[#0F1E36]">₹{confirmedAmount || totalDiscountedPrice}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#475569]">Payment Status</span>
              <span className="font-semibold text-[#156F44]">Paid &amp; Verified</span>
            </div>
          </div>

          {confirmedItems.length > 1 ? (
            <div className="space-y-2.5 text-left mb-6">
              {confirmedItems.map((item) => (
                <div
                  key={item.orderRef}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#0F1E36]/10"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F1E36] truncate">{item.title}</p>
                    <p className="text-xs text-[#64748B] tabular-nums">{item.orderRef}</p>
                  </div>
                  {item.downloadUrl ? (
                    <a
                      href={item.downloadUrl}
                      download={`${item.slug || 'we10x-book'}.pdf`}
                      className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] text-white text-xs font-semibold shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" /> Download PDF
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onDownloadOwned(item.orderRef)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" /> Download PDF
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : null}

          <div className="flex flex-col sm:flex-row justify-center gap-3">
            {confirmedItems.length <= 1 && (
              confirmedDownloadUrl ? (
                <a
                  href={confirmedDownloadUrl}
                  download={`${confirmedItems[0]?.slug || book?.slug || 'we10x-book'}.pdf`}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[52px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] text-white font-semibold text-[15.5px] transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" /> Download PDF Now
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => onDownloadOwned(confirmedOrderRef)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[52px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] text-white font-semibold text-[15.5px] transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" /> Download PDF Now
                </button>
              )
            )}
            <button
              type="button"
              onClick={onGoLibrary}
              className="w-full sm:w-auto inline-flex items-center justify-center px-6 min-h-[48px] rounded-xl bg-[#0F1E36] hover:bg-[#1B3154] text-white font-medium text-[15px] transition-colors cursor-pointer"
            >
              Open My Purchases
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[980px] mx-auto px-4 sm:px-6 py-7 md:py-14">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 min-h-[44px] text-sm font-medium text-[#475569] hover:text-[#0F1E36] mb-4 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>{isCartMode ? 'Back to Cart' : 'Back to Book'}</span>
      </button>

      {/* Mobile Compact Order Summary Strip (visible immediately above form on phones) */}
      <div className="lg:hidden bg-white border border-[#0F1E36]/10 rounded-2xl p-4 mb-5">
        {isCartMode ? (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] text-[#475569] tabular-nums">
                {checkoutItems.length} {checkoutItems.length === 1 ? 'PDF Book' : 'PDF Books'}
              </p>
              <p className="text-[14.5px] font-semibold text-[#0F1E36] truncate">
                {checkoutItems.map((b) => b.title).join(', ')}
              </p>
            </div>
            <div className="text-right shrink-0 tabular-nums">
              <span className="text-[20px] font-bold text-[#0F1E36] block leading-none">
                ₹{totalDiscountedPrice}
              </span>
              {totalBookPrice > totalDiscountedPrice ? (
                <span className="text-[12px] text-[#64748B] line-through">₹{totalBookPrice}</span>
              ) : totalRegularPrice > totalDiscountedPrice ? (
                <span className="text-[12px] text-[#64748B] line-through">₹{totalRegularPrice}</span>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3.5">
            <div className="w-14 shrink-0">
              <BookCover
                src={checkoutItems[0].cover_path}
                title={checkoutItems[0].title}
                category={checkoutItems[0].category}
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] text-[#475569] tabular-nums">
                {checkoutItems[0].page_count} pages &middot; PDF
              </p>
              <h2 className="text-[14.5px] font-semibold text-[#0F1E36] leading-snug line-clamp-2">
                {checkoutItems[0].title}
              </h2>
            </div>
            <div className="text-right shrink-0 tabular-nums">
              <span className="text-[20px] font-bold text-[#0F1E36] block leading-none">
                ₹{totalDiscountedPrice}
              </span>
              {(totalBookPrice > totalDiscountedPrice || checkoutItems[0].original_price > totalDiscountedPrice) && (
                <span className="text-[12px] text-[#64748B] line-through">
                  ₹{totalBookPrice > totalDiscountedPrice ? totalBookPrice : checkoutItems[0].original_price}
                </span>
              )}
            </div>
          </div>
        )}
        {appliedCoupon && couponDiscount > 0 && (
          <div className="mt-2.5 pt-2.5 border-t border-[#0F1E36]/8 flex items-center justify-between text-xs font-semibold text-[#156F44] tabular-nums">
            <span>Coupon {appliedCoupon.code} applied</span>
            <span>-₹{couponDiscount} saved</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Streamlined 3-Field Instant Checkout (No Account Wall) */}
        <div className="lg:col-span-7">
          {!isCartMode && user && purchasedOrderRef ? (
            <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-6 sm:p-7">
              <h2 className="text-xl font-bold text-[#0F1E36] mb-2">You already own this book</h2>
              <p className="text-sm text-[#475569] mb-5">
                Order {purchasedOrderRef} is already in your account. You can download your PDF now without paying again.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => onDownloadOwned(purchasedOrderRef)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[48px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] text-white text-sm font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Download PDF
                </button>
                <button
                  type="button"
                  onClick={onGoLibrary}
                  className="w-full sm:w-auto px-5 min-h-[48px] rounded-xl border border-[#0F1E36]/15 text-[#0F1E36] text-sm font-semibold cursor-pointer"
                >
                  Open My Purchases
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-5 sm:p-8">
              <h1 className="font-display text-[1.5rem] sm:text-2xl font-medium text-[#0F1E36] mb-1.5">
                Complete Your Purchase
              </h1>
              <p className="text-[14.5px] text-[#475569] mb-6">
                Enter your 3 details below to pay safely. Your PDF download appears right after payment.
              </p>

              <form onSubmit={handleStartPayment} className="space-y-4">
                <div>
                  <label htmlFor="co-name" className="block text-[13px] font-semibold text-[#0F1E36] mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="co-name"
                    type="text"
                    required
                    minLength={2}
                    autoComplete="name"
                    placeholder="e.g., Priya Nair"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#0F1E36]/15 bg-[#F8FAFC] px-3.5 text-[16px] sm:text-sm text-[#0F1E36] focus:outline-none focus:border-[#0F1E36]"
                  />
                </div>

                <div>
                  <label htmlFor="co-email" className="block text-[13px] font-semibold text-[#0F1E36] mb-1.5">
                    Email Address (for PDF backup link)
                  </label>
                  <input
                    id="co-email"
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    placeholder="you@example.com"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#0F1E36]/15 bg-[#F8FAFC] px-3.5 text-[16px] sm:text-sm text-[#0F1E36] focus:outline-none focus:border-[#0F1E36]"
                  />
                </div>

                <div>
                  <label htmlFor="co-phone" className="block text-[13px] font-semibold text-[#0F1E36] mb-1.5">
                    Mobile Number (for UPI / receipt)
                  </label>
                  <input
                    id="co-phone"
                    type="tel"
                    required
                    minLength={8}
                    autoComplete="tel"
                    inputMode="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full min-h-[48px] rounded-xl border border-[#0F1E36]/15 bg-[#F8FAFC] px-3.5 text-[16px] sm:text-sm text-[#0F1E36] focus:outline-none focus:border-[#0F1E36]"
                  />
                </div>

                <div>
                  <CouponBox
                    bookIds={checkoutBookIds}
                    customerEmail={customerEmail || user?.email}
                    appliedCoupon={appliedCoupon}
                    savedCode={savedCouponCode}
                    onApply={(coupon) => {
                      setAppliedCoupon(coupon);
                      setCouponNotice(null);
                      setCheckoutError(null);
                      if (onSavedCouponChange) onSavedCouponChange(coupon.code);
                    }}
                    onRemove={() => {
                      setAppliedCoupon(null);
                      setCouponNotice(null);
                      if (onSavedCouponChange) onSavedCouponChange('');
                    }}
                  />
                  {couponNotice && (
                    <p className="mt-2 text-xs font-medium text-amber-700">{couponNotice}</p>
                  )}
                </div>

                {checkoutError && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{checkoutError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || verifying}
                  className="w-full min-h-[54px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] disabled:opacity-60 text-white font-semibold text-[16px] transition-colors flex items-center justify-center gap-2 cursor-pointer tabular-nums"
                >
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Opening Payment...'
                      : verifying
                      ? 'Checking Payment...'
                      : `Pay ₹${totalDiscountedPrice} & Download Now`}
                  </span>
                </button>
                <p className="text-[12.5px] text-[#475569] text-center">
                  Pay with UPI, GPay, PhonePe, Cards, or Netbanking &middot; Instant PDF download
                </p>
              </form>
            </div>
          )}
        </div>

        {/* Right: Order Summary (Desktop) & Delivery Reassurance */}
        <aside className="hidden lg:block lg:col-span-5 bg-white border border-[#0F1E36]/10 rounded-2xl p-6">
          <h2 className="text-base font-semibold text-[#0F1E36] mb-4">
            Order Summary {checkoutItems.length > 1 ? `(${checkoutItems.length} books)` : ''}
          </h2>
          <div className="space-y-4 pb-5 border-b border-[#0F1E36]/8 mb-5">
            {checkoutItems.map((item) => (
              <div key={item.id} className="flex items-start gap-3.5">
                <div className="w-16 shrink-0">
                  <BookCover src={item.cover_path} title={item.title} category={item.category} />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[11.5px] font-medium text-[#C84B17]">{item.category}</span>
                  <h3 className="text-sm font-semibold text-[#0F1E36] leading-snug mt-0.5 mb-0.5">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#475569] tabular-nums">
                    {item.page_count} pages &middot; ₹{item.discounted_price}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-sm tabular-nums pb-4 border-b border-[#0F1E36]/8 mb-4">
            {totalRegularPrice > totalBookPrice && (
              <div className="flex justify-between text-[#475569]">
                <span>Regular Price</span>
                <span className="line-through">₹{totalRegularPrice}</span>
              </div>
            )}
            <div className="flex justify-between text-[#475569]">
              <span>Original Price</span>
              <span>₹{totalBookPrice}</span>
            </div>
            {appliedCoupon && couponDiscount > 0 && (
              <div className="flex justify-between text-[#156F44] font-semibold">
                <span>Coupon Discount ({appliedCoupon.code})</span>
                <span>-₹{couponDiscount}</span>
              </div>
            )}
          </div>

          <div className="flex justify-between items-baseline tabular-nums mb-5">
            <span className="text-sm font-semibold text-[#0F1E36]">Final Price</span>
            <span className="text-2xl font-bold text-[#0F1E36]">₹{totalDiscountedPrice}</span>
          </div>

          <div className="bg-[#F8FAFC] p-4 rounded-xl border border-[#0F1E36]/8 space-y-2 text-xs text-[#475569]">
            <p className="font-semibold text-[#0F1E36] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#156F44] shrink-0" aria-hidden="true" />
              <span>What happens after you pay:</span>
            </p>
            <p>&bull; Instant Download PDF buttons on your screen</p>
            <p>&bull; Backup download link sent to your email</p>
            <p>&bull; Saved inside your WE10X My Purchases</p>
          </div>
        </aside>
      </div>

      {/* Gateway Sandbox Verification Modal (when Razorpay live keys aren't set in .env) */}
      {gatewaySession && (
        <div
          className="fixed inset-0 z-50 bg-[#071228]/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gw-title"
        >
          <div className="bg-white rounded-2xl max-w-[440px] w-full max-h-[90dvh] overflow-y-auto shadow-2xl border border-[#0F1E36]/15">
            <div className="bg-[#0F1E36] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-[#FF8E5E] font-semibold">WE10X Checkout Gateway</p>
                <h3 id="gw-title" className="text-base font-bold text-white">
                  Pay ₹{gatewaySession.amount}
                </h3>
              </div>
              <span className="text-xs text-white/75 tabular-nums">{gatewaySession.orderRef}</span>
            </div>

            <div className="p-6 space-y-5">
              <div className="text-xs text-[#475569] bg-[#F8FAFC] p-3 rounded-lg border border-[#0F1E36]/10">
                <strong>Sandbox Gateway Mode:</strong> Live Razorpay keys are not set in environment secrets yet, so you can test verified payment success, failed payment, or cancellation with full server-side verification.
              </div>

              <div>
                <p className="text-xs font-semibold text-[#0F1E36] mb-2">Choose Payment Method</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'upi', label: 'UPI', icon: Smartphone },
                    { id: 'card', label: 'Card', icon: CreditCard },
                    { id: 'netbanking', label: 'Netbanking', icon: Lock },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = sandboxMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSandboxMethod(m.id as 'upi' | 'card' | 'netbanking')}
                        className={`p-2.5 min-h-[56px] rounded-xl border text-xs font-semibold flex flex-col items-center justify-center gap-1 cursor-pointer ${
                          active
                            ? 'border-[#0F1E36] bg-[#0F1E36]/5 text-[#0F1E36]'
                            : 'border-[#0F1E36]/15 text-[#475569]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={handleSandboxSuccess}
                  className="w-full min-h-[48px] rounded-xl bg-[#156F44] hover:bg-[#105735] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {verifying ? 'Verifying with Server...' : `Complete Payment (₹${gatewaySession.amount})`}
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() => handleSandboxOutcome('failed')}
                    className="min-h-[44px] rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                  >
                    Simulate Failed
                  </button>
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() => handleSandboxOutcome('cancelled')}
                    className="min-h-[44px] rounded-xl border border-[#0F1E36]/20 text-[#475569] hover:bg-[#F8FAFC] text-xs font-semibold cursor-pointer"
                  >
                    Cancel Payment
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
