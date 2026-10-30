import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { Search, X, SearchX, FileText, Link2 } from 'lucide-react';
import { DocumentFormatIcon } from '../sections/documentFormat';

interface PageResult {
  id: number;
  title: string;
  slug: string;
  snippet: string | null;
}

interface DocumentResult {
  id: number;
  title: string;
  description: string | null;
  norm_type: string | null;
  file_format: string | null;
  download_url: string;
}

interface MenuItemResult {
  id: number;
  title: string;
  url: string;
}

const TRANSITION_MS = 150;

interface Props {
  onClose: () => void;
}

/**
 * Buscador general del portal: paleta de búsqueda anclada arriba (no un
 * modal centrado como las notificaciones) para que se lea como una acción
 * de navegación rápida, no como un aviso. Busca en el contenido visible de
 * cada página (no solo su título), en documentos oficiales y en las
 * etiquetas del menú de navegación.
 */
export const SiteSearch: React.FC<Props> = ({ onClose }) => {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const requestIdRef = useRef(0);

  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<{ pages: PageResult[]; documents: DocumentResult[]; menu_items: MenuItemResult[] } | null>(null);
  const [shown, setShown] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    inputRef.current?.focus();
    return () => cancelAnimationFrame(frame);
  }, []);

  const close = useCallback(() => {
    setShown(false);
    setTimeout(onClose, TRANSITION_MS);
  }, [onClose]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [close]);

  // Los estados que dependen solo del texto se actualizan en el handler;
  // el efecto se encarga únicamente de la petición con debounce.
  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (value.trim().length < 2) {
      setResults(null);
      setSearchError(null);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }
  };

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    const term = query.trim();
    if (term.length < 2) {
      // Invalida cualquier respuesta en vuelo de una búsqueda anterior.
      requestIdRef.current++;
      return;
    }

    const requestId = ++requestIdRef.current;
    debounceRef.current = setTimeout(() => {
      apiClient.get('/public/search', { params: { q: term } })
        .then(res => {
          if (requestIdRef.current === requestId) { setResults(res.data.data); setSearchError(null); }
        })
        .catch((err) => {
          if (requestIdRef.current !== requestId) return;
          setResults({ pages: [], documents: [], menu_items: [] });
          // 429: el backend limita las búsquedas por minuto.
          setSearchError(err.response?.status === 429
            ? (err.response?.data?.message ?? 'Ha realizado demasiadas búsquedas seguidas. Espere un momento e intente de nuevo.')
            : null);
        })
        .finally(() => {
          if (requestIdRef.current === requestId) setIsLoading(false);
        });
    }, 300);

    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query]);

  const goToPage = (slug: string) => {
    close();
    navigate(`/${slug}`);
  };

  const goToUrl = (url: string) => {
    close();
    navigate(url);
  };

  const openDocument = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
    close();
  };

  const hasQuery = query.trim().length >= 2;
  const hasResults = !!results && (results.pages.length > 0 || results.documents.length > 0 || results.menu_items.length > 0);

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-start justify-center pt-20 sm:pt-28 px-4 bg-black/60 transition-opacity motion-reduce:transition-none ${
        shown ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ transitionDuration: `${TRANSITION_MS}ms` }}
      role="dialog"
      aria-modal="true"
      aria-label="Buscador general"
      onClick={close}
    >
      <div
        className={`bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden transition-all motion-reduce:transition-none motion-reduce:transform-none ${
          shown ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-2'
        }`}
        style={{ transitionDuration: `${TRANSITION_MS}ms` }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-pacho-navy/10">
          <Search size={18} className="text-pacho-navy/40 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={e => handleQueryChange(e.target.value)}
            placeholder="Buscar páginas, resoluciones, trámites…"
            className="flex-1 text-sm text-pacho-navy placeholder:text-pacho-navy/40 outline-none"
          />
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar buscador"
            className="w-7 h-7 rounded-full text-pacho-navy/50 hover:text-pacho-navy hover:bg-paper-alt flex items-center justify-center shrink-0 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto">
          {!hasQuery && (
            <p className="px-5 py-10 text-center text-sm text-pacho-navy/40">
              Escribe al menos 2 letras para buscar en el portal.
            </p>
          )}

          {hasQuery && isLoading && (
            <div className="flex justify-center py-10">
              <div className="animate-spin rounded-full h-7 w-7 border-4 border-pacho-green border-t-transparent" />
            </div>
          )}

          {hasQuery && !isLoading && searchError && (
            <p role="alert" className="px-5 py-10 text-center text-sm text-red-700">{searchError}</p>
          )}

          {hasQuery && !isLoading && !searchError && results && !hasResults && (
            <div className="px-5 py-10 text-center text-pacho-navy/40">
              <SearchX size={32} className="mx-auto mb-2" />
              <p className="text-sm">Sin resultados para &ldquo;{query}&rdquo;.</p>
            </div>
          )}

          {hasQuery && !isLoading && results && results.pages.length > 0 && (
            <div className="py-2">
              <p className="px-5 pt-2 pb-1 text-xs font-semibold text-pacho-navy/40">Páginas</p>
              {results.pages.map(page => (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => goToPage(page.slug)}
                  className="w-full flex items-start gap-3 px-5 py-2.5 text-left hover:bg-paper-alt transition-colors"
                >
                  <FileText size={16} className="text-pacho-navy/40 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-pacho-navy truncate">{page.title}</span>
                    {page.snippet && (
                      <span className="block text-xs text-pacho-navy/50 line-clamp-2">{page.snippet}</span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}

          {hasQuery && !isLoading && results && results.menu_items.length > 0 && (
            <div className="py-2 border-t border-pacho-navy/10">
              <p className="px-5 pt-2 pb-1 text-xs font-semibold text-pacho-navy/40">Enlaces del menú</p>
              {results.menu_items.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goToUrl(item.url)}
                  className="w-full flex items-center gap-3 px-5 py-2.5 text-left hover:bg-paper-alt transition-colors"
                >
                  <Link2 size={16} className="text-pacho-navy/40 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-medium text-pacho-navy truncate">{item.title}</span>
                </button>
              ))}
            </div>
          )}

          {hasQuery && !isLoading && results && results.documents.length > 0 && (
            <div className="py-2 border-t border-pacho-navy/10">
              <p className="px-5 pt-2 pb-1 text-xs font-semibold text-pacho-navy/40">Documentos</p>
              {results.documents.map(doc => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => openDocument(doc.download_url)}
                  className="w-full flex items-start gap-3 px-5 py-2.5 text-left hover:bg-paper-alt transition-colors"
                >
                  <DocumentFormatIcon format={doc.file_format} size={15} boxSize={28} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-pacho-navy truncate">{doc.title}</span>
                    {doc.norm_type && (
                      <span className="block text-xs text-pacho-navy/50 truncate">{doc.norm_type}</span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};