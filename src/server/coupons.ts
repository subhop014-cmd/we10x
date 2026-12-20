import { db, type BookRow, type CouponRow } from './db.ts';

export interface ItemDiscountAllocation {
  bookId: number;
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
}

export interface EvaluatedCouponSuccess {
  valid: true;
  couponId: number;
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  originalTotal: number;
  discountAmount: number;
  finalTotal: number;
  eligibleBookIds: number[];
  allocations: ItemDiscountAllocation[];
  message: string;
}

export interface EvaluatedCouponError {
  valid: false;
  status: number;
  error: string;
}

export type EvaluatedCouponResult = EvaluatedCouponSuccess | EvaluatedCouponError;

export function normalizeCouponCode(raw: string): string {
  return String(raw || '').trim().toUpperCase();
}

export function isValidCouponCodeFormat(code: string): boolean {
  return /^[A-Z0-9_-]{3,32}$/.test(code);
}

export function parseEligibleBookIds(raw: string | number[] | null | undefined): number[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(raw.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0))
    );
  }
  const str = String(raw || '').trim();
  if (!str) return [];
  try {
    const parsed = JSON.parse(str);
    if (Array.isArray(parsed)) {
      return Array.from(
        new Set(parsed.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0))
      );
    }
  } catch {
    // Fall back to comma-separated list
  }
  return Array.from(
    new Set(
      str
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0)
    )
  );
}

export function serializeEligibleBookIds(ids: number[]): string {
  const clean = parseEligibleBookIds(ids);
  return clean.length > 0 ? JSON.stringify(clean) : '';
}

