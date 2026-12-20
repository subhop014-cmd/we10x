import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, FolderCheck, Heart, LayoutGrid, Menu, ShoppingCart, X } from 'lucide-react';
import { trackBuyClick } from './lib/analytics.ts';
import { apiFetch, broadcastCatalogChange, setMemoryAuthToken, subscribeCatalogChanges } from './lib/api.ts';
import { readCartBookIds, readSavedCouponCode, writeCartBookIds, writeSavedCouponCode } from './lib/cart.ts';
import { FALLBACK_SITE_SETTINGS } from './lib/defaultSettings.ts';
import type {
  Book,
  PublicIntegrations,
  PurchasedBook,
  Review,
  SiteSettings,
  SnippetScope,
  User,
} from './types.ts';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { BookDetailView } from './components/BookDetailView.tsx';
import { BooksCatalogPage } from './components/BooksCatalogPage.tsx';
import { CartPage } from './components/CartPage.tsx';
import { CheckoutView } from './components/CheckoutView.tsx';
import { CustomerLibrary } from './components/CustomerLibrary.tsx';
import { FaqPage } from './components/FaqPage.tsx';
import { LoveLandingPage } from './components/LoveLandingPage.tsx';
import { PolicyPage } from './components/PolicyPage.tsx';
import { SeoHead } from './components/SeoHead.tsx';
import { StorefrontHome } from './components/StorefrontHome.tsx';
import { StorefrontIntegrations } from './components/StorefrontIntegrations.tsx';
import { StorefrontPopup } from './components/StorefrontPopup.tsx';
import { TopHeaderMarquee } from './components/TopHeaderMarquee.tsx';

type RouteView =
  | { name: 'home' }
  | { name: 'love' }
  | { name: 'books' }
  | { name: 'cart' }
  | { name: 'faq' }
  | { name: 'policy'; kind: 'terms' | 'privacy' }
  | { name: 'book'; slug: string }
  | { name: 'checkout'; slug: string }
  | { name: 'library' }
  | { name: 'admin' };

