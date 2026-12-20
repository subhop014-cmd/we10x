import { useEffect, useState } from 'react';
import { Edit3, Plus, Power, Tag, Trash2, X } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { Book, Coupon } from '../types.ts';

interface AdminCouponsPanelProps {
  books: Book[];
  onNotice: (notice: { type: 'ok' | 'err'; text: string }) => void;
}

export function AdminCouponsPanel({ books, onNotice }: AdminCouponsPanelProps) {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState('20');
  const [minPurchase, setMinPurchase] = useState('0');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [usageLimit, setUsageLimit] = useState('');
  const [perUserLimit, setPerUserLimit] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [bookScope, setBookScope] = useState<'all' | 'selected'>('all');
  const [selectedBookIds, setSelectedBookIds] = useState<number[]>([]);

  async function loadCoupons() {
    setLoading(true);
    try {
      const data = await apiFetch<{ coupons: Coupon[] }>('/api/admin/coupons');
      setCoupons(data.coupons || []);
    } catch (err) {
      onNotice({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load coupons.' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCoupons();
  }, []);

  function openCreateModal() {
    setEditing(null);
    setCode('');
    setDescription('');
    setDiscountType('percentage');
    setDiscountValue('20');
    setMinPurchase('0');
    setMaxDiscount('');
    setExpiresAt('');
    setUsageLimit('');
    setPerUserLimit('');
    setIsActive(true);
    setBookScope('all');
    setSelectedBookIds([]);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(c: Coupon) {
    setEditing(c);
    setCode(c.code);
    setDescription(c.description || '');
    setDiscountType(c.discount_type);
    setDiscountValue(String(c.discount_value));
    setMinPurchase(String(c.min_purchase_amount || 0));
    setMaxDiscount(c.max_discount_amount !== null ? String(c.max_discount_amount) : '');
    setExpiresAt(c.expires_at ? c.expires_at.slice(0, 10) : '');
    setUsageLimit(c.usage_limit !== null ? String(c.usage_limit) : '');
    setPerUserLimit(c.per_user_limit !== null ? String(c.per_user_limit) : '');
    setIsActive(Boolean(c.is_active));
    if (c.eligible_book_ids && c.eligible_book_ids.length > 0) {
      setBookScope('selected');
      setSelectedBookIds(c.eligible_book_ids);
    } else {
      setBookScope('all');
      setSelectedBookIds([]);
    }
    setFormError(null);
    setModalOpen(true);
  }

  function toggleBookSelection(bookId: number) {
    setSelectedBookIds((prev) =>
      prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [...prev, bookId]
    );
  }

  async function handleSaveCoupon(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (bookScope === 'selected' && selectedBookIds.length === 0) {
      setFormError('Select at least one eligible book, or switch to All Books.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        code: code.trim().toUpperCase(),
        description: description.trim(),
        discount_type: discountType,
        discount_value: Math.round(Number(discountValue)),
        min_purchase_amount: Math.max(0, Math.round(Number(minPurchase) || 0)),
        max_discount_amount: maxDiscount.trim() ? Math.round(Number(maxDiscount)) : null,
        expires_at: expiresAt.trim() ? expiresAt.trim() : null,
        usage_limit: usageLimit.trim() ? Math.round(Number(usageLimit)) : null,
        per_user_limit: perUserLimit.trim() ? Math.round(Number(perUserLimit)) : null,
        is_active: isActive,
        eligible_book_ids: bookScope === 'selected' ? selectedBookIds : [],
      };

      if (editing) {
        await apiFetch(`/api/admin/coupons/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotice({ type: 'ok', text: `Updated coupon "${payload.code}".` });
      } else {
        await apiFetch('/api/admin/coupons', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotice({ type: 'ok', text: `Created coupon "${payload.code}".` });
      }
      setModalOpen(false);
      await loadCoupons();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save coupon.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(c: Coupon) {
    try {
      await apiFetch(`/api/admin/coupons/${c.id}/active`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !c.is_active }),
      });
      onNotice({
        type: 'ok',
        text: `Coupon "${c.code}" is now ${c.is_active ? 'inactive' : 'active'}.`,
      });
      await loadCoupons();
    } catch (err) {
      onNotice({ type: 'err', text: err instanceof Error ? err.message : 'Failed to toggle coupon.' });
    }
  }

  async function handleDelete(c: Coupon) {
    try {
      await apiFetch(`/api/admin/coupons/${c.id}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      onNotice({ type: 'ok', text: `Deleted coupon "${c.code}".` });
      await loadCoupons();
    } catch (err) {
      onNotice({ type: 'err', text: err instanceof Error ? err.message : 'Failed to delete coupon.' });
    }
  }

  function isExpired(c: Coupon): boolean {
    if (!c.expires_at) return false;
    const ms = /^\d{4}-\d{2}-\d{2}$/.test(c.expires_at)
      ? Date.parse(`${c.expires_at}T23:59:59.999Z`)
      : Date.parse(c.expires_at);
    return Number.isFinite(ms) && Date.now() > ms;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0F1E36]">Coupon Codes ({coupons.length})</h2>
          <p className="text-xs text-[#526071] mt-0.5">
            Create percentage or fixed discounts with minimum spend, max cap, expiry dates, and usage limits.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Create Coupon
        </button>
      </div>

      {loading ? (
        <div className="bg-white border border-[#0F1E36]/10 rounded-xl p-6 space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-12 bg-[#F1F2EE] rounded-lg animate-pulse" />
          ))}
        </div>
      ) : coupons.length === 0 ? (
        <div className="bg-white border border-[#0F1E36]/10 rounded-xl p-10 text-center">
          <div className="w-11 h-11 rounded-xl bg-[#F8F8F6] border border-[#0F1E36]/10 text-[#0F1E36] inline-flex items-center justify-center mb-3">
            <Tag className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-[#0F1E36] mb-1">No coupons created yet</h3>
          <p className="text-xs text-[#526071] mb-4 max-w-sm mx-auto">
            Launch promotional discount codes for specific books or entire cart orders.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-lg bg-[#0F1E36] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Create Your First Coupon
          </button>
        </div>
      ) : (
        <div className="bg-white border border-[#0F1E36]/10 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#0F1E36]/10 bg-[#F8F8F6] text-[#526071]">
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Discount</th>
                  <th className="py-3 px-4 font-semibold">Rules &amp; Scope</th>
                  <th className="py-3 px-4 font-semibold text-right">Used</th>
                  <th className="py-3 px-4 font-semibold text-right">Discount Given</th>
                  <th className="py-3 px-4 font-semibold">Expiry</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F1E36]/8 tabular-nums">
                {coupons.map((c) => {
                  const expired = isExpired(c);
                  return (
                    <tr key={c.id} className="hover:bg-[#F8F8F6]/70">
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-[#0F1E36] bg-[#F1F2EE] px-2 py-1 rounded">
                          {c.code}
                        </span>
                        {c.description && (
                          <p className="text-[11px] text-[#526071] mt-1 max-w-[180px] truncate">
                            {c.description}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#0F1E36]">
                        {c.discount_type === 'percentage'
                          ? `${c.discount_value}% off`
                          : `₹${c.discount_value} off`}
                        {c.max_discount_amount !== null && (
                          <p className="text-[11px] font-normal text-[#526071]">
                            Max cap ₹{c.max_discount_amount}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#475569]">
                        <p>Min order: ₹{c.min_purchase_amount || 0}</p>
                        <p className="text-[11px] text-[#526071]">
                          {c.eligible_book_ids.length > 0
                            ? `${c.eligible_book_ids.length} selected book(s)`
                            : 'All books'}
                          {c.per_user_limit !== null ? ` · ${c.per_user_limit}/customer` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-[#0F1E36]">
                        {c.used_count}
                        {c.usage_limit !== null ? ` / ${c.usage_limit}` : ''}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-[#156F44]">
                        ₹{c.total_discount_given || 0}
                      </td>
                      <td className="py-3 px-4 text-[#475569]">
                        {c.expires_at ? c.expires_at.slice(0, 10) : 'No expiry'}
                      </td>
                      <td className="py-3 px-4">
                        {expired ? (
                          <span className="inline-block px-2 py-0.5 rounded font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            Expired
                          </span>
                        ) : c.is_active ? (
                          <span className="inline-block px-2 py-0.5 rounded font-semibold bg-[#EAF7F0] text-[#156F44]">
                            Active
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded font-semibold bg-slate-100 text-[#526071]">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(c)}
                            title={c.is_active ? 'Deactivate' : 'Activate'}
                            className="p-2 rounded-lg border border-[#0F1E36]/15 hover:bg-[#F1F2EE] text-[#0F1E36] cursor-pointer"
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            title="Edit Coupon"
                            className="p-2 rounded-lg border border-[#0F1E36]/15 hover:bg-[#F1F2EE] text-[#0F1E36] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId === c.id ? (
                            <button
                              type="button"
                              onClick={() => handleDelete(c)}
                              className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(c.id)}
                              title="Delete Coupon"
                              className="p-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Coupon Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#071228]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-[620px] w-full max-h-[90vh] overflow-y-auto border border-[#0F1E36]/15 shadow-2xl">
            <div className="px-6 py-4 border-b border-[#0F1E36]/10 flex items-center justify-between sticky top-0 bg-white z-10">
              <h3 className="text-base font-bold text-[#0F1E36]">
                {editing ? `Edit Coupon: ${editing.code}` : 'Create New Coupon'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-[#F1F2EE] text-[#475569] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCoupon} className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E36] mb-1">
                    Coupon Code
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={32}
                    placeholder="e.g., SAVE20"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 font-mono uppercase text-sm text-[#0F1E36]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F1E36] mb-1">
                    Short Note (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Weekend Launch Offer"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm text-[#0F1E36]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E36] mb-1">
                    Discount Type
                  </label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm text-[#0F1E36]"
                  >
                    <option value="percentage">Percentage Discount (%)</option>
                    <option value="fixed">Fixed Amount Discount (₹)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F1E36] mb-1">
                    {discountType === 'percentage' ? 'Discount Percentage (%)' : 'Discount Amount (₹)'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={discountType === 'percentage' ? 100 : 100000}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm text-[#0F1E36]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E36] mb-1">
                    Min Purchase (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={minPurchase}
                    onChange={(e) => setMinPurchase(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm text-[#0F1E36]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F1E36] mb-1">
                    Max Discount Cap (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="No limit"
                    value={maxDiscount}
                    onChange={(e) => setMaxDiscount(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm text-[#0F1E36]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F1E36] mb-1">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm text-[#0F1E36]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E36] mb-1">
                    Total Usage Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="Unlimited"
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm text-[#0F1E36]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F1E36] mb-1">
                    Usage Limit Per Customer
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="Unlimited"
                    value={perUserLimit}
                    onChange={(e) => setPerUserLimit(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm text-[#0F1E36]"
                  />
                </div>
              </div>

              {/* Eligible Books Scope */}
              <div className="bg-[#F8F8F6] border border-[#0F1E36]/10 rounded-xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F1E36]">Eligible Books</span>
                  <div className="inline-flex rounded-lg border border-[#0F1E36]/15 bg-white p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setBookScope('all')}
                      className={`px-3 py-1 rounded-md font-medium cursor-pointer ${
                        bookScope === 'all' ? 'bg-[#0F1E36] text-white' : 'text-[#475569]'
                      }`}
                    >
                      All Books
                    </button>
                    <button
                      type="button"
                      onClick={() => setBookScope('selected')}
                      className={`px-3 py-1 rounded-md font-medium cursor-pointer ${
                        bookScope === 'selected' ? 'bg-[#0F1E36] text-white' : 'text-[#475569]'
                      }`}
                    >
                      Selected Books ({selectedBookIds.length})
                    </button>
                  </div>
                </div>

                {bookScope === 'selected' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pt-1">
                    {books.map((b) => {
                      const checked = selectedBookIds.includes(b.id);
                      return (
                        <label
                          key={b.id}
                          className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                            checked
                              ? 'border-[#0F1E36] bg-white font-semibold text-[#0F1E36]'
                              : 'border-[#0F1E36]/10 bg-white/60 text-[#475569]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleBookSelection(b.id)}
                          />
                          <span className="truncate">{b.title}</span>
                          <span className="ml-auto shrink-0 text-[#64748B]">₹{b.discounted_price}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F1E36] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>Coupon is Active</span>
              </label>

              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 min-h-[42px] rounded-lg border border-[#0F1E36]/15 text-xs font-semibold text-[#475569] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 min-h-[42px] rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
