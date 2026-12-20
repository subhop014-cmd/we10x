import { useEffect, useState } from 'react';
import { CheckCircle2, Tag, X } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { AppliedCouponSummary } from '../types.ts';

interface CouponBoxProps {
  bookIds: number[];
  customerEmail?: string;
  appliedCoupon: AppliedCouponSummary | null;
  savedCode?: string;
  onApply: (coupon: AppliedCouponSummary) => void;
  onRemove: () => void;
}

export function CouponBox({
  bookIds,
  customerEmail,
  appliedCoupon,
  savedCode = '',
  onApply,
  onRemove,
}: CouponBoxProps) {
  const [codeInput, setCodeInput] = useState(appliedCoupon?.code || savedCode || '');
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (appliedCoupon?.code) {
      setCodeInput(appliedCoupon.code);
      setError(null);
    }
  }, [appliedCoupon?.code]);

  async function handleValidate(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const trimmed = codeInput.trim().toUpperCase();
    setError(null);
    setNotice(null);

    if (!trimmed) {
      setError('Please enter a coupon code.');
      return;
    }
    if (appliedCoupon && appliedCoupon.code === trimmed) {
      setError(`Coupon "${trimmed}" is already applied.`);
      return;
    }
    if (bookIds.length === 0) {
      setError('Add a book before applying a coupon.');
      return;
    }

    setApplying(true);
    try {
      const data = await apiFetch<{ valid: boolean; coupon?: AppliedCouponSummary; error?: string }>(
        '/api/coupons/validate',
        {
          method: 'POST',
          body: JSON.stringify({
            code: trimmed,
            bookIds,
            customerEmail: customerEmail || undefined,
          }),
        }
      );
      if (data.valid && data.coupon) {
        onApply(data.coupon);
        setNotice(data.coupon.message);
        setError(null);
      } else {
        setError(data.error || 'Could not apply coupon code.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired coupon code.');
    } finally {
      setApplying(false);
    }
  }

  function handleClear() {
    setCodeInput('');
    setError(null);
    setNotice(null);
    onRemove();
  }

  return (
    <div className="bg-[#F8FAFC] border border-[#0F1E36]/12 rounded-xl p-4">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0F1E36]">
          <Tag className="w-4 h-4 text-[#C84B17]" aria-hidden="true" />
          <span>Have a Coupon Code?</span>
        </span>
        {appliedCoupon && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline min-h-[32px] px-1.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Remove Coupon</span>
          </button>
        )}
      </div>

      {appliedCoupon ? (
        <div className="bg-[#EAF7F0] border border-[#156F44]/25 rounded-xl p-3 flex items-start justify-between gap-3">
          <div className="min-w-0 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#156F44] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-[#156F44]">
                {appliedCoupon.code} applied (-₹{appliedCoupon.discountAmount})
              </p>
              <p className="text-[12px] text-[#156F44]/90 mt-0.5">
                {notice || appliedCoupon.message}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClear}
            aria-label="Remove coupon"
            className="text-xs font-semibold text-[#156F44] underline shrink-0 min-h-[32px] cursor-pointer"
          >
            Remove
          </button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value.toUpperCase());
              if (error) setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleValidate();
              }
            }}
            placeholder="Enter coupon code"
            aria-label="Coupon code"
            autoCapitalize="characters"
            className="flex-1 min-h-[46px] rounded-xl border border-[#0F1E36]/15 bg-white px-3.5 text-[16px] sm:text-sm font-medium uppercase tracking-wide text-[#0F1E36] placeholder:normal-case placeholder:font-normal placeholder:tracking-normal focus:outline-none focus:border-[#0F1E36]"
          />
          <button
            type="button"
            disabled={applying}
            onClick={() => void handleValidate()}
            className="w-full sm:w-auto px-5 min-h-[46px] rounded-xl bg-[#0F1E36] hover:bg-[#1B3154] disabled:opacity-60 text-white text-[14px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {applying ? 'Checking...' : 'Apply Coupon'}
          </button>
        </div>
      )}

      {error && (
        <p className="mt-2 text-xs font-medium text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
