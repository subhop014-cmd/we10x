interface DiscountBadgeProps {
  originalPrice: number;
  discountedPrice: number;
  variant?: 'gold' | 'accent';
  className?: string;
}

export function DiscountBadge({
  originalPrice,
  discountedPrice,
  variant = 'accent',
  className = '',
}: DiscountBadgeProps) {
  if (!originalPrice || originalPrice <= discountedPrice) {
    return null;
  }

  const discountPercent = Math.round(((originalPrice - discountedPrice) / originalPrice) * 100);
  if (discountPercent <= 0) {
    return null;
  }

  const colorClass =
    variant === 'gold'
      ? 'bg-[#FEF3C7] text-[#92400E]'
      : 'bg-[#FFF3ED] text-[#C84B17]';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded text-[12px] font-semibold tracking-tight whitespace-nowrap shrink-0 tabular-nums ${colorClass} ${className}`}
    >
      Save {discountPercent}%
    </span>
  );
}
