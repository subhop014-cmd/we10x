import { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, CreditCard, Download, Lock, Mail, ShieldCheck, Smartphone } from 'lucide-react';
import { trackCheckoutStarted } from '../lib/analytics.ts';
import { apiFetch, setMemoryAuthToken } from '../lib/api.ts';
import { getBrowserCookie, trackMetaBrowserOnly } from '../lib/metaPixel.ts';
import type { Book, User } from '../types.ts';
import { BookCover } from './BookCover.tsx';

interface CheckoutViewProps {
  slug: string;
  user: User | null;
  onAuthSuccess: (user: User) => void;
  onBack: () => void;
  onGoLibrary: () => void;
  onDownloadOwned: (orderRef: string) => void;
  onPurchaseComplete: () => void;
}

interface PendingGatewaySession {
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
  onAuthSuccess,
  onBack,
  onGoLibrary,
  onDownloadOwned,
  onPurchaseComplete,
}: CheckoutViewProps) {
  const [book, setBook] = useState<Book | null>(null);
  const [purchasedOrderRef, setPurchasedOrderRef] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [gatewaySession, setGatewaySession] = useState<PendingGatewaySession | null>(null);
  const [sandboxMethod, setSandboxMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [verifying, setVerifying] = useState(false);
  const [confirmedOrderRef, setConfirmedOrderRef] = useState<string | null>(null);
  const [confirmedDownloadUrl, setConfirmedDownloadUrl] = useState<string | null>(null);
  const [confirmedEmail, setConfirmedEmail] = useState<string>('');

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerEmail((prev) => prev || user.email);
      setCustomerPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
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
  }, [slug, user?.id]);

  async function handleStartPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!book) return;
    setCheckoutError(null);
    setSubmitting(true);

    trackCheckoutStarted({
      bookSlug: book.slug,
      bookTitle: book.title,
      price: book.discounted_price,
    });

    try {
      const orderSession = await apiFetch<PendingGatewaySession>('/api/checkout/create-order', {
        method: 'POST',
        body: JSON.stringify({
          bookId: book.id,
          customerName,
          customerEmail,
          customerPhone,
          fbp: getBrowserCookie('_fbp') || undefined,
          fbc: getBrowserCookie('_fbc') || undefined,
        }),
      });

      if (orderSession.metaEventId) {
        trackMetaBrowserOnly({
          eventName: 'InitiateCheckout',
          eventId: orderSession.metaEventId,
          value: orderSession.amount,
          currency: orderSession.currency,
          contentIds: [String(orderSession.book.id)],
          contentName: orderSession.book.title,
          numItems: 1,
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
                downloadUrl?: string;
                customerEmail?: string;
                user?: User;
                token?: string;
                metaPurchase?: {
                  eventId: string;
                  value: number;
                  currency: string;
                  contentId: string;
                  contentName: string;
                };
              }>('/api/checkout/verify-payment', {
                method: 'POST',
                body: JSON.stringify({
                  orderRef: orderSession.orderRef,
                  orderAccessToken: orderSession.orderAccessToken,
                  gatewayOrderId: response.razorpay_order_id,
                  gatewayPaymentId: response.razorpay_payment_id,
                  gatewaySignature: response.razorpay_signature,
                  fbp: getBrowserCookie('_fbp') || undefined,
                  fbc: getBrowserCookie('_fbc') || undefined,
                }),
              });
              if (verifyRes.metaPurchase) {
                trackMetaBrowserOnly({
                  eventName: 'Purchase',
                  eventId: verifyRes.metaPurchase.eventId,
                  value: verifyRes.metaPurchase.value,
                  currency: verifyRes.metaPurchase.currency,
                  contentIds: [verifyRes.metaPurchase.contentId],
                  contentName: verifyRes.metaPurchase.contentName,
                  numItems: 1,
                  orderId: verifyRes.orderRef,
                });
              }
              if (verifyRes.token && verifyRes.user) {
                setMemoryAuthToken(verifyRes.token);
                onAuthSuccess(verifyRes.user);
              }
              setConfirmedOrderRef(orderSession.orderRef);
              setConfirmedDownloadUrl(verifyRes.downloadUrl || null);
              setConfirmedEmail(verifyRes.customerEmail || customerEmail);
              setPurchasedOrderRef(orderSession.orderRef);
              onPurchaseComplete();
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
      const customErr = err as Error & { data?: { alreadyOwned?: boolean; orderRef?: string } };
      if (customErr.data?.alreadyOwned && customErr.data?.orderRef) {
        setPurchasedOrderRef(customErr.data.orderRef);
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
        downloadUrl?: string;
        customerEmail?: string;
        user?: User;
        token?: string;
        metaPurchase?: {
          eventId: string;
          value: number;
          currency: string;
          contentId: string;
          contentName: string;
        };
      }>('/api/checkout/verify-payment', {
        method: 'POST',
        body: JSON.stringify({
          orderRef: gatewaySession.orderRef,
          orderAccessToken: gatewaySession.orderAccessToken,
          gatewayOrderId: gatewaySession.gatewayOrderId,
          gatewayPaymentId: fakePayId,
          challengeToken: gatewaySession.challengeToken,
          fbp: getBrowserCookie('_fbp') || undefined,
          fbc: getBrowserCookie('_fbc') || undefined,
        }),
      });
      if (verifyRes.metaPurchase) {
        trackMetaBrowserOnly({
          eventName: 'Purchase',
          eventId: verifyRes.metaPurchase.eventId,
          value: verifyRes.metaPurchase.value,
          currency: verifyRes.metaPurchase.currency,
          contentIds: [verifyRes.metaPurchase.contentId],
          contentName: verifyRes.metaPurchase.contentName,
          numItems: 1,
          orderId: verifyRes.orderRef,
        });
      }
      if (verifyRes.token && verifyRes.user) {
        setMemoryAuthToken(verifyRes.token);
        onAuthSuccess(verifyRes.user);
      }
      setConfirmedOrderRef(gatewaySession.orderRef);
      setConfirmedDownloadUrl(verifyRes.downloadUrl || null);
      setConfirmedEmail(verifyRes.customerEmail || customerEmail);
      setPurchasedOrderRef(gatewaySession.orderRef);
      setGatewaySession(null);
      onPurchaseComplete();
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

  if (error || !book) {
    return (
      <div className="max-w-[920px] mx-auto px-5 py-14 text-center">
        <h2 className="text-xl font-bold text-[#0B1B3A] mb-2">Checkout unavailable</h2>
        <p className="text-sm text-[#4A5568] mb-6">{error || 'Book not found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-lg bg-[#0B1B3A] text-white text-sm font-semibold cursor-pointer"
        >
          Back to Catalog
        </button>
      </div>
    );
  }

  // Confirmed Purchase Thank-You Screen with direct PDF download link & email copy notice
  if (confirmedOrderRef) {
    return (
      <div className="max-w-[640px] mx-auto px-5 py-16">
        <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-6 sm:p-8 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[#EAF7F0] text-[#156F44] flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-medium text-[#0F1E36] mb-2">
            Thank you! Your download is ready
          </h1>
          <p className="text-sm text-[#334155] mb-3">
            Payment verified for <strong>{book.title}</strong>.
          </p>
          {confirmedEmail && (
            <p className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#047857] bg-[#ECFDF5] border border-[#10B981]/25 px-3 py-1.5 rounded-lg mb-6">
              <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>We&apos;ve also emailed your download link to {confirmedEmail}</span>
            </p>
          )}

          <div className="bg-[#F8F8F6] border border-[#0F1E36]/8 rounded-xl p-4 text-left text-sm space-y-2 mb-7 tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#526071]">Order Reference</span>
              <span className="font-semibold text-[#0F1E36]">{confirmedOrderRef}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#526071]">Amount Paid</span>
              <span className="font-semibold text-[#0F1E36]">₹{book.discounted_price}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#526071]">Status</span>
              <span className="font-semibold text-[#156F44]">Paid &amp; Verified</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            {confirmedDownloadUrl ? (
              <a
                href={confirmedDownloadUrl}
                download={`${book.slug}.pdf`}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#C84B17] hover:from-[#C2410C] hover:to-[#9A3412] text-white font-semibold text-sm shadow-sm cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" /> Download PDF Now
              </a>
            ) : (
              <button
                type="button"
                onClick={() => onDownloadOwned(confirmedOrderRef)}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#C84B17] hover:from-[#C2410C] hover:to-[#9A3412] text-white font-semibold text-sm cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" /> Download PDF Now
              </button>
            )}
            <button
              type="button"
              onClick={onGoLibrary}
              className="inline-flex items-center px-6 py-3.5 rounded-xl bg-[#0F1E36] hover:bg-[#1B3154] text-white font-medium text-sm cursor-pointer"
            >
              Open My Library
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[980px] mx-auto px-5 py-10 md:py-14">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#4A5568] hover:text-[#0B1B3A] mb-7 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Book</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Streamlined 3-Field Instant Checkout (No Account Wall) */}
        <div className="lg:col-span-7">
          {user && purchasedOrderRef ? (
            <div className="bg-white border border-[#0B1B3A]/12 rounded-xl p-7">
              <h2 className="text-xl font-bold text-[#0B1B3A] mb-2">You already own this e-book</h2>
              <p className="text-sm text-[#4A5568] mb-5">
                A verified order ({purchasedOrderRef}) already exists on your account. You can download your PDF immediately without paying again.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onDownloadOwned(purchasedOrderRef)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#0B1B3A] text-white text-sm font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Download PDF
                </button>
                <button
                  type="button"
                  onClick={onGoLibrary}
                  className="px-5 py-3 rounded-lg border border-[#0B1B3A]/20 text-[#0B1B3A] text-sm font-semibold cursor-pointer"
                >
                  Open My Library
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-6 sm:p-8 shadow-xs">
              <h1 className="font-display text-2xl font-medium text-[#0F1E36] mb-1">
                Fast Checkout — Get Instant PDF Access
              </h1>
              <p className="text-sm text-[#526071] mb-6">
                Enter your details below to pay via UPI, GPay, PhonePe, or Cards. Your download link appears right after payment and is also emailed to you.
              </p>

              <form onSubmit={handleStartPayment} className="space-y-4">
                <div>
                  <label htmlFor="co-name" className="block text-xs font-semibold text-[#0F1E36] mb-1">
                    Full Name
                  </label>
                  <input
                    id="co-name"
                    type="text"
                    required
                    minLength={2}
                    placeholder="e.g., Priya Nair"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full min-h-[46px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3.5 text-sm text-[#0F1E36]"
                  />
                </div>

                <div>
                  <label htmlFor="co-email" className="block text-xs font-semibold text-[#0F1E36] mb-1">
                    Email Address (we send your PDF download link here)
                  </label>
                  <input
                    id="co-email"
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full min-h-[46px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3.5 text-sm text-[#0F1E36]"
                  />
                </div>

                <div>
                  <label htmlFor="co-phone" className="block text-xs font-semibold text-[#0F1E36] mb-1">
                    Phone Number (for UPI / order receipt)
                  </label>
                  <input
                    id="co-phone"
                    type="tel"
                    required
                    minLength={8}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full min-h-[46px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3.5 text-sm text-[#0F1E36]"
                  />
                </div>

                {checkoutError && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{checkoutError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || verifying}
                  className="w-full min-h-[52px] rounded-xl bg-gradient-to-r from-[#EA580C] to-[#C84B17] hover:from-[#C2410C] hover:to-[#9A3412] disabled:opacity-60 text-white font-semibold text-[15.5px] shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Initializing Payment...'
                      : verifying
                      ? 'Verifying Payment...'
                      : `Pay ₹${book.discounted_price} & Download Now`}
                  </span>
                </button>
                <p className="text-[12px] text-[#526071] text-center">
                  Instant PDF download &bull; UPI / GPay / PhonePe / Cards &bull; 7-day refund
                </p>
              </form>
            </div>
          )}
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5 bg-white border border-[#0F1E36]/8 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#0F1E36] mb-4">Order Summary</h2>
          <div className="flex gap-4 pb-5 border-b border-[#0F1E36]/8 mb-5">
            <div className="w-20 shrink-0">
              <BookCover src={book.cover_path} title={book.title} category={book.category} />
            </div>
            <div>
              <span className="text-[11.5px] font-medium text-[#C84B17]">{book.category}</span>
              <h3 className="text-sm font-semibold text-[#0F1E36] leading-snug mt-0.5 mb-1">
                {book.title}
              </h3>
              <p className="text-xs text-[#526071] tabular-nums">{book.page_count} pages &middot; PDF</p>
            </div>
          </div>

          <div className="space-y-2 text-sm tabular-nums pb-4 border-b border-[#0F1E36]/8 mb-4">
            <div className="flex justify-between text-[#526071]">
              <span>Original Price</span>
              <span className="line-through">₹{book.original_price}</span>
            </div>
            <div className="flex justify-between text-[#526071]">
              <span>Offer Price</span>
              <span>₹{book.discounted_price}</span>
            </div>
          </div>

          <div className="flex justify-between items-baseline tabular-nums mb-5">
            <span className="text-sm font-semibold text-[#0F1E36]">Total Payable</span>
            <span className="text-2xl font-semibold text-[#0F1E36]">₹{book.discounted_price}</span>
          </div>

          <div className="flex items-start gap-2 text-xs text-[#526071] bg-[#F8F8F6] p-3 rounded-lg border border-[#0F1E36]/8">
            <ShieldCheck className="w-4 h-4 text-[#156F44] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Payment is verified directly with the gateway on our server before unlocking your private PDF download.
            </span>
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
          <div className="bg-white rounded-2xl max-w-[440px] w-full overflow-hidden shadow-2xl border border-[#0B1B3A]/15">
            <div className="bg-[#0B1B3A] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-[#FF8E5E] font-semibold">WE10X Checkout Gateway</p>
                <h3 id="gw-title" className="text-base font-bold text-white">
                  Pay ₹{gatewaySession.amount}
                </h3>
              </div>
              <span className="text-xs text-white/75 tabular-nums">{gatewaySession.orderRef}</span>
            </div>

            <div className="p-6 space-y-5">
              <div className="text-xs text-[#4A5568] bg-[#FAFAF7] p-3 rounded-lg border border-[#0B1B3A]/10">
                <strong>Sandbox Gateway Mode:</strong> Live Razorpay keys are not set in environment secrets yet, so you can test verified payment success, failed payment, or cancellation with full server-side verification.
              </div>

              <div>
                <p className="text-xs font-semibold text-[#0B1B3A] mb-2">Choose Payment Method</p>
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
                        className={`p-2.5 rounded-lg border text-xs font-semibold flex flex-col items-center gap-1 cursor-pointer ${
                          active
                            ? 'border-[#0B1B3A] bg-[#0B1B3A]/5 text-[#0B1B3A]'
                            : 'border-[#0B1B3A]/15 text-[#4A5568]'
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
                  className="w-full min-h-[46px] rounded-lg bg-[#156F44] hover:bg-[#105735] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {verifying ? 'Verifying with Server...' : `Complete Payment (₹${gatewaySession.amount})`}
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() => handleSandboxOutcome('failed')}
                    className="min-h-[40px] rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                  >
                    Simulate Failed
                  </button>
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() => handleSandboxOutcome('cancelled')}
                    className="min-h-[40px] rounded-lg border border-[#0B1B3A]/20 text-[#4A5568] hover:bg-[#F3F2EC] text-xs font-semibold cursor-pointer"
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
