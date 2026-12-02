import { Star } from 'lucide-react';

interface StarDisplayProps {
  rating: number;
  size?: number;
}

export function StarDisplay({ rating, size = 15 }: StarDisplayProps) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= Math.round(rating);
        return (
          <Star
            key={n}
            size={size}
            className={filled ? 'fill-[#FF6B2C] text-[#FF6B2C]' : 'text-[#CBD5E1]'}
            aria-hidden="true"
          />
        );
      })}
    </span>
  );
}

interface StarInputProps {
  value: number;
  onChange: (val: number) => void;
}

export function StarInput({ value, onChange }: StarInputProps) {
  return (
    <div className="inline-flex items-center gap-1" role="radiogroup" aria-label="Select star rating">
      {[1, 2, 3, 4, 5].map((n) => {
        const active = n <= value;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            onClick={() => onChange(n)}
            className="p-1.5 rounded hover:bg-[#0B1B3A]/5 transition-colors cursor-pointer"
          >
            <Star
              size={22}
              className={active ? 'fill-[#FF6B2C] text-[#FF6B2C]' : 'text-[#CBD5E1]'}
            />
          </button>
        );
      })}
    </div>
  );
}