export function parseExpiryMs(expiresAt: string | null | undefined): number | null {
  const raw = String(expiresAt || '').trim();
  if (!raw) return null;
  // Date-only format YYYY-MM-DD remains valid until 23:59:59.999 of that date (IST/UTC generous end-of-day)
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const ms = Date.parse(`${raw}T23:59:59.999Z`);
    return Number.isFinite(ms) ? ms : null;
  }
  const normalized = raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`;
  const ms = Date.parse(normalized);
  return Number.isFinite(ms) ? ms : null;
}

export function isCouponExpired(expiresAt: string | null | undefined, nowMs = Date.now()): boolean {
  const expMs = parseExpiryMs(expiresAt);
  if (expMs === null) return false;
  return nowMs > expMs;
}

export function serializeCouponRow(row: CouponRow, discountGivenTotal?: number) {
  return {
    id: Number(row.id),
    code: row.code,
    description: row.description || '',
    discount_type: row.discount_type,
    discount_value: Number(row.discount_value),
    min_purchase_amount: Number(row.min_purchase_amount || 0),
    max_discount_amount: row.max_discount_amount === null ? null : Number(row.max_discount_amount),
    eligible_book_ids: parseEligibleBookIds(row.eligible_book_ids),
    expires_at: row.expires_at || null,
    usage_limit: row.usage_limit === null ? null : Number(row.usage_limit),
    per_user_limit: row.per_user_limit === null ? null : Number(row.per_user_limit),
    is_active: Boolean(row.is_active),
    used_count: Number(row.used_count || 0),
    total_discount_given: typeof discountGivenTotal === 'number' ? discountGivenTotal : undefined,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function evaluateCouponForBooks(params: {
  rawCode: string;
  books: BookRow[];
  userId?: number | null;
  customerEmail?: string | null;
}): EvaluatedCouponResult {
  const code = normalizeCouponCode(params.rawCode);
  if (!code) {
    return { valid: false, status: 400, error: 'Please enter a coupon code.' };
  }
  if (!isValidCouponCodeFormat(code)) {
    return { valid: false, status: 400, error: 'Invalid coupon code format.' };
  }
  if (!params.books || params.books.length === 0) {
    return { valid: false, status: 400, error: 'Add at least one book to apply a coupon.' };
  }

  const coupon = db
    .prepare('SELECT * FROM coupons WHERE UPPER(code) = ? LIMIT 1')
    .get(code) as unknown as CouponRow | undefined;

  if (!coupon) {
    return { valid: false, status: 404, error: `Coupon "${code}" was not found.` };
  }
  if (!coupon.is_active) {
    return { valid: false, status: 400, error: `Coupon "${code}" is currently inactive.` };
  }
  if (isCouponExpired(coupon.expires_at)) {
    return { valid: false, status: 400, error: `Coupon "${code}" has expired.` };
  }

  // Enforce global usage limit based on verified paid coupon_usages rows
  const totalUsedRow = db
    .prepare('SELECT COUNT(*) AS c FROM coupon_usages WHERE coupon_id = ?')
    .get(coupon.id) as { c: number };
  const totalUsed = Number(totalUsedRow?.c || 0);
  if (coupon.usage_limit !== null && totalUsed >= Number(coupon.usage_limit)) {
    return { valid: false, status: 400, error: `Coupon "${code}" has reached its maximum usage limit.` };
  }

  // Enforce per-customer limit when user or customer email is available
  const cleanEmail = String(params.customerEmail || '').trim().toLowerCase();
  const cleanUserId = params.userId ? Number(params.userId) : null;
  if (coupon.per_user_limit !== null && (cleanUserId || cleanEmail)) {
    const userUsedRow = db
      .prepare(
        `
        SELECT COUNT(*) AS c
        FROM coupon_usages
        WHERE coupon_id = ?
          AND (
            (? IS NOT NULL AND user_id = ?)
            OR (? != '' AND LOWER(customer_email) = ?)
          )
      `
      )
      .get(coupon.id, cleanUserId, cleanUserId, cleanEmail, cleanEmail) as { c: number };
    const customerUsed = Number(userUsedRow?.c || 0);
    if (customerUsed >= Number(coupon.per_user_limit)) {
      return {
        valid: false,
        status: 400,
        error: `You have already used coupon "${code}" the maximum allowed times.`,
      };
    }
  }

  const configuredEligibleIds = parseEligibleBookIds(coupon.eligible_book_ids);
  const eligibleSet = new Set<number>(
    configuredEligibleIds.length > 0 ? configuredEligibleIds : params.books.map((b) => b.id)
  );
  const eligibleBooks = params.books.filter((b) => eligibleSet.has(b.id));

  if (eligibleBooks.length === 0) {
    return {
      valid: false,
      status: 400,
      error: `Coupon "${code}" does not apply to the selected book(s).`,
    };
  }

  const totalGross = params.books.reduce((sum, b) => sum + Number(b.discounted_price), 0);
  const eligibleSubtotal = eligibleBooks.reduce((sum, b) => sum + Number(b.discounted_price), 0);
  const minPurchase = Number(coupon.min_purchase_amount || 0);

  if (minPurchase > 0 && eligibleSubtotal < minPurchase) {
    return {
      valid: false,
      status: 400,
      error: `Minimum purchase of ₹${minPurchase} on eligible books is required to use "${code}".`,
    };
  }

  let rawDiscount = 0;
  if (coupon.discount_type === 'percentage') {
    const pct = Math.min(100, Math.max(1, Number(coupon.discount_value)));
    rawDiscount = Math.round((eligibleSubtotal * pct) / 100);
  } else {
    rawDiscount = Math.max(1, Number(coupon.discount_value));
  }

  if (coupon.max_discount_amount !== null) {
    rawDiscount = Math.min(rawDiscount, Number(coupon.max_discount_amount));
  }

  // Keep every item row at least ₹1 to satisfy orders.amount CHECK (amount >= 1) and Razorpay minimum
  const maxDiscountAllowed = eligibleBooks.reduce(
    (sum, b) => sum + Math.max(0, Number(b.discounted_price) - 1),
    0
  );
  const totalDiscount = Math.min(rawDiscount, maxDiscountAllowed);

  if (totalDiscount <= 0) {
    return {
      valid: false,
      status: 400,
      error: `Coupon "${code}" cannot lower the total below ₹${params.books.length}.`,
    };
  }

  // Deterministic largest-remainder proportional discount distribution across eligible items
  const allocMap = new Map<number, ItemDiscountAllocation>();
  for (const b of params.books) {
    const price = Number(b.discounted_price);
    allocMap.set(b.id, {
      bookId: b.id,
      originalAmount: price,
      discountAmount: 0,
      finalAmount: price,
    });
  }

  let allocatedSum = 0;
  const remainders: Array<{ bookId: number; frac: number; headRoom: number }> = [];

  for (const b of eligibleBooks) {
    const price = Number(b.discounted_price);
    const maxItemDiscount = Math.max(0, price - 1);
    const exactShare = (totalDiscount * price) / eligibleSubtotal;
    const baseDiscount = Math.min(maxItemDiscount, Math.floor(exactShare));
    allocatedSum += baseDiscount;
    const entry = allocMap.get(b.id)!;
    entry.discountAmount = baseDiscount;
    entry.finalAmount = price - baseDiscount;
    remainders.push({
      bookId: b.id,
      frac: exactShare - baseDiscount,
      headRoom: maxItemDiscount - baseDiscount,
    });
  }

  let remaining = totalDiscount - allocatedSum;
  remainders.sort((a, b) => b.frac - a.frac || a.bookId - b.bookId);
  while (remaining > 0) {
    let progressed = false;
    for (const r of remainders) {
      if (remaining <= 0) break;
      if (r.headRoom > 0) {
        const entry = allocMap.get(r.bookId)!;
        entry.discountAmount += 1;
        entry.finalAmount -= 1;
        r.headRoom -= 1;
        remaining -= 1;
        progressed = true;
      }
    }
    if (!progressed) break;
  }

  const finalTotal = totalGross - totalDiscount;
  const discountLabel =
    coupon.discount_type === 'percentage'
      ? `${coupon.discount_value}% off`
      : `₹${coupon.discount_value} off`;

  return {
    valid: true,
    couponId: Number(coupon.id),
    code: coupon.code,
    description: coupon.description || '',
    discountType: coupon.discount_type,
    discountValue: Number(coupon.discount_value),
    originalTotal: totalGross,
    discountAmount: totalDiscount,
    finalTotal,
    eligibleBookIds: eligibleBooks.map((b) => b.id),
    allocations: params.books.map((b) => allocMap.get(b.id)!),
    message: `Coupon ${coupon.code} applied (${discountLabel}) — you save ₹${totalDiscount}!`,
  };
}

export function recordCouponUsageOnVerifiedPayment(params: {
  couponId: number | null;
  checkoutRef: string;
  userId: number;
  customerEmail: string;
  discountAmount: number;
}): void {
  if (!params.couponId || params.discountAmount <= 0) return;

  const info = db
    .prepare(
      `
      INSERT OR IGNORE INTO coupon_usages (coupon_id, checkout_ref, user_id, customer_email, discount_amount)
      VALUES (?, ?, ?, ?, ?)
    `
    )
    .run(
      params.couponId,
      params.checkoutRef,
      params.userId,
      params.customerEmail.trim().toLowerCase(),
      params.discountAmount
    );

  if (Number(info.changes) > 0) {
    db.prepare(
      `
      UPDATE coupons
      SET used_count = (SELECT COUNT(*) FROM coupon_usages WHERE coupon_id = ?),
          updated_at = datetime('now')
      WHERE id = ?
    `
    ).run(params.couponId, params.couponId);
  }
}
