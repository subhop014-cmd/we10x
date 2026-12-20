import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, X } from 'lucide-react';
import type { SiteSettings } from '../types.ts';

interface StorefrontPopupProps {
  settings: SiteSettings;
  suppressed?: boolean;
  preview?: boolean;
  onNavigate?: (path: string) => void;
  onApplyCoupon?: (code: string) => void;
}

function isSafeUrl(url: string): boolean {
  const raw = url.trim();
  if (!raw) return false;
  if (raw.startsWith('/') && !raw.startsWith('//')) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

function getReadableButtonText(hex: string): string {
  const clean = isHexColor(hex) ? hex.trim().slice(1) : 'C84B17';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0F1E36' : '#FFFFFF';
}

function getPopupStorageKey(settings: SiteSettings): string {
  const signature = [
    settings.popupTitle,
    settings.popupBody.slice(0, 40),
    settings.popupCouponCode,
    settings.popupCtaLink,
  ].join('|');
  let hash = 0;
  for (let i = 0; i < signature.length; i += 1) {
    hash = (hash * 31 + signature.charCodeAt(i)) | 0;
  }
  return `we10x_popup_dismissed_${Math.abs(hash).toString(36)}`;
}

function wasDismissed(key: string, frequency: SiteSettings['popupFrequency']): boolean {
  if (frequency === 'always') return false;
  try {
    if (frequency === 'once_per_session') {
      return window.sessionStorage.getItem(key) === '1';
    }
    const raw = window.localStorage.getItem(key);
    if (!raw) return false;
    const timestamp = Number(raw);
    if (!Number.isFinite(timestamp)) return false;
    return Date.now() - timestamp < 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

function markDismissed(key: string, frequency: SiteSettings['popupFrequency']) {
  if (frequency === 'always') return;
  try {
    if (frequency === 'once_per_session') {
      window.sessionStorage.setItem(key, '1');
    } else {
      window.localStorage.setItem(key, String(Date.now()));
    }
  } catch {
    // Storage unavailable (private mode, etc.)
  }
}

interface PopupCardProps {
  settings: SiteSettings;
  titleId: string;
  preview?: boolean;
  copied: boolean;
  closeBtnRef?: React.RefObject<HTMLButtonElement | null>;
  onCopyCoupon: () => void;
  onClose: () => void;
  onCtaClick: () => void;
}

function PopupCard({
  settings,
  titleId,
  preview = false,
  copied,
  closeBtnRef,
  onCopyCoupon,
  onClose,
  onCtaClick,
}: PopupCardProps) {
  const bgColor = isHexColor(settings.popupBgColor) ? settings.popupBgColor : '#FFFFFF';
  const textColor = isHexColor(settings.popupTextColor) ? settings.popupTextColor : '#0F1E36';
  const accentColor = isHexColor(settings.popupAccentColor) ? settings.popupAccentColor : '#C84B17';
  const buttonTextColor = getReadableButtonText(accentColor);
  const safeImage = isSafeUrl(settings.popupImageUrl) ? settings.popupImageUrl.trim() : '';
  const safeLink = isSafeUrl(settings.popupCtaLink) ? settings.popupCtaLink.trim() : '';
  const couponCode = settings.popupCouponCode.trim().toUpperCase();
  const hasCta = Boolean(settings.popupCtaText.trim());
  const isExternalLink = safeLink.startsWith('http://') || safeLink.startsWith('https://');

  return (
    <div
      style={{ backgroundColor: bgColor, color: textColor }}
      className={`relative w-full overflow-hidden shadow-2xl border border-[#0F1E36]/10 ${
        preview
          ? 'rounded-2xl max-w-[400px] mx-auto'
          : 'popup-panel rounded-t-3xl sm:rounded-2xl max-w-[440px] max-h-[85dvh] overflow-y-auto'
      }`}
    >
      {/* Mobile drag indicator */}
      {!preview && (
        <div className="sm:hidden flex justify-center pt-2.5 pb-1" aria-hidden="true">
          <span
            className="w-10 h-1 rounded-full opacity-20"
            style={{ backgroundColor: textColor }}
          />
        </div>
      )}

      {/* Close button */}
      <button
        ref={closeBtnRef}
        type="button"
        onClick={onClose}
        aria-label="Close popup"
        className={`inline-flex items-center justify-center w-11 h-11 rounded-full transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
          safeImage
            ? 'absolute top-3 right-3 z-10 bg-white/92 text-[#0F1E36] shadow-md hover:bg-white'
            : 'absolute top-2.5 right-2.5 z-10 opacity-70 hover:opacity-100 hover:bg-black/5'
        }`}
        style={!safeImage ? { color: textColor } : undefined}
      >
        <X className="w-5 h-5" aria-hidden="true" />
      </button>

      {/* Optional Banner / Cover Image */}
      {safeImage && (
        <div className="w-full h-40 sm:h-44 overflow-hidden bg-[#F1F5F9]">
          <img
            src={safeImage}
            alt=""
            className="w-full h-full object-cover"
            loading="eager"
          />
        </div>
      )}

      {/* Body Content */}
      <div className={`px-5 sm:px-7 ${safeImage ? 'pt-5' : 'pt-7 sm:pt-8'} pb-6 sm:pb-7 ${!preview ? 'pb-[max(1.5rem,env(safe-area-inset-bottom))]' : ''}`}>
        {settings.popupTitle.trim() && (
          <h2
            id={titleId}
            className="font-display text-[22px] sm:text-[25px] font-medium leading-tight tracking-tight pr-8 text-balance"
          >
            {settings.popupTitle.trim()}
          </h2>
        )}

        {settings.popupBody.trim() && (
          <p className="mt-2.5 text-[14.5px] sm:text-[15px] leading-relaxed opacity-85 whitespace-pre-line">
            {settings.popupBody.trim()}
          </p>
        )}

        {/* Optional Coupon Copy Box */}
        {couponCode && (
          <div
            className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-dashed px-3.5 py-2.5"
            style={{ borderColor: accentColor, backgroundColor: `${accentColor}12` }}
          >
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider opacity-70">
                Coupon Code
              </p>
              <p className="text-[16px] font-bold tracking-wider truncate tabular-nums">
                {couponCode}
              </p>
            </div>
            <button
              type="button"
              onClick={onCopyCoupon}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-lg text-[13px] font-semibold shrink-0 transition-opacity hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: accentColor, color: buttonTextColor }}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-5 flex flex-col gap-2">
          {hasCta && (isExternalLink && !preview ? (
            <a
              href={safeLink}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="w-full min-h-[48px] px-5 rounded-xl text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-92 shadow-sm"
              style={{ backgroundColor: accentColor, color: buttonTextColor }}
            >
              <span>{settings.popupCtaText.trim()}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          ) : (
            <button
              type="button"
              onClick={onCtaClick}
              className="w-full min-h-[48px] px-5 rounded-xl text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-92 shadow-sm cursor-pointer"
              style={{ backgroundColor: accentColor, color: buttonTextColor }}
            >
              <span>{settings.popupCtaText.trim()}</span>
              {safeLink && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
            </button>
          ))}

          {settings.popupDismissText.trim() && (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] px-4 rounded-xl text-[13.5px] font-medium opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
              style={{ color: textColor }}
            >
              {settings.popupDismissText.trim()}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function StorefrontPopup({
  settings,
  suppressed = false,
  preview = false,
  onNavigate,
  onApplyCoupon,
}: StorefrontPopupProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();
  const hasContent = Boolean(settings.popupTitle.trim() || settings.popupBody.trim());
  const storageKey = getPopupStorageKey(settings);

  useEffect(() => {
    if (preview) return;
    if (!settings.popupEnabled || !hasContent || suppressed) {
      setOpen(false);
      return;
    }
    if (wasDismissed(storageKey, settings.popupFrequency)) {
      return;
    }
    const delayMs = Math.max(0, Math.min(30, Number(settings.popupDelaySeconds) || 0)) * 1000;
    const timer = window.setTimeout(() => {
      setOpen(true);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [
    preview,
    settings.popupEnabled,
    settings.popupDelaySeconds,
    settings.popupFrequency,
    hasContent,
    suppressed,
    storageKey,
  ]);

  useEffect(() => {
    if (preview || !open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeBtnRef.current?.focus(), 60);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        markDismissed(storageKey, settings.popupFrequency);
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [preview, open, storageKey, settings.popupFrequency]);

  function handleCopyCoupon() {
    const code = settings.popupCouponCode.trim().toUpperCase();
    if (!code) return;
    if (!preview && onApplyCoupon) {
      onApplyCoupon(code);
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  function handleClose() {
    if (preview) return;
    markDismissed(storageKey, settings.popupFrequency);
    setOpen(false);
  }

  function handleCtaClick() {
    if (preview) return;
    const code = settings.popupCouponCode.trim().toUpperCase();
    if (code && onApplyCoupon) {
      onApplyCoupon(code);
    }
    markDismissed(storageKey, settings.popupFrequency);
    setOpen(false);
    const link = isSafeUrl(settings.popupCtaLink) ? settings.popupCtaLink.trim() : '';
    if (link && link.startsWith('/') && onNavigate) {
      onNavigate(link);
    }
  }

  if (preview) {
    return (
      <div className="rounded-xl bg-[#0F1E36]/12 p-4 sm:p-6">
        <PopupCard
          settings={settings}
          titleId={titleId}
          preview
          copied={copied}
          onCopyCoupon={handleCopyCoupon}
          onClose={handleClose}
          onCtaClick={handleCtaClick}
        />
      </div>
    );
  }

  if (!open || !settings.popupEnabled || !hasContent || suppressed) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={settings.popupTitle.trim() ? titleId : undefined}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
    >
      {/* Backdrop */}
      <div
        className="popup-backdrop absolute inset-0 bg-[#0F1E36]/55 backdrop-blur-[2px]"
        onClick={handleClose}
        aria-hidden="true"
      />

      {/* Bottom Sheet (mobile) / Centered Dialog (tablet & desktop) */}
      <div className="relative z-10 w-full sm:w-auto flex justify-center">
        <PopupCard
          settings={settings}
          titleId={titleId}
          copied={copied}
          closeBtnRef={closeBtnRef}
          onCopyCoupon={handleCopyCoupon}
          onClose={handleClose}
          onCtaClick={handleCtaClick}
        />
      </div>
    </div>
  );
}