function parseRouteFromPath(pathname: string): RouteView {
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return { name: 'admin' };
  }
  if (pathname === '/love' || pathname === '/love/') {
    return { name: 'love' };
  }
  if (pathname === '/library') {
    return { name: 'library' };
  }
  if (pathname === '/cart') {
    return { name: 'cart' };
  }
  if (pathname === '/books') {
    return { name: 'books' };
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
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(FALLBACK_SITE_SETTINGS);
  const [integrations, setIntegrations] = useState<PublicIntegrations | null>(null);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [catalogRevision, setCatalogRevision] = useState(0);
  const [purchasedBooks, setPurchasedBooks] = useState<PurchasedBook[]>([]);
  const [cartBookIds, setCartBookIds] = useState<number[]>(() => readCartBookIds());
  const [savedCouponCode, setSavedCouponCode] = useState<string>(() => readSavedCouponCode());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);

  const handleSavedCouponChange = useCallback((code: string) => {
    setSavedCouponCode(writeSavedCouponCode(code));
  }, []);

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
      const [booksRes, reviewsRes] = await Promise.all([
        apiFetch<{ books: Book[] }>('/api/books'),
        apiFetch<{ reviews: Review[] }>('/api/reviews').catch(() => ({ reviews: [] })),
      ]);
      setBooks(booksRes.books.filter((b) => !b.is_combo));
      setReviews(reviewsRes.reviews || []);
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

  useEffect(() => {
    return subscribeCatalogChanges(() => {
      setCatalogRevision((r) => r + 1);
      loadBooks(true);
      loadSettings();
    });
  }, [loadBooks, loadSettings]);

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

  useEffect(() => {
    if (loadingBooks) return;
    const availableIds = new Set(books.filter((b) => !b.is_combo).map((b) => b.id));
    setCartBookIds((prev) => {
      const next = prev.filter((id) => availableIds.has(id) && !ownedByBookId[id]);
      if (next.length === prev.length) return prev;
      return writeCartBookIds(next);
    });
  }, [books, loadingBooks, ownedByBookId]);

  const cartBooks = useMemo(() => {
    const byId = new Map<number, Book>(books.map((b) => [b.id, b]));
    return cartBookIds
      .map((id) => byId.get(id))
      .filter((b): b is Book => Boolean(b));
  }, [books, cartBookIds]);

  const handleAddToCart = useCallback(
    (bookId: number) => {
      if (ownedByBookId[bookId]) return;
      setCartBookIds((prev) => {
        if (prev.includes(bookId)) return prev;
        return writeCartBookIds([...prev, bookId]);
      });
    },
    [ownedByBookId]
  );

  const handleRemoveFromCart = useCallback((bookId: number) => {
    setCartBookIds((prev) => writeCartBookIds(prev.filter((id) => id !== bookId)));
  }, []);

  const handleClearCart = useCallback(() => {
    setCartBookIds(writeCartBookIds([]));
  }, []);

  const handlePurchasedBookIdsClear = useCallback((purchasedIds: number[]) => {
    if (purchasedIds.length === 0) return;
    const bought = new Set(purchasedIds);
    setCartBookIds((prev) => writeCartBookIds(prev.filter((id) => !bought.has(id))));
  }, []);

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

  const showMobileTabBar =
    route.name !== 'book' &&
    route.name !== 'checkout' &&
    !(route.name === 'cart' && cartBooks.length > 0);

  const hasMobileStickyFooter =
    showMobileTabBar || route.name === 'book' || (route.name === 'cart' && cartBooks.length > 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F1E36]">
      <SeoHead route={route} settings={settings} books={books} />
      <StorefrontIntegrations
        integrations={integrations}
        routeScope={routeScope}
        currentPath={currentPath}
      />

      {/* Section 1: Header — Editable Marquee Banner + WE10X logo, Home, All Books, My Purchases */}
      <header className="md:sticky md:top-0 z-40 bg-white border-b border-[#0F1E36]/8">
        <TopHeaderMarquee
          enabled={settings.marqueeEnabled}
          text={settings.marqueeText}
          speed={settings.marqueeSpeed}
          link={settings.marqueeLink}
          bgColor={settings.marqueeBgColor}
          textColor={settings.marqueeTextColor}
          onNavigate={(path) => navigate(path, parseRouteFromPath(path))}
        />
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 h-[60px] md:h-[70px] flex items-center justify-between gap-2 sm:gap-4 md:gap-8">
          <button
            type="button"
            onClick={() => navigate('/', { name: 'home' })}
            className="inline-flex items-center shrink-0 min-h-[44px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F1E36] rounded"
            aria-label={`${settings.brandName} Home`}
          >
            <img
              src="/assets/aistudio/we10x-logo-transparent.png"
              alt={settings.brandName}
              className="h-8 sm:h-9 md:h-10 w-auto object-contain"
            />
          </button>

          <nav
            className="hidden md:flex items-center gap-7 text-[14.5px] font-medium text-[#475569]"
            aria-label="Primary navigation"
          >
            <button
              type="button"
              onClick={() => navigate('/', { name: 'home' })}
              className={navLinkClass(route.name === 'home')}
            >
              AI Books
            </button>
            <button
              type="button"
              onClick={() => navigate('/love', { name: 'love' })}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:text-[#9B2C3E] ${
                route.name === 'love' ? 'text-[#9B2C3E] font-semibold' : ''
              }`}
            >
              Love Books
            </button>
            <button
              type="button"
              onClick={() => navigate('/books', { name: 'books' })}
              className={navLinkClass(route.name === 'books' || route.name === 'book')}
            >
              All Books
            </button>
            <button
              type="button"
              onClick={() => navigate('/library', { name: 'library' })}
              className={navLinkClass(route.name === 'library')}
            >
              My Purchases
            </button>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/cart', { name: 'cart' })}
              aria-label={`Shopping Cart (${cartBooks.length} items)`}
              className={`relative inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 min-h-[44px] rounded-xl border text-[13.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                route.name === 'cart'
                  ? 'border-[#C84B17] bg-[#FFF5F0] text-[#C84B17]'
                  : 'border-[#0F1E36]/15 bg-white hover:bg-[#F8FAFC] text-[#0F1E36]'
              }`}
            >
              <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Cart</span>
              <span
                className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold tabular-nums ${
                  cartBooks.length > 0
                    ? 'bg-[#C84B17] text-white'
                    : 'bg-[#F1F5F9] text-[#475569]'
                }`}
              >
                {cartBooks.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/library', { name: 'library' })}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 min-h-[44px] rounded-xl bg-[#0F1E36] hover:bg-[#1B3154] text-white text-[13px] sm:text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">{user ? 'Library' : 'Sign In'}</span>
              <span className="hidden sm:inline">{user ? 'My Purchases' : 'Sign In'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="md:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border border-[#0F1E36]/15 bg-white text-[#0F1E36] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile menu"
            className="md:hidden bg-white border-t border-[#0F1E36]/8 px-4 py-2 divide-y divide-[#0F1E36]/6"
          >
            <button
              type="button"
              onClick={() => navigate('/', { name: 'home' })}
              className="flex items-center w-full min-h-[48px] text-left text-[15px] font-medium text-[#0F1E36] cursor-pointer"
            >
              AI Books
            </button>
            <button
              type="button"
              onClick={() => navigate('/love', { name: 'love' })}
              className="flex items-center w-full min-h-[48px] text-left text-[15px] font-medium text-[#9B2C3E] cursor-pointer"
            >
              Love Books
            </button>
            <button
              type="button"
              onClick={() => navigate('/books', { name: 'books' })}
              className="flex items-center w-full min-h-[48px] text-left text-[15px] font-medium text-[#0F1E36] cursor-pointer"
            >
              All Books
            </button>
            <button
              type="button"
              onClick={() => navigate('/cart', { name: 'cart' })}
              className="flex items-center justify-between w-full min-h-[48px] text-left text-[15px] font-medium text-[#0F1E36] cursor-pointer"
            >
              <span>Shopping Cart</span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#0F1E36] tabular-nums">
                {cartBooks.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/library', { name: 'library' })}
              className="flex items-center w-full min-h-[48px] text-left text-[15px] font-semibold text-[#C84B17] cursor-pointer"
            >
              My Purchases
            </button>
          </nav>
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
            reviews={reviews}
            loadingBooks={loadingBooks}
            settings={settings}
            ownedByBookId={ownedByBookId}
            cartBookIds={cartBookIds}
            onSelectBook={(slug) => navigate(`/book/${encodeURIComponent(slug)}`, { name: 'book', slug })}
            onBuyBook={(slug) => {
              const target = books.find((b) => b.slug === slug);
              trackBuyClick({ bookSlug: slug, bookTitle: target?.title, price: target?.discounted_price, location: 'home' });
              navigate(`/checkout/${encodeURIComponent(slug)}`, { name: 'checkout', slug });
            }}
            onAddToCart={handleAddToCart}
            onOpenCart={() => navigate('/cart', { name: 'cart' })}
            onDownloadOwned={handleDownloadOwned}
            onGoBooks={() => navigate('/books', { name: 'books' })}
            onGoLoveBooks={() => navigate('/love', { name: 'love' })}
          />
        )}

        {route.name === 'love' && (
          <LoveLandingPage
            books={books}
            reviews={reviews}
            loadingBooks={loadingBooks}
            settings={settings}
            ownedByBookId={ownedByBookId}
            cartBookIds={cartBookIds}
            onSelectBook={(slug) => navigate(`/book/${encodeURIComponent(slug)}`, { name: 'book', slug })}
            onBuyBook={(slug) => {
              const target = books.find((b) => b.slug === slug);
              trackBuyClick({ bookSlug: slug, bookTitle: target?.title, price: target?.discounted_price, location: 'love' });
              navigate(`/checkout/${encodeURIComponent(slug)}`, { name: 'checkout', slug });
            }}
            onAddToCart={handleAddToCart}
            onOpenCart={() => navigate('/cart', { name: 'cart' })}
            onDownloadOwned={handleDownloadOwned}
            onGoAiBooks={() => navigate('/', { name: 'home' })}
          />
        )}

        {route.name === 'books' && (
          <BooksCatalogPage
            books={books}
            loadingBooks={loadingBooks}
            settings={settings}
            ownedByBookId={ownedByBookId}
            cartBookIds={cartBookIds}
            onSelectBook={(slug) => navigate(`/book/${encodeURIComponent(slug)}`, { name: 'book', slug })}
            onBuyBook={(slug) => {
              const target = books.find((b) => b.slug === slug);
              trackBuyClick({ bookSlug: slug, bookTitle: target?.title, price: target?.discounted_price, location: 'catalog' });
              navigate(`/checkout/${encodeURIComponent(slug)}`, { name: 'checkout', slug });
            }}
            onAddToCart={handleAddToCart}
            onOpenCart={() => navigate('/cart', { name: 'cart' })}
            onDownloadOwned={handleDownloadOwned}
            onGoLoveBooks={() => navigate('/love', { name: 'love' })}
          />
        )}

        {route.name === 'cart' && (
          <CartPage
            books={cartBooks}
            loadingBooks={loadingBooks}
            savedCouponCode={savedCouponCode}
            onSavedCouponChange={handleSavedCouponChange}
            onSelectBook={(slug) => navigate(`/book/${encodeURIComponent(slug)}`, { name: 'book', slug })}
            onRemoveBook={handleRemoveFromCart}
            onClearCart={handleClearCart}
            onBrowseBooks={() => navigate('/books', { name: 'books' })}
            onProceedToCheckout={() => {
              const total = cartBooks.reduce((sum, b) => sum + Number(b.discounted_price || 0), 0);
              trackBuyClick({
                bookSlug: 'cart',
                bookTitle: cartBooks.map((b) => b.title).join(', '),
                price: total,
                location: 'cart',
              });
              navigate('/checkout/cart', { name: 'checkout', slug: 'cart' });
            }}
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
            cartBookIds={cartBookIds}
            catalogRevision={catalogRevision}
            onBack={() => navigate('/books', { name: 'books' })}
            onBackLove={() => navigate('/love', { name: 'love' })}
            onBuyBook={(slug) => {
              const target = books.find((b) => b.slug === slug);
              trackBuyClick({ bookSlug: slug, bookTitle: target?.title, price: target?.discounted_price, location: 'book_detail' });
              navigate(`/checkout/${encodeURIComponent(slug)}`, { name: 'checkout', slug });
            }}
            onAddToCart={handleAddToCart}
            onOpenCart={() => navigate('/cart', { name: 'cart' })}
            onDownloadOwned={handleDownloadOwned}
            onGoLibrary={() => navigate('/library', { name: 'library' })}
            onReviewsChanged={handleCatalogMutated}
          />
        )}

        {route.name === 'checkout' && (
          <CheckoutView
            slug={route.slug}
            user={user}
            cartBooks={cartBooks}
            savedCouponCode={savedCouponCode}
            onSavedCouponChange={handleSavedCouponChange}
            onAuthSuccess={(u) => {
              setUser(u);
              loadSessionAndLibrary();
            }}
            onBack={() =>
              route.slug === 'cart'
                ? navigate('/cart', { name: 'cart' })
                : navigate(`/book/${encodeURIComponent(route.slug)}`, { name: 'book', slug: route.slug })
            }
            onGoLibrary={() => navigate('/library', { name: 'library' })}
            onDownloadOwned={handleDownloadOwned}
            onPurchaseComplete={loadSessionAndLibrary}
            onPurchasedBookIdsClear={handlePurchasedBookIdsClear}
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

      {/* Section 7: Footer — Contact Us, Privacy Policy, Terms and Conditions, Copyright */}
      <footer
        className={`bg-[#F1F5F9] border-t border-[#0F1E36]/10 text-[#475569] pt-12 sm:pt-14 text-sm ${
          hasMobileStickyFooter ? 'pb-24 md:pb-14' : 'pb-12 sm:pb-14'
        }`}
      >
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 sm:gap-10 pb-10 border-b border-[#0F1E36]/10">
            <div className="md:col-span-2">
              <img
                src="/assets/aistudio/we10x-logo-transparent.png"
                alt={settings.brandName}
                className="h-10 sm:h-11 w-auto object-contain mb-4"
              />
              <p className="max-w-sm leading-relaxed text-[#475569]">{settings.footerTagline}</p>
            </div>

            <div>
              <h3 className="text-[#0F1E36] font-semibold mb-3.5 text-sm">Bookstore</h3>
              <ul className="space-y-2.5">
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/', { name: 'home' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    AI Books
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/love', { name: 'love' })}
                    className="hover:text-[#9B2C3E] transition-colors cursor-pointer"
                  >
                    Love Books
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/books', { name: 'books' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    All Books
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/cart', { name: 'cart' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    Shopping Cart
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/library', { name: 'library' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    My Purchases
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
                    onClick={() => navigate('/admin', { name: 'admin' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    Admin Panel
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[#0F1E36] font-semibold mb-3.5 text-sm">Legal &amp; Contact</h3>
              <ul className="space-y-2.5">
                <li>
                  <a
                    href={`mailto:${settings.supportEmail}`}
                    className="hover:text-[#0F1E36] transition-colors font-medium text-[#0F1E36]"
                  >
                    Contact Us: {settings.supportEmail}
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/privacy', { name: 'policy', kind: 'privacy' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    {settings.privacyTitle || 'Privacy Policy'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/terms', { name: 'policy', kind: 'terms' })}
                    className="hover:text-[#0F1E36] transition-colors cursor-pointer"
                  >
                    {settings.termsTitle || 'Terms and Conditions'}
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

      {/* Mobile Thumb-Zone Bottom Navigation Bar */}
      {showMobileTabBar && (
        <nav
          aria-label="Mobile bottom navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#0F1E36]/10 pb-safe shadow-[0_-4px_16px_rgba(15,30,54,0.06)]"
        >
          <div className="grid grid-cols-5 h-[58px]">
            <button
              type="button"
              onClick={() => navigate('/', { name: 'home' })}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] leading-none cursor-pointer ${
                route.name === 'home' ? 'text-[#C84B17] font-semibold' : 'text-[#475569] font-medium'
              }`}
            >
              <BookOpen className="w-[19px] h-[19px]" aria-hidden="true" />
              <span>AI Books</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/love', { name: 'love' })}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] leading-none cursor-pointer ${
                route.name === 'love' ? 'text-[#9B2C3E] font-semibold' : 'text-[#475569] font-medium'
              }`}
            >
              <Heart className="w-[19px] h-[19px]" aria-hidden="true" />
              <span>Love</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/books', { name: 'books' })}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] leading-none cursor-pointer ${
                route.name === 'books' ? 'text-[#C84B17] font-semibold' : 'text-[#475569] font-medium'
              }`}
            >
              <LayoutGrid className="w-[19px] h-[19px]" aria-hidden="true" />
              <span>All Books</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/cart', { name: 'cart' })}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] leading-none cursor-pointer ${
                route.name === 'cart' ? 'text-[#C84B17] font-semibold' : 'text-[#475569] font-medium'
              }`}
            >
              <span className="relative inline-flex">
                <ShoppingCart className="w-[19px] h-[19px]" aria-hidden="true" />
                {cartBooks.length > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C84B17] text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                    {cartBooks.length}
                  </span>
                )}
              </span>
              <span>Cart</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/library', { name: 'library' })}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] leading-none cursor-pointer ${
                route.name === 'library' ? 'text-[#C84B17] font-semibold' : 'text-[#475569] font-medium'
              }`}
            >
              <FolderCheck className="w-[19px] h-[19px]" aria-hidden="true" />
              <span>Purchases</span>
            </button>
          </div>
        </nav>
      )}

      <StorefrontPopup
        settings={settings}
        suppressed={route.name === 'cart' || route.name === 'checkout' || mobileMenuOpen}
        onNavigate={(path) => navigate(path, parseRouteFromPath(path))}
        onApplyCoupon={handleSavedCouponChange}
      />
    </div>
  );
}
