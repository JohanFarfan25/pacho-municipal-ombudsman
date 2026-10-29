import React, { useState, useEffect } from 'react';
import { apiClient } from '../../api/client';
import { SectionRenderer } from '../../components/sections/SectionRenderer';
import type { SectionData } from '../../components/sections/SectionRenderer';
import { Loader2, AlertCircle } from 'lucide-react';

const HOME_NEWS_PREVIEW_LIMIT = 4;

export const HomePage: React.FC = () => {
  const [sections, setSections] = useState<SectionData[]>([]);
  const [newsPreview, setNewsPreview] = useState<NonNullable<SectionData['section_contents']>>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    apiClient
      .get('/public/pages/inicio')
      .then((res) => {
        if (isMounted) {
          if (res.data && res.data.data && res.data.data.sections) {
            setSections(res.data.data.sections);
          }
          setLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setError('No fue posible cargar el contenido dinámico de la página de inicio.');
          setLoading(false);
        }
      });

    // Las noticias mostradas en Inicio siempre son las últimas publicadas en
    // la página "Noticias" (fuente única), no un listado curado aparte.
    apiClient
      .get('/public/pages/noticias')
      .then((res) => {
        if (!isMounted) return;
        const noticiasSections: SectionData[] = res.data?.data?.sections ?? [];
        const items = noticiasSections
          .filter((s) => s.type === 'news' && s.is_visible)
          .flatMap((s) => s.section_contents ?? [])
          .sort((a, b) => (b.payload?.date ?? '').localeCompare(a.payload?.date ?? ''))
          .slice(0, HOME_NEWS_PREVIEW_LIMIT);
        setNewsPreview(items);
      })
      .catch(() => {
        if (isMounted) setNewsPreview([]);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-4">
        <Loader2 size={32} className="animate-spin text-pacho-green" />
        <p className="text-sm font-medium text-pacho-navy/60">
          Cargando portal institucional oficial…
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto py-16 px-4">
        <div className="record-card p-6 flex items-start gap-4">
          <AlertCircle size={22} className="text-pacho-orange shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display font-semibold text-base text-pacho-navy">Aviso institucional</h2>
            <p className="text-sm text-pacho-navy/70 mt-1">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <SectionRenderer
        sections={sections}
        newsOverride={{ contents: newsPreview, moreUrl: '/noticias' }}
      />
    </div>
  );
};