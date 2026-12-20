import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  CreditCard,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  MousePointerClick,
  Printer,
  Search,
  Tag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { apiFetch, getMemoryAuthToken } from '../lib/api.ts';
import type { AdminReportsResponse, ReportDatePreset } from '../types.ts';

interface AdminReportsPanelProps {
  onSelectCustomer?: (customerId: number) => void;
  onNotice: (notice: { type: 'ok' | 'err'; text: string }) => void;
}

type ReportSection = 'sales' | 'books' | 'customers' | 'payments' | 'coupons';
type SalesPeriodMode = 'daily' | 'weekly' | 'monthly' | 'yearly';

const DATE_PRESETS: Array<{ id: ReportDatePreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'all', label: 'All Time' },
  { id: 'custom', label: 'Custom Range' },
];

export function AdminReportsPanel({ onSelectCustomer, onNotice }: AdminReportsPanelProps) {
  const [preset, setPreset] = useState<ReportDatePreset>('30d');
  const [customFrom, setCustomFrom] = useState(() => new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10));
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [section, setSection] = useState<ReportSection>('sales');
  const [salesMode, setSalesMode] = useState<SalesPeriodMode>('daily');
  const [onlyZeroSalesBooks, setOnlyZeroSalesBooks] = useState(false);

  const [reports, setReports] = useState<AdminReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<'csv' | 'pdf' | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 260);
    return () => clearTimeout(t);
  }, [searchInput]);

  function buildQueryString() {
    const qs = new URLSearchParams({ preset });
    if (preset === 'custom') {
      if (customFrom) qs.set('from', customFrom);
      if (customTo) qs.set('to', customTo);
    }
    if (debouncedSearch) {
      qs.set('search', debouncedSearch);
    }
    return qs.toString();
  }

  async function loadReports() {
    setLoading(true);
    try {
      const data = await apiFetch<AdminReportsResponse>(`/api/admin/reports?${buildQueryString()}`);
      setReports(data);
    } catch (err) {
      onNotice({ type: 'err', text: err instanceof Error ? err.message : 'Unable to load reports.' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReports();
  }, [preset, customFrom, customTo, debouncedSearch]);

  async function handleExport(kind: 'csv' | 'pdf') {
    setDownloading(kind);
    try {
      const token = getMemoryAuthToken();
      const headers = new Headers();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      const url = `/api/admin/reports/export.${kind}?${buildQueryString()}`;
      const res = await fetch(url, { credentials: 'include', headers });
      if (!res.ok) {
        throw new Error(`Export failed (${res.status})`);
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `we10x-report-${preset}.${kind}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objectUrl);
      onNotice({
        type: 'ok',
        text: kind === 'csv' ? 'Excel (CSV) report downloaded.' : 'PDF report downloaded.',
      });
    } catch (err) {
      onNotice({
        type: 'err',
        text: err instanceof Error ? err.message : `Could not export ${kind.toUpperCase()} report.`,
      });
    } finally {
      setDownloading(null);
    }
  }

  const bookInsights = useMemo(() => {
    if (!reports) {
      return {
        mostViewed: [],
        mostClicked: [],
        highestCtr: [],
        lowCtrOpportunities: [],
        bestSelling: [],
      };
    }
    const list = reports.bookReports;
    return {
      mostViewed: [...list].sort((a, b) => b.impressions - a.impressions).slice(0, 4),
      mostClicked: [...list].sort((a, b) => b.clicks - a.clicks).slice(0, 4),
      highestCtr: [...list]
        .filter((b) => b.impressions > 0)
        .sort((a, b) => b.ctr - a.ctr || b.clicks - a.clicks)
        .slice(0, 4),
      lowCtrOpportunities: list.filter((b) => b.impressions >= 3 && b.ctr < 5),
      bestSelling: [...list]
        .filter((b) => b.purchases > 0)
        .sort((a, b) => b.purchases - a.purchases || b.revenue - a.revenue)
        .slice(0, 5),
    };
  }, [reports]);

  const filteredBookRows = useMemo(() => {
    if (!reports) return [];
    return onlyZeroSalesBooks
      ? reports.bookReports.filter((b) => b.purchases === 0)
      : reports.bookReports;
  }, [reports, onlyZeroSalesBooks]);

  const salesSeries = reports ? reports.salesBreakdown[salesMode] : [];
  const maxSalesRevenue = Math.max(1, ...salesSeries.map((r) => r.revenue));
  const trackingTimeline = reports?.trackingTimeline || [];
  const maxTrackingImpressions = Math.max(
    1,
    ...trackingTimeline.map((t) => Math.max(t.impressions, t.clicks))
  );

  return (
    <div className="space-y-6">
      {/* Top Toolbar: Date Filters, Search & Export Actions */}
      <div className="bg-white border border-[#0F1E36]/10 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F1E36]">
              Reports &amp; Analytics {reports ? `(${reports.range.label})` : ''}
            </h2>
            <p className="text-xs text-[#526071] mt-0.5">
              Live database figures for net revenue, book impressions, clicks, CTR, customers, payments, and coupons.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              disabled={downloading !== null || loading}
              onClick={() => handleExport('csv')}
              className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] hover:bg-[#F1F2EE] text-xs font-semibold text-[#0F1E36] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#156F44]" />
              <span>{downloading === 'csv' ? 'Exporting...' : 'Export Excel (CSV)'}</span>
            </button>

            <button
              type="button"
              disabled={downloading !== null || loading}
              onClick={() => handleExport('pdf')}
              className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] hover:bg-[#F1F2EE] text-xs font-semibold text-[#0F1E36] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#C84B17]" />
              <span>{downloading === 'pdf' ? 'Building PDF...' : 'Download PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Date Presets + Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-[#0F1E36]/8 print:hidden">
          <div className="flex flex-wrap items-center gap-1.5">
            <Calendar className="w-4 h-4 text-[#526071] mr-1 shrink-0" />
            {DATE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  preset === p.id
                    ? 'bg-[#0F1E36] text-white font-semibold'
                    : 'bg-[#F8F8F6] text-[#475569] hover:text-[#0F1E36]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-[260px]">
            <Search className="w-4 h-4 text-[#526071] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search book or customer..."
              className="w-full pl-9 pr-3 min-h-[38px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] text-xs text-[#0F1E36] focus:outline-none focus:border-[#0F1E36]"
            />
          </div>
        </div>

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 text-xs print:hidden">
            <label className="flex items-center gap-2 text-[#475569]">
              <span>From:</span>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="min-h-[36px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-2.5 text-[#0F1E36]"
              />
            </label>
            <label className="flex items-center gap-2 text-[#475569]">
              <span>To:</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="min-h-[36px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-2.5 text-[#0F1E36]"
              />
            </label>
          </div>
        )}
      </div>

      {loading && !reports ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="h-24 bg-white border border-[#0F1E36]/10 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : reports ? (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 tabular-nums">
            <div className="bg-white border border-[#0F1E36]/10 rounded-xl p-4">
              <p className="text-[11px] font-medium text-[#526071] uppercase tracking-wider">Net Revenue</p>
              <p className="text-2xl font-bold text-[#0F1E36] mt-1">₹{reports.summary.totalRevenue}</p>
              <p className="text-[11px] text-[#526071] mt-1">
                {reports.summary.totalSales} books sold &middot; {reports.summary.totalOrders} orders
              </p>
            </div>

            <div className="bg-white border border-[#0F1E36]/10 rounded-xl p-4">
              <p className="text-[11px] font-medium text-[#526071] uppercase tracking-wider">Payments</p>
              <p className="text-2xl font-bold text-[#156F44] mt-1">
                {reports.summary.successfulPayments} OK
              </p>
              <p className="text-[11px] text-[#526071] mt-1">
                {reports.summary.failedPayments} failed &middot; {reports.summary.pendingPayments} pending
              </p>
            </div>

            <div className="bg-white border border-[#0F1E36]/10 rounded-xl p-4">
              <p className="text-[11px] font-medium text-[#526071] uppercase tracking-wider">Coupons &amp; Discounts</p>
              <p className="text-2xl font-bold text-[#C84B17] mt-1">
                ₹{reports.summary.totalDiscountsGiven}
              </p>
              <p className="text-[11px] text-[#526071] mt-1">
                {reports.summary.totalCouponsUsed} used &middot; {reports.summary.totalCouponsCreated} created
              </p>
            </div>

            <div className="bg-white border border-[#0F1E36]/10 rounded-xl p-4">
              <p className="text-[11px] font-medium text-[#526071] uppercase tracking-wider">Customers &amp; Books</p>
              <p className="text-2xl font-bold text-[#0F1E36] mt-1">
                {reports.summary.totalCustomers}
              </p>
              <p className="text-[11px] text-[#526071] mt-1">
                +{reports.summary.newCustomers} new &middot; {reports.summary.totalBooks} books
              </p>
            </div>

            <div className="bg-white border border-[#0F1E36]/10 rounded-xl p-4 col-span-2 sm:col-span-1">
              <p className="text-[11px] font-medium text-[#526071] uppercase tracking-wider">Views &amp; CTR</p>
              <p className="text-2xl font-bold text-[#0F1E36] mt-1">
                {reports.summary.overallCtr.toFixed(1)}%
              </p>
              <p className="text-[11px] text-[#526071] mt-1">
                {reports.summary.totalImpressions} views &middot; {reports.summary.totalClicks} clicks
              </p>
            </div>
          </div>

          {/* Section Sub-Tabs */}
          <div className="inline-flex flex-wrap gap-1 p-1 bg-[#F1F2EE] rounded-lg print:hidden">
            {[
              { id: 'sales', label: 'Sales Reports', icon: TrendingUp },
              { id: 'books', label: 'Books, Views & CTR', icon: BookOpen },
              { id: 'customers', label: `Customers (${reports.customerReports.length})`, icon: Users },
              { id: 'payments', label: `Payments (${reports.paymentReports.length})`, icon: CreditCard },
              { id: 'coupons', label: `Coupons (${reports.couponReports.length})`, icon: Tag },
            ].map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id as ReportSection)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium cursor-pointer ${
                    active ? 'bg-white text-[#0F1E36] font-semibold shadow-xs' : 'text-[#526071] hover:text-[#0F1E36]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* SECTION 1: SALES REPORTS */}
          {section === 'sales' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 bg-white border border-[#0F1E36]/10 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#C84B17]" />
                    <h3 className="text-sm font-bold text-[#0F1E36]">Sales &amp; Net Revenue Breakdown</h3>
                  </div>

                  <div className="inline-flex rounded-lg border border-[#0F1E36]/12 bg-[#F8F8F6] p-0.5 text-xs">
                    {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSalesMode(m)}
                        className={`px-2.5 py-1 rounded-md capitalize cursor-pointer ${
                          salesMode === m ? 'bg-white text-[#0F1E36] font-semibold shadow-xs' : 'text-[#526071]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {salesSeries.length === 0 ? (
                  <p className="text-xs text-[#526071] py-8 text-center">
                    No order activity recorded for {reports.range.label}.
                  </p>
                ) : (
                  <>
                    {/* Clean SVG Revenue Bar Chart */}
                    <div className="w-full overflow-x-auto pb-2">
                      <div className="min-w-[420px]">
                        <svg
                          viewBox={`0 0 ${Math.max(460, salesSeries.slice(-16).length * 44)} 150`}
                          className="w-full h-36"
                          role="img"
                          aria-label="Sales revenue chart"
                        >
                          {salesSeries.slice(-16).map((point, idx) => {
                            const barHeight = Math.max(4, Math.round((point.revenue / maxSalesRevenue) * 105));
                            const x = idx * 44 + 14;
                            const y = 118 - barHeight;
                            return (
                              <g key={point.period}>
                                <rect
                                  x={x}
                                  y={y}
                                  width={24}
                                  height={barHeight}
                                  rx={4}
                                  fill={point.revenue > 0 ? '#0F1E36' : '#E2E8F0'}
                                />
                                <text
                                  x={x + 12}
                                  y={Math.max(12, y - 4)}
                                  textAnchor="middle"
                                  fontSize="8.5"
                                  fill="#475569"
                                >
                                  {point.revenue > 0 ? `₹${point.revenue}` : '0'}
                                </text>
                                <text x={x + 12} y={136} textAnchor="middle" fontSize="8" fill="#64748B">
                                  {point.period.slice(-5)}
                                </text>
                              </g>
                            );
                          })}
                        </svg>
                      </div>
                    </div>

                    <div className="overflow-x-auto border-t border-[#0F1E36]/8 pt-3">
                      <table className="w-full text-left border-collapse text-xs tabular-nums">
                        <thead>
                          <tr className="text-[#526071] border-b border-[#0F1E36]/8">
                            <th className="py-2 pr-3 font-semibold">Period</th>
                            <th className="py-2 px-3 font-semibold text-right">Books Sold</th>
                            <th className="py-2 px-3 font-semibold text-right">Total Orders</th>
                            <th className="py-2 px-3 font-semibold text-right">Discounts</th>
                            <th className="py-2 pl-3 font-semibold text-right">Net Revenue</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#0F1E36]/6">
                          {salesSeries.map((row) => (
                            <tr key={row.period}>
                              <td className="py-2 pr-3 font-medium text-[#0F1E36]">{row.period}</td>
                              <td className="py-2 px-3 text-right">{row.sales}</td>
                              <td className="py-2 px-3 text-right text-[#526071]">{row.orders}</td>
                              <td className="py-2 px-3 text-right text-[#C84B17]">₹{row.discounts}</td>
                              <td className="py-2 pl-3 text-right font-semibold text-[#0F1E36]">
                                ₹{row.revenue}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>

              <div className="lg:col-span-4 bg-white border border-[#0F1E36]/10 rounded-xl p-5">
                <h3 className="text-sm font-bold text-[#0F1E36] mb-3">Best-Selling Books</h3>
                {bookInsights.bestSelling.length === 0 ? (
                  <p className="text-xs text-[#526071] py-6 text-center">
                    No paid book purchases in this period yet.
                  </p>
                ) : (
                  <div className="space-y-3 tabular-nums">
                    {bookInsights.bestSelling.map((b, idx) => (
                      <div
                        key={b.bookId}
                        className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#0F1E36]/8 last:border-b-0"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0F1E36] truncate">
                            {idx + 1}. {b.title}
                          </p>
                          <p className="text-[11px] text-[#526071]">
                            {b.purchases} {b.purchases === 1 ? 'sale' : 'sales'} &middot; {b.ctr}% CTR
                          </p>
                        </div>
                        <span className="text-xs font-bold text-[#0F1E36] shrink-0">₹{b.revenue}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 2: BOOK REPORTS + IMPRESSIONS & CLICKS + CTR ANALYTICS */}
          {section === 'books' && (
            <div className="space-y-5">
              {/* Impressions & Clicks Over Time Chart + Top Rankings */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-white border border-[#0F1E36]/10 rounded-xl p-5">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-sm font-bold text-[#0F1E36] flex items-center gap-1.5">
                      <Eye className="w-4 h-4 text-[#0F1E36]" />
                      <span>Book Impressions &amp; Clicks Over Time</span>
                    </h3>
                    <div className="flex items-center gap-3 text-[11px] text-[#526071]">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#0F1E36] inline-block" /> Impressions
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#C84B17] inline-block" /> Clicks
                      </span>
                    </div>
                  </div>

                  {trackingTimeline.length === 0 ? (
                    <p className="text-xs text-[#526071] py-8 text-center">
                      Impressions and clicks will appear here as visitors view and click books on your storefront.
                    </p>
                  ) : (
                    <div className="w-full overflow-x-auto">
                      <div className="min-w-[380px]">
                        <svg
                          viewBox={`0 0 ${Math.max(440, trackingTimeline.slice(-14).length * 42)} 145`}
                          className="w-full h-36"
                          role="img"
                          aria-label="Impressions and clicks over time"
                        >
                          {trackingTimeline.slice(-14).map((t, idx) => {
                            const hImp = Math.max(2, Math.round((t.impressions / maxTrackingImpressions) * 98));
                            const hClk = Math.max(2, Math.round((t.clicks / maxTrackingImpressions) * 98));
                            const x = idx * 42 + 12;
                            return (
                              <g key={t.date}>
                                <rect x={x} y={114 - hImp} width={12} height={hImp} rx={2} fill="#0F1E36" />
                                <rect x={x + 14} y={114 - hClk} width={12} height={hClk} rx={2} fill="#C84B17" />
                                <text x={x + 13} y={132} textAnchor="middle" fontSize="8" fill="#64748B">
                                  {t.date.slice(5)}
                                </text>
                              </g>
                            );
                          })}
                        </svg>
                      </div>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="bg-white border border-[#0F1E36]/10 rounded-xl p-4">
                    <p className="text-xs font-bold text-[#0F1E36] mb-2 flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-[#0F1E36]" /> Most Viewed Books
                    </p>
                    <div className="space-y-1.5 text-xs tabular-nums">
                      {bookInsights.mostViewed.map((b) => (
                        <div key={b.bookId} className="flex justify-between gap-2">
                          <span className="truncate text-[#475569]">{b.title}</span>
                          <span className="font-semibold text-[#0F1E36] shrink-0">{b.impressions}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-[#0F1E36]/10 rounded-xl p-4">
                    <p className="text-xs font-bold text-[#0F1E36] mb-2 flex items-center gap-1.5">
                      <MousePointerClick className="w-3.5 h-3.5 text-[#C84B17]" /> Highest CTR Books
                    </p>
                    {bookInsights.highestCtr.length === 0 ? (
                      <p className="text-[11px] text-[#526071]">Waiting for impressions.</p>
                    ) : (
                      <div className="space-y-1.5 text-xs tabular-nums">
                        {bookInsights.highestCtr.map((b) => (
                          <div key={b.bookId} className="flex justify-between gap-2">
                            <span className="truncate text-[#475569]">{b.title}</span>
                            <span className="font-semibold text-[#156F44] shrink-0">{b.ctr}%</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-2 bg-white border border-[#0F1E36]/10 rounded-xl p-4">
                    <p className="text-xs font-bold text-[#0F1E36] mb-1.5 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      <span>High Views / Low Clicks (&lt;5% CTR)</span>
                    </p>
                    {bookInsights.lowCtrOpportunities.length === 0 ? (
                      <p className="text-[11px] text-[#526071]">
                        No low-CTR alerts right now across books with 3+ impressions.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2 text-[11px] tabular-nums">
                        {bookInsights.lowCtrOpportunities.map((b) => (
                          <span
                            key={b.bookId}
                            className="px-2 py-1 rounded bg-amber-50 border border-amber-200 text-amber-900"
                          >
                            {b.title}: {b.impressions} views &middot; {b.clicks} clicks ({b.ctr}%)
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Book Performance Table */}
              <div className="bg-white border border-[#0F1E36]/10 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#0F1E36]/10 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0F1E36]">
                    Individual Book Performance ({filteredBookRows.length})
                  </h3>
                  <label className="inline-flex items-center gap-2 text-xs text-[#475569] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyZeroSalesBooks}
                      onChange={(e) => setOnlyZeroSalesBooks(e.target.checked)}
                    />
                    <span>Show only books with no sales</span>
                  </label>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-[#0F1E36]/10 bg-[#F8F8F6] text-[#526071]">
                        <th className="py-3 px-4 font-semibold">Book Name</th>
                        <th className="py-3 px-4 font-semibold text-right">Impressions (Unique)</th>
                        <th className="py-3 px-4 font-semibold text-right">Today / Month</th>
                        <th className="py-3 px-4 font-semibold text-right">Clicks</th>
                        <th className="py-3 px-4 font-semibold text-right">CTR</th>
                        <th className="py-3 px-4 font-semibold text-right">Purchases</th>
                        <th className="py-3 px-4 font-semibold text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#0F1E36]/8">
                      {filteredBookRows.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-[#526071]">
                            No books match your filter.
                          </td>
                        </tr>
                      ) : (
                        filteredBookRows.map((b) => (
                          <tr key={b.bookId} className="hover:bg-[#F8F8F6]/70">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-[#0F1E36]">{b.title}</p>
                              <p className="text-[11px] text-[#526071]">
                                {b.category} &middot; ₹{b.price}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-medium text-[#0F1E36]">
                              {b.impressions}{' '}
                              <span className="text-[#64748B] font-normal">({b.uniqueImpressions})</span>
                            </td>
                            <td className="py-3 px-4 text-right text-[#475569]">
                              {b.dailyImpressions} / {b.monthlyImpressions}
                            </td>
                            <td className="py-3 px-4 text-right font-medium text-[#0F1E36]">
                              {b.clicks}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-[#C84B17]">
                              {b.ctr.toFixed(1)}%
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-[#0F1E36]">
                              {b.purchases}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-[#156F44]">
                              ₹{b.revenue}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: CUSTOMER REPORTS */}
          {section === 'customers' && (
            <div className="bg-white border border-[#0F1E36]/10 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#0F1E36]/10 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0F1E36]">
                  Customer Report ({reports.customerReports.length})
                </h3>
                <span className="text-xs text-[#526071] tabular-nums">
                  {reports.summary.newCustomers} joined during {reports.range.label}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-[#0F1E36]/10 bg-[#F8F8F6] text-[#526071]">
                      <th className="py-3 px-4 font-semibold">Customer Name</th>
                      <th className="py-3 px-4 font-semibold">Email</th>
                      <th className="py-3 px-4 font-semibold text-right">Paid Orders</th>
                      <th className="py-3 px-4 font-semibold text-right">Total Orders</th>
                      <th className="py-3 px-4 font-semibold text-right">Total Spent</th>
                      <th className="py-3 px-4 font-semibold">Joined</th>
                      {onSelectCustomer && <th className="py-3 px-4 font-semibold text-right">History</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0F1E36]/8">
                    {reports.customerReports.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-[#526071]">
                          No customers found for your filter.
                        </td>
                      </tr>
                    ) : (
                      reports.customerReports.map((c) => (
                        <tr key={c.id} className="hover:bg-[#F8F8F6]/70">
                          <td className="py-3 px-4 font-semibold text-[#0F1E36]">
                            {c.name}
                            {c.isNew && (
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-[#EAF7F0] text-[#156F44] text-[10px]">
                                New
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#475569]">{c.email}</td>
                          <td className="py-3 px-4 text-right font-semibold text-[#0F1E36]">{c.paidOrders}</td>
                          <td className="py-3 px-4 text-right text-[#475569]">{c.totalOrders}</td>
                          <td className="py-3 px-4 text-right font-bold text-[#156F44]">₹{c.totalSpent}</td>
                          <td className="py-3 px-4 text-[#526071]">{c.created_at.slice(0, 10)}</td>
                          {onSelectCustomer && (
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => onSelectCustomer(c.id)}
                                className="text-xs font-semibold text-[#C84B17] hover:underline cursor-pointer"
                              >
                                View History
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SECTION 4: PAYMENT REPORTS */}
          {section === 'payments' && (
            <div className="bg-white border border-[#0F1E36]/10 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#0F1E36]/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <h3 className="text-sm font-bold text-[#0F1E36]">
                  Payment Transactions ({reports.paymentReports.length})
                </h3>
                <div className="flex flex-wrap gap-3 tabular-nums">
                  <span className="text-[#156F44] font-semibold">
                    Successful: {reports.summary.successfulPayments}
                  </span>
                  <span className="text-red-700 font-semibold">
                    Failed: {reports.summary.failedPayments}
                  </span>
                  <span className="text-amber-700 font-semibold">
                    Pending: {reports.summary.pendingPayments}
                  </span>
                  <span className="text-[#526071]">
                    Cancelled: {reports.summary.cancelledPayments}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-[#0F1E36]/10 bg-[#F8F8F6] text-[#526071]">
                      <th className="py-3 px-4 font-semibold">Transaction / Order ID</th>
                      <th className="py-3 px-4 font-semibold">Customer</th>
                      <th className="py-3 px-4 font-semibold">Book</th>
                      <th className="py-3 px-4 font-semibold text-right">Amount</th>
                      <th className="py-3 px-4 font-semibold">Coupon</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0F1E36]/8">
                    {reports.paymentReports.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-[#526071]">
                          No payment records in {reports.range.label}.
                        </td>
                      </tr>
                    ) : (
                      reports.paymentReports.map((p) => (
                        <tr key={p.id} className="hover:bg-[#F8F8F6]/70">
                          <td className="py-3 px-4">
                            <p className="font-mono font-semibold text-[#0F1E36]">{p.orderRef}</p>
                            {p.gatewayPaymentId && (
                              <p className="font-mono text-[11px] text-[#526071]">{p.gatewayPaymentId}</p>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-[#0F1E36]">{p.customerName}</p>
                            <p className="text-[11px] text-[#526071]">{p.customerEmail}</p>
                          </td>
                          <td className="py-3 px-4 text-[#0F1E36]">{p.bookTitle}</td>
                          <td className="py-3 px-4 text-right font-bold text-[#0F1E36]">
                            ₹{p.amount}
                            {p.discountAmount > 0 && (
                              <p className="text-[10.5px] font-normal text-[#156F44]">
                                -₹{p.discountAmount} off
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {p.couponCode ? (
                              <span className="font-mono px-1.5 py-0.5 rounded bg-[#EAF7F0] text-[#156F44] font-semibold">
                                {p.couponCode}
                              </span>
                            ) : (
                              <span className="text-[#94A3B8]">&mdash;</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-block px-2 py-0.5 rounded font-semibold uppercase ${
                                p.status === 'paid'
                                  ? 'bg-[#EAF7F0] text-[#156F44]'
                                  : p.status === 'failed'
                                  ? 'bg-red-50 text-red-700'
                                  : p.status === 'pending'
                                  ? 'bg-amber-50 text-amber-800'
                                  : 'bg-slate-100 text-[#526071]'
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[#526071]">
                            {(p.paidAt || p.createdAt).slice(0, 16).replace('T', ' ')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SECTION 5: COUPON REPORTS */}
          {section === 'coupons' && (
            <div className="bg-white border border-[#0F1E36]/10 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#0F1E36]/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <h3 className="text-sm font-bold text-[#0F1E36] flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#C84B17]" />
                  <span>Coupon Usage Report</span>
                </h3>
                <span className="text-[#526071] tabular-nums">
                  {reports.summary.totalCouponsUsed} used &middot; ₹{reports.summary.totalDiscountsGiven} total discount given
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-[#0F1E36]/10 bg-[#F8F8F6] text-[#526071]">
                      <th className="py-3 px-4 font-semibold">Coupon Code</th>
                      <th className="py-3 px-4 font-semibold">Discount</th>
                      <th className="py-3 px-4 font-semibold text-right">Used (Period)</th>
                      <th className="py-3 px-4 font-semibold text-right">Used (All Time)</th>
                      <th className="py-3 px-4 font-semibold text-right">Total Discount Given</th>
                      <th className="py-3 px-4 font-semibold">Expiry Date</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0F1E36]/8">
                    {reports.couponReports.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-[#526071]">
                          No coupons created yet.
                        </td>
                      </tr>
                    ) : (
                      reports.couponReports.map((c) => (
                        <tr key={c.id} className="hover:bg-[#F8F8F6]/70">
                          <td className="py-3 px-4 font-mono font-bold text-[#0F1E36]">
                            {c.code}
                            {c.mostUsedRank === 1 && (
                              <span className="ml-2 font-sans text-[10px] px-1.5 py-0.5 rounded bg-[#FFF5F0] text-[#C84B17] font-semibold">
                                Most Used
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#0F1E36]">
                            {c.discountType === 'percentage'
                              ? `${c.discountValue}% off`
                              : `₹${c.discountValue} off`}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-[#0F1E36]">
                            {c.usedInPeriod}
                          </td>
                          <td className="py-3 px-4 text-right text-[#475569]">
                            {c.totalUsedAllTime}
                            {c.usageLimit !== null ? ` / ${c.usageLimit}` : ''}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-[#156F44]">
                            ₹{c.discountGivenInPeriod}
                          </td>
                          <td className="py-3 px-4 text-[#526071]">
                            {c.expiresAt ? c.expiresAt.slice(0, 10) : 'No expiry'}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-block px-2 py-0.5 rounded font-semibold ${
                                c.isActive
                                  ? 'bg-[#EAF7F0] text-[#156F44]'
                                  : 'bg-slate-100 text-[#526071]'
                              }`}
                            >
                              {c.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
