import type { ReactNode } from 'react';
import { useBookImpressionRef, type TrackingSource } from '../lib/tracking.ts';

interface TrackedBookArticleProps {
  bookId: number;
  source: TrackingSource;
  className?: string;
  children: ReactNode;
}

export function TrackedBookArticle({ bookId, source, className, children }: TrackedBookArticleProps) {
  const ref = useBookImpressionRef(bookId, source);
  return (
    <article ref={ref} className={className}>
      {children}
    </article>
  );
}
