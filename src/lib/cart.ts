const CART_STORAGE_KEY = 'we10x_cart_v1';

export function readCartBookIds(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed
          .map((id) => Number(id))
          .filter((id) => Number.isInteger(id) && id > 0)
      )
    );
  } catch {
    return [];
  }
}

export function writeCartBookIds(bookIds: number[]): number[] {
  const unique = Array.from(
    new Set(
      bookIds
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0)
    )
  );
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(unique));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
  return unique;
}

const COUPON_STORAGE_KEY = 'we10x_coupon_v1';

export function readSavedCouponCode(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(COUPON_STORAGE_KEY) || '').trim().toUpperCase();
  } catch {
    return '';
  }
}

export function writeSavedCouponCode(code: string | null | undefined): string {
  const clean = String(code || '').trim().toUpperCase();
  if (typeof window !== 'undefined') {
    try {
      if (clean) {
        window.localStorage.setItem(COUPON_STORAGE_KEY, clean);
      } else {
        window.localStorage.removeItem(COUPON_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
  return clean;
}

