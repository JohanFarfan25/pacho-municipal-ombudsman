import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { Calendar, ArrowUpRight, Newspaper } from 'lucide-react';

// El resumen puede venir como texto plano (noticias antiguas) o como HTML del
// editor enriquecido; el HTML se sanea antes de inyectarlo para evitar XSS.
const HTML_TAG_PATTERN = /<\/?[a-z][\s\S]*>/i;
const sanitizeSummary = (html: string) =>
  DOMPurify.sanitize(html, { FORBID_TAGS: ['form', 'style'], ADD_ATTR: ['target'] });

interface NewsItem {
  id: number;
  payload: {
    title?: string;
    summary?: string;
    date?: string;
    category?: string;
    image_url?: string;
    image_alt_text?: string;
  };
}

interface NewsProps {
  title?: string;
  contents: NewsItem[];
  /** Si se indica, cada tarjeta y el pie de la sección enlazan a la página
   * completa de noticias (uso típico: el resumen de 4 noticias en Inicio). */
  moreUrl?: string;
}

const filterInputClass = 'w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-pacho-green';

export const NewsSection: React.FC<NewsProps> = ({ title, contents = [], moreUrl }) => {
  // El resumen de Inicio (con moreUrl) usa tarjetas compactas en 4 columnas y
  // sin filtros; la página Noticias conserva las tarjetas amplias en 2
  // columnas y permite filtrar por categoría y rango de fechas.
  const compact = Boolean(moreUrl);

  const [category, setCategory] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const categories = useMemo(
    () => [...new Set(contents.map(item => item.payload.category).filter((c): c is string => Boolean(c)))]
      .sort((a, b) => a.localeCompare(b, 'es')),
    [contents],
  );

  // Las fechas se guardan como YYYY-MM-DD, así que se comparan como texto.
  const visible = useMemo(() => {
    if (compact) return contents;
    return contents.filter(({ payload }) => {
      if (category && payload.category !== category) return false;
      if ((dateFrom || dateTo) && !payload.date) return false;
      if (dateFrom && payload.date! < dateFrom) return false;
      if (dateTo && payload.date! > dateTo) return false;
      return true;
    });
  }, [compact, contents, category, dateFrom, dateTo]);

  const hasFilters = Boolean(category || dateFrom || dateTo);
  const clearFilters = () => {
    setCategory('');
    setDateFrom('');
    setDateTo('');
  };

  if (contents.length === 0) return null;

  return (
    <section className="py-12 px-4 max-w-7xl mx-auto border-t border-pacho-navy/10">
      <div className="mb-8">
        <span className="text-sm text-pacho-green font-medium block">
          Actualidad y rendición de cuentas
        </span>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-pacho-navy">
          {title || 'Noticias y Boletines Oficiales'}
        </h2>
      </div>

      {!compact && (
        <div className="bg-white border border-pacho-navy/10 rounded-lg p-5 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="news-category" className="block text-xs font-semibold text-pacho-navy/70 mb-1">Categoría</label>
              <select id="news-category" value={category} onChange={e => setCategory(e.target.value)} className={filterInputClass}>
                <option value="">Todas las categorías</option>
                {categories.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="news-date-from" className="block text-xs font-semibold text-pacho-navy/70 mb-1">Desde</label>
              <input id="news-date-from" type="date" value={dateFrom} max={dateTo || undefined} onChange={e => setDateFrom(e.target.value)} className={filterInputClass} />
            </div>
            <div>
              <label htmlFor="news-date-to" className="block text-xs font-semibold text-pacho-navy/70 mb-1">Hasta</label>
              <input id="news-date-to" type="date" value={dateTo} min={dateFrom || undefined} onChange={e => setDateTo(e.target.value)} className={filterInputClass} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-pacho-navy/60">
            <p aria-live="polite">Mostrando {visible.length} de {contents.length} noticias</p>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className="font-semibold text-pacho-green hover:underline">
                Limpiar filtros
              </button>
            )}
          </div>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="text-center py-16 text-pacho-navy/40">
          <Newspaper size={48} className="mx-auto mb-4" aria-hidden="true" />
          <p className="text-lg">No hay noticias que coincidan con los filtros aplicados.</p>
        </div>
      ) : (
        <div className={`grid grid-cols-1 gap-5 ${compact ? 'sm:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-2'}`}>
          {visible.map((item) => {
            const payload = item.payload;
            return (
              <article
                key={item.id}
                className="record-card overflow-hidden flex flex-col justify-between"
              >
                {payload.image_url && (
                  <img
                    src={payload.image_url}
                    alt={payload.image_alt_text || ''}
                    className="w-full aspect-[40/21] object-contain bg-paper-alt"
                  />
                )}
                <div className={`flex-1 ${compact ? 'p-4 space-y-2.5' : 'p-6 space-y-3'}`}>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-pacho-navy/60">
                    {payload.category && (
                      <span className="px-2 py-0.5 rounded bg-paper-alt text-pacho-blue font-semibold">
                        {payload.category}
                      </span>
                    )}
                    {payload.date && (
                      <span className="flex items-center gap-1">
                        <Calendar size={13} aria-hidden="true" />
                        <time dateTime={payload.date}>{payload.date}</time>
                      </span>
                    )}
                  </div>

                  <h3 className={`font-display font-medium text-pacho-navy leading-snug ${compact ? 'text-base' : 'text-lg'}`}>
                    {payload.title}
                  </h3>

                  {payload.summary && (
                    HTML_TAG_PATTERN.test(payload.summary) ? (
                      <div
                        className={`cms-content prose prose-sm max-w-none text-sm text-pacho-navy/70 leading-relaxed ${moreUrl ? 'line-clamp-3' : ''}`}
                        dangerouslySetInnerHTML={{ __html: sanitizeSummary(payload.summary) }}
                      />
                    ) : (
                      <p className={`text-sm text-pacho-navy/70 leading-relaxed whitespace-pre-line ${moreUrl ? 'line-clamp-3' : ''}`}>
                        {payload.summary}
                      </p>
                    )
                  )}
                </div>

                {moreUrl && (
                  <Link
                    to={moreUrl}
                    className="px-4 pb-4 pt-1 flex items-center justify-between text-xs font-semibold text-pacho-green hover:underline"
                  >
                    <span>Ver más</span>
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                )}
              </article>
            );
          })}
        </div>
      )}

      {moreUrl && (
        <div className="mt-8 text-center">
          <Link
            to={moreUrl}
            className="inline-flex items-center gap-2 bg-pacho-green hover:bg-pacho-green-dark text-white font-semibold text-sm px-5 py-2.5 rounded-md transition-colors"
          >
            Ver más noticias <ArrowUpRight size={16} />
          </Link>
        </div>
      )}
    </section>
  );
};