import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Book } from '../types.ts';
import { BookCover } from './BookCover.tsx';

interface HeroBookShowcaseProps {
  books: Book[];
  onSelectBook: (slug: string) => void;
}

export function HeroBookShowcase({ books, onSelectBook }: HeroBookShowcaseProps) {
  const prefersReducedMotion = useReducedMotion();
  const showcaseBooks = useMemo(() => books.slice(0, 5), [books]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Subtle 3D cursor tilt physics
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const tiltX = useSpring(rawRotateX, { stiffness: 160, damping: 20, mass: 0.6 });
  const tiltY = useSpring(rawRotateY, { stiffness: 160, damping: 20, mass: 0.6 });

  const safeIndex = showcaseBooks.length > 0 ? activeIndex % showcaseBooks.length : 0;

  // Gentle auto-cycle when not hovered and motion is enabled
  useEffect(() => {
    if (prefersReducedMotion || isHovered || showcaseBooks.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % showcaseBooks.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, isHovered, showcaseBooks.length]);

  if (showcaseBooks.length === 0) {
    return <div className="w-full max-w-[340px] aspect-[2/3] bg-[#F1F2EE] rounded-2xl animate-pulse" />;
  }

  const total = showcaseBooks.length;
  const activeBook = showcaseBooks[safeIndex];
  const prevIndex = (safeIndex - 1 + total) % total;
  const nextIndex = (safeIndex + 1) % total;
  const prevBook = total > 1 ? showcaseBooks[prevIndex] : null;
  const nextBook = total > 2 ? showcaseBooks[nextIndex] : null;

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (prefersReducedMotion || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    rawRotateY.set(px * 14);
    rawRotateX.set(-py * 10);
  }

  function handlePointerLeave() {
    setIsHovered(false);
    rawRotateX.set(0);
    rawRotateY.set(0);
  }

  function goPrev() {
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }

  function goNext() {
    setActiveIndex((prev) => (prev + 1) % total);
  }

  return (
    <div
      className="w-full max-w-[440px] mx-auto lg:ml-auto lg:mr-0 select-none"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={handlePointerLeave}
    >
      {/* 3D Animated Book Stage */}
      <div
        ref={stageRef}
        onPointerMove={handlePointerMove}
        className="relative h-[400px] sm:h-[435px] flex items-center justify-center"
        style={{ perspective: '1300px' }}
      >
        {/* Soft ambient ground shadow that breathes with the floating book */}
        <motion.div
          aria-hidden="true"
          animate={
            prefersReducedMotion
              ? { opacity: 0.22, scaleX: 1 }
              : {
                  opacity: isHovered ? 0.28 : [0.22, 0.14, 0.22],
                  scaleX: isHovered ? 1.04 : [1, 0.92, 1],
                }
          }
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 5.4, repeat: Infinity, ease: 'easeInOut' }
          }
          className="absolute bottom-5 w-[210px] h-[24px] rounded-full bg-[#0F1E36] blur-xl pointer-events-none"
        />

        {/* Back-Left Companion Book */}
        {prevBook && (
          <motion.button
            key={`left-${prevBook.id}`}
            type="button"
            onClick={goPrev}
            aria-label={`Preview previous book: ${prevBook.title}`}
            initial={{ opacity: 0, x: -72, scale: 0.82 }}
            animate={{
              opacity: 0.78,
              x: isHovered ? -102 : -84,
              y: 12,
              scale: 0.83,
              rotateY: 18,
              rotateZ: -5,
            }}
            whileHover={{ opacity: 0.96, scale: 0.87, x: -108 }}
            transition={{ type: 'spring', stiffness: 210, damping: 24 }}
            className="hidden sm:block absolute z-10 w-[172px] rounded-lg shadow-md cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F1E36]"
            style={{ transformStyle: 'preserve-3d' }}
          >
            <BookCover src={prevBook.cover_path} title={prevBook.title} category={prevBook.category} />
          </motion.button>
        )}

        {/* Back-Right Companion Book */}
        {nextBook && (
          <motion.button
            key={`right-${nextBook.id}`}
            type="button"
            onClick={goNext}
            aria-label={`Preview next book: ${nextBook.title}`}
            initial={{ opacity: 0, x: 72, scale: 0.82 }}
            animate={{
              opacity: 0.78,
              x: isHovered ? 102 : 84,
              y: 12,
              scale: 0.83,
              rotateY: -18,
              rotateZ: 5,
            }}
            whileHover={{ opacity: 0.96, scale: 0.87, x: 108 }}
            transition={{ type: 'spring', stiffness: 210, damping: 24 }}
            className="hidden sm:block absolute z-10 w-[172px] rounded-lg shadow-md cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F1E36]"
            style={{ transformStyle: 'preserve-3d' }}
          >
            <BookCover src={nextBook.cover_path} title={nextBook.title} category={nextBook.category} />
          </motion.button>
        )}

        {/* Center Active 3D Hardcover Book */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeBook.id}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.94, rotateY: -14 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotateY: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -14, scale: 0.95, rotateY: 14 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-20"
            style={{
              rotateX: prefersReducedMotion ? 0 : tiltX,
              rotateY: prefersReducedMotion ? 0 : tiltY,
              transformStyle: 'preserve-3d',
            }}
          >
            {/* Gentle Continuous Float Wrapper */}
            <motion.div
              animate={
                prefersReducedMotion
                  ? { y: 0 }
                  : { y: isHovered ? -6 : [0, -8, 0] }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : isHovered
                  ? { type: 'spring', stiffness: 220, damping: 22 }
                  : { duration: 5.4, repeat: Infinity, ease: 'easeInOut' }
              }
              className="relative w-[216px] sm:w-[232px]"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* Inner Page Block (Revealed gently when cover peeks open on hover) */}
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-r-lg rounded-l-[4px] bg-[#FCFBF7] border border-[#0F1E36]/12 shadow-lg flex flex-col justify-between p-5"
                style={{ transform: 'translateZ(-10px) translateX(8px)' }}
              >
                {/* Layered Paper Edges Effect */}
                <div
                  className="absolute top-1.5 bottom-1.5 -right-[5px] w-[5px] rounded-r bg-gradient-to-r from-[#E6E2D6] via-[#F7F4EC] to-[#DCD6C7] border-y border-r border-[#0F1E36]/10"
                />
                <div className="pl-3 pt-2">
                  <p className="text-[10.5px] font-semibold tracking-wider uppercase text-[#C84B17] mb-2">
                    Inside This Edition
                  </p>
                  <p className="font-display text-[15px] font-medium text-[#0F1E36] leading-snug line-clamp-3 mb-2">
                    {activeBook.title}
                  </p>
                  <p className="text-[11.5px] text-[#526071] leading-relaxed line-clamp-4">
                    {activeBook.subtitle || activeBook.description}
                  </p>
                </div>
                <div className="pl-3 pt-3 border-t border-[#0F1E36]/10 flex items-center justify-between text-[11px] text-[#526071] tabular-nums">
                  <span>{activeBook.page_count} pages · PDF</span>
                  <span className="font-semibold text-[#0F1E36]">₹{activeBook.discounted_price}</span>
                </div>
              </div>

              {/* Front Cover — Smoothly Pivots Open Slightly on Hover */}
              <motion.button
                type="button"
                onClick={() => onSelectBook(activeBook.slug)}
                aria-label={`Open details for ${activeBook.title}`}
                animate={{
                  rotateY: !prefersReducedMotion && isHovered ? -24 : -5,
                }}
                transition={{ type: 'spring', stiffness: 180, damping: 22 }}
                className="relative w-full block text-left rounded-lg overflow-hidden shadow-[0_22px_42px_-16px_rgba(15,30,54,0.38)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C84B17]"
                style={{
                  transformOrigin: 'left center',
                  transformStyle: 'preserve-3d',
                }}
              >
                <BookCover
                  src={activeBook.cover_path}
                  title={activeBook.title}
                  category={activeBook.category}
                  priority
                  className="border-none"
                />
                {/* Subtle tactile spine & light sheen overlay */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/28 via-white/15 to-transparent"
                />
                <motion.span
                  aria-hidden="true"
                  animate={{ opacity: isHovered ? 0.22 : 0.08 }}
                  transition={{ duration: 0.3 }}
                  className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/25 to-white/40"
                />
              </motion.button>
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Calm Synchronized Book Caption & Controls */}
      <div className="mt-3 pt-4 border-t border-[#0F1E36]/8 flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeBook.id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              <div className="flex items-center gap-1.5 text-[12px] text-[#526071] mb-0.5 tabular-nums">
                {Boolean(activeBook.is_bestseller) && (
                  <>
                    <span className="font-semibold text-[#C84B17]">Best Seller</span>
                    <span aria-hidden="true">&middot;</span>
                  </>
                )}
                <span className="truncate">{activeBook.category}</span>
                <span aria-hidden="true">&middot;</span>
                <span className="font-semibold text-[#0F1E36]">₹{activeBook.discounted_price}</span>
              </div>
              <button
                type="button"
                onClick={() => onSelectBook(activeBook.slug)}
                className="text-[14.5px] font-semibold text-[#0F1E36] hover:text-[#C84B17] transition-colors truncate block max-w-full text-left cursor-pointer"
              >
                {activeBook.title}
              </button>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Quiet Switcher Controls */}
        {total > 1 && (
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[12px] text-[#526071] tabular-nums mr-1">
              {String(safeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous book"
              className="w-8 h-8 rounded-lg border border-[#0F1E36]/12 bg-white hover:border-[#0F1E36]/30 text-[#0F1E36] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next book"
              className="w-8 h-8 rounded-lg border border-[#0F1E36]/12 bg-white hover:border-[#0F1E36]/30 text-[#0F1E36] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
