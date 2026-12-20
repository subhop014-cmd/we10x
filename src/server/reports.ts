import { db } from './db.ts';
import type { ReportDatePreset } from '../types.ts';

export interface ResolvedDateRange {
  preset: ReportDatePreset;
  from: string | null;
  to: string | null;
  fromSql: string | null;
  toSql: string | null;
  label: string;
}

function formatUtcDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addUtcDays(date: Date, days: number): Date {
  const copy = new Date(date.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export function resolveReportDateRange(
  rawPreset?: string,
  rawFrom?: string,
  rawTo?: string
): ResolvedDateRange {
  const allowed: Set<ReportDatePreset> = new Set([
    'today',
    'yesterday',
    '7d',
    '30d',
    'this_month',
    'last_month',
    'all',
    'custom',
  ]);
  const preset: ReportDatePreset = allowed.has(rawPreset as ReportDatePreset)
    ? (rawPreset as ReportDatePreset)
    : '30d';

  const now = new Date();
  const todayStr = formatUtcDate(now);

  if (preset === 'all') {
    return {
      preset,
      from: null,
      to: null,
      fromSql: null,
      toSql: null,
      label: 'All Time',
    };
  }

  let from = todayStr;
  let to = todayStr;
  let label = 'Last 30 Days';

  if (preset === 'today') {
    from = todayStr;
    to = todayStr;
    label = `Today (${todayStr})`;
  } else if (preset === 'yesterday') {
    const y = formatUtcDate(addUtcDays(now, -1));
    from = y;
    to = y;
    label = `Yesterday (${y})`;
  } else if (preset === '7d') {
    from = formatUtcDate(addUtcDays(now, -6));
    to = todayStr;
    label = 'Last 7 Days';
  } else if (preset === '30d') {
    from = formatUtcDate(addUtcDays(now, -29));
    to = todayStr;
    label = 'Last 30 Days';
  } else if (preset === 'this_month') {
    from = `${todayStr.slice(0, 7)}-01`;
    to = todayStr;
    label = 'This Month';
  } else if (preset === 'last_month') {
    const firstOfThisMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const lastOfPrevMonth = addUtcDays(firstOfThisMonth, -1);
    const firstOfPrevMonth = new Date(
      Date.UTC(lastOfPrevMonth.getUTCFullYear(), lastOfPrevMonth.getUTCMonth(), 1)
    );
    from = formatUtcDate(firstOfPrevMonth);
    to = formatUtcDate(lastOfPrevMonth);
    label = 'Last Month';
  } else if (preset === 'custom') {
    const validFrom = /^\d{4}-\d{2}-\d{2}$/.test(String(rawFrom || '').trim())
      ? String(rawFrom).trim()
      : formatUtcDate(addUtcDays(now, -29));
    const validTo = /^\d{4}-\d{2}-\d{2}$/.test(String(rawTo || '').trim())
      ? String(rawTo).trim()
      : todayStr;
    from = validFrom <= validTo ? validFrom : validTo;
    to = validFrom <= validTo ? validTo : validFrom;
    label = `${from} to ${to}`;
  }

  return {
    preset,
    from,
    to,
    fromSql: `${from} 00:00:00`,
    toSql: `${to} 23:59:59`,
    label,
  };
}

function buildDateWhere(columnExpr: string, range: ResolvedDateRange): { sql: string; params: string[] } {
  if (!range.fromSql || !range.toSql) {
    return { sql: '1=1', params: [] };
  }
  return {
    sql: `${columnExpr} >= ? AND ${columnExpr} <= ?`,
    params: [range.fromSql, range.toSql],
  };
}

export function generateAdminReports(params: {
  preset?: string;
  from?: string;
  to?: string;
  search?: string;
}) {
  const range = resolveReportDateRange(params.preset, params.from, params.to);
  const search = String(params.search || '').trim();
  const searchPattern = search ? `%${search.toLowerCase()}%` : '';

  // Effective order date: paid_at when paid, created_at otherwise
  const orderDateExpr = 'COALESCE(o.paid_at, o.created_at)';
  const orderDateCond = buildDateWhere(orderDateExpr, range);
  const createdDateCond = buildDateWhere('o.created_at', range);
  const eventDateCond = buildDateWhere('e.created_at', range);
  const usageDateCond = buildDateWhere('cu.created_at', range);
  const custDateCond = buildDateWhere('u.created_at', range);

  const now = new Date();
  const todayStart = `${formatUtcDate(now)} 00:00:00`;
  const monthStart = `${formatUtcDate(now).slice(0, 7)}-01 00:00:00`;

  // 1. Summary KPIs (Global customer/book/coupon totals + period activity)
  const orderSummaryRow = db
    .prepare(
      `
      SELECT
        COUNT(CASE WHEN o.status = 'paid' THEN 1 END) AS totalSales,
        COUNT(*) AS totalOrders,
        COALESCE(SUM(CASE WHEN o.status = 'paid' THEN o.amount ELSE 0 END), 0) AS totalRevenue,
        COALESCE(SUM(CASE WHEN o.status = 'paid' THEN COALESCE(o.original_amount, o.amount) ELSE 0 END), 0) AS grossRevenue,
        COALESCE(SUM(CASE WHEN o.status = 'paid' THEN COALESCE(o.discount_amount, 0) ELSE 0 END), 0) AS totalDiscountsGiven,
        COUNT(CASE WHEN o.status = 'paid' THEN 1 END) AS successfulPayments,
        COUNT(CASE WHEN o.status = 'failed' THEN 1 END) AS failedPayments,
        COUNT(CASE WHEN o.status = 'pending' THEN 1 END) AS pendingPayments,
        COUNT(CASE WHEN o.status = 'cancelled' THEN 1 END) AS cancelledPayments
      FROM orders o
      WHERE ${orderDateCond.sql}
    `
    )
    .get(...orderDateCond.params) as Record<string, number>;

  const totalCustomersRow = db
    .prepare(`SELECT COUNT(*) AS c FROM users WHERE role = 'customer'`)
    .get() as { c: number };
  const newCustomersRow = db
    .prepare(`SELECT COUNT(*) AS c FROM users u WHERE u.role = 'customer' AND ${custDateCond.sql}`)
    .get(...custDateCond.params) as { c: number };
  const totalBooksRow = db
    .prepare(`SELECT COUNT(*) AS c FROM books WHERE is_combo = 0`)
    .get() as { c: number };
  const totalCouponsCreatedRow = db
    .prepare(`SELECT COUNT(*) AS c FROM coupons`)
    .get() as { c: number };
  const totalCouponsUsedRow = db
    .prepare(`SELECT COUNT(*) AS c FROM coupon_usages cu WHERE ${usageDateCond.sql}`)
    .get(...usageDateCond.params) as { c: number };

  const trackingSummaryRow = db
    .prepare(
      `
      SELECT
        COUNT(CASE WHEN e.event_type = 'impression' THEN 1 END) AS totalImpressions,
        COUNT(DISTINCT CASE WHEN e.event_type = 'impression' THEN e.visitor_id END) AS uniqueImpressions,
        COUNT(CASE WHEN e.event_type = 'click' THEN 1 END) AS totalClicks
      FROM book_events e
      JOIN books b ON b.id = e.book_id AND b.is_combo = 0
      WHERE ${eventDateCond.sql}
    `
    )
    .get(...eventDateCond.params) as {
    totalImpressions: number;
    uniqueImpressions: number;
    totalClicks: number;
  };

  const totalImpressions = Number(trackingSummaryRow?.totalImpressions || 0);
  const totalClicks = Number(trackingSummaryRow?.totalClicks || 0);
  const overallCtr = totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0;

  // 2. Sales Breakdowns (Daily / Weekly / Monthly / Yearly)
  const buildSalesGrouping = (periodExpr: string) =>
    db
      .prepare(
        `
        SELECT
          ${periodExpr} AS period,
          COUNT(CASE WHEN o.status = 'paid' THEN 1 END) AS sales,
          COUNT(*) AS orders,
          COALESCE(SUM(CASE WHEN o.status = 'paid' THEN o.amount ELSE 0 END), 0) AS revenue,
          COALESCE(SUM(CASE WHEN o.status = 'paid' THEN COALESCE(o.discount_amount, 0) ELSE 0 END), 0) AS discounts
        FROM orders o
        WHERE ${orderDateCond.sql}
        GROUP BY period
        ORDER BY period ASC
      `
      )
      .all(...orderDateCond.params) as Array<{
      period: string;
      sales: number;
      orders: number;
      revenue: number;
      discounts: number;
    }>;

  const salesBreakdown = {
    daily: buildSalesGrouping(`substr(${orderDateExpr}, 1, 10)`),
    weekly: buildSalesGrouping(`strftime('%Y-W%W', ${orderDateExpr})`),
    monthly: buildSalesGrouping(`substr(${orderDateExpr}, 1, 7)`),
    yearly: buildSalesGrouping(`substr(${orderDateExpr}, 1, 4)`),
  };

  // 3. Book Reports + Impressions + Clicks + CTR
  const bookSearchSql = searchPattern ? `AND LOWER(b.title || ' ' || b.category) LIKE ?` : '';
  const bookParams = [
    todayStart,
    monthStart,
    todayStart,
    monthStart,
    ...eventDateCond.params,
    ...orderDateCond.params,
    ...(searchPattern ? [searchPattern] : []),
  ];

  const bookRows = db
    .prepare(
      `
      SELECT
        b.id AS bookId,
        b.title,
        b.slug,
        b.category,
        b.discounted_price AS price,
        b.published,
        COALESCE(ev.impressions, 0) AS impressions,
        COALESCE(ev.uniqueImpressions, 0) AS uniqueImpressions,
        COALESCE(ev_now.dailyImpressions, 0) AS dailyImpressions,
        COALESCE(ev_now.monthlyImpressions, 0) AS monthlyImpressions,
        COALESCE(ev.clicks, 0) AS clicks,
        COALESCE(ev.uniqueClicks, 0) AS uniqueClicks,
        COALESCE(ev_now.dailyClicks, 0) AS dailyClicks,
        COALESCE(ev_now.monthlyClicks, 0) AS monthlyClicks,
        COALESCE(ord.purchases, 0) AS purchases,
        COALESCE(ord.revenue, 0) AS revenue,
        COALESCE(ord.discounts, 0) AS discounts
      FROM books b
      LEFT JOIN (
        SELECT
          e.book_id,
          COUNT(CASE WHEN e.event_type = 'impression' THEN 1 END) AS impressions,
          COUNT(DISTINCT CASE WHEN e.event_type = 'impression' THEN e.visitor_id END) AS uniqueImpressions,
          COUNT(CASE WHEN e.event_type = 'click' THEN 1 END) AS clicks,
          COUNT(DISTINCT CASE WHEN e.event_type = 'click' THEN e.visitor_id END) AS uniqueClicks
        FROM book_events e
        WHERE ${eventDateCond.sql}
        GROUP BY e.book_id
      ) ev ON ev.book_id = b.id
      LEFT JOIN (
        SELECT
          e.book_id,
          COUNT(CASE WHEN e.event_type = 'impression' AND e.created_at >= ? THEN 1 END) AS dailyImpressions,
          COUNT(CASE WHEN e.event_type = 'impression' AND e.created_at >= ? THEN 1 END) AS monthlyImpressions,
          COUNT(CASE WHEN e.event_type = 'click' AND e.created_at >= ? THEN 1 END) AS dailyClicks,
          COUNT(CASE WHEN e.event_type = 'click' AND e.created_at >= ? THEN 1 END) AS monthlyClicks
        FROM book_events e
        GROUP BY e.book_id
      ) ev_now ON ev_now.book_id = b.id
      LEFT JOIN (
        SELECT
          o.book_id,
          COUNT(CASE WHEN o.status = 'paid' THEN 1 END) AS purchases,
          COALESCE(SUM(CASE WHEN o.status = 'paid' THEN o.amount ELSE 0 END), 0) AS revenue,
          COALESCE(SUM(CASE WHEN o.status = 'paid' THEN COALESCE(o.discount_amount, 0) ELSE 0 END), 0) AS discounts
        FROM orders o
        WHERE ${orderDateCond.sql}
        GROUP BY o.book_id
      ) ord ON ord.book_id = b.id
      WHERE b.is_combo = 0 ${bookSearchSql}
      ORDER BY purchases DESC, revenue DESC, impressions DESC, b.id ASC
    `
    )
    .all(...bookParams) as Array<Record<string, unknown>>;

  const bookReports = bookRows.map((r) => {
    const impr = Number(r.impressions || 0);
    const clk = Number(r.clicks || 0);
    return {
      bookId: Number(r.bookId),
      title: String(r.title),
      slug: String(r.slug),
      category: String(r.category),
      price: Number(r.price || 0),
      published: Boolean(r.published),
      impressions: impr,
      uniqueImpressions: Number(r.uniqueImpressions || 0),
      dailyImpressions: Number(r.dailyImpressions || 0),
      monthlyImpressions: Number(r.monthlyImpressions || 0),
      clicks: clk,
      uniqueClicks: Number(r.uniqueClicks || 0),
      dailyClicks: Number(r.dailyClicks || 0),
      monthlyClicks: Number(r.monthlyClicks || 0),
      ctr: impr > 0 ? Number(((clk / impr) * 100).toFixed(2)) : 0,
      purchases: Number(r.purchases || 0),
      revenue: Number(r.revenue || 0),
      discounts: Number(r.discounts || 0),
    };
  });

  // 4. Tracking Timeline (Impressions & Clicks over time)
  const trackingTimeline = db
    .prepare(
      `
      SELECT
        substr(e.created_at, 1, 10) AS date,
        COUNT(CASE WHEN e.event_type = 'impression' THEN 1 END) AS impressions,
        COUNT(CASE WHEN e.event_type = 'click' THEN 1 END) AS clicks
      FROM book_events e
      JOIN books b ON b.id = e.book_id AND b.is_combo = 0
      WHERE ${eventDateCond.sql}
      GROUP BY date
      ORDER BY date ASC
    `
    )
    .all(...eventDateCond.params) as Array<{ date: string; impressions: number; clicks: number }>;

  // 5. Customer Reports
  const custSearchSql = searchPattern
    ? `AND LOWER(u.name || ' ' || u.email || ' ' || u.phone) LIKE ?`
    : '';
  const customerParams = [
    ...orderDateCond.params,
    ...createdDateCond.params,
    ...(searchPattern ? [searchPattern] : []),
  ];
  const custRows = db
    .prepare(
      `
      SELECT
        u.id,
        u.name,
        u.email,
        u.phone,
        u.status,
        u.created_at,
        COUNT(CASE WHEN o.status = 'paid' AND ${orderDateCond.sql} THEN 1 END) AS paidOrders,
        COUNT(CASE WHEN ${createdDateCond.sql} THEN 1 END) AS totalOrders,
        COALESCE(SUM(CASE WHEN o.status = 'paid' AND ${orderDateCond.sql} THEN o.amount ELSE 0 END), 0) AS totalSpent
      FROM users u
      LEFT JOIN orders o ON o.user_id = u.id
      WHERE u.role = 'customer' ${custSearchSql}
      GROUP BY u.id
      ORDER BY totalSpent DESC, paidOrders DESC, u.id DESC
    `
    )
    .all(
      ...orderDateCond.params,
      ...createdDateCond.params,
      ...orderDateCond.params,
      ...(searchPattern ? [searchPattern] : [])
    ) as Array<Record<string, unknown>>;
  void customerParams;

  const customerReports = custRows.map((c) => {
    const createdAt = String(c.created_at || '');
    const isNew =
      range.fromSql && range.toSql
        ? createdAt >= range.fromSql && createdAt <= range.toSql
        : true;
    return {
      id: Number(c.id),
      name: String(c.name),
      email: String(c.email),
      phone: String(c.phone || ''),
      status: (c.status === 'disabled' ? 'disabled' : 'active') as 'active' | 'disabled',
      created_at: createdAt,
      isNew,
      paidOrders: Number(c.paidOrders || 0),
      totalOrders: Number(c.totalOrders || 0),
      totalSpent: Number(c.totalSpent || 0),
    };
  });

  // 6. Payment Reports
  const paySearchSql = searchPattern
    ? `AND LOWER(o.customer_name || ' ' || o.customer_email || ' ' || b.title || ' ' || o.order_ref || ' ' || COALESCE(o.coupon_code, '') || ' ' || COALESCE(o.gateway_payment_id, '')) LIKE ?`
    : '';
  const paymentRows = db
    .prepare(
      `
      SELECT
        o.id,
        o.order_ref AS orderRef,
        COALESCE(o.checkout_ref, o.order_ref) AS checkoutRef,
        o.customer_name AS customerName,
        o.customer_email AS customerEmail,
        b.title AS bookTitle,
        o.amount,
        COALESCE(o.original_amount, o.amount) AS originalAmount,
        COALESCE(o.discount_amount, 0) AS discountAmount,
        o.coupon_code AS couponCode,
        o.gateway,
        o.gateway_payment_id AS gatewayPaymentId,
        o.status,
        o.failure_reason AS failureReason,
        o.created_at AS createdAt,
        o.paid_at AS paidAt
      FROM orders o
      JOIN books b ON b.id = o.book_id
      WHERE ${orderDateCond.sql} ${paySearchSql}
      ORDER BY COALESCE(o.paid_at, o.created_at) DESC, o.id DESC
      LIMIT 400
    `
    )
    .all(...orderDateCond.params, ...(searchPattern ? [searchPattern] : [])) as Array<
    Record<string, unknown>
  >;

  const paymentReports = paymentRows.map((p) => ({
    id: Number(p.id),
    orderRef: String(p.orderRef),
    checkoutRef: String(p.checkoutRef),
    customerName: String(p.customerName),
    customerEmail: String(p.customerEmail),
    bookTitle: String(p.bookTitle),
    amount: Number(p.amount || 0),
    originalAmount: Number(p.originalAmount || 0),
    discountAmount: Number(p.discountAmount || 0),
    couponCode: p.couponCode ? String(p.couponCode) : null,
    gateway: String(p.gateway || 'razorpay'),
    gatewayPaymentId: p.gatewayPaymentId ? String(p.gatewayPaymentId) : null,
    status: String(p.status) as 'pending' | 'paid' | 'failed' | 'cancelled',
    failureReason: p.failureReason ? String(p.failureReason) : null,
    createdAt: String(p.createdAt),
    paidAt: p.paidAt ? String(p.paidAt) : null,
  }));

  // 7. Coupon Reports
  const couponSearchSql = searchPattern
    ? `WHERE LOWER(c.code || ' ' || c.description) LIKE ?`
    : '';
  const couponRows = db
    .prepare(
      `
      SELECT
        c.id,
        c.code,
        c.discount_type AS discountType,
        c.discount_value AS discountValue,
        c.is_active AS isActive,
        c.expires_at AS expiresAt,
        c.usage_limit AS usageLimit,
        c.per_user_limit AS perUserLimit,
        c.used_count AS totalUsedAllTime,
        COUNT(CASE WHEN ${usageDateCond.sql} THEN 1 END) AS usedInPeriod,
        COALESCE(SUM(CASE WHEN ${usageDateCond.sql} THEN cu.discount_amount ELSE 0 END), 0) AS discountGivenInPeriod
      FROM coupons c
      LEFT JOIN coupon_usages cu ON cu.coupon_id = c.id
      ${couponSearchSql}
      GROUP BY c.id
      ORDER BY usedInPeriod DESC, discountGivenInPeriod DESC, c.id DESC
    `
    )
    .all(
      ...usageDateCond.params,
      ...usageDateCond.params,
      ...(searchPattern ? [searchPattern] : [])
    ) as Array<Record<string, unknown>>;

  const couponReports = couponRows.map((c, idx) => ({
    id: Number(c.id),
    code: String(c.code),
    discountType: (c.discountType === 'fixed' ? 'fixed' : 'percentage') as 'percentage' | 'fixed',
    discountValue: Number(c.discountValue || 0),
    isActive: Boolean(c.isActive),
    expiresAt: c.expiresAt ? String(c.expiresAt) : null,
    usageLimit: c.usageLimit === null ? null : Number(c.usageLimit),
    perUserLimit: c.perUserLimit === null ? null : Number(c.perUserLimit),
    usedInPeriod: Number(c.usedInPeriod || 0),
    totalUsedAllTime: Number(c.totalUsedAllTime || 0),
    discountGivenInPeriod: Number(c.discountGivenInPeriod || 0),
    mostUsedRank: Number(c.usedInPeriod || 0) > 0 ? idx + 1 : undefined,
  }));

  return {
    range: {
      preset: range.preset,
      from: range.from,
      to: range.to,
      label: range.label,
    },
    summary: {
      totalSales: Number(orderSummaryRow?.totalSales || 0),
      totalOrders: Number(orderSummaryRow?.totalOrders || 0),
      totalRevenue: Number(orderSummaryRow?.totalRevenue || 0),
      grossRevenue: Number(orderSummaryRow?.grossRevenue || 0),
      totalCustomers: Number(totalCustomersRow?.c || 0),
      newCustomers: Number(newCustomersRow?.c || 0),
      totalBooks: Number(totalBooksRow?.c || 0),
      totalCouponsCreated: Number(totalCouponsCreatedRow?.c || 0),
      totalCouponsUsed: Number(totalCouponsUsedRow?.c || 0),
      totalDiscountsGiven: Number(orderSummaryRow?.totalDiscountsGiven || 0),
      successfulPayments: Number(orderSummaryRow?.successfulPayments || 0),
      failedPayments: Number(orderSummaryRow?.failedPayments || 0),
      pendingPayments: Number(orderSummaryRow?.pendingPayments || 0),
      cancelledPayments: Number(orderSummaryRow?.cancelledPayments || 0),
      totalImpressions,
      uniqueImpressions: Number(trackingSummaryRow?.uniqueImpressions || 0),
      totalClicks,
      overallCtr,
    },
    salesBreakdown,
    bookReports,
    trackingTimeline,
    customerReports,
    paymentReports,
    couponReports,
  };
}

// Neutralize spreadsheet formula prefixes (=, +, -, @, tab, CR) before quoting
export function sanitizeCsvCell(val: unknown): string {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str.trimStart())) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildReportsCsv(reports: ReturnType<typeof generateAdminReports>): string {
  const lines: string[] = [];
  const pushRow = (cols: unknown[]) => {
    lines.push(cols.map(sanitizeCsvCell).join(','));
  };

  pushRow(['WE10X Store Analytics & Financial Report']);
  pushRow(['Period', reports.range.label]);
  pushRow(['Generated UTC', new Date().toISOString()]);
  lines.push('');

  pushRow(['=== SUMMARY METRICS ===']);
  pushRow(['Metric', 'Value']);
  pushRow(['Total Books Sold', reports.summary.totalSales]);
  pushRow(['Total Orders', reports.summary.totalOrders]);
  pushRow(['Net Verified Revenue (INR)', reports.summary.totalRevenue]);
  pushRow(['Gross Revenue Before Discounts (INR)', reports.summary.grossRevenue]);
  pushRow(['Total Discounts Given (INR)', reports.summary.totalDiscountsGiven]);
  pushRow(['Total Customers', reports.summary.totalCustomers]);
  pushRow(['New Customers (In Period)', reports.summary.newCustomers]);
  pushRow(['Total Books', reports.summary.totalBooks]);
  pushRow(['Coupons Created', reports.summary.totalCouponsCreated]);
  pushRow(['Coupons Used (In Period)', reports.summary.totalCouponsUsed]);
  pushRow(['Successful Payments', reports.summary.successfulPayments]);
  pushRow(['Failed Payments', reports.summary.failedPayments]);
  pushRow(['Book Impressions', reports.summary.totalImpressions]);
  pushRow(['Unique Book Impressions', reports.summary.uniqueImpressions]);
  pushRow(['Book Clicks', reports.summary.totalClicks]);
  pushRow(['Overall CTR (%)', reports.summary.overallCtr]);
  lines.push('');

  pushRow(['=== BOOK PERFORMANCE & TRACKING ===']);
  pushRow([
    'Book Name',
    'Category',
    'Price (INR)',
    'Impressions',
    'Unique Impressions',
    'Today Impressions',
    'This Month Impressions',
    'Clicks',
    'CTR (%)',
    'Purchases',
    'Net Revenue (INR)',
    'Discounts (INR)',
  ]);
  for (const b of reports.bookReports) {
    pushRow([
      b.title,
      b.category,
      b.price,
      b.impressions,
      b.uniqueImpressions,
      b.dailyImpressions,
      b.monthlyImpressions,
      b.clicks,
      b.ctr,
      b.purchases,
      b.revenue,
      b.discounts,
    ]);
  }
  lines.push('');

  pushRow(['=== COUPON PERFORMANCE ===']);
  pushRow([
    'Coupon Code',
    'Type',
    'Discount Value',
    'Status',
    'Expiry Date',
    'Used (In Period)',
    'Total Used All Time',
    'Total Discount Given (INR)',
  ]);
  for (const c of reports.couponReports) {
    pushRow([
      c.code,
      c.discountType,
      c.discountValue,
      c.isActive ? 'Active' : 'Inactive',
      c.expiresAt || 'No expiry',
      c.usedInPeriod,
      c.totalUsedAllTime,
      c.discountGivenInPeriod,
    ]);
  }
  lines.push('');

  pushRow(['=== CUSTOMER REPORT ===']);
  pushRow(['Customer Name', 'Email', 'Phone', 'Status', 'Paid Orders', 'Total Spent (INR)', 'Joined']);
  for (const cu of reports.customerReports) {
    pushRow([cu.name, cu.email, cu.phone, cu.status, cu.paidOrders, cu.totalSpent, cu.created_at]);
  }
  lines.push('');

  pushRow(['=== PAYMENT TRANSACTIONS ===']);
  pushRow([
    'Order Ref',
    'Customer',
    'Email',
    'Book',
    'Original (INR)',
    'Discount (INR)',
    'Paid Amount (INR)',
    'Coupon',
    'Payment ID',
    'Status',
    'Date',
  ]);
  for (const p of reports.paymentReports) {
    pushRow([
      p.orderRef,
      p.customerName,
      p.customerEmail,
      p.bookTitle,
      p.originalAmount,
      p.discountAmount,
      p.amount,
      p.couponCode || '',
      p.gatewayPaymentId || '',
      p.status,
      p.paidAt || p.createdAt,
    ]);
  }

  return '\uFEFF' + lines.join('\r\n');
}

function pdfEsc(text: string): string {
  return String(text || '')
    .replace(/₹/g, 'Rs. ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, '-');
}

function padRight(text: string, len: number): string {
  const s = String(text || '');
  if (s.length >= len) return s.slice(0, len - 1) + ' ';
  return s + ' '.repeat(len - s.length);
}

export function buildReportsPdfBuffer(reports: ReturnType<typeof generateAdminReports>): Buffer {
  type PdfLine = { text: string; bold?: boolean; size?: number };
  const allLines: PdfLine[] = [];

  allLines.push({ text: 'WE10X DIGITAL BOOKSTORE - BUSINESS REPORT', bold: true, size: 15 });
  allLines.push({
    text: `Period: ${reports.range.label}   |   Generated: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    size: 9,
  });
  allLines.push({ text: '------------------------------------------------------------------------------------', size: 9 });
  allLines.push({ text: 'EXECUTIVE SUMMARY', bold: true, size: 11 });
  allLines.push({
    text: `Books Sold: ${reports.summary.totalSales}   Orders: ${reports.summary.totalOrders}   Net Revenue: Rs. ${reports.summary.totalRevenue}   Discounts Given: Rs. ${reports.summary.totalDiscountsGiven}`,
    size: 9.5,
  });
  allLines.push({
    text: `Customers: ${reports.summary.totalCustomers} (New: ${reports.summary.newCustomers})   Books: ${reports.summary.totalBooks}   Coupons Used: ${reports.summary.totalCouponsUsed}`,
    size: 9.5,
  });
  allLines.push({
    text: `Payments OK: ${reports.summary.successfulPayments}   Failed: ${reports.summary.failedPayments}   Impressions: ${reports.summary.totalImpressions}   Clicks: ${reports.summary.totalClicks}   CTR: ${reports.summary.overallCtr}%`,
    size: 9.5,
  });
  allLines.push({ text: '', size: 8 });

  allLines.push({ text: 'BOOK PERFORMANCE (IMPRESSIONS, CLICKS, CTR & REVENUE)', bold: true, size: 11 });
  allLines.push({
    text:
      padRight('Book Title', 34) +
      padRight('Impr', 8) +
      padRight('Clicks', 8) +
      padRight('CTR', 8) +
      padRight('Sales', 8) +
      'Revenue',
    bold: true,
    size: 8.5,
  });
  for (const b of reports.bookReports) {
    allLines.push({
      text:
        padRight(b.title, 34) +
        padRight(String(b.impressions), 8) +
        padRight(String(b.clicks), 8) +
        padRight(`${b.ctr}%`, 8) +
        padRight(String(b.purchases), 8) +
        `Rs. ${b.revenue}`,
      size: 8.5,
    });
  }
  allLines.push({ text: '', size: 8 });

  allLines.push({ text: 'COUPON USAGE SUMMARY', bold: true, size: 11 });
  if (reports.couponReports.length === 0) {
    allLines.push({ text: 'No coupons created yet.', size: 9 });
  } else {
    allLines.push({
      text:
        padRight('Code', 18) +
        padRight('Offer', 14) +
        padRight('Used', 8) +
        padRight('Discount', 14) +
        padRight('Status', 10) +
        'Expiry',
      bold: true,
      size: 8.5,
    });
    for (const c of reports.couponReports) {
      const offer = c.discountType === 'percentage' ? `${c.discountValue}% off` : `Rs. ${c.discountValue}`;
      allLines.push({
        text:
          padRight(c.code, 18) +
          padRight(offer, 14) +
          padRight(String(c.usedInPeriod), 8) +
          padRight(`Rs. ${c.discountGivenInPeriod}`, 14) +
          padRight(c.isActive ? 'Active' : 'Off', 10) +
          (c.expiresAt || 'None'),
        size: 8.5,
      });
    }
  }
  allLines.push({ text: '', size: 8 });

  allLines.push({ text: 'RECENT PAYMENT TRANSACTIONS (UP TO 25)', bold: true, size: 11 });
  if (reports.paymentReports.length === 0) {
    allLines.push({ text: 'No payment transactions in selected period.', size: 9 });
  } else {
    for (const p of reports.paymentReports.slice(0, 25)) {
      allLines.push({
        text:
          padRight(p.orderRef, 22) +
          padRight(p.customerName, 18) +
          padRight(`Rs. ${p.amount}`, 10) +
          padRight(p.status.toUpperCase(), 11) +
          (p.couponCode ? `[${p.couponCode}] ` : '') +
          padRight(p.bookTitle, 24),
        size: 8,
      });
    }
  }

  // Paginate onto A4 Courier/Helvetica pages cleanly
  const LINES_PER_PAGE = 45;
  const pageChunks: PdfLine[][] = [];
  for (let i = 0; i < allLines.length; i += LINES_PER_PAGE) {
    pageChunks.push(allLines.slice(i, i + LINES_PER_PAGE));
  }
  if (pageChunks.length === 0) {
    pageChunks.push([{ text: 'No data.', size: 10 }]);
  }

  const pageStreams = pageChunks.map((chunk) => {
    const cmds: string[] = ['BT'];
    let y = 790;
    for (const line of chunk) {
      const sz = line.size || 9.5;
      const font = line.bold ? '/F2' : '/F1';
      cmds.push(`${font} ${sz} Tf 1 0 0 1 42 ${y} Tm (${pdfEsc(line.text)}) Tj`);
      y -= sz >= 14 ? 22 : sz >= 11 ? 18 : 15;
    }
    cmds.push('ET');
    return cmds.join('\n');
  });

  // Note: F1 = Courier (fixed-width tabular alignment!), F2 = Courier-Bold
  const objects: string[] = [];
  const pageIds: number[] = [];
  let nextId = 5;
  for (const stream of pageStreams) {
    const pageId = nextId++;
    const contentId = nextId++;
    pageIds.push(pageId);
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  }

  const headerObjs = [
    `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`,
    `2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>\nendobj\n`,
    `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n`,
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n`,
  ];

  const allObjs = [...headerObjs, ...objects].sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  const out: string[] = ['%PDF-1.4\n'];
  const offsets: number[] = [0];
  let bytePos = Buffer.byteLength(out[0], 'utf8');

  for (const obj of allObjs) {
    offsets.push(bytePos);
    out.push(obj);
    bytePos += Buffer.byteLength(obj, 'utf8');
  }

  const xrefOffset = bytePos;
  const totalObjs = allObjs.length + 1;
  let xref = `xref\n0 ${totalObjs}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    xref += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  const trailer = `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  out.push(xref, trailer);

  return Buffer.from(out.join(''), 'utf8');
}
