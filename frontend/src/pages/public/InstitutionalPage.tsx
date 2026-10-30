import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { SectionRenderer, type SectionData } from '../../components/sections/SectionRenderer';
import { DocumentsSection } from '../../components/sections/DocumentsSection';
import { SearchX, FileEdit } from 'lucide-react';

interface PageDocument {
  id: number;
  title: string;
  description: string | null;
  norm_type: string | null;
  validity: 'vigente' | 'derogada' | 'modificada';
  file_format: string | null;
  download_url: string;
}

interface PageData {
  id: number;
  title: string;
  slug: string;
  status: string;
  sections: SectionData[];
  documents?: PageDocument[];
}

const InstitutionalPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [page, setPage] = useState<PageData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Al navegar a otra página se reinicia el estado durante el render
  const [prevSlug, setPrevSlug] = useState(slug);
  if (prevSlug !== slug) {
    setPrevSlug(slug);
    setIsLoading(true);
    setNotFound(false);
  }

  useEffect(() => {
    if (!slug) return;

    apiClient.get(`/public/pages/${slug}`)
      .then(res => setPage(res.data.data))
      .catch(() => setNotFound(true))
      .finally(() => setIsLoading(false));
  }, [slug]);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-96">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-pacho-green border-t-transparent"></div>
      </div>
    );
  }

  if (notFound || !page) {
    return (
      <div className="max-w-3xl mx-auto py-20 px-4 text-center">
        <SearchX size={48} className="mx-auto mb-4 text-pacho-navy/30" />
        <h1 className="font-display text-2xl font-semibold text-pacho-navy mb-2">Página no encontrada</h1>
        <p className="text-pacho-navy/60 mb-6">La página institucional que buscas no existe o no está publicada.</p>
        <a href="/" className="inline-block bg-pacho-green text-white px-5 py-2.5 rounded-md text-sm font-medium hover:bg-pacho-green-dark transition-colors">
          Volver al inicio
        </a>
      </div>
    );
  }

  return (
    <div>
      {/* Breadcrumb + Título */}
      <section className="bg-pacho-navy text-white border-t-4 border-pacho-green">
        <div className="max-w-6xl mx-auto px-4 py-12">
          <nav aria-label="Ruta de navegación" className="text-sm text-white/60 mb-3">
            <a href="/" className="hover:text-white transition-colors">Inicio</a>
            <span className="mx-2">/</span>
            <span>{page.title}</span>
          </nav>
          <h1 className="font-display text-3xl font-semibold">{page.title}</h1>
        </div>
      </section>

      {/* Secciones dinámicas del CMS */}
      {page.sections && page.sections.length > 0 ? (
        <SectionRenderer sections={page.sections} />
      ) : (
        <div className="max-w-4xl mx-auto py-16 px-4 text-center text-pacho-navy/40">
          <FileEdit size={40} className="mx-auto mb-4" />
          <p>El contenido de esta página está en construcción.</p>
        </div>
      )}

      {/* Documentos asignados directamente a esta página desde el módulo de Documentos */}
      {page.documents && page.documents.length > 0 && (
        <DocumentsSection
          title="Documentos"
          layout="33_33_33"
          contents={page.documents.map(doc => ({ id: doc.id, content_type: 'normative_document', payload: {
            ...doc,
            description: doc.description ?? undefined,
            norm_type: doc.norm_type ?? undefined,
            file_format: doc.file_format ?? undefined,
          } }))}
        />
      )}
    </div>
  );
};

export default InstitutionalPage;