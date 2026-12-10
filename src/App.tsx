import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Menu, X } from 'lucide-react';
import { trackBuyClick } from './lib/analytics.ts';
import { apiFetch, broadcastCatalogChange, setMemoryAuthToken, subscribeCatalogChanges } from './lib/api.ts';
import { FALLBACK_SITE_SETTINGS } from './lib/defaultSettings.ts';
import type { Book, PublicIntegrations, PurchasedBook, SiteSettings, SnippetScope, User } from './types.ts';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { BookDetailView } from './components/BookDetailView.tsx';
import { BooksCatalogPage } from './components/BooksCatalogPage.tsx';
import { CheckoutView } from './components/CheckoutView.tsx';
import { ComboPage } from './components/ComboPage.tsx';
import { CustomerLibrary } from './components/CustomerLibrary.tsx';
import { FaqPage } from './components/FaqPage.tsx';
import { PolicyPage } from './components/PolicyPage.tsx';
import { SeoHead } from './components/SeoHead.tsx';
import { StorefrontHome } from './components/StorefrontHome.tsx';
import { StorefrontIntegrations } from './components/StorefrontIntegrations.tsx';

type RouteView =
  | { name: 'home' }
  | { name: 'books' }
  | { name: 'combo' }
  | { name: 'faq' }
  | { name: 'policy'; kind: 'terms' | 'privacy' | 'refund' }
  | { name: 'book'; slug: string }
  | { name: 'checkout'; slug: string }
  | { name: 'library' }
  | { name: 'admin' };

function parseRouteFromPath(pathname: string): RouteView {
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return { name: 'admin' };
  }
  if (pathname === '/library') {
    return { name: 'library' };
  }
  if (pathname === '/books') {
    return { name: 'books' };
  }
  if (pathname === '/combo') {
    return { name: 'combo' };
  }
  if (pathname === '/faq') {
    return { name: 'faq' };
  }
  if (pathname === '/terms') {
    return { name: 'policy', kind: 'terms' };
  }
  if (pathname === '/privacy') {
    return { name: 'policy', kind: 'privacy' };
  }
  if (pathname === '/refund') {
    return { name: 'policy', kind: 'refund' };
  }
  if (pathname.startsWith('/book/')) {
    const slug = decodeURIComponent(pathname.slice('/book/'.length));
    if (slug) return { name: 'book', slug };
  }
  if (pathname.startsWith('/checkout/')) {
    const slug = decodeURIComponent(pathname.slice('/checkout/'.length));
    if (slug) return { name: 'checkout', slug };
  }
  return { name: 'home' };
}

export default function App() {
  const [route, setRoute] = useState<RouteView>(() => parseRouteFromPath(window.location.pathname));
  const [user, setUser] = useState<User | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(FALLBACK_SITE_SETTINGS);
  const [integrations, setIntegrations] = useState<PublicIntegrations | null>(null);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [catalogRevision, setCatalogRevision] = useState(0);
  const [purchasedBooks, setPurchasedBooks] = useState<PurchasedBook[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);

  const navigate = useCallback((to: string, nextRoute: RouteView) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setRoute(nextRoute);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRouteFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadBooks = useCallback(async (silent = false) => {
    if (!silent) {
      setLoadingBooks(true);
    }
    try {
      const data = await apiFetch<{ books: Book[] }>('/api/books');
      setBooks(data.books);
    } catch {
      // Keep existing list on transient background refresh error
    } finally {
      if (!silent) {
        setLoadingBooks(false);
      }
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const [settingsRes, integrationsRes] = await Promise.all([
        apiFetch<{ settings: SiteSettings }>('/api/site-settings'),
        apiFetch<{ integrations: PublicIntegrations }>('/api/integrations'),
      ]);
      if (settingsRes.settings) {
        setSettings(settingsRes.settings);
      }
      if (integrationsRes.integrations) {
        setIntegrations(integrationsRes.integrations);
      }
    } catch {
      // Retain current settings on transient error
    }
  }, []);

  const handleCatalogMutated = useCallback(() => {
    setCatalogRevision((r) => r + 1);
    loadBooks(true);
    loadSettings();
    broadcastCatalogChange();
  }, [loadBooks, loadSettings]);

  const loadSessionAndLibrary = useCallback(async () => {
    try {
      const me = await apiFetch<{ user: User | null }>('/api/auth/me');
      setUser(me.user);
      if (me.user) {
        const lib = await apiFetch<{ purchasedBooks: PurchasedBook[] }>('/api/library');
        setPurchasedBooks(lib.purchasedBooks);
      } else {
        setPurchasedBooks([]);
      }
    } catch {
      setUser(null);
      setPurchasedBooks([]);
    }
  }, []);

  useEffect(() => {
    loadBooks(false);
    loadSettings();
    loadSessionAndLibrary();
  }, [loadBooks, loadSettings, loadSessionAndLibrary]);

  // Keep storefront immediately in sync when returning from /admin, another tab, or browser focus
  useEffect(() => {
    return subscribeCatalogChanges(() => {
      setCatalogRevision((r) => r + 1);
      loadBooks(true);
      loadSettings();
    });
  }, [loadBooks, loadSettings]);

  // Refetch live catalog & settings whenever switching storefront pages
  useEffect(() => {
    if (route.name !== 'admin') {
      loadBooks(true);
      loadSettings();
    }
  }, [route.name, loadBooks, loadSettings]);

  const ownedByBookId = useMemo(() => {
    const map: Record<number, PurchasedBook> = {};
    for (const item of purchasedBooks) {
      map[item.book_id] = item;
    }
    return map;
  }, [purchasedBooks]);

  async function handleDownloadOwned(orderRef: string) {
    setToastError(null);
    try {
      const data = await apiFetch<{ downloadUrl: string }>(
        `/api/library/download-token/${encodeURIComponent(orderRef)}`,
        { method: 'POST' }
      );
      const link = document.createElement('a');
      link.href = data.downloadUrl;
      link.setAttribute('download', '');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Unable to download PDF.');
    }
  }

  async function handleLogout() {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setMemoryAuthToken(null);
    setUser(null);
    setPurchasedBooks([]);
    navigate('/', { name: 'home' });
  }

  // Separate Admin Dashboard Route
  if (route.name === 'admin') {
    return (
      <>
        <SeoHead route={route} settings={settings} books={books} />
        <AdminDashboard
          onExitAdmin={() => {
            loadBooks(true);
            loadSettings();
            navigate('/', { name: 'home' });
          }}
          onCatalogUpdated={handleCatalogMutated}
        />
      </>
    );
  }

  const navLinkClass = (active: boolean) =>
    `hover:text-[#0F1E36] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      active ? 'text-[#0F1E36] font-semibold' : ''
    }`;

  const routeScope: SnippetScope | 'other' =
    route.name === 'home' ||
    route.name === 'books' ||
    route.name === 'combo' ||
    route.name === 'book' ||
    route.name === 'checkout' ||
    route.name === 'faq'
      ? route.name
      : 'other';

  const currentPath =
    route.name === 'home'
      ? '/'
      : route.name === 'book'
      ? `/book/${route.slug}`
      : route.name === 'checkout'
      ? `/checkout/${route.slug}`
      : route.name === 'policy'
      ? `/${route.kind}`
      : `/${route.name}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F6] text-[#0F1E36]">
      <SeoHead route={route} settings={settings} books={books} />
      <StorefrontIntegrations
        integrations={integrations}
        routeScope={routeScope}
        currentPath={currentPath}
      />
      {/* Calm 3-Zone Top Bar with WE10X Tri-Color Brand Accent */}
      <header className="sticky top-0 z-40 bg-white/94 backdrop-blur-md border-b border-[#0066FF]/10">
        <div className="h-[3px] w-full bg-gradient-to-r from-[#0A1D56] via-[#0066FF] to-[#FF5500]" />
        <div className="max-w-[1120px] mx-auto px-5 sm:px-6 h-[70px] md:h-[78px] flex items-center justify-between gap-8">
          {/* Zone 1: Logo */}
          <button
            type="button"
            onClick={() => navigate('/', { name: 'home' })}
            className="inline-flex items-center shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F1E36] rounded"
            aria-label={`${settings.brandName} Home`}
          >
            <img
              src="/assets/aistudio/we10x-logo-transparent.png"
              alt={settings.brandName}
              className="h-9 sm:h-11 md:h-12 w-auto object-contain"
            />
          </button>

          {/* Zone 2: Clean single-line links to dedicated individual pages */}
          <nav
            className="hidden md:flex items-center gap-8 text-[14px] font-medium text-[#526071]"
            aria-label="Primary navigation"
          >
            <button
              type="button"
              onClick={() => navigate('/books', { name: 'books' })}
              className={navLinkClass(route.name === 'books' || route.name === 'book')}
            >
              Books
            </button>
            <button
              type="button"
              onClick={() => navigate('/combo', { name: 'combo' })}
              className={navLinkClass(route.name === 'combo')}
            >
              5-Book Combo
            </button>
            <button
              type="button"
              onClick={() => navigate('/faq', { name: 'faq' })}
              className={navLinkClass(route.name === 'faq')}
            >
              FAQ
            </button>
            <button
              type="button"
              onClick={() => navigate('/library', { name: 'library' })}
              className={navLinkClass(route.name === 'library')}
            >
              My Library
            </button>
          </nav>

          {/* Zone 3: Single calm primary action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/library', { name: 'library' })}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] text-white text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>{user ? 'My Library' : 'Sign In'}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#0F1E36]/15 bg-white text-[#0F1E36] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-[#0F1E36]/8 px-5 py-3 space-y-1">
            <button
              type="button"
              onClick={() => navigate('/', { name: 'home' })}
              className="block w-full text-left py-2.5 text-sm font-medium text-[#0F1E36] border-b border-[#0F1E36]/6 cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigate('/books', { name: 'books' })}
              className="block w-full text-left py-2.5 text-sm font-medium text-[#0F1E36] border-b border-[#0F1E36]/6 cursor-pointer"
            >
              Books
            </button>
            <button
              type="button"
              onClick={() => navigate('/combo', { name: 'combo' })}
              className="block w-full text-left py-2.5 text-sm font-medium text-[#0F1E36] border-b border-[#0F1E36]/6 cursor-pointer"
            >
              5-Book Combo
            </button>
            <button
              type="button"
              onClick={() => navigate('/faq', { name: 'faq' })}
              className="block w-full text-left py-2.5 text-sm font-medium text-[#0F1E36] border-b border-[#0F1E36]/6 cursor-pointer"
            >
              FAQ
            </button>
            <button
              type="button"
              onClick={() => navigate('/library', { name: 'library' })}
              className="block w-full text-left py-2.5 text-sm font-semibold text-[#C84B17] cursor-pointer"
            >
              My Library
            </button>
          </div>
        )}
      </header>

      {toastError && (
        <div className="bg-red-50 border-b border-red-200 px-5 py-3 text-center text-sm font-medium text-red-800">
          {toastError}{' '}
          <button
            type="button"
            onClick={() => setToastError(null)}
            className="underline ml-2 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="flex-1">
        {route.name === 'home' && (
          <StorefrontHome
            books={books}
            loadingBooks={loadingBooks}
            settings={settings}
            ownedByBookId={ownedByBookId}
            onSelectBook={(slug) => navigate(`/book/${encodeURIComponent(slug)}`, { name: 'book', slug })}
            onBuyBook={(slug) => {
              const target = books.find((b) => b.slug === slug);
              trackBuyClick({ bookSlug: slug, bookTitle: target?.title, price: target?.discounted_price, location: 'home' });
              navigate(`/checkout/${encodeURIComponent(slug)}`, { name: 'checkout', slug });
            }}
            onDownloadOwned={handleDownloadOwned}
            onGoBooks={() => navigate('/books', { name: 'books' })}
            onGoCombo={() => navigate('/combo', { name: 'combo' })}
            onGoFaq={() => navigate('/faq', { name: 'faq' })}
          />
        )}

        {route.name === 'books' && (
          <BooksCatalogPage
            books={books}
            loadingBooks={loadingBooks}
            settings={settings}
            ownedByBookId={ownedByBookId}
            onSelectBook={(slug) => navigate(`/book/${encodeURIComponent(slug)}`, { name: 'book', slug })}
            onBuyBook={(slug) => {
              const target = books.find((b) => b.slug === slug);
              trackBuyClick({ bookSlug: slug, bookTitle: target?.title, price: target?.discounted_price, location: 'catalog' });
              navigate(`/checkout/${encodeURIComponent(slug)}`, { name: 'checkout', slug });
            }}
            onDownloadOwned={handleDownloadOwned}
            onGoCombo={() => navigate('/combo', { name: 'combo' })}
          />
        )}

        {route.name === 'combo' && (
          <ComboPage
            books={books}
            loadingBooks={loadingBooks}
            settings={settings}
            ownedByBookId={ownedByBookId}
            onSelectBook={(slug) => navigate(`/book/${encodeURIComponent(slug)}`, { name: 'book', slug })}
            onBuyBook={(slug) => {
              const target = books.find((b) => b.slug === slug);
              trackBuyClick({ bookSlug: slug, bookTitle: target?.title, price: target?.discounted_price, location: 'combo_page' });
              navigate(`/checkout/${encodeURIComponent(slug)}`, { name: 'checkout', slug });
            }}
            onDownloadOwned={handleDownloadOwned}
            onBrowseAll={() => navigate('/books', { name: 'books' })}
            onGoFaq={() => navigate('/faq', { name: 'faq' })}
          />
        )}

        {route.name === 'faq' && (
          <FaqPage
            settings={settings}
            onBrowseBooks={() => navigate('/books', { name: 'books' })}
            onOpenPolicy={(kind) => navigate(`/${kind}`, { name: 'policy', kind })}
          />
        )}

        {route.name === 'policy' && (
          <PolicyPage
            kind={route.kind}
            settings={settings}
            onBackHome={() => navigate('/', { name: 'home' })}
            onSwitchPolicy={(kind) => navigate(`/${kind}`, { name: 'policy', kind })}
          />
        )}

        {route.name === 'book' && (
          <BookDetailView
            slug={route.slug}
            user={user}
            catalogRevision={catalogRevision}
            onBack={() => navigate('/books', { name: 'books' })}
            onBuyBook={(slug) => {
              const target = books.find((b) => b.slug === slug);
              trackBuyClick({ bookSlug: slug, bookTitle: target?.title, price: target?.discounted_price, location: 'book_detail' });
              navigate(`/checkout/${encodeURIComponent(slug)}`, { name: 'checkout', slug });
            }}
            onDownloadOwned={handleDownloadOwned}
            onGoLibrary={() => navigate('/library', { name: 'library' })}
            onReviewsChanged={handleCatalogMutated}
          />
        )}

        {route.name === 'checkout' && (
          <CheckoutView
            slug={route.slug}
            user={user}
            onAuthSuccess={(u) => {
              setUser(u);
              loadSessionAndLibrary();
            }}
            onBack={() => navigate(`/book/${encodeURIComponent(route.slug)}`, { name: 'book', slug: route.slug })}
            onGoLibrary={() => navigate('/library', { name: 'library' })}
            onDownloadOwned={handleDownloadOwned}
            onPurchaseComplete={loadSessionAndLibrary}
          />
        )}

        {route.name === 'library' && (
          <CustomerLibrary
            user={user}
            onAuthSuccess={(u) => {
              setUser(u);
              loadSessionAndLibrary();
            }}
            onUserUpdated={(u) => setUser(u)}
            onLogout={handleLogout}
            onBrowseCatalog={() => navigate('/books', { name: 'books' })}
            onOpenBook={(slug) => navigate(`/book/${encodeURIComponent(slug)}`, { name: 'book', slug })}
            onRetryCheckout={(slug) => navigate(`/checkout/${encodeURIComponent(slug)}`, { name: 'checkout', slug })}
            onDownloadOwned={handleDownloadOwned}
          />
        )}
      </main>

      {/* Warm Sky-Tinted Editorial Footer */}
      <footer
        className={`bg-gradient-to-b from-[#EFF6FF] to-[#E2E8F0]/75 border-t border-[#0066FF]/12 text-[#334155] pt-14 text-sm ${
          route.name === 'home' ? 'pb-24 md:pb-14' : 'pb-14'
        }`}
      >
        <div className="max-w-[1120px] mx-auto px-5 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-10 border-b border-[#0F1E36]/8">
            <div className="md:col-span-2">
              <img
                src="/assets/aistudio/we10x-logo-transparent.png"
                alt={settings.brandName}
                className="h-10 sm:h-11 w-auto object-contain mb-4"
              />
              <p className="max-w-sm leading-relaxed text-[#526071]">{settings.footerTagline}</p>
            </div>

            <div>
              <h3 className="text-[#0F1E36] font-semibold mb-3.5 text-sm">Bookstore</h3>
              <ul className="space-y-2.5">
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/books', { name: 'books' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    All E-Books
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/combo', { name: 'combo' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    5-Book Combo
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/faq', { name: 'faq' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    FAQ &amp; Help
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/library', { name: 'library' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    My Library
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/admin', { name: 'admin' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    Admin Panel
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[#0F1E36] font-semibold mb-3.5 text-sm">Support</h3>
              <ul className="space-y-2.5">
                <li>
                  <a
                    href={`mailto:${settings.supportEmail}`}
                    className="hover:text-[#0F1E36] transition-colors"
                  >
                    {settings.supportEmail}
                  </a>
                </li>
                <li>
                  {/* CUSTOMIZE WHATSAPP: Replace 919999999999 with your real WhatsApp Business number */}
                  <a
                    href="https://wa.me/919999999999?text=Hi%20WE10X%20Support%2C%20I%20have%20a%20question%20about%20the%205-Book%20AI%20Combo."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#065F46] transition-colors font-semibold text-[#047857]"
                  >
                    WhatsApp Support
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/terms', { name: 'policy', kind: 'terms' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    {settings.termsTitle}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/privacy', { name: 'policy', kind: 'privacy' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    {settings.privacyTitle}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/refund', { name: 'policy', kind: 'refund' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    {settings.refundTitle}
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#526071]">
            <p>
              &copy; {new Date().getFullYear()} {settings.brandName}. All rights reserved.
            </p>
            <p>{settings.footerDisclaimer}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
