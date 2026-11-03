import React from 'react';
import DOMPurify from 'dompurify';
import { useInstitutionalSettings } from '../../context/InstitutionalSettingsContext';
import { applySettingsTokens } from '../../utils/settingsTokens';
import { DocumentCard, type DocumentPayload } from './DocumentsSection';

interface ContentItem {
  id: number;
  content_type: string;
  payload: DocumentPayload & {
    headline?: string;
    body?: string;
    image_url?: string;
    alt_text?: string;
    caption?: string;
    size?: 'small' | 'medium' | 'large' | 'full';
  };
}

interface TextImageProps {
  title?: string;
  layout?: '100' | '50_50' | '33_33_33';
  contents: ContentItem[];
}

const IMAGE_SIZE_CLASS: Record<string, string> = {
  small: 'max-w-xs',
  medium: 'max-w-md',
  large: 'max-w-2xl',
  full: 'max-w-none',
};

// El cuerpo se captura en un textarea plano: si no trae etiquetas HTML se
// muestra como texto conservando los saltos de línea; si las trae, se sanea
// con DOMPurify antes de inyectarlo para evitar XSS almacenado.
const HTML_TAG_PATTERN = /<\/?[a-z][\s\S]*>/i;

const sanitizeBody = (body: string) =>
  // target se permite para que los enlaces del editor abran en pestaña nueva
  // (el editor siempre los acompaña de rel="noopener noreferrer").
  DOMPurify.sanitize(body, { FORBID_TAGS: ['form', 'style'], ADD_ATTR: ['target'] });

export const TextImageSection: React.FC<TextImageProps> = ({
  title,
  layout = '50_50',
  contents = [],
}) => {
  const { settings } = useInstitutionalSettings();

  return (
    <section className="py-12 px-4 max-w-7xl mx-auto">
      {title && (
        <div className="mb-8 border-l-4 border-pacho-orange pl-4">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-pacho-navy">
            {title}
          </h2>
        </div>
      )}

      <div className={`grid gap-8 ${layout === '50_50' ? 'grid-cols-1 md:grid-cols-2 items-center' : 'grid-cols-1'}`}>
        {contents.map((item) => {
          const payload = item.payload;

          // Un documento normativo agregado a esta sección se muestra con la
          // misma tarjeta de las secciones de Documentos.
          if (item.content_type === 'normative_document') {
            return payload.download_url ? <DocumentCard key={item.id} payload={payload} /> : null;
          }

          return (
            <div key={item.id} className="space-y-4">
              {payload.headline && (
                <h3 className="font-display text-xl font-medium text-pacho-navy">
                  {payload.headline}
                </h3>
              )}

              {payload.image_url && (
                <figure className={`space-y-2 ${IMAGE_SIZE_CLASS[payload.size ?? 'medium']}`}>
                  <img
                    src={payload.image_url}
                    alt={payload.alt_text || 'Fotografía descriptiva institucional'}
                    className="w-full h-auto rounded-lg border border-pacho-navy/10 object-cover"
                    loading="lazy"
                  />
                  {payload.caption && (
                    <figcaption className="text-xs text-pacho-navy/50 text-center italic">
                      {payload.caption}
                    </figcaption>
                  )}
                </figure>
              )}

              {payload.body && (
                HTML_TAG_PATTERN.test(payload.body) ? (
                  <div
                    className="cms-content prose prose-sm max-w-none text-pacho-navy/80 leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: sanitizeBody(applySettingsTokens(payload.body, settings, true)) }}
                  />
                ) : (
                  <div className="prose prose-sm max-w-none text-pacho-navy/80 leading-relaxed whitespace-pre-line">
                    {applySettingsTokens(payload.body, settings)}
                  </div>
                )
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};