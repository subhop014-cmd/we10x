import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Code2,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  Settings,
  ShoppingBag,
  Star,
  Tag,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { apiFetch, setMemoryAuthToken } from '../lib/api.ts';
import type { AdminCustomer, AdminDashboardStats, Book, OrderRecord, Review, User } from '../types.ts';
import { AdminAccountSettings } from './AdminAccountSettings.tsx';
import { AdminCouponsPanel } from './AdminCouponsPanel.tsx';
import { AdminIntegrationsPanel } from './AdminIntegrationsPanel.tsx';
import { AdminReportsPanel } from './AdminReportsPanel.tsx';
import { AdminSiteContentEditor } from './AdminSiteContentEditor.tsx';
import { BookCover } from './BookCover.tsx';
import { StarDisplay } from './StarRating.tsx';

interface AdminDashboardProps {
  onExitAdmin: () => void;
  onCatalogUpdated: () => void;
}

type AdminTab =
  | 'overview'
  | 'reports'
  | 'books'
  | 'coupons'
  | 'content'
  | 'integrations'
  | 'orders'
  | 'customers'
  | 'reviews'
  | 'account';

export function AdminDashboard({ onExitAdmin, onCatalogUpdated }: AdminDashboardProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [adminUser, setAdminUser] = useState<User | null>(null);

  // Auth / Setup inputs
  const [authName, setAuthName] = useState('Store Administrator');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard data
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [recentOrders, setRecentOrders] = useState<OrderRecord[]>([]);
  const [recentReviews, setRecentReviews] = useState<Review[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [orderFilter, setOrderFilter] = useState<string>('all');
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  // Book create/edit modal
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formSubtitle, setFormSubtitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formHighlights, setFormHighlights] = useState('');
  const [formMetaTitle, setFormMetaTitle] = useState('');
  const [formMetaDescription, setFormMetaDescription] = useState('');
  const [formCategory, setFormCategory] = useState('Productivity');
  const [formOrigPrice, setFormOrigPrice] = useState('499');
  const [formDiscPrice, setFormDiscPrice] = useState('99');
  const [formPages, setFormPages] = useState('100');
  const [formPublished, setFormPublished] = useState(true);
  const [formBestseller, setFormBestseller] = useState(false);
  const [bookSaving, setBookSaving] = useState(false);
  const [bookFormError, setBookFormError] = useState<string | null>(null);

  // Upload feedback & delete confirmation
  const [actionNotice, setActionNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Customer purchase history & edit modals
  const [selectedCustomer, setSelectedCustomer] = useState<{
    customer: AdminCustomer;
    orders: OrderRecord[];
  } | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<AdminCustomer | null>(null);
  const [editCustName, setEditCustName] = useState('');
  const [editCustPhone, setEditCustPhone] = useState('');
  const [editCustStatus, setEditCustStatus] = useState<'active' | 'disabled'>('active');
  const [custSaving, setCustSaving] = useState(false);

  async function checkAdminStatus() {
    setStatusLoading(true);
    try {
      const data = await apiFetch<{
        needsSetup: boolean;
        authenticated: boolean;
        admin: User | null;
      }>('/api/admin/status');
      setNeedsSetup(data.needsSetup);
      if (data.needsSetup) {
        setAuthEmail((prev) => prev || 'support@we10x.tech');
      }
      setAdminUser(data.authenticated ? data.admin : null);
    } finally {
      setStatusLoading(false);
    }
  }

  async function loadAllAdminData() {
    try {
      const [dash, booksRes, ordersRes, custRes, revRes] = await Promise.all([
        apiFetch<{ stats: AdminDashboardStats; recentOrders: OrderRecord[]; recentReviews: Review[] }>(
          '/api/admin/dashboard'
        ),
        apiFetch<{ books: Book[] }>('/api/admin/books'),
        apiFetch<{ orders: OrderRecord[] }>(`/api/admin/orders?status=${encodeURIComponent(orderFilter)}`),
        apiFetch<{ customers: AdminCustomer[] }>('/api/admin/customers'),
        apiFetch<{ reviews: Review[] }>('/api/admin/reviews'),
      ]);
      setStats(dash.stats);
      setRecentOrders(dash.recentOrders);
      setRecentReviews(dash.recentReviews);
      setBooks(booksRes.books);
      setOrders(ordersRes.orders);
      setCustomers(custRes.customers);
      setReviews(revRes.reviews);
    } catch (err) {
      setActionNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to load admin data.',
      });
    }
  }

  useEffect(() => {
    checkAdminStatus();
  }, []);

  useEffect(() => {
    if (adminUser) {
      loadAllAdminData();
    }
  }, [adminUser?.id, orderFilter]);

  async function handleAdminAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const payload = needsSetup
        ? { name: authName, email: authEmail, password: authPassword }
        : { email: authEmail, password: authPassword };
      const data = await apiFetch<{ admin: User; token: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (data.token) {
        setMemoryAuthToken(data.token);
      }
      setNeedsSetup(false);
      setAdminUser(data.admin);
      setAuthPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Administrator sign-in failed.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setMemoryAuthToken(null);
    setAdminUser(null);
    onExitAdmin();
  }

  function openNewBookModal() {
    setEditingBook(null);
    setFormTitle('');
    setFormSlug('');
    setFormSubtitle('');
    setFormDescription('');
    setFormHighlights('');
    setFormMetaTitle('');
    setFormMetaDescription('');
    setFormCategory('Productivity');
    setFormOrigPrice('499');
    setFormDiscPrice('99');
    setFormPages('100');
    setFormPublished(true);
    setFormBestseller(false);
    setBookFormError(null);
    setBookModalOpen(true);
  }

  function openEditBookModal(book: Book) {
    setEditingBook(book);
    setFormTitle(book.title);
    setFormSlug(book.slug);
    setFormSubtitle(book.subtitle || '');
    setFormDescription(book.description);
    setFormHighlights(book.highlights || '');
    setFormMetaTitle(book.meta_title || '');
    setFormMetaDescription(book.meta_description || '');
    setFormCategory(book.category);
    setFormOrigPrice(String(book.original_price));
    setFormDiscPrice(String(book.discounted_price));
    setFormPages(String(book.page_count));
    setFormPublished(Boolean(book.published));
    setFormBestseller(Boolean(book.is_bestseller));
    setBookFormError(null);
    setBookModalOpen(true);
  }

  async function handleSaveBook(e: React.FormEvent) {
    e.preventDefault();
    setBookFormError(null);
    setBookSaving(true);
    try {
      const discPrice = Math.round(Number(formDiscPrice));
      const origPrice = Math.max(discPrice, Math.round(Number(formOrigPrice) || discPrice));
      const payload = {
        title: formTitle,
        slug: formSlug,
        subtitle: formSubtitle,
        description: formDescription,
        highlights: formHighlights,
        meta_title: formMetaTitle,
        meta_description: formMetaDescription,
        category: formCategory,
        original_price: origPrice,
        discounted_price: discPrice,
        page_count: Math.max(1, Math.round(Number(formPages) || 100)),
        published: formPublished,
        is_bestseller: formBestseller,
        is_combo: false,
      };
      if (editingBook) {
        await apiFetch(`/api/admin/books/${editingBook.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setActionNotice({ type: 'ok', text: `Saved "${formTitle}" — live on storefront now.` });
      } else {
        await apiFetch('/api/admin/books', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setActionNotice({
          type: 'ok',
          text: `Added "${formTitle}" — live on storefront. Upload a cover & PDF if needed.`,
        });
      }
      setBookModalOpen(false);
      await loadAllAdminData();
      onCatalogUpdated();
    } catch (err) {
      setBookFormError(err instanceof Error ? err.message : 'Failed to save book.');
    } finally {
      setBookSaving(false);
    }
  }

  async function handleTogglePublish(book: Book) {
    try {
      await apiFetch(`/api/admin/books/${book.id}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ published: !book.published }),
      });
      setActionNotice({
        type: 'ok',
        text: `"${book.title}" is now ${book.published ? 'unpublished' : 'published'} on the storefront.`,
      });
      await loadAllAdminData();
      onCatalogUpdated();
    } catch (err) {
      setActionNotice({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  }

  async function handleToggleBestseller(book: Book) {
    const nextVal = !book.is_bestseller;
    try {
      await apiFetch(`/api/admin/books/${book.id}/bestseller`, {
        method: 'PATCH',
        body: JSON.stringify({ is_bestseller: nextVal }),
      });
      setActionNotice({
        type: 'ok',
        text: `"${book.title}" ${nextVal ? 'marked as Popular Book' : 'removed from Popular Books'} — live on storefront.`,
      });
      await loadAllAdminData();
      onCatalogUpdated();
    } catch (err) {
      setActionNotice({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  }

  async function handleDeleteBook(bookId: number) {
    try {
      await apiFetch(`/api/admin/books/${bookId}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      setActionNotice({ type: 'ok', text: 'Book removed and storefront synced.' });
      await loadAllAdminData();
      onCatalogUpdated();
    } catch (err) {
      setActionNotice({ type: 'err', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  }

  async function handleUploadCover(bookId: number, file: File) {
    const fd = new FormData();
    fd.append('cover', file);
    try {
      await apiFetch(`/api/admin/books/${bookId}/cover`, { method: 'POST', body: fd });
      setActionNotice({ type: 'ok', text: 'Cover uploaded and synced to storefront.' });
      await loadAllAdminData();
      onCatalogUpdated();
    } catch (err) {
      setActionNotice({ type: 'err', text: err instanceof Error ? err.message : 'Cover upload failed.' });
    }
  }

  async function handleUploadPdf(bookId: number, file: File) {
    const fd = new FormData();
    fd.append('pdf', file);
    try {
      await apiFetch(`/api/admin/books/${bookId}/pdf`, { method: 'POST', body: fd });
      setActionNotice({ type: 'ok', text: 'PDF file uploaded securely and ready for buyers.' });
      await loadAllAdminData();
      onCatalogUpdated();
    } catch (err) {
      setActionNotice({ type: 'err', text: err instanceof Error ? err.message : 'PDF upload failed.' });
    }
  }

  async function handleToggleCustomerStatus(customer: AdminCustomer) {
    const nextStatus = customer.status === 'active' ? 'disabled' : 'active';
    try {
      await apiFetch(`/api/admin/customers/${customer.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setActionNotice({ type: 'ok', text: `${customer.name} account set to ${nextStatus}.` });
      await loadAllAdminData();
    } catch (err) {
      setActionNotice({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  }

  async function handleViewCustomerOrdersById(customerId: number) {
    try {
      const data = await apiFetch<{ customer: AdminCustomer; orders: OrderRecord[] }>(
        `/api/admin/customers/${customerId}/orders`
      );
      setSelectedCustomer(data);
    } catch (err) {
      setActionNotice({ type: 'err', text: err instanceof Error ? err.message : 'Could not load orders.' });
    }
  }

  async function handleViewCustomerOrders(customer: AdminCustomer) {
    await handleViewCustomerOrdersById(customer.id);
  }

  function openEditCustomerModal(customer: AdminCustomer) {
    setEditingCustomer(customer);
    setEditCustName(customer.name);
    setEditCustPhone(customer.phone || '');
    setEditCustStatus(customer.status);
  }

  async function handleSaveCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCustomer) return;
    setCustSaving(true);
    try {
      await apiFetch(`/api/admin/customers/${editingCustomer.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editCustName,
          phone: editCustPhone,
          status: editCustStatus,
        }),
      });
      setEditingCustomer(null);
      setActionNotice({ type: 'ok', text: `Updated customer "${editCustName}".` });
      await loadAllAdminData();
    } catch (err) {
      setActionNotice({ type: 'err', text: err instanceof Error ? err.message : 'Could not update customer.' });
    } finally {
      setCustSaving(false);
    }
  }

  async function handleReviewStatus(reviewId: number, status: 'approved' | 'rejected') {
    try {
      await apiFetch(`/api/admin/reviews/${reviewId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setActionNotice({ type: 'ok', text: `Review ${status} and synced to storefront.` });
      await loadAllAdminData();
      onCatalogUpdated();
    } catch (err) {
      setActionNotice({ type: 'err', text: err instanceof Error ? err.message : 'Could not update review.' });
    }
  }

  async function handleDeleteReview(reviewId: number) {
    try {
      await apiFetch(`/api/admin/reviews/${reviewId}`, { method: 'DELETE' });
      setActionNotice({ type: 'ok', text: 'Review deleted and storefront updated.' });
      await loadAllAdminData();
      onCatalogUpdated();
    } catch (err) {
      setActionNotice({ type: 'err', text: err instanceof Error ? err.message : 'Could not delete review.' });
    }
  }

  if (statusLoading) {
    return (
      <div className="min-h-screen bg-[#F8F8F6] flex items-center justify-center p-6">
        <div className="text-sm font-medium text-[#526071]">Checking administrator session...</div>
      </div>
    );
  }

  // Calm Admin Login / First-Run Setup Gate
  if (!adminUser) {
    return (
      <div className="min-h-screen bg-[#F8F8F6] flex flex-col items-center justify-center p-5">
        <div className="bg-white border border-[#0F1E36]/8 rounded-2xl max-w-[430px] w-full p-7 sm:p-8 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <img
              src="/assets/aistudio/we10x-logo-transparent.png"
              alt="WE10X"
              className="h-10 sm:h-11 w-auto object-contain"
            />
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#526071] hover:text-[#0F1E36] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Storefront
            </button>
          </div>

          <h1 className="font-display text-2xl font-medium text-[#0F1E36] mb-1">
            {needsSetup ? 'Admin Setup' : 'Admin Sign In'}
          </h1>
          <p className="text-xs text-[#526071] mb-6">
            {needsSetup
              ? 'Create the primary administrator account to manage books, orders, and reviews.'
              : 'Restricted to authorized WE10X store administrators.'}
          </p>

          <form onSubmit={handleAdminAuth} className="space-y-4">
            {needsSetup && (
              <div>
                <label htmlFor="adm-name" className="block text-xs font-medium text-[#0F1E36] mb-1">
                  Admin Name
                </label>
                <input
                  id="adm-name"
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  className="w-full min-h-[46px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3.5 text-[16px] sm:text-sm text-[#0F1E36]"
                />
              </div>
            )}

            <div>
              <label htmlFor="adm-email" className="block text-xs font-medium text-[#0F1E36] mb-1">
                Admin Email
              </label>
              <input
                id="adm-email"
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="support@we10x.tech"
                className="w-full min-h-[46px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3.5 text-[16px] sm:text-sm text-[#0F1E36]"
              />
            </div>

            <div>
              <label htmlFor="adm-pass" className="block text-xs font-medium text-[#0F1E36] mb-1">
                Password
              </label>
              <input
                id="adm-pass"
                type="password"
                required
                minLength={needsSetup ? 8 : 6}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder={needsSetup ? 'Minimum 8 characters' : 'Enter password'}
                className="w-full min-h-[46px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3.5 text-[16px] sm:text-sm text-[#0F1E36]"
              />
            </div>

            {authError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full min-h-[46px] rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] disabled:opacity-60 text-white font-semibold text-sm cursor-pointer"
            >
              {authSubmitting
                ? 'Please wait...'
                : needsSetup
                ? 'Create Admin Account'
                : 'Sign In to Admin Panel'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#0F1E36]">
      {/* Calm Admin Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#0F1E36]/8 print:hidden">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-5 h-[64px] sm:h-[72px] flex items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src="/assets/aistudio/we10x-logo-transparent.png"
              alt="WE10X"
              className="h-8 sm:h-10 w-auto object-contain shrink-0"
            />
            <span className="hidden sm:inline-block text-xs font-medium text-[#526071] border-l border-[#0F1E36]/15 pl-3">
              Admin Workspace
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onCatalogUpdated();
                onExitAdmin();
              }}
              className="px-3 sm:px-3.5 min-h-[42px] rounded-lg border border-[#0F1E36]/15 text-xs font-medium text-[#0F1E36] hover:bg-[#F1F2EE] whitespace-nowrap cursor-pointer"
            >
              Storefront
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 min-h-[42px] rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] text-xs font-medium text-white whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-5 py-6 sm:py-8 print:py-2 print:px-0">
        {/* Admin Tab Bar */}
        <nav
          className="flex overflow-x-auto no-scrollbar sm:inline-flex sm:flex-wrap gap-1 p-1 bg-[#F1F2EE] rounded-lg mb-6 sm:mb-7 print:hidden"
          aria-label="Admin sections"
        >
          {[
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'reports', label: 'Reports', icon: BarChart3 },
            { id: 'books', label: `Books (${books.length})`, icon: BookOpen },
            { id: 'coupons', label: 'Coupons', icon: Tag },
            { id: 'orders', label: `Orders (${orders.length})`, icon: ShoppingBag },
            { id: 'customers', label: `Customers (${customers.length})`, icon: Users },
            {
              id: 'reviews',
              label:
                reviews.filter((r) => r.status === 'pending').length > 0
                  ? `Reviews (${reviews.filter((r) => r.status === 'pending').length} pending)`
                  : `Reviews (${reviews.length})`,
              icon: MessageSquare,
            },
            { id: 'content', label: 'Site Content', icon: Globe },
            { id: 'integrations', label: 'SMTP & Integrations', icon: Code2 },
            { id: 'account', label: 'Account', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as AdminTab)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-[13.5px] font-medium whitespace-nowrap cursor-pointer ${
                  active ? 'bg-white text-[#0F1E36] shadow-xs font-semibold' : 'text-[#526071] hover:text-[#0F1E36]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {actionNotice && (
          <div
            className={`mb-6 px-4 py-3 rounded-lg border text-sm font-medium flex items-center justify-between print:hidden ${
              actionNotice.type === 'ok'
                ? 'bg-[#EAF7F0] border-[#156F44]/20 text-[#156F44]'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <span>{actionNotice.text}</span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="text-xs underline ml-4 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* OVERVIEW TAB */}
        {tab === 'overview' && stats && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 tabular-nums">
              <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-5">
                <p className="text-xs font-medium text-[#526071] mb-1">Total Books</p>
                <p className="text-3xl font-semibold text-[#0F1E36]">{stats.totalBooks}</p>
                <p className="text-xs text-[#526071] mt-1">{stats.publishedBooks} published</p>
              </div>
              <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-5">
                <p className="text-xs font-medium text-[#526071] mb-1">Total Customers</p>
                <p className="text-3xl font-semibold text-[#0F1E36]">{stats.totalCustomers}</p>
                <p className="text-xs text-[#526071] mt-1">Registered accounts</p>
              </div>
              <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-5">
                <p className="text-xs font-medium text-[#526071] mb-1">Total Orders</p>
                <p className="text-3xl font-semibold text-[#0F1E36]">{stats.totalOrders}</p>
                <p className="text-xs text-[#156F44] font-medium mt-1">{stats.paidOrders} verified paid</p>
              </div>
              <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-5">
                <p className="text-xs font-medium text-[#526071] mb-1">Total Revenue</p>
                <p className="text-3xl font-semibold text-[#C84B17]">₹{stats.totalRevenue}</p>
                <p className="text-xs text-[#526071] mt-1">Confirmed payments</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-6">
                <h2 className="text-base font-semibold text-[#0F1E36] mb-4">Recent Purchases</h2>
                {recentOrders.length === 0 ? (
                  <p className="text-sm text-[#526071]">No orders recorded yet.</p>
                ) : (
                  <div className="space-y-3">
                    {recentOrders.map((ord) => (
                      <div
                        key={ord.order_ref}
                        className="flex items-center justify-between gap-3 pb-3 border-b border-[#0F1E36]/8 last:border-none last:pb-0 text-sm"
                      >
                        <div>
                          <p className="font-medium text-[#0F1E36]">{ord.book_title}</p>
                          <p className="text-xs text-[#526071]">
                            {ord.customer_name} ({ord.customer_email})
                          </p>
                        </div>
                        <div className="text-right tabular-nums shrink-0">
                          <p className="font-semibold text-[#0F1E36]">₹{ord.amount}</p>
                          {ord.coupon_code && Number(ord.discount_amount || 0) > 0 && (
                            <p className="text-[11px] text-[#156F44] font-medium">
                              {ord.coupon_code} (-₹{ord.discount_amount})
                            </p>
                          )}
                          <p className="text-xs capitalize text-[#526071]">{ord.status}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-6">
                <h2 className="text-base font-semibold text-[#0F1E36] mb-4">Recent Reader Feedback</h2>
                {recentReviews.length === 0 ? (
                  <p className="text-sm text-[#526071]">No customer reviews submitted yet.</p>
                ) : (
                  <div className="space-y-3">
                    {recentReviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="pb-3 border-b border-[#0F1E36]/8 last:border-none last:pb-0"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <StarDisplay rating={rev.rating} size={13} />
                          <span className="text-xs text-[#526071] capitalize">{rev.status}</span>
                        </div>
                        <p className="text-sm text-[#0F1E36] line-clamp-2">{rev.comment}</p>
                        <p className="text-xs text-[#526071] mt-1">
                          {rev.reviewer_name || rev.customer_name} &middot; {rev.book_title}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* REPORTS & ANALYTICS TAB */}
        {tab === 'reports' && (
          <AdminReportsPanel
            onSelectCustomer={(customerId) => handleViewCustomerOrdersById(customerId)}
            onNotice={setActionNotice}
          />
        )}

        {/* COUPONS TAB */}
        {tab === 'coupons' && <AdminCouponsPanel books={books} onNotice={setActionNotice} />}

        {/* BOOKS TAB */}
        {tab === 'books' && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <h1 className="font-display text-2xl font-medium text-[#0F1E36]">Manage Books</h1>
                <p className="text-sm text-[#526071]">
                  Every edit, Popular Book toggle, cover (recommended 1024 &times; 1536 px, 2:3 vertical), or price change updates the live storefront immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewBookModal}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] text-white text-sm font-medium cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add New Book
              </button>
            </div>

            <div className="space-y-4">
              {books.map((book) => (
                <article
                  key={book.id}
                  className="bg-white border border-[#0F1E36]/8 rounded-xl p-5 flex flex-col lg:flex-row gap-5 items-start lg:items-center justify-between"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-20 shrink-0">
                      <BookCover src={book.cover_path} title={book.title} category={book.category} />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                        {Boolean(book.is_bestseller) && (
                          <>
                            <span className="font-semibold text-[#C84B17]">Popular Book</span>
                            <span aria-hidden="true">&middot;</span>
                          </>
                        )}
                        <span className="text-[#526071]">{book.category}</span>
                        <span aria-hidden="true">&middot;</span>
                        <span
                          className={`font-medium ${
                            book.published ? 'text-[#156F44]' : 'text-amber-700'
                          }`}
                        >
                          {book.published ? 'Published' : 'Draft'}
                        </span>
                        <span aria-hidden="true">&middot;</span>
                        <span className="text-[#526071] tabular-nums">{book.sales_count || 0} sales</span>
                      </div>
                      <h3 className="text-base font-semibold text-[#0F1E36]">{book.title}</h3>
                      <p className="text-xs text-[#526071] mt-1 tabular-nums">
                        Price: <strong className="text-[#0F1E36]">₹{book.discounted_price}</strong> (MRP ₹
                        {book.original_price}) &middot; {book.page_count} pages
                      </p>
                      <p className="text-xs text-[#526071] mt-1">
                        PDF:{' '}
                        {book.pdf_original_name ? (
                          <span className="text-[#156F44] font-medium">
                            {book.pdf_original_name} ({Math.max(1, Math.round((book.pdf_size_bytes || 0) / 1024))} KB)
                          </span>
                        ) : (
                          <span className="text-red-700 font-medium">No PDF uploaded yet</span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-start lg:justify-end">
                    <button
                      type="button"
                      onClick={() => handleToggleBestseller(book)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer ${
                        book.is_bestseller
                          ? 'border-[#C84B17]/30 bg-[#FFF5F0] text-[#C84B17]'
                          : 'border-[#0F1E36]/15 text-[#526071] hover:bg-[#F1F2EE] hover:text-[#0F1E36]'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${book.is_bestseller ? 'fill-current' : ''}`} />
                      <span>{book.is_bestseller ? 'Popular Book' : 'Mark Popular'}</span>
                    </button>

                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0F1E36]/15 text-xs font-medium text-[#0F1E36] hover:bg-[#F1F2EE] cursor-pointer">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Cover</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/svg+xml"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadCover(book.id, f);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0F1E36]/15 text-xs font-medium text-[#0F1E36] hover:bg-[#F1F2EE] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>PDF</span>
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadPdf(book.id, f);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => handleTogglePublish(book)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0F1E36]/15 text-xs font-medium text-[#0F1E36] hover:bg-[#F1F2EE] cursor-pointer"
                    >
                      {book.published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{book.published ? 'Unpublish' : 'Publish'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditBookModal(book)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0F1E36]/15 text-xs font-medium text-[#0F1E36] hover:bg-[#F1F2EE] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>

                    {confirmDeleteId === book.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteBook(book.id)}
                          className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-medium cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-2 rounded-lg border border-[#0F1E36]/15 text-xs font-medium cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(book.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* SITE CONTENT CMS TAB */}
        {tab === 'content' && (
          <AdminSiteContentEditor
            onSaved={(msg) => {
              setActionNotice({ type: 'ok', text: msg });
              onCatalogUpdated();
            }}
            onError={(msg) => setActionNotice({ type: 'err', text: msg })}
          />
        )}

        {/* SMTP, GOOGLE SITE KIT & CODE SNIPPETS TAB */}
        {tab === 'integrations' && (
          <AdminIntegrationsPanel
            onNotice={(type, text) => setActionNotice({ type, text })}
            onIntegrationsUpdated={onCatalogUpdated}
          />
        )}

        {/* ORDERS TAB */}
        {tab === 'orders' && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <h1 className="font-display text-2xl font-medium text-[#0F1E36]">Orders &amp; Payments</h1>
              <div className="inline-flex flex-wrap gap-1 p-1 bg-[#F1F2EE] rounded-lg">
                {['all', 'paid', 'pending', 'failed', 'cancelled'].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setOrderFilter(s)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize cursor-pointer ${
                      orderFilter === s ? 'bg-white text-[#0F1E36] shadow-xs font-semibold' : 'text-[#526071]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#0F1E36]/8 rounded-xl overflow-hidden">
              {orders.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#526071]">No orders match this filter.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#0F1E36]/8 bg-[#F8F8F6] text-xs text-[#526071]">
                        <th className="py-3 px-4 font-medium">Order Ref</th>
                        <th className="py-3 px-4 font-medium">Customer</th>
                        <th className="py-3 px-4 font-medium">Book</th>
                        <th className="py-3 px-4 font-medium">Amount</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium">Downloads</th>
                        <th className="py-3 px-4 font-medium">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#0F1E36]/8 tabular-nums">
                      {orders.map((ord) => (
                        <tr key={ord.id}>
                          <td className="py-3 px-4 font-medium text-[#0F1E36] whitespace-nowrap">
                            {ord.order_ref}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-[#0F1E36]">{ord.customer_name}</div>
                            <div className="text-xs text-[#526071]">
                              {ord.customer_email}
                              {ord.customer_phone ? ` · ${ord.customer_phone}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#0F1E36]">{ord.book_title}</td>
                          <td className="py-3 px-4">
                            <span className="font-semibold text-[#0F1E36]">₹{ord.amount}</span>
                            {ord.coupon_code && Number(ord.discount_amount || 0) > 0 && (
                              <div className="text-[11px] font-medium text-[#156F44]">
                                {ord.coupon_code} (-₹{ord.discount_amount})
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-xs font-medium capitalize text-[#0F1E36]">
                              {ord.status}
                            </span>
                            {ord.gateway_payment_id && (
                              <div className="text-[11px] text-[#526071]">{ord.gateway_payment_id}</div>
                            )}
                            {ord.failure_reason && ord.status !== 'paid' && (
                              <div className="text-[11px] text-red-700">{ord.failure_reason}</div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#526071]">
                            {ord.download_count}x
                            {ord.last_downloaded_at && (
                              <div>
                                Last:{' '}
                                {new Date(ord.last_downloaded_at + 'Z').toLocaleDateString('en-IN')}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#526071] whitespace-nowrap">
                            {new Date(ord.created_at + 'Z').toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CUSTOMERS TAB */}
        {tab === 'customers' && (
          <div>
            <h1 className="font-display text-2xl font-medium text-[#0F1E36] mb-5">Registered Customers</h1>
            <div className="bg-white border border-[#0F1E36]/8 rounded-xl overflow-hidden">
              {customers.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#526071]">No registered customers yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#0F1E36]/8 bg-[#F8F8F6] text-xs text-[#526071]">
                        <th className="py-3 px-4 font-medium">Name</th>
                        <th className="py-3 px-4 font-medium">Contact</th>
                        <th className="py-3 px-4 font-medium">Paid Orders</th>
                        <th className="py-3 px-4 font-medium">Total Spend</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#0F1E36]/8 tabular-nums">
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 px-4 font-medium text-[#0F1E36]">{c.name}</td>
                          <td className="py-3 px-4 text-xs text-[#526071]">
                            <div>{c.email}</div>
                            {c.phone && <div>{c.phone}</div>}
                          </td>
                          <td className="py-3 px-4">{c.paid_orders}</td>
                          <td className="py-3 px-4 font-semibold">₹{c.total_spent}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`text-xs font-medium capitalize ${
                                c.status === 'active' ? 'text-[#156F44]' : 'text-red-700'
                              }`}
                            >
                              {c.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick={() => openEditCustomerModal(c)}
                              className="px-3 py-1.5 rounded-lg border border-[#0F1E36]/15 text-xs font-medium text-[#0F1E36] hover:bg-[#F1F2EE] cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleViewCustomerOrders(c)}
                              className="px-3 py-1.5 rounded-lg border border-[#0F1E36]/15 text-xs font-medium text-[#0F1E36] hover:bg-[#F1F2EE] cursor-pointer"
                            >
                              History
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleCustomerStatus(c)}
                              className="px-3 py-1.5 rounded-lg border border-[#0F1E36]/15 text-xs font-medium text-[#526071] hover:text-[#0F1E36] cursor-pointer"
                            >
                              {c.status === 'active' ? 'Disable' : 'Enable'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* FEEDBACK MODERATION TAB */}
        {tab === 'reviews' && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <div>
                <h1 className="font-display text-2xl font-medium text-[#0F1E36]">Customer Reviews</h1>
                <p className="text-sm text-[#526071]">
                  Approve submitted customer reviews to publish them on book pages and the homepage, or reject them.
                </p>
              </div>
              <div className="inline-flex flex-wrap gap-1 p-1 bg-[#F1F2EE] rounded-lg">
                {(['all', 'pending', 'approved', 'rejected'] as const).map((statusOption) => {
                  const count =
                    statusOption === 'all'
                      ? reviews.length
                      : reviews.filter((r) => r.status === statusOption).length;
                  return (
                    <button
                      key={statusOption}
                      type="button"
                      onClick={() => setReviewFilter(statusOption)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize cursor-pointer ${
                        reviewFilter === statusOption
                          ? 'bg-white text-[#0F1E36] shadow-xs font-semibold'
                          : 'text-[#526071]'
                      }`}
                    >
                      {statusOption} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {reviews.filter((r) => reviewFilter === 'all' || r.status === reviewFilter).length === 0 ? (
              <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-8 text-center text-sm text-[#526071]">
                {reviews.length === 0
                  ? 'No customer reviews have been submitted yet.'
                  : `No ${reviewFilter} reviews found.`}
              </div>
            ) : (
              <div className="space-y-4">
                {reviews
                  .filter((r) => reviewFilter === 'all' || r.status === reviewFilter)
                  .map((rev) => (
                    <article
                      key={rev.id}
                      className="bg-white border border-[#0F1E36]/8 rounded-xl p-5 flex flex-col sm:flex-row justify-between gap-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5 mb-2">
                          <StarDisplay rating={rev.rating} size={14} />
                          <span className="text-xs font-semibold text-[#0F1E36]">{rev.book_title}</span>
                          <span
                            className={`text-xs font-semibold capitalize ${
                              rev.status === 'approved'
                                ? 'text-[#156F44]'
                                : rev.status === 'rejected'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {rev.status}
                          </span>
                          {Boolean(rev.is_verified_buyer) && (
                            <span className="text-[11px] font-medium text-[#156F44]">
                              &middot; Verified Buyer
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-[#0F1E36] mb-2">{rev.comment}</p>
                        <p className="text-xs text-[#526071] tabular-nums">
                          By <strong className="text-[#0F1E36]">{rev.reviewer_name || rev.customer_name}</strong>
                          {rev.customer_email ? ` (${rev.customer_email})` : ''} &middot;{' '}
                          {new Date(rev.created_at + 'Z').toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {rev.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleReviewStatus(rev.id, 'approved')}
                            className="px-3.5 py-2 rounded-lg bg-[#156F44] hover:bg-[#105735] text-white text-xs font-semibold cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {rev.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => handleReviewStatus(rev.id, 'rejected')}
                            className="px-3.5 py-2 rounded-lg border border-[#0F1E36]/15 text-xs font-medium text-[#0F1E36] hover:bg-[#F1F2EE] cursor-pointer"
                          >
                            Reject
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteReview(rev.id)}
                          className="px-3.5 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* ADMIN ACCOUNT TAB */}
        {tab === 'account' && adminUser && (
          <AdminAccountSettings
            adminUser={adminUser}
            onAdminUpdated={(updated) => setAdminUser(updated)}
            onNotice={(type, text) => setActionNotice({ type, text })}
          />
        )}
      </div>

      {/* Add / Edit Book Modal */}
      {bookModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1E36]/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#0F1E36]/10 rounded-2xl max-w-[580px] w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 shadow-lg">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-xl font-medium text-[#0F1E36]">
                {editingBook ? 'Edit E-Book' : 'Add New E-Book'}
              </h2>
              <button
                type="button"
                onClick={() => setBookModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-[#0F1E36]/15 text-xs font-medium text-[#526071] hover:text-[#0F1E36] cursor-pointer"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveBook} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Book Title</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#0F1E36] mb-1">
                    URL Slug (auto if empty)
                  </label>
                  <input
                    type="text"
                    value={formSlug}
                    onChange={(e) => setFormSlug(e.target.value)}
                    placeholder="e.g. ai-for-excel"
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0F1E36] mb-1">Category</label>
                  <input
                    type="text"
                    required
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    placeholder="Productivity / Career"
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">
                  Short Subtitle / Promise
                </label>
                <input
                  type="text"
                  value={formSubtitle}
                  onChange={(e) => setFormSubtitle(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Description</label>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">
                  What&apos;s Inside / Key Takeaways (optional, one bullet per line)
                </label>
                <textarea
                  rows={3}
                  value={formHighlights}
                  onChange={(e) => setFormHighlights(e.target.value)}
                  placeholder="Step-by-step plain English templates&#10;Ready-to-use copy-paste prompts&#10;Real workplace examples"
                  className="w-full rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 py-2 text-sm"
                />
              </div>

              {/* Per-Book SEO Meta Title & Meta Description */}
              <div className="p-4 rounded-xl bg-[#F8F8F6] border border-[#0F1E36]/8 space-y-3">
                <p className="text-xs font-semibold text-[#0F1E36]">SEO Meta Tags (Optional)</p>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-[#0F1E36]">Meta Title</label>
                    <span className="text-[11px] text-[#526071] tabular-nums">
                      {formMetaTitle.length} / 60 chars
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={120}
                    value={formMetaTitle}
                    onChange={(e) => setFormMetaTitle(e.target.value)}
                    placeholder={formTitle ? `${formTitle} — WE10X` : 'Auto-uses Book Title if left blank'}
                    className="w-full min-h-[40px] rounded-lg border border-[#0F1E36]/15 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-[#0F1E36]">Meta Description</label>
                    <span className="text-[11px] text-[#526071] tabular-nums">
                      {formMetaDescription.length} / 160 chars
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={320}
                    value={formMetaDescription}
                    onChange={(e) => setFormMetaDescription(e.target.value)}
                    placeholder="Auto-uses subtitle/description if left blank (ideal 120–160 characters)"
                    className="w-full rounded-lg border border-[#0F1E36]/15 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#0F1E36] mb-1">
                    Original MRP (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formOrigPrice}
                    onChange={(e) => setFormOrigPrice(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0F1E36] mb-1">
                    Selling Price (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formDiscPrice}
                    onChange={(e) => setFormDiscPrice(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0F1E36] mb-1">Pages</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formPages}
                    onChange={(e) => setFormPages(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <label className="flex items-center gap-2.5 text-sm text-[#0F1E36] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formPublished}
                    onChange={(e) => setFormPublished(e.target.checked)}
                  />
                  <span>Published on storefront</span>
                </label>

                <label className="flex items-center gap-2.5 text-sm text-[#0F1E36] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formBestseller}
                    onChange={(e) => setFormBestseller(e.target.checked)}
                  />
                  <span>Mark as Popular Book</span>
                </label>
              </div>

              {bookFormError && <p className="text-xs font-medium text-red-700">{bookFormError}</p>}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setBookModalOpen(false)}
                  className="px-4 py-2.5 rounded-lg border border-[#0F1E36]/15 text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bookSaving}
                  className="px-5 py-2.5 rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] text-white text-sm font-medium cursor-pointer"
                >
                  {bookSaving ? 'Saving...' : editingBook ? 'Save Changes' : 'Create Book'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Purchase History Modal */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1E36]/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#0F1E36]/10 rounded-2xl max-w-[540px] w-full max-h-[85vh] overflow-y-auto p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-medium text-[#0F1E36]">
                  {selectedCustomer.customer.name}
                </h2>
                <p className="text-xs text-[#526071]">{selectedCustomer.customer.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="px-3 py-1.5 rounded-lg border border-[#0F1E36]/15 text-xs font-medium cursor-pointer"
              >
                Close
              </button>
            </div>

            {selectedCustomer.orders.length === 0 ? (
              <p className="text-sm text-[#526071]">No orders found for this customer.</p>
            ) : (
              <div className="space-y-3">
                {selectedCustomer.orders.map((ord) => (
                  <div
                    key={ord.order_ref}
                    className="p-3.5 rounded-lg border border-[#0F1E36]/8 bg-[#F8F8F6] flex justify-between gap-3 text-sm tabular-nums"
                  >
                    <div>
                      <p className="font-medium text-[#0F1E36]">{ord.book_title}</p>
                      <p className="text-xs text-[#526071]">
                        {ord.order_ref} &middot; Downloads: {ord.download_count}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-[#0F1E36]">₹{ord.amount}</p>
                      {ord.coupon_code && Number(ord.discount_amount || 0) > 0 && (
                        <p className="text-[11px] font-medium text-[#156F44]">
                          {ord.coupon_code} (-₹{ord.discount_amount})
                        </p>
                      )}
                      <p className="text-xs capitalize font-medium">{ord.status}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Customer Modal */}
      {editingCustomer && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1E36]/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#0F1E36]/10 rounded-2xl max-w-[460px] w-full p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-medium text-[#0F1E36]">Edit Customer</h2>
                <p className="text-xs text-[#526071]">{editingCustomer.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="px-3 py-1.5 rounded-lg border border-[#0F1E36]/15 text-xs font-medium cursor-pointer"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={editCustName}
                  onChange={(e) => setEditCustName(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Phone Number</label>
                <input
                  type="text"
                  value={editCustPhone}
                  onChange={(e) => setEditCustPhone(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#0F1E36] mb-1">Account Status</label>
                <select
                  value={editCustStatus}
                  onChange={(e) => setEditCustStatus(e.target.value as 'active' | 'disabled')}
                  className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
                >
                  <option value="active">Active</option>
                  <option value="disabled">Disabled</option>
                </select>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="px-4 py-2 rounded-lg border border-[#0F1E36]/15 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={custSaving}
                  className="px-4 py-2 rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] text-white text-xs font-medium cursor-pointer"
                >
                  {custSaving ? 'Saving...' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
