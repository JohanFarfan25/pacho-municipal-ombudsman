import React, { useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
import { LogosCarouselSection } from '../sections/LogosCarouselSection';

interface FooterLogoData {
  id: number;
  title: string;
  link_url: string;
  image_url: string;
}

/**
 * Módulo global de logos/iconos enlazados (entidades relacionadas, portales
 * aliados, etc.), configurado una sola vez desde Admin > Logos y pintado
 * siempre antes del Footer en todo el portal público — ver AppRoutes.tsx.
 * Reutiliza el mismo carrusel visual de la sección "logos_carousel" del
 * constructor de páginas, que sigue disponible por si se necesita repetir
 * este mismo bloque dentro del cuerpo de una página puntual.
 */
export const FooterLogosModule: React.FC = () => {
  const [logos, setLogos] = useState<FooterLogoData[]>([]);

  useEffect(() => {
    let isMounted = true;
    apiClient
      .get('/public/footer-logos')
      .then((res) => {
        if (isMounted) setLogos(res.data.data ?? []);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  if (logos.length === 0) return null;

  const contents = logos.map((logo) => ({
    id: logo.id,
    content_type: 'logo_link',
    payload: {
      title: logo.title,
      link_url: logo.link_url,
      image_url: logo.image_url,
    },
  }));

  return (
    <div className="border-t border-pacho-navy/10 bg-paper-alt">
      <LogosCarouselSection contents={contents} />
    </div>
  );
};