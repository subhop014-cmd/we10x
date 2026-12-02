import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';

interface BookCoverProps {
  src?: string | null;
  title: string;
  category?: string;
  className?: string;
  priority?: boolean;
}

export function BookCover({ src, title, category, className = '', priority = false }: BookCoverProps) {
  const [failed, setFailed] = useState(false);

  // Reset failed state whenever Admin uploads or changes cover_path
  useEffect(() => {
    setFailed(false);
  }, [src]);

  const hasValidSrc = Boolean(src && src.trim().length > 0 && !failed);

  if (hasValidSrc) {
    return (
      <div
        className={`relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-[#11223D] border border-[#0F1E36]/8 ${className}`}
      >
        <img
          src={src!}
          alt={`Cover for ${title}`}
          width={1024}
          height={1536}
          loading={priority ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.015]"
        />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={`Cover for ${title}`}
      className={`relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-gradient-to-br from-[#0F1E36] to-[#1D3557] p-5 text-white flex flex-col justify-between border border-[#0F1E36]/12 ${className}`}
    >
      <div>
        <div className="w-7 h-0.5 rounded bg-[#E07A4F] mb-3.5" />
        {category && (
          <p className="text-[11px] font-medium tracking-wide text-[#E8A587] mb-2">
            {category}
          </p>
        )}
        <h4 className="font-display text-base font-medium leading-snug text-white line-clamp-4">
          {title}
        </h4>
      </div>
      <div className="flex items-center justify-between pt-3 border-t border-white/15 text-[11px] text-white/70">
        <span>WE10X PDF</span>
        <BookOpen className="w-3.5 h-3.5 text-[#E8A587]" aria-hidden="true" />
      </div>
    </div>
  );
}
