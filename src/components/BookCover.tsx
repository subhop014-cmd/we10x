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

  const cleanSrc = src?.trim() || '';
  const hasValidSrc = Boolean(cleanSrc.length > 0 && !failed);
  const isLoveBook = Boolean(category && /love|relationship/i.test(category));
  const isLoveArtOverlay = Boolean(hasValidSrc && /cover_love_[a-z_]+_art\.jpg$/i.test(cleanSrc));

  if (hasValidSrc) {
    return (
      <div
        className={`@container relative aspect-[2/3] w-full overflow-hidden rounded-lg border ${
          isLoveBook ? 'bg-[#2E1A21] border-[#23181B]/12' : 'bg-[#11223D] border-[#0F1E36]/8'
        } ${className}`}
      >
        <img
          src={cleanSrc}
          alt={`Cover for ${title}`}
          width={1024}
          height={1536}
          loading={priority ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
        />

        {isLoveArtOverlay && (
          <div className="absolute inset-0 flex flex-col justify-between p-2 @[130px]:p-3.5 @[210px]:p-5 bg-gradient-to-b from-[#1F1216]/72 via-[#1F1216]/12 to-[#1F1216]/85">
            <div>
              <div className="w-4 @[130px]:w-6 h-[1.5px] bg-[#E8C5BE] mb-1 @[130px]:mb-2" />
              <p className="hidden @[130px]:block text-[9px] @[210px]:text-[10.5px] font-medium tracking-[0.12em] uppercase text-[#F2DDD7] line-clamp-1">
                Love &amp; Relationships
              </p>
            </div>

            <div>
              <h4 className="font-display text-[11px] @[130px]:text-[15px] @[210px]:text-[21px] font-medium leading-[1.15] text-white text-balance drop-shadow-xs line-clamp-3">
                {title}
              </h4>
              <p className="hidden @[130px]:block text-[8.5px] @[210px]:text-[10px] font-medium tracking-[0.12em] uppercase text-white/75 mt-1.5 @[210px]:mt-2 pt-1.5 @[210px]:pt-2 border-t border-white/25">
                WE10X Digital Edition
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={`Cover for ${title}`}
      className={`@container relative aspect-[2/3] w-full overflow-hidden rounded-lg p-2.5 @[130px]:p-4 @[200px]:p-5 text-white flex flex-col justify-between border ${
        isLoveBook
          ? 'bg-gradient-to-br from-[#3D1E26] to-[#6B3340] border-[#23181B]/12'
          : 'bg-gradient-to-br from-[#0F1E36] to-[#1D3557] border-[#0F1E36]/12'
      } ${className}`}
    >
      <div>
        <div className={`w-5 @[130px]:w-7 h-0.5 rounded mb-2 @[130px]:mb-3.5 ${isLoveBook ? 'bg-[#E8B4BC]' : 'bg-[#E07A4F]'}`} />
        {category && (
          <p
            className={`hidden @[130px]:block text-[10px] @[200px]:text-[11px] font-medium tracking-wide mb-1.5 @[200px]:mb-2 ${
              isLoveBook ? 'text-[#F0D5CE]' : 'text-[#E8A587]'
            }`}
          >
            {category}
          </p>
        )}
        <h4 className="font-display text-[11px] @[130px]:text-[15px] @[200px]:text-base font-medium leading-snug text-white line-clamp-4">
          {title}
        </h4>
      </div>
      <div className="flex items-center justify-between pt-2 border-t border-white/15 text-[9.5px] @[130px]:text-[11px] text-white/70">
        <span>WE10X PDF</span>
        <BookOpen className={`w-3 h-3 @[130px]:w-3.5 @[130px]:h-3.5 ${isLoveBook ? 'text-[#E8B4BC]' : 'text-[#E8A587]'}`} aria-hidden="true" />
      </div>
    </div>
  );
}
