import { useMemo, useState } from 'react';
import { ArrowRight, Check, Download, Search, ShoppingCart, X } from 'lucide-react';
import { isAiBook, isLoveBook } from '../lib/collections.ts';
import { trackBookClick } from '../lib/tracking.ts';
import type { Book, PurchasedBook, SiteSettings } from '../types.ts';
import { BookCover } from './BookCover.tsx';
import { StarDisplay } from './StarRating.tsx';
import { TrackedBookArticle } from './TrackedBookArticle.tsx';

interface BooksCatalogPageProps {
  books: Book[];
  loadingBooks: boolean;
  settings: SiteSettings;
  ownedByBookId: Record<number, PurchasedBook>;
  cartBookIds: number[];
  onSelectBook: (slug: string) => void;
  onBuyBook: (slug: string) => void;
  onAddToCart: (bookId: number) => void;
  onOpenCart: () => void;
  onDownloadOwned: (orderRef: string) => void;
  onGoLoveBooks?: () => void;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating';
type CollectionFilter = 'all' | 'ai' | 'love';

export function BooksCatalogPage({
  books,
  loadingBooks,
  settings,
  ownedByBookId,
  cartBookIds,
  onSelectBook,
  onBuyBook,
  onAddToCart,
  onOpenCart,
  onDownloadOwned,
  onGoLoveBooks,
}: BooksCatalogPageProps) {
  const [collection, setCollection] = useState<CollectionFilter>('all');
  const [selectedFilter, setSelectedFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const allIndividualBooks = useMemo(() => books.filter((b) => !b.is_combo), [books]);
  const individualBooks = useMemo(() => {
    if (collection === 'ai') return allIndividualBooks.filter(isAiBook);
    if (collection === 'love') return allIndividualBooks.filter(isLoveBook);
    return allIndividualBooks;
  }, [allIndividualBooks, collection]);

  const popularBooks = useMemo(
    () => individualBooks.filter((b) => Boolean(b.is_bestseller)),
    [individualBooks]
  );

  const categories = useMemo(() => {
    const uniqueCats = Array.from(new Set(individualBooks.map((b) => b.category)));
    const tabs = ['All'];
    if (popularBooks.length > 0) {
      tabs.push('Popular Books');
    }
    for (const cat of uniqueCats) {
      if (!tabs.includes(cat)) {
        tabs.push(cat);
      }
    }
    return tabs;
  }, [individualBooks, popularBooks.length]);

  const activeFilter = categories.includes(selectedFilter) ? selectedFilter : 'All';

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = individualBooks.filter((b) => {
      if (activeFilter === 'Popular Books' && !b.is_bestseller) return false;
      if (activeFilter !== 'All' && activeFilter !== 'Popular Books') {
        if (b.category.toLowerCase() !== activeFilter.toLowerCase()) return false;
      }
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.subtitle.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.discounted_price - b.discounted_price);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.discounted_price - a.discounted_price);
    }
    if (sortBy === 'rating') {
      return [...list].sort(
        (a, b) =>
          Number(b.avg_rating || 0) - Number(a.avg_rating || 0) ||
          Number(b.review_count || 0) - Number(a.review_count || 0)
      );
    }
    return list;
  }, [individualBooks, activeFilter, searchQuery, sortBy]);

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-8 sm:py-14">
      <div className="pb-6 sm:pb-8 mb-6 sm:mb-8 border-b border-[#0F1E36]/8 flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div className="max-w-[640px]">
          <h1 className="font-display text-[1.75rem] sm:text-[2.4rem] font-medium text-[#0F1E36] leading-tight text-balance mb-2">
            {settings.catalogHeading || 'Explore All Books'}
          </h1>
          <p className="text-[15px] text-[#475569] leading-relaxed">{settings.catalogSubtitle}</p>
        </div>

        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-xl w-full sm:w-auto">
          {(
            [
              { id: 'all', label: 'All Books', mobileLabel: 'All Books' },
              { id: 'ai', label: 'AI Books', mobileLabel: 'AI Books' },
              { id: 'love', label: 'Love & Relationships', mobileLabel: 'Love' },
            ] as const
          ).map((tab) => {
            const active = collection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCollection(tab.id);
                  setSelectedFilter('All');
                }}
                className={`px-2 sm:px-3.5 min-h-[44px] sm:min-h-[40px] rounded-lg text-[13px] sm:text-[13.5px] whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center justify-center ${
                  active
                    ? tab.id === 'love'
                      ? 'bg-[#9B2C3E] text-white font-semibold'
                      : 'bg-white text-[#0F1E36] shadow-xs font-semibold'
                    : 'text-[#475569] hover:text-[#0F1E36] font-medium'
                }`}
              >
                <span className="sm:hidden">{tab.mobileLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {collection === 'love' && onGoLoveBooks && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#FBF8F5] border border-[#23181B]/10 text-sm text-[#5A494E]">
          <span>Viewing the separate Love &amp; Relationships collection.</span>
          <button
            type="button"
            onClick={onGoLoveBooks}
            className="inline-flex items-center gap-1.5 font-semibold text-[#9B2C3E] hover:underline whitespace-nowrap cursor-pointer"
          >
            <span>Open Dedicated Love Page</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Filter, Search & Sort Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 mb-6">
        <div
          className="flex overflow-x-auto gap-1.5 p-1 bg-[#F1F5F9] rounded-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label="Filter e-books"
        >
          {categories.map((cat) => {
            const active = activeFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedFilter(cat)}
                className={`px-3.5 min-h-[42px] rounded-lg text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#0F1E36] shadow-xs font-semibold'
                    : 'text-[#475569] hover:text-[#0F1E36]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:flex items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial">
            <Search
              className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search books..."
              aria-label="Search books"
              className="w-full sm:w-[220px] pl-9 pr-9 min-h-[44px] rounded-xl border border-[#0F1E36]/12 bg-white text-[16px] sm:text-[14px] text-[#0F1E36] placeholder:text-[#64748B] focus:outline-none focus:border-[#0F1E36]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center text-[#475569] hover:text-[#0F1E36] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort books"
            className="px-3.5 min-h-[44px] rounded-xl border border-[#0F1E36]/12 bg-white text-[16px] sm:text-[14px] text-[#0F1E36] focus:outline-none focus:border-[#0F1E36] cursor-pointer"
          >
            <option value="featured">Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
      </div>

      {!loadingBooks && (
        <p className="text-[13px] text-[#475569] mb-5 tabular-nums">
          {filteredBooks.length} {filteredBooks.length === 1 ? 'book' : 'books'}
          {activeFilter !== 'All' ? ` in ${activeFilter}` : ''}
        </p>
      )}

      {loadingBooks ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="bg-white rounded-2xl p-5 h-[240px] sm:h-[400px] animate-pulse border border-[#0F1E36]/8" />
          ))}
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-10 text-center">
          <p className="text-[#0F1E36] font-semibold mb-1">No books found</p>
          <p className="text-sm text-[#475569] mb-4">
            Clear your search or switch back to All books.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedFilter('All');
              setSearchQuery('');
            }}
            className="px-5 min-h-[44px] rounded-xl bg-[#0F1E36] text-white text-sm font-medium cursor-pointer"
          >
            Show All Books
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {filteredBooks.map((book) => {
            const ownedOrder = ownedByBookId[book.id];
            const inCart = cartBookIds.includes(book.id);
            const reviewCount = Number(book.review_count || 0);
            const avgRating = Number(book.avg_rating || 0);

            return (
              <TrackedBookArticle
                key={book.id}
                bookId={book.id}
                source="books"
                className="group bg-white border border-[#0F1E36]/10 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex sm:flex-col items-start gap-4 sm:gap-0">
                  <button
                    type="button"
                    onClick={() => {
                      trackBookClick(book.id, 'books');
                      onSelectBook(book.slug);
                    }}
                    className="w-[96px] sm:w-full shrink-0 text-left block sm:mb-4 cursor-pointer"
                  >
                    <BookCover src={book.cover_path} title={book.title} category={book.category} />
                  </button>

                  <div className="min-w-0 flex-1 w-full">
                    <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#64748B] mb-1.5 tabular-nums">
                      <span>{book.category}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{book.page_count} pages</span>
                    </div>

                    <h2 className="text-[16px] sm:text-[17px] font-semibold text-[#0F1E36] leading-snug mb-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          trackBookClick(book.id, 'books');
                          onSelectBook(book.slug);
                        }}
                        className="text-left hover:text-[#C84B17] transition-colors cursor-pointer"
                      >
                        {book.title}
                      </button>
                    </h2>

                    <p className="text-[13.5px] text-[#475569] leading-snug line-clamp-2 mb-2 sm:mb-3">
                      {book.subtitle || book.description}
                    </p>

                    {reviewCount > 0 && avgRating > 0 && (
                      <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0F1E36] tabular-nums">
                        <StarDisplay rating={avgRating} size={13} />
                        <span>
                          {avgRating.toFixed(1)} ({reviewCount})
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3.5 border-t border-[#0F1E36]/8 space-y-3 tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-[22px] sm:text-[20px] font-bold text-[#0F1E36]">
                        ₹{book.discounted_price}
                      </span>
                      {book.original_price > book.discounted_price && (
                        <span className="text-[13px] text-[#64748B] line-through">
                          ₹{book.original_price}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        trackBookClick(book.id, 'books');
                        onSelectBook(book.slug);
                      }}
                      className="sm:hidden inline-flex items-center min-h-[44px] px-1 text-[13.5px] font-medium text-[#475569] underline underline-offset-4 cursor-pointer"
                    >
                      Details
                    </button>
                  </div>

                  {ownedOrder ? (
                    <button
                      type="button"
                      onClick={() => onDownloadOwned(ownedOrder.order_ref)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-5 min-h-[48px] sm:min-h-[44px] rounded-xl bg-[#0F1E36] hover:bg-[#1B3154] active:scale-[0.99] text-white text-[14.5px] font-semibold transition-all whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>Download PDF</span>
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          trackBookClick(book.id, 'books');
                          if (inCart) onOpenCart();
                          else onAddToCart(book.id);
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[48px] sm:min-h-[44px] rounded-xl border text-[13.5px] font-semibold transition-all active:scale-[0.99] whitespace-nowrap cursor-pointer ${
                          inCart
                            ? 'border-[#156F44]/30 bg-[#EAF7F0] text-[#156F44]'
                            : 'border-[#0F1E36]/15 bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F1E36]'
                        }`}
                      >
                        {inCart ? (
                          <>
                            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>In Cart</span>
                          </>
                        ) : (
                          <>
                            <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Add to Cart</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          trackBookClick(book.id, 'books');
                          onBuyBook(book.slug);
                        }}
                        className="inline-flex items-center justify-center px-3 min-h-[48px] sm:min-h-[44px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] active:scale-[0.99] text-white text-[14px] font-semibold transition-all whitespace-nowrap cursor-pointer"
                      >
                        Buy Now
                      </button>
                    </div>
                  )}
                </div>
              </TrackedBookArticle>
            );
          })}
        </div>
      )}
    </div>
  );
}
