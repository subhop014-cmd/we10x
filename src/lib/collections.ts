import type { Book } from '../types.ts';

export const LOVE_CATEGORY = 'Love & Relationships';

export function isLoveBook(book: Pick<Book, 'category'> | null | undefined): boolean {
  if (!book?.category) return false;
  return /love|relationship/i.test(book.category);
}

export function isAiBook(book: Pick<Book, 'category'> | null | undefined): boolean {
  return !isLoveBook(book);
}
