import { useMemo, useState } from 'react';
import { ArrowRight, Download, Search, X } from 'lucide-react';
import type { Book, PurchasedBook, SiteSettings } from '../types.ts';
import { BookCover } from './BookCover.tsx';
import { DiscountBadge } from './DiscountBadge.tsx';
import { StarDisplay } from './StarRating.tsx';

interface BooksCatalogPageProps {
  books: Book[];
  loadingBooks: boolean;
  settings: SiteSettings;
  ownedByBookId: Record<number, PurchasedBook>;
  onSelectBook: (slug: string) => void;
  onBuyBook: (slug: string) => void;
  onDownloadOwned: (orderRef: string) => void;
  onGoCombo: () => void;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating';

export function BooksCatalogPage({
  books,
  loadingBooks,
  settings,
  ownedByBookId,
  onSelectBook,
  onBuyBook,
  onDownloadOwned,
  onGoCombo,
}: BooksCatalogPageProps) {
  const [selectedFilter, setSelectedFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const comboBook = useMemo(() => books.find((b) => Boolean(b.is_combo)) || null, [books]);
  const bestSellers = useMemo(() => books.filter((b) => Boolean(b.is_bestseller)), [books]);

  const categories = useMemo(() => {
    const uniqueCats = Array.from(new Set(books.map((b) => b.category)));
    const tabs = ['All'];
    if (bestSellers.length > 0) {
      tabs.push('Best Sellers');
    }
    for (const cat of uniqueCats) {
      if (!tabs.includes(cat)) {
        tabs.push(cat);
      }
    }
    return tabs;
  }, [books, bestSellers.length]);

  const activeFilter = categories.includes(selectedFilter) ? selectedFilter : 'All';

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = books.filter((b) => {
      if (activeFilter === 'Best Sellers' && !b.is_bestseller) return false;
      if (activeFilter !== 'All' && activeFilter !== 'Best Sellers') {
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
        (a, b) => Number(b.avg_rating || 0) - Number(a.avg_rating || 0) || Number(b.review_count || 0) - Number(a.review_count || 0)
      );
    }
    return list;
  }, [books, activeFilter, searchQuery, sortBy]);

  return (
    <div className="max-w-[1120px] mx-auto px-5 sm:px-6 py-12 md:py-16">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 mb-10 border-b border-[#0F1E36]/8">
        <div className="max-w-[620px]">
          <p className="text-[13px] font-medium text-[#526071] mb-2">{settings.catalogKicker}</p>
          <h1 className="font-display text-[2rem] sm:text-[2.6rem] font-medium text-[#0F1E36] leading-[1.14] text-balance mb-3">
            {settings.catalogHeading}
          </h1>
          <p className="text-[15.5px] text-[#526071] leading-relaxed">{settings.catalogSubtitle}</p>
        </div>

        {comboBook && (
          <button
            type="button"
            onClick={onGoCombo}
            className="inline-flex items-center gap-2.5 self-start lg:self-end px-5 py-3 min-h-[44px] rounded-lg border border-[#0F1E36]/15 bg-white hover:border-[#0F1E36]/30 text-[#0F1E36] text-[14px] font-medium transition-colors whitespace-nowrap tabular-nums cursor-pointer"
          >
            <span>5-Book Combo &middot; ₹{comboBook.discounted_price}</span>
            <ArrowRight className="w-4 h-4 text-[#C84B17]" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Filter, Search & Sort Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-9">
        <div
          className="inline-flex flex-wrap gap-1 p-1 bg-[#F1F2EE] rounded-lg"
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
                className={`px-3.5 py-2 rounded-md text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#0F1E36] shadow-xs font-semibold'
                    : 'text-[#526071] hover:text-[#0F1E36]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#526071] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search titles or topics..."
              aria-label="Search books"
              className="w-full sm:w-[240px] pl-9 pr-8 py-2 min-h-[40px] rounded-lg border border-[#0F1E36]/12 bg-white text-[13.5px] text-[#0F1E36] placeholder:text-[#526071]/70 focus:outline-none focus:border-[#0F1E36]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#526071] hover:text-[#0F1E36] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort books"
            className="px-3.5 py-2 min-h-[40px] rounded-lg border border-[#0F1E36]/12 bg-white text-[13.5px] text-[#0F1E36] focus:outline-none focus:border-[#0F1E36] cursor-pointer"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
      </div>

      {/* Results Count */}
      {!loadingBooks && (
        <p className="text-[13px] text-[#526071] mb-6 tabular-nums">
          Showing {filteredBooks.length} {filteredBooks.length === 1 ? 'edition' : 'editions'}
          {activeFilter !== 'All' ? ` in ${activeFilter}` : ''}
          {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ''}
        </p>
      )}

      {/* Catalog Grid */}
      {loadingBooks ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="bg-white rounded-xl p-5 h-[440px] animate-pulse border border-[#0F1E36]/6" />
          ))}
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="bg-white border border-[#0F1E36]/8 rounded-xl p-12 text-center">
          <p className="text-[#0F1E36] font-semibold mb-1">No matching editions found</p>
          <p className="text-sm text-[#526071] mb-4">
            Try clearing your search or switching back to All editions.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedFilter('All');
              setSearchQuery('');
            }}
            className="px-4 py-2 rounded-lg bg-[#0F1E36] text-white text-sm font-medium cursor-pointer"
          >
            Show All Editions
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {filteredBooks.map((book) => {
            const ownedOrder = ownedByBookId[book.id];
            const reviewCount = Number(book.review_count || 0);
            const avgRating = Number(book.avg_rating || 0);

            return (
              <article
                key={book.id}
                className="group bg-white border border-[#0F1E36]/8 rounded-xl p-5 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0F1E36]/18"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectBook(book.slug)}
                    className="w-full text-left block mb-4 cursor-pointer"
                  >
                    <BookCover src={book.cover_path} title={book.title} category={book.category} />
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#526071] mb-2 tabular-nums">
                    {Boolean(book.is_bestseller) && (
                      <>
                        <span className="font-semibold text-[#C84B17]">Best Seller</span>
                        <span aria-hidden="true">&middot;</span>
                      </>
                    )}
                    <span>{book.category}</span>
                    <span aria-hidden="true">&middot;</span>
                    <span>{book.page_count} pages</span>
                  </div>

                  <h2 className="text-[16.5px] font-semibold text-[#0F1E36] leading-snug mb-2">
                    <button
                      type="button"
                      onClick={() => onSelectBook(book.slug)}
                      className="text-left hover:text-[#C84B17] transition-colors cursor-pointer"
                    >
                      {book.title}
                    </button>
                  </h2>

                  <p className="text-[13.5px] text-[#526071] leading-relaxed line-clamp-2 mb-4">
                    {book.subtitle || book.description}
                  </p>
                </div>

                <div>
                  <div className="pt-3 border-t border-[#0F1E36]/8 mb-4 flex items-center justify-between text-[12.5px] text-[#526071] tabular-nums">
                    {reviewCount > 0 ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#0F1E36]">
                        <StarDisplay rating={avgRating} size={13} />
                        <span>
                          {avgRating.toFixed(1)} ({reviewCount})
                        </span>
                      </span>
                    ) : (
                      <span>PDF Digital Edition</span>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectBook(book.slug)}
                      className="font-medium text-[#0F1E36] hover:text-[#C84B17] transition-colors cursor-pointer"
                    >
                      Details
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 tabular-nums">
                      <span className="text-[19px] font-semibold text-[#0F1E36]">
                        ₹{book.discounted_price}
                      </span>
                      {book.original_price > book.discounted_price && (
                        <span className="text-[13px] text-[#526071] line-through">
                          ₹{book.original_price}
                        </span>
                      )}
                      {Boolean(book.is_combo) && (
                        <DiscountBadge
                          originalPrice={book.original_price}
                          discountedPrice={book.discounted_price}
                          variant="accent"
                        />
                      )}
                    </div>

                    {ownedOrder ? (
                      <button
                        type="button"
                        onClick={() => onDownloadOwned(ownedOrder.order_ref)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] text-white text-[13.5px] font-medium transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Download</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onBuyBook(book.slug)}
                        className="inline-flex items-center justify-center px-4 py-2 min-h-[40px] rounded-lg bg-[#C84B17] hover:bg-[#AD3E10] text-white text-[13.5px] font-medium transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Buy Now
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
