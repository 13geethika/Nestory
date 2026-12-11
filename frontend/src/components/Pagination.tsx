import { ChevronLeft, ChevronRight } from 'lucide-react';

const DEFAULT_PAGE_SIZE = 10;

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
}

export function Pagination({
  currentPage,
  totalItems,
  pageSize = DEFAULT_PAGE_SIZE,
  onPageChange,
}: PaginationProps) {
  const totalPages = Math.ceil(totalItems / pageSize);
  if (totalItems <= pageSize || totalPages <= 1) return null;

  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, safePage * pageSize);

  return (
    <nav
      aria-label="Pagination"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        flexWrap: 'wrap',
        marginTop: 14,
        paddingTop: 12,
        borderTop: '1px solid var(--border-divider)',
      }}
    >
      <span className="tabular-nums" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
        Showing {startItem}–{endItem} of {totalItems}
      </span>

      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          aria-label="Previous page"
          style={{
            width: 28,
            height: 28,
            borderRadius: 7,
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface)',
            display: 'grid',
            placeItems: 'center',
            color: safePage <= 1 ? 'var(--text-disabled)' : 'var(--text-secondary)',
            cursor: safePage <= 1 ? 'default' : 'pointer',
          }}
        >
          <ChevronLeft size={14} />
        </button>

        <span
          aria-current="page"
          className="tabular-nums"
          style={{
            minWidth: 28,
            height: 28,
            padding: '0 9px',
            borderRadius: 7,
            border: '1px solid var(--accent-forest-fill)',
            background: 'var(--accent-forest-fill)',
            color: 'var(--text-on-accent)',
            fontSize: 12,
            fontWeight: 600,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {safePage}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          aria-label="Next page"
          style={{
            width: 28,
            height: 28,
            borderRadius: 7,
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface)',
            display: 'grid',
            placeItems: 'center',
            color: safePage >= totalPages ? 'var(--text-disabled)' : 'var(--text-secondary)',
            cursor: safePage >= totalPages ? 'default' : 'pointer',
          }}
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </nav>
  );
}
