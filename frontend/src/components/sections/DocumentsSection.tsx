import React from 'react';
import { Eye } from 'lucide-react';
import { DocumentFormatIcon } from './documentFormat';

interface DocumentItem {
  id: number;
  content_type: string;
  payload: {
    title?: string;
    description?: string;
    norm_type?: string;
    expedition_date?: string | null;
    validity?: 'vigente' | 'derogada' | 'modificada';
    file_format?: string | null;
    file_size?: number | null;
    download_url?: string;
  };
}

export type DocumentPayload = DocumentItem['payload'];

interface DocumentsSectionProps {
  title?: string;
  layout?: '100' | '50_50' | '33_33_33';
  contents: DocumentItem[];
}

const VALIDITY_LABELS: Record<string, string> = {
  vigente: 'Vigente',
  derogada: 'Derogada',
  modificada: 'Modificada',
};

const VALIDITY_COLORS: Record<string, string> = {
  vigente: 'bg-green-100 text-green-700',
  derogada: 'bg-red-100 text-red-700',
  modificada: 'bg-amber-100 text-amber-700',
};

const formatSize = (bytes?: number | null) => {
  if (!bytes) return null;
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

/**
 * Tarjeta de un documento normativo (ícono, vigencia, título, metadatos y
 * botón "Ver documento"). Se usa en las secciones de Documentos y también
 * cuando se agrega un documento dentro de una sección de Texto e imagen.
 */
export const DocumentCard: React.FC<{ payload: DocumentPayload }> = ({ payload }) => {
  const size = formatSize(payload.file_size);

  return (
    <a
      href={payload.download_url}
      target="_blank"
      rel="noopener noreferrer"
      className="group block h-full rounded-lg focus:outline-none focus:ring-2 focus:ring-pacho-blue"
    >
      <div className={`record-card h-full flex flex-col p-5 transition-shadow group-hover:shadow-sm`}>
        <div className="flex items-start justify-between gap-2 mb-3">
          <DocumentFormatIcon format={payload.file_format} />
          {payload.validity && (
            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${VALIDITY_COLORS[payload.validity]}`}>
              {VALIDITY_LABELS[payload.validity]}
            </span>
          )}
        </div>

        <div className="flex-1">
          <h3 className="font-display text-base font-medium text-pacho-navy leading-snug group-hover:text-pacho-blue transition-colors line-clamp-2">
            {payload.title}
          </h3>

          {payload.description && (
            <p className="text-sm text-pacho-navy/60 leading-relaxed line-clamp-2 mt-1.5">
              {payload.description}
            </p>
          )}

          {payload.norm_type && (
            <p className="text-xs text-pacho-navy/45 mt-1.5">{payload.norm_type}</p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-4 mt-4 border-t border-pacho-navy/10">
          <span className="text-xs text-pacho-navy/40">
            {payload.file_format?.toUpperCase()}{size ? ` · ${size}` : ''}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-pacho-blue/8 text-pacho-blue text-xs font-semibold transition-colors group-hover:bg-pacho-blue group-hover:text-white">
            <Eye size={13} aria-hidden="true" />
            Ver documento
          </span>
        </div>
      </div>
    </a>
  );
};

/**
 * Previsualización pequeña de un documento (ícono de formato + título +
 * metadatos) que abre el archivo completo en pestaña nueva al hacer clic —
 * igual que los enlaces institucionales del footer, sin depender de un
 * visor embebido que no funcionaría igual para PDF/DOCX/XLSX.
 */
export const DocumentsSection: React.FC<DocumentsSectionProps> = ({
  title,
  layout = '33_33_33',
  contents = [],
}) => {
  const gridClass =
    layout === '100'
      ? 'grid-cols-1'
      : layout === '50_50'
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  // De la fecha de expedición más reciente a la más antigua; los documentos
  // sin fecha van al final conservando el orden en que se agregaron.
  const items = contents
    .filter(item => item.payload?.download_url)
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const da = a.item.payload.expedition_date ?? '';
      const db = b.item.payload.expedition_date ?? '';
      if (da === db) return a.index - b.index;
      if (!da) return 1;
      if (!db) return -1;
      return db.localeCompare(da);
    })
    .map(({ item }) => item);
  if (items.length === 0) return null;

  return (
    <section className="py-12 px-4 max-w-7xl mx-auto">
      {title && (
        <div className="mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-pacho-navy">
            {title}
          </h2>
        </div>
      )}

      <div className={`grid gap-5 ${gridClass}`}>
        {items.map((item) => (
          <DocumentCard key={item.id} payload={item.payload} />
        ))}
      </div>
    </section>
  );
};