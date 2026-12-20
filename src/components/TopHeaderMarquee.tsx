import type { CSSProperties } from 'react';

interface TopHeaderMarqueeProps {
  enabled: boolean;
  text: string;
  speed?: 'slow' | 'normal' | 'fast';
  link?: string;
  bgColor?: string;
  textColor?: string;
  onNavigate?: (path: string) => void;
  preview?: boolean;
}

const SPEED_SECONDS: Record<'slow' | 'normal' | 'fast', string> = {
  slow: '38s',
  normal: '24s',
  fast: '14s',
};

function isSafeLink(raw: string): boolean {
  if (!raw) return false;
  if (raw.startsWith('/') && !raw.startsWith('//')) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function TopHeaderMarquee({
  enabled,
  text,
  speed = 'normal',
  link = '',
  bgColor = '#0F1E36',
  textColor = '#FFFFFF',
  onNavigate,
  preview = false,
}: TopHeaderMarqueeProps) {
  const cleanText = text.trim();
  if (!enabled || !cleanText) return null;

  const cleanBg = /^#[0-9a-fA-F]{6}$/.test(bgColor) ? bgColor : '#0F1E36';
  const cleanColor = /^#[0-9a-fA-F]{6}$/.test(textColor) ? textColor : '#FFFFFF';
  const cleanLink = link.trim();
  const hasSafeLink = !preview && isSafeLink(cleanLink);
  const isInternal = hasSafeLink && cleanLink.startsWith('/') && !cleanLink.startsWith('//');

  const duration = SPEED_SECONDS[speed] || SPEED_SECONDS.normal;
  const barStyle = {
    backgroundColor: cleanBg,
    color: cleanColor,
    '--marquee-duration': duration,
  } as CSSProperties;

  // Repeat the announcement multiple times per half so wide desktop monitors never show gaps
  const items = Array.from({ length: 4 }, (_, i) => (
    <span key={i} className="inline-flex items-center shrink-0 pr-10 sm:pr-14">
      <span>{cleanText}</span>
      <span className="ml-10 sm:ml-14 opacity-50" aria-hidden="true">
        &middot;
      </span>
    </span>
  ));

  const track = (
    <div className="marquee-container flex items-center overflow-hidden w-full h-8 sm:h-9">
      <div className="marquee-track text-[12px] sm:text-[13px] font-medium tracking-[0.01em] whitespace-nowrap">
        <div className="flex items-center shrink-0">{items}</div>
        <div className="marquee-duplicate flex items-center shrink-0" aria-hidden="true">
          {items}
        </div>
      </div>
    </div>
  );

  return (
    <div
      role="region"
      aria-label="Store announcement"
      style={barStyle}
      className={`w-full overflow-hidden ${preview ? 'rounded-lg' : ''}`}
    >
      {hasSafeLink ? (
        isInternal && onNavigate ? (
          <button
            type="button"
            onClick={() => onNavigate(cleanLink)}
            className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-current"
          >
            {track}
          </button>
        ) : (
          <a
            href={cleanLink}
            target={isInternal ? undefined : '_blank'}
            rel={isInternal ? undefined : 'noopener noreferrer'}
            className="block w-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-current"
          >
            {track}
          </a>
        )
      ) : (
        track
      )}
    </div>
  );
}
