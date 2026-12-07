import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui';
import { cn, formatCount } from '@/lib/utils';

/**
 * <Pagination page={1} totalPages={5} total={42} onChange={setPage} label="communities" loading />
 * Prev / Next plus "Page X of Y" and the total count.
 */
export function Pagination({ page = 1, totalPages = 1, total = 0, onChange, label = 'results', loading = false, className }) {
  const pages = Math.max(1, totalPages || 1);
  if (!total) return null;
  const go = (p) => {
    if (p < 1 || p > pages || p === page) return;
    onChange?.(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  return (
    <nav
      aria-label="Pagination"
      className={cn('flex flex-col items-center justify-between gap-3 sm:flex-row', className)}
    >
      <p className="text-sm text-muted">
        <span className="font-semibold tabular-nums text-ink">{formatCount(total)}</span> {label}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          leftIcon={ChevronLeft}
          onClick={() => go(page - 1)}
          disabled={page <= 1 || loading}
          aria-label="Previous page"
          className="h-10"
        >
          Prev
        </Button>
        <span className="min-w-28 text-center text-sm font-semibold tabular-nums text-ink" aria-live="polite">
          Page {Math.min(page, pages)} of {pages}
        </span>
        <Button
          variant="outline"
          size="sm"
          rightIcon={ChevronRight}
          onClick={() => go(page + 1)}
          disabled={page >= pages || loading}
          aria-label="Next page"
          className="h-10"
        >
          Next
        </Button>
      </div>
    </nav>
  );
}

export default Pagination;
