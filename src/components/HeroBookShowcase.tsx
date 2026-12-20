import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Book } from '../types.ts';
import { BookCover } from './BookCover.tsx';

interface HeroBookShowcaseProps {
  books: Book[];
  onSelectBook: (slug: string) => void;
}

export function HeroBookShowcase({ books, onSelectBook }: HeroBookShowcaseProps) {
  const showcaseBooks = useMemo(() => books.filter((b) => !b.is_combo).slice(0, 6), [books]);
  const [activeIndex, setActiveIndex] = useState(0);

  if (showcaseBooks.length === 0) {
    return (
      <div className="w-full max-w-[260px] mx-auto aspect-[2/3] bg-slate-200 rounded-xl animate-pulse" />
    );
  }

  const total = showcaseBooks.length;
  const safeIndex = activeIndex % total;
  const activeBook = showcaseBooks[safeIndex];

  function goPrev() {
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }

  function goNext() {
    setActiveIndex((prev) => (prev + 1) % total);
  }

  return (
    <div className="w-full max-w-[340px] mx-auto lg:ml-auto lg:mr-0">
      <div className="bg-[#F8FAFC] border border-[#0F1E36]/10 rounded-2xl p-4 sm:p-6">
        <button
          type="button"
          onClick={() => onSelectBook(activeBook.slug)}
          aria-label={`View details for ${activeBook.title}`}
          className="group block w-[170px] sm:w-[215px] mx-auto mb-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C84B17] rounded-lg"
        >
          <BookCover
            src={activeBook.cover_path}
            title={activeBook.title}
            category={activeBook.category}
            priority
          />
        </button>

        <div className="pt-3.5 border-t border-[#0F1E36]/8 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-[#475569] tabular-nums mb-0.5">
              {activeBook.page_count} pages &middot; PDF &middot;{' '}
              <span className="font-semibold text-[#0F1E36]">₹{activeBook.discounted_price}</span>
            </p>
            <button
              type="button"
              onClick={() => onSelectBook(activeBook.slug)}
              className="text-[14px] font-semibold text-[#0F1E36] hover:text-[#C84B17] transition-colors truncate block max-w-full text-left cursor-pointer"
            >
              {activeBook.title}
            </button>
          </div>

          {total > 1 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous book"
                className="w-11 h-11 rounded-xl border border-[#0F1E36]/12 bg-white hover:border-[#0F1E36]/30 text-[#0F1E36] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next book"
                className="w-11 h-11 rounded-xl border border-[#0F1E36]/12 bg-white hover:border-[#0F1E36]/30 text-[#0F1E36] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
