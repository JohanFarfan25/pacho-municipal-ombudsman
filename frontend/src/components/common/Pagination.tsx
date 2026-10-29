import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  lastPage: number;
  total?: number;
  onPageChange: (page: number) => void;
  /** Etiqueta accesible del bloque de navegación. */
  label?: string;
  className?: string;
}

/**
 * Controles de paginación reutilizables para respuestas paginadas de Laravel
 * (current_page / last_page / total). No se renderiza si hay una sola página.
 */
export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  lastPage,
  total,
  onPageChange,
  label = 'Paginación de resultados',
  className = '',
}) => {
  if (lastPage <= 1) return null;

  const isFirst = currentPage <= 1;
  const isLast = currentPage >= lastPage;

  return (
    <nav
      aria-label={label}
      className={`flex flex-wrap items-center justify-between gap-3 text-sm text-pacho-navy/60 ${className}`}
    >
      <p aria-live="polite">
        Página <strong className="text-pacho-navy">{currentPage}</strong> de{' '}
        <strong className="text-pacho-navy">{lastPage}</strong>
        {typeof total === 'number' && <> · {total} registro{total === 1 ? '' : 's'}</>}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={isFirst}
          aria-label="Página anterior"
          className="inline-flex items-center gap-1 px-3 py-1.5 border border-pacho-navy/20 rounded-md hover:bg-paper-alt disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft size={14} aria-hidden="true" /> Anterior
        </button>
        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={isLast}
          aria-label="Página siguiente"
          className="inline-flex items-center gap-1 px-3 py-1.5 border border-pacho-navy/20 rounded-md hover:bg-paper-alt disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Siguiente <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
};

export default Pagination;