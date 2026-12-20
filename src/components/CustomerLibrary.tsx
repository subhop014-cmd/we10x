import { useEffect, useState } from 'react';
import { BookOpen, Download, LogOut, Receipt, Settings, Star } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { OrderRecord, PurchasedBook, User } from '../types.ts';
import { BookCover } from './BookCover.tsx';
import { CustomerAuthForm } from './CustomerAuthForm.tsx';

interface CustomerLibraryProps {
  user: User | null;
  onAuthSuccess: (user: User) => void;
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
  onBrowseCatalog: () => void;
  onOpenBook: (slug: string) => void;
  onRetryCheckout: (slug: string) => void;
  onDownloadOwned: (orderRef: string) => Promise<void>;
}

export function CustomerLibrary({
  user,
  onAuthSuccess,
  onUserUpdated,
  onLogout,
  onBrowseCatalog,
  onOpenBook,
  onRetryCheckout,
  onDownloadOwned,
}: CustomerLibraryProps) {
  const [tab, setTab] = useState<'books' | 'orders' | 'profile'>('books');
  const [purchasedBooks, setPurchasedBooks] = useState<PurchasedBook[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [downloadingRef, setDownloadingRef] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // Profile form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  async function loadLibrary() {
    if (!user) return;
    setLoading(true);
    try {
      const data = await apiFetch<{ purchasedBooks: PurchasedBook[]; orders: OrderRecord[] }>('/api/library');
      setPurchasedBooks(data.purchasedBooks);
      setOrders(data.orders);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone || '');
      loadLibrary();
    }
  }, [user?.id]);

  async function handleDownload(orderRef: string) {
    setDownloadError(null);
    setDownloadingRef(orderRef);
    try {
      await onDownloadOwned(orderRef);
      await loadLibrary();
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloadingRef(null);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    setProfileSaving(true);
    try {
      const data = await apiFetch<{ user: User }>('/api/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          phone,
          currentPassword: newPassword ? currentPassword : '',
          newPassword: newPassword || '',
        }),
      });
      onUserUpdated(data.user);
      setCurrentPassword('');
      setNewPassword('');
      setProfileMsg('Profile updated successfully.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setProfileSaving(false);
    }
  }

  if (!user) {
    return (
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-10 md:py-16">
        <CustomerAuthForm
          onSuccess={onAuthSuccess}
          title="My Purchases"
          subtitle="Sign in or create an account to download your purchased PDF books anytime."
        />
      </div>
    );
  }

  const statusStyles: Record<OrderRecord['status'], string> = {
    paid: 'bg-[#EAF7F0] text-[#156F44] border-[#156F44]/25',
    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    failed: 'bg-red-50 text-red-800 border-red-200',
    cancelled: 'bg-slate-100 text-slate-700 border-slate-300',
  };

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-8 md:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#0F1E36]/8 mb-6">
        <div>
          <span className="text-xs font-medium text-[#475569] block mb-1">My Purchases</span>
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#0F1E36]">
            Welcome, {user.name}
          </h1>
          <p className="text-sm text-[#475569] mt-0.5">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl border border-[#0F1E36]/15 text-sm font-medium text-[#0F1E36] hover:bg-[#F1F5F9] cursor-pointer"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Dashboard Tabs (Mobile scrollable single row) */}
      <div className="flex overflow-x-auto gap-1 p-1 bg-[#F1F5F9] rounded-xl mb-7 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {[
          { id: 'books', label: `My Books (${purchasedBooks.length})`, icon: BookOpen },
          { id: 'orders', label: `Orders (${orders.length})`, icon: Receipt },
          { id: 'profile', label: 'Profile', icon: Settings },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'books' | 'orders' | 'profile')}
              className={`inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-lg text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'bg-white text-[#0F1E36] shadow-xs font-semibold' : 'text-[#475569] hover:text-[#0F1E36]'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {downloadError && (
        <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 font-medium">
          {downloadError}
        </div>
      )}

      {/* TAB 1: MY PURCHASED BOOKS */}
      {tab === 'books' && (
        <div>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2].map((n) => (
                <div key={n} className="h-64 bg-white border border-[#0F1E36]/10 rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : purchasedBooks.length === 0 ? (
            <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-8 sm:p-10 text-center">
              <h2 className="text-lg font-semibold text-[#0F1E36] mb-2">Your library is empty</h2>
              <p className="text-sm text-[#475569] mb-6 max-w-md mx-auto">
                Your purchased PDF books appear here right after payment so you can download them anytime.
              </p>
              <button
                type="button"
                onClick={onBrowseCatalog}
                className="px-6 min-h-[48px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] text-white text-sm font-semibold cursor-pointer"
              >
                Browse Books
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {purchasedBooks.map((item) => (
                <article
                  key={item.order_ref}
                  className="bg-white border border-[#0F1E36]/10 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex sm:flex-col items-start gap-4 sm:gap-0">
                    <div className="w-[84px] sm:w-[160px] shrink-0 sm:mb-4">
                      <BookCover src={item.cover_path} title={item.title} category={item.category} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#C84B17] mb-1">{item.category}</p>
                      <h3 className="text-base font-semibold text-[#0F1E36] mb-1">{item.title}</h3>
                      <p className="text-xs text-[#475569] tabular-nums">
                        Order {item.order_ref} &bull; Downloaded {item.download_count}x
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-[#0F1E36]/8">
                    <button
                      type="button"
                      disabled={downloadingRef === item.order_ref}
                      onClick={() => handleDownload(item.order_ref)}
                      className="w-full min-h-[48px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        {downloadingRef === item.order_ref ? 'Preparing PDF...' : 'Download PDF'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenBook(item.slug)}
                      className="w-full min-h-[44px] rounded-xl border border-[#0F1E36]/15 text-[#0F1E36] hover:bg-[#F8FAFC] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5 text-[#C84B17]" />
                      <span>{item.review_id ? 'Edit Your Review' : 'Write a Review'}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ORDER HISTORY (Cards on Mobile, Clean Table on Desktop) */}
      {tab === 'orders' && (
        <div>
          {orders.length === 0 ? (
            <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-8 text-center text-sm text-[#475569]">
              No orders placed yet.
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="space-y-3 md:hidden tabular-nums">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white border border-[#0F1E36]/10 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#64748B]">{ord.order_ref}</p>
                        <h3 className="text-[15px] font-semibold text-[#0F1E36] mt-0.5">
                          {ord.book_title}
                        </h3>
                      </div>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded border text-xs font-semibold capitalize shrink-0 ${
                          statusStyles[ord.status]
                        }`}
                      >
                        {ord.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#475569]">
                      <span className="font-semibold text-[15px] text-[#0F1E36]">₹{ord.amount}</span>
                      <span>
                        {new Date(ord.created_at + 'Z').toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    {ord.status === 'paid' ? (
                      <button
                        type="button"
                        onClick={() => handleDownload(ord.order_ref)}
                        className="w-full min-h-[44px] rounded-xl bg-[#0F1E36] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download PDF ({ord.download_count})</span>
                      </button>
                    ) : ord.book_slug ? (
                      <button
                        type="button"
                        onClick={() => onRetryCheckout(ord.book_slug!)}
                        className="w-full min-h-[44px] rounded-xl border border-[#C84B17] text-[#C84B17] text-sm font-semibold cursor-pointer"
                      >
                        Retry Purchase
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block bg-white border border-[#0F1E36]/10 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#0F1E36]/10 bg-[#F8FAFC] text-xs text-[#475569]">
                        <th className="py-3.5 px-4 font-semibold">Order Ref</th>
                        <th className="py-3.5 px-4 font-semibold">Book</th>
                        <th className="py-3.5 px-4 font-semibold">Amount</th>
                        <th className="py-3.5 px-4 font-semibold">Status</th>
                        <th className="py-3.5 px-4 font-semibold">Date</th>
                        <th className="py-3.5 px-4 font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#0F1E36]/8 tabular-nums">
                      {orders.map((ord) => (
                        <tr key={ord.id}>
                          <td className="py-3.5 px-4 font-semibold text-[#0F1E36] whitespace-nowrap">
                            {ord.order_ref}
                          </td>
                          <td className="py-3.5 px-4 text-[#0F1E36]">{ord.book_title}</td>
                          <td className="py-3.5 px-4 font-semibold text-[#0F1E36]">₹{ord.amount}</td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded border text-xs font-semibold capitalize ${
                                statusStyles[ord.status]
                              }`}
                            >
                              {ord.status}
                            </span>
                            {ord.failure_reason && ord.status !== 'paid' && (
                              <p className="text-xs text-[#475569] mt-1">{ord.failure_reason}</p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#475569] whitespace-nowrap">
                            {new Date(ord.created_at + 'Z').toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {ord.status === 'paid' ? (
                              <button
                                type="button"
                                onClick={() => handleDownload(ord.order_ref)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F1E36] hover:text-[#C84B17] cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" /> Download ({ord.download_count})
                              </button>
                            ) : ord.book_slug ? (
                              <button
                                type="button"
                                onClick={() => onRetryCheckout(ord.book_slug!)}
                                className="text-xs font-semibold text-[#C84B17] hover:underline cursor-pointer"
                              >
                                Retry Purchase
                              </button>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: PROFILE SETTINGS */}
      {tab === 'profile' && (
        <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-5 sm:p-8 max-w-[540px]">
          <h2 className="text-lg font-semibold text-[#0F1E36] mb-4">Manage Your Profile</h2>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label htmlFor="prof-email" className="block text-[13px] font-medium text-[#475569] mb-1.5">
                Email Address (cannot be changed)
              </label>
              <input
                id="prof-email"
                type="email"
                value={user.email}
                disabled
                className="w-full min-h-[48px] rounded-xl border border-[#0F1E36]/12 bg-[#F1F5F9] px-3.5 text-[16px] sm:text-sm text-[#475569]"
              />
            </div>

            <div>
              <label htmlFor="prof-name" className="block text-[13px] font-medium text-[#0F1E36] mb-1.5">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                minLength={2}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-[#0F1E36]/15 bg-[#F8FAFC] px-3.5 text-[16px] sm:text-sm text-[#0F1E36] focus:outline-none focus:border-[#0F1E36]"
              />
            </div>

            <div>
              <label htmlFor="prof-phone" className="block text-[13px] font-medium text-[#0F1E36] mb-1.5">
                Mobile Number
              </label>
              <input
                id="prof-phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-[#0F1E36]/15 bg-[#F8FAFC] px-3.5 text-[16px] sm:text-sm text-[#0F1E36] focus:outline-none focus:border-[#0F1E36]"
              />
            </div>

            <div className="pt-3 border-t border-[#0F1E36]/10">
              <p className="text-[13px] font-semibold text-[#0F1E36] mb-3">
                Change Password (optional)
              </p>
              <div className="space-y-3">
                <input
                  type="password"
                  autoComplete="current-password"
                  placeholder="Current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-[#0F1E36]/15 bg-[#F8FAFC] px-3.5 text-[16px] sm:text-sm text-[#0F1E36]"
                />
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="New password (min 6 characters)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-[#0F1E36]/15 bg-[#F8FAFC] px-3.5 text-[16px] sm:text-sm text-[#0F1E36]"
                />
              </div>
            </div>

            {profileErr && <p className="text-xs font-medium text-red-700">{profileErr}</p>}
            {profileMsg && <p className="text-xs font-medium text-[#156F44]">{profileMsg}</p>}

            <button
              type="submit"
              disabled={profileSaving}
              className="w-full sm:w-auto px-6 min-h-[48px] rounded-xl bg-[#0F1E36] hover:bg-[#1B3154] text-white text-sm font-semibold cursor-pointer"
            >
              {profileSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
