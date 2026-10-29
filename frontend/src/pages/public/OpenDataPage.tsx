import React, { useEffect, useState } from 'react';
import { Globe, Landmark, FolderOpen, RefreshCw, ExternalLink, FileEdit } from 'lucide-react';
import { apiClient } from '../../api/client';

interface DatasetPayload {
  title?: string;
  description?: string;
  link_url?: string;
  tag?: string;
  format?: string;
  frequency?: string;
  image_url?: string;
}

interface SectionContentData {
  id: number;
  content_type: string;
  payload: DatasetPayload;
}

interface SectionData {
  id: number;
  type: string;
  is_visible: boolean;
  section_contents?: SectionContentData[];
}

const OpenDataPage: React.FC = () => {
  const [datasets, setDatasets] = useState<SectionContentData[] | null>(null);

  useEffect(() => {
    let isMounted = true;
    apiClient
      .get('/public/pages/datos-abiertos')
      .then((res) => {
        if (!isMounted) return;
        const sections: SectionData[] = res.data?.data?.sections ?? [];
        // Los conjuntos de datos se administran como bloques "card_link" de la
        // sección de tarjetas de la página, editables desde Admin > Páginas.
        const linksSection = sections.find((s) => s.type === 'links_cards' && s.is_visible);
        setDatasets(linksSection?.section_contents ?? []);
      })
      .catch(() => {
        if (isMounted) setDatasets([]);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="bg-pacho-navy text-white border-t-4 border-pacho-blue">
        <div className="max-w-6xl mx-auto px-4 py-14">
          <div className="flex items-center gap-3 text-white/70 text-sm mb-3">
            <Globe size={16} aria-hidden="true" />
            <span>Art. 11 Ley 1712 de 2014 · Política de Datos Abiertos del Estado Colombiano</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold">Datos Abiertos</h1>
          <p className="text-white/75 max-w-2xl text-sm mt-4 leading-relaxed">
            Los datos abiertos son información pública estructurada disponible en formatos reutilizables y legibles por máquina, para que cualquier ciudadano, investigador o desarrollador pueda consultarla y analizarla libremente.
          </p>
        </div>
      </section>

      {/* Portal principal */}
      <div className="max-w-6xl mx-auto mt-8 px-4">
        <div className="bg-pacho-blue text-white rounded-lg p-8 flex flex-col md:flex-row items-center gap-6">
          <Landmark size={56} className="shrink-0" aria-hidden="true" />
          <div className="flex-1">
            <h2 className="font-display text-xl font-semibold mb-2">Portal de Datos Abiertos del Estado Colombiano</h2>
            <p className="text-blue-100 text-sm leading-relaxed mb-4">
              Los conjuntos de datos de la Personería Municipal de Pacho están publicados en el portal oficial <strong>datos.gov.co</strong>, conforme a la estrategia de Gobierno en Línea (Decreto 1078 de 2015) y la Política de Gestión de Información Pública.
            </p>
            <a
              href="https://www.datos.gov.co/"
              target="_blank"
              rel="noopener noreferrer"
              id="link-datos-gov"
              className="inline-flex items-center gap-2 bg-white text-pacho-blue hover:bg-blue-50 font-semibold text-sm px-5 py-2.5 rounded-md transition-colors"
            >
              Ir a datos.gov.co <ExternalLink size={14} />
            </a>
          </div>
        </div>
      </div>

      {/* Datasets — editables desde Admin > Páginas > Datos Abiertos > Secciones */}
      <section className="max-w-6xl mx-auto py-10 px-4">
        <h2 className="font-display text-xl font-semibold text-pacho-navy mb-6">Conjuntos de Datos Disponibles</h2>

        {datasets === null ? (
          <div className="flex justify-center py-10">
            <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-blue border-t-transparent"></div>
          </div>
        ) : datasets.length === 0 ? (
          <div className="text-center py-14 px-4 text-pacho-navy/40 border border-dashed border-pacho-navy/20 rounded-lg">
            <FileEdit size={36} className="mx-auto mb-3" />
            <p>Aún no se han publicado conjuntos de datos en esta sección.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {datasets.map((ds) => {
              const p = ds.payload;
              return (
                <div key={ds.id} className="record-card overflow-hidden">
                  {p.image_url && (
                    <img src={p.image_url} alt="" className="w-full h-40 object-cover" />
                  )}
                  <div className="flex flex-col md:flex-row md:items-start gap-4 p-6">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <h3 className="font-medium text-pacho-navy">{p.title}</h3>
                        {p.tag && (
                          <span className="text-xs bg-paper-alt text-pacho-blue px-2 py-0.5 rounded font-medium">{p.tag}</span>
                        )}
                      </div>
                      {p.description && (
                        <p className="text-sm text-pacho-navy/70 leading-relaxed">{p.description}</p>
                      )}
                    </div>
                    <div className="shrink-0 flex flex-col gap-2 text-xs text-pacho-navy/60 min-w-36">
                      {p.format && (
                        <div className="flex items-center gap-1.5">
                          <FolderOpen size={14} />
                          <span>Formato: <strong>{p.format}</strong></span>
                        </div>
                      )}
                      {p.frequency && (
                        <div className="flex items-center gap-1.5">
                          <RefreshCw size={14} />
                          <span>Actualización: <strong>{p.frequency}</strong></span>
                        </div>
                      )}
                      {p.link_url && (
                        <a
                          href={p.link_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-pacho-blue hover:underline font-medium mt-1"
                        >
                          Ver en portal <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Nota normativa */}
      <section className="bg-paper-alt border-t border-pacho-navy/10 py-8 px-4">
        <div className="max-w-6xl mx-auto text-center">
          <p className="text-xs text-pacho-navy/60">
            Los datos abiertos son publicados conforme al <strong>Art. 11 de la Ley 1712 de 2014</strong> y al <strong>Decreto 1078 de 2015</strong> (Política de Gobierno Digital).
            Licencia: <strong>Creative Commons Attribution 4.0 (CC BY 4.0)</strong>.
          </p>
        </div>
      </section>
    </div>
  );
};

export default OpenDataPage;