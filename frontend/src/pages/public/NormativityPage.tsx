import React, { useEffect, useRef, useState } from 'react';
import { apiClient } from '../../api/client';
import { Scale, Eye, FolderOpen } from 'lucide-react';
import { DocumentFormatIcon } from '../../components/sections/documentFormat';
import { Pagination } from '../../components/common/Pagination';

interface Document {
  id: number;
  title: string;
  description: string | null;
  norm_type: string | null;
  validity: 'vigente' | 'derogada' | 'modificada';
  expedition_date: string | null;
  publication_date: string | null;
  file_format: string | null;
  download_url: string;
}

const VALIDITY_LABELS: Record<Document['validity'], string> = {
  vigente: 'Vigente',
  derogada: 'Derogada',
  modificada: 'Modificada',
};

const VALIDITY_COLORS: Record<Document['validity'], string> = {
  vigente: 'bg-green-100 text-green-700',
  derogada: 'bg-red-100 text-red-700',
  modificada: 'bg-amber-100 text-amber-700',
};

const NormativityPage: React.FC = () => {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [yearFilter, setYearFilter] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, current_page: 1, last_page: 1 });
  // Evita que una respuesta lenta de una búsqueda anterior pise a la más reciente.
  const requestIdRef = useRef(0);

  // Debounce de la búsqueda: espera 300 ms sin escribir y vuelve a la página 1.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const fetchDocs = async () => {
      const requestId = ++requestIdRef.current;
      setIsLoading(true);
      try {
        const params: Record<string, string | number> = { per_page: 20, page };
        if (yearFilter) params.year = yearFilter;
        if (debouncedSearch) params.search = debouncedSearch;
        const res = await apiClient.get('/public/documents', { params });
        if (requestId !== requestIdRef.current) return;
        setDocuments(res.data.data ?? []);
        setMeta({
          total: typeof res.data.total === 'number' ? res.data.total : (res.data.data ?? []).length,
          current_page: res.data.current_page ?? 1,
          last_page: res.data.last_page ?? 1,
        });
      } catch (e) {
        if (requestId === requestIdRef.current) console.error(e);
      } finally {
        if (requestId === requestIdRef.current) setIsLoading(false);
      }
    };
    fetchDocs();
  }, [yearFilter, debouncedSearch, page]);

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 10 }, (_, i) => currentYear - i);

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-pacho-navy text-white border-t-4 border-pacho-green">
        <div className="max-w-6xl mx-auto px-4 py-14">
          <div className="flex items-center gap-3 text-white/70 text-sm mb-3">
            <Scale size={16} aria-hidden="true" />
            <span>Repositorio oficial de actos administrativos · Art. 9 Ley 1712 de 2014</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold">Normatividad y Resoluciones</h1>
        </div>
      </section>

      <section className="max-w-6xl mx-auto py-10 px-4">
        {/* Filters */}
        <div className="bg-white border border-pacho-navy/10 rounded-lg p-5 mb-8 flex flex-wrap gap-4">
          <input
            type="search"
            placeholder="Buscar norma…"
            aria-label="Buscar norma"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="flex-1 min-w-52 px-4 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
          />
          <select
            value={yearFilter}
            aria-label="Filtrar por año"
            onChange={e => { setYearFilter(e.target.value); setPage(1); }}
            className="px-4 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
          >
            <option value="">Todos los años</option>
            {years.map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-4 border-pacho-green border-t-transparent"></div>
          </div>
        ) : documents.length === 0 ? (
          <div className="text-center py-16 text-pacho-navy/40">
            <FolderOpen size={48} className="mx-auto mb-4" />
            <p className="text-lg">No se encontraron documentos con los filtros aplicados.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {documents.map(doc => {
              return (
                <a
                  key={doc.id}
                  href={doc.download_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block rounded-lg focus:outline-none focus:ring-2 focus:ring-pacho-blue"
                >
                  <div className={`record-card p-5 flex gap-4 transition-shadow group-hover:shadow-sm`}>
                    <DocumentFormatIcon format={doc.file_format} />
                    <div className="flex-1 min-w-0 flex flex-col">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        {doc.norm_type && (
                          <span className="text-xs font-medium text-pacho-navy/60">{doc.norm_type}</span>
                        )}
                        <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${VALIDITY_COLORS[doc.validity]}`}>
                          {VALIDITY_LABELS[doc.validity]}
                        </span>
                      </div>
                      <h2 className="font-display text-sm font-medium text-pacho-navy leading-snug line-clamp-2 group-hover:text-pacho-blue transition-colors">
                        {doc.title}
                      </h2>
                      {doc.description && (
                        <p className="text-xs text-pacho-navy/55 leading-relaxed line-clamp-2 mt-1.5">
                          {doc.description}
                        </p>
                      )}
                      <span className="inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 rounded-md bg-pacho-blue/8 text-pacho-blue text-xs font-semibold w-fit transition-colors group-hover:bg-pacho-blue group-hover:text-white">
                        <Eye size={13} aria-hidden="true" /> Ver documento
                      </span>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        )}

        <Pagination
          className="mt-8"
          currentPage={meta.current_page}
          lastPage={meta.last_page}
          total={meta.total}
          onPageChange={p => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          label="Paginación de normatividad"
        />
      </section>
    </div>
  );
};

export default NormativityPage;