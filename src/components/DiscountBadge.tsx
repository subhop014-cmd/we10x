import { motion, useReducedMotion } from 'motion/react';
import { Tag } from 'lucide-react';

interface DiscountBadgeProps {
  originalPrice: number;
  discountedPrice: number;
  variant?: 'gold' | 'accent';
  className?: string;
}

export function DiscountBadge({
  originalPrice,
  discountedPrice,
  variant = 'gold',
  className = '',
}: DiscountBadgeProps) {
  const prefersReducedMotion = useReducedMotion();

  if (!originalPrice || originalPrice <= discountedPrice) {
    return null;
  }

  const discountPercent = Math.round(((originalPrice - discountedPrice) / originalPrice) * 100);
  if (discountPercent <= 0) {
    return null;
  }

  const paletteClass =
    variant === 'gold'
      ? 'bg-[#FBBF24] text-[#0F1E36] shadow-[0_6px_18px_-6px_rgba(251,191,36,0.55)]'
      : 'bg-[#C84B17] text-white shadow-[0_6px_18px_-6px_rgba(200,75,23,0.45)]';

  return (
    <motion.span
      initial={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.92 }}
      animate={
        prefersReducedMotion
          ? { opacity: 1, scale: 1 }
          : {
              opacity: 1,
              scale: [1, 1.045, 1],
            }
      }
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : {
              opacity: { duration: 0.25 },
              scale: {
                duration: 2.6,
                repeat: Infinity,
                ease: 'easeInOut',
              },
            }
      }
      className={`relative overflow-hidden inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[12px] font-bold tracking-wide whitespace-nowrap shrink-0 tabular-nums select-none ${paletteClass} ${className}`}
    >
      {!prefersReducedMotion && (
        <motion.span
          aria-hidden="true"
          animate={{ x: ['-140%', '240%'] }}
          transition={{
            duration: 1.4,
            repeat: Infinity,
            repeatDelay: 2.2,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent"
        />
      )}
      <Tag className="relative w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="relative">{discountPercent}% OFF</span>
    </motion.span>
  );
}
