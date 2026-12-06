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

  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1);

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
        borderTop: '1px solid #EFEDE7',
      }}
    >
      <span className="tabular-nums" style={{ fontSize: 12, color: '#7D8B84' }}>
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
            border: '1px solid #E7E5DE',
            background: '#FFFFFF',
            display: 'grid',
            placeItems: 'center',
            color: safePage <= 1 ? '#C7C4BA' : '#56655E',
            cursor: safePage <= 1 ? 'default' : 'pointer',
          }}
        >
          <ChevronLeft size={14} />
        </button>

        {pageNumbers.map((num) => {
          const active = num === safePage;
          return (
            <button
              key={num}
              type="button"
              onClick={() => onPageChange(num)}
              aria-current={active ? 'page' : undefined}
              className="tabular-nums"
              style={{
                minWidth: 28,
                height: 28,
                padding: '0 8px',
                borderRadius: 7,
                border: active ? '1px solid #1F5744' : '1px solid #E7E5DE',
                background: active ? '#1F5744' : '#FFFFFF',
                color: active ? '#FFFFFF' : '#1A2922',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {num}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          aria-label="Next page"
          style={{
            width: 28,
            height: 28,
            borderRadius: 7,
            border: '1px solid #E7E5DE',
            background: '#FFFFFF',
            display: 'grid',
            placeItems: 'center',
            color: safePage >= totalPages ? '#C7C4BA' : '#56655E',
            cursor: safePage >= totalPages ? 'default' : 'pointer',
          }}
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </nav>
  );
}
