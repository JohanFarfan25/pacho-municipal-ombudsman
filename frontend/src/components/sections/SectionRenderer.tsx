import React from 'react';
import { BannerSection } from './BannerSection';
import { LinksCardsSection } from './LinksCardsSection';
import { NewsSection } from './NewsSection';
import { TextImageSection } from './TextImageSection';
import { ContactPqrsdSection } from './ContactPqrsdSection';
import { DocumentsSection } from './DocumentsSection';
import { DocumentsCatalogSection } from './DocumentsCatalogSection';
import { LogosCarouselSection } from './LogosCarouselSection';
import type { ContentPayload } from '../admin/sectionContentOptions';
import { sectionAnchor } from '../../utils/sectionAnchor';

export interface SectionData {
  id: number;
  type: 'banner' | 'text_image' | 'news' | 'links_cards' | 'contact_pqrsd' | 'documents' | 'logos_carousel' | 'documents_catalog';
  layout?: '100' | '50_50' | '33_33_33';
  title?: string;
  order: number;
  is_visible: boolean;
  section_contents?: Array<{
    id: number;
    content_type: string;
    payload: ContentPayload;
    order: number;
  }>;
}

interface SectionRendererProps {
  sections: SectionData[];
  /** Permite reemplazar el contenido de la sección de noticias por una lista
   * externa (p. ej. en Inicio, las 4 noticias más recientes de la página
   * "Noticias") sin acoplar este componente genérico a esa regla de negocio. */
  newsOverride?: {
    contents: NonNullable<SectionData['section_contents']>;
    moreUrl?: string;
  };
}

export const SectionRenderer: React.FC<SectionRendererProps> = ({ sections, newsOverride }) => {
  if (!sections || sections.length === 0) {
    return null;
  }

  // Filtrar solo visibles y ordenar
  const sortedSections = [...sections]
    .filter((s) => s.is_visible)
    .sort((a, b) => a.order - b.order);

  // Cada sección queda envuelta con un id (#ancla) derivado de su título,
  // para enlaces como /institucional/nuestra-entidad#organigrama.
  const usedAnchors = new Set<string>();
  const anchorFor = (section: SectionData) => {
    let anchor = sectionAnchor(section.title, section.id);
    if (usedAnchors.has(anchor)) anchor = `${anchor}-${section.id}`;
    usedAnchors.add(anchor);
    return anchor;
  };

  return (
    <div>
      {sortedSections.map((section) => (
        <div key={section.id} id={anchorFor(section)}>
          {renderSection(section)}
        </div>
      ))}
    </div>
  );

  function renderSection(section: SectionData) {
    const contents = section.section_contents || [];

    switch (section.type) {
      case 'banner': {
        const textContent = contents.find((c) => c.content_type === 'text')?.payload || {};
        const images = contents
          .filter((c) => c.content_type === 'image' && c.payload?.image_url)
          .map((c) => ({ image_url: c.payload.image_url ?? '', alt_text: c.payload.alt_text, position: c.payload.position }));
        return (
          <BannerSection
            key={section.id}
            title={section.title}
            payload={textContent}
            images={images}
          />
        );
      }

      case 'links_cards':
        return (
          <LinksCardsSection
            key={section.id}
            title={section.title}
            layout={section.layout}
            contents={contents}
          />
        );

      case 'documents':
        return (
          <DocumentsSection
            key={section.id}
            title={section.title}
            layout={section.layout}
            contents={contents}
          />
        );

      case 'documents_catalog':
        return (
          <DocumentsCatalogSection
            key={section.id}
            title={section.title}
            layout={section.layout}
          />
        );

      case 'news':
        return (
          <NewsSection
            key={section.id}
            title={section.title}
            contents={newsOverride?.contents ?? contents}
            moreUrl={newsOverride?.moreUrl}
          />
        );

      case 'text_image':
        return (
          <TextImageSection
            key={section.id}
            title={section.title}
            layout={section.layout}
            contents={contents}
          />
        );

      case 'logos_carousel':
        return (
          <LogosCarouselSection
            key={section.id}
            title={section.title}
            contents={contents}
          />
        );

      case 'contact_pqrsd': {
        const ctaContent = contents[0]?.payload || {};
        return (
          <ContactPqrsdSection
            key={section.id}
            title={section.title}
            payload={ctaContent}
          />
        );
      }

      default:
        return null;
    }
  }
};